import { Account } from '../models/account.model.js';
import { Transaction } from '../models/transaction.model.js';
import { Payment } from '../models/payment.model.js';
import { Notification } from '../models/notification.model.js';
import { User } from '../models/user.model.js';
import { Card } from '../models/card.model.js';
import { runWithTransaction } from '../config/db.js';
import { AppError } from '../middleware/error.middleware.js';
import {
  generateTransactionId,
  generatePaymentId,
  generateReceiptNumber,
  roundMoney,
} from '../utils/helpers.js';

const LARGE_TX_THRESHOLD = 5000;

async function detectSuspiciousActivity(userId, amount, session) {
  const reasons = [];
  if (amount >= LARGE_TX_THRESHOLD) {
    reasons.push(`High-value transaction ($${amount.toFixed(2)})`);
  }
  const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
  const query = Transaction.countDocuments({
    senderUserId: userId,
    createdAt: { $gte: tenMinutesAgo },
    status: 'success',
  });
  if (session) query.session(session);
  const recentCount = await query;
  if (recentCount >= 5) {
    reasons.push(`Rapid transfer velocity (${recentCount + 1} tx in 10 min)`);
  }
  return reasons.join(' • ');
}

async function createLowBalanceAlertIfNeeded(user, account, session) {
  const threshold = user?.lowBalanceThreshold ?? 500;
  if (account.availableBalance < threshold) {
    const doc = {
      userId: user._id,
      type: 'low_balance',
      title: 'Low Balance Alert',
      message: `Your ${account.accountName} (${account.accountId}) balance is now $${account.availableBalance.toFixed(2)}, below your $${threshold.toFixed(2)} alert threshold.`,
      severity: 'warning',
      metadata: { accountId: account.accountId, balance: account.availableBalance },
    };
    await Notification.create([doc], session ? { session } : undefined);
  }
}

async function recordFailedTransaction(payload) {
  try {
    const tx = await Transaction.create({
      transactionId: generateTransactionId('TXN'),
      status: 'failed',
      isSimulated: true,
      ...payload,
    });
    if (payload.senderUserId) {
      await Notification.create({
        userId: payload.senderUserId,
        type: 'failed_tx',
        title: 'Transaction Failed',
        message: `${payload.description || 'Transaction'} of $${Number(payload.amount || 0).toFixed(2)} failed: ${payload.metadata?.failureReason || 'Validation failed.'}`,
        severity: 'error',
        relatedTransactionId: tx.transactionId,
      });
    }
    return tx;
  } catch {
    return null;
  }
}

/**
 * Atomic Money Transfer between two Finova registered accounts.
 * Uses MongoDB ACID session transaction when running on Atlas/ReplicaSet,
 * plus conditional $gte balance guard & unique idempotencyKey.
 */
export async function executeTransfer({
  senderUser,
  sourceAccountId,
  recipientQuery,
  amount,
  description = '',
  category = 'Transfer',
  idempotencyKey = '',
}) {
  const normalizedAmount = roundMoney(amount);
  if (!Number.isFinite(normalizedAmount) || normalizedAmount <= 0) {
    throw new AppError('Transfer amount must be greater than zero.', 400, 'INVALID_AMOUNT');
  }
  if (normalizedAmount > 100000) {
    throw new AppError('Maximum single simulated transfer is $100,000.00.', 400, 'LIMIT_EXCEEDED');
  }

  // Idempotency guard against duplicate submissions
  if (idempotencyKey) {
    const existing = await Transaction.findOne({ idempotencyKey });
    if (existing) {
      return { transaction: existing, duplicate: true };
    }
  }

  // Resolve recipient account before starting transaction
  const recipientAccount = await resolveRecipientAccount(recipientQuery);
  if (!recipientAccount) {
    throw new AppError('Recipient account not found.', 404, 'RECIPIENT_NOT_FOUND');
  }
  if (recipientAccount.status !== 'active') {
    throw new AppError('Recipient account is not currently accepting transfers.', 400, 'RECIPIENT_INACTIVE');
  }

  const recipientUser = await User.findById(recipientAccount.userId);
  if (!recipientUser || recipientUser.status === 'suspended') {
    throw new AppError('Recipient user account is unavailable.', 400, 'RECIPIENT_UNAVAILABLE');
  }

  const sourceAccCheck = sourceAccountId
    ? await Account.findOne({ _id: sourceAccountId, userId: senderUser._id })
    : await Account.findOne({ userId: senderUser._id, isPrimary: true });

  if (!sourceAccCheck) {
    throw new AppError('Source account not found.', 404, 'SOURCE_NOT_FOUND');
  }
  if (sourceAccCheck.status !== 'active') {
    throw new AppError(`Source account is ${sourceAccCheck.status}.`, 400, 'SOURCE_INACTIVE');
  }
  if (sourceAccCheck._id.equals(recipientAccount._id)) {
    throw new AppError('Cannot transfer money to the same account.', 400, 'SELF_TRANSFER');
  }
  if (normalizedAmount > sourceAccCheck.dailyTransferLimit) {
    await recordFailedTransaction({
      type: 'transfer',
      category,
      amount: normalizedAmount,
      senderUserId: senderUser._id,
      senderAccountId: sourceAccCheck._id,
      senderAccountCode: sourceAccCheck.accountId,
      senderName: senderUser.name,
      receiverUserId: recipientUser._id,
      receiverAccountId: recipientAccount._id,
      receiverAccountCode: recipientAccount.accountId,
      receiverName: recipientUser.name,
      description: description || `Transfer to ${recipientUser.name}`,
      metadata: { failureReason: 'Exceeds daily transfer limit' },
    });
    throw new AppError(
      `Amount exceeds this account's daily transfer limit of $${sourceAccCheck.dailyTransferLimit.toFixed(2)}.`,
      400,
      'DAILY_LIMIT_EXCEEDED'
    );
  }
  if (sourceAccCheck.availableBalance < normalizedAmount) {
    await recordFailedTransaction({
      type: 'transfer',
      category,
      amount: normalizedAmount,
      senderUserId: senderUser._id,
      senderAccountId: sourceAccCheck._id,
      senderAccountCode: sourceAccCheck.accountId,
      senderName: senderUser.name,
      receiverUserId: recipientUser._id,
      receiverAccountId: recipientAccount._id,
      receiverAccountCode: recipientAccount.accountId,
      receiverName: recipientUser.name,
      description: description || `Transfer to ${recipientUser.name}`,
      metadata: { failureReason: 'Insufficient balance' },
    });
    throw new AppError(
      `Insufficient available balance ($${sourceAccCheck.availableBalance.toFixed(2)}).`,
      400,
      'INSUFFICIENT_BALANCE'
    );
  }

  return runWithTransaction(async (session) => {
    const opts = session ? { session, new: true } : { new: true };

    // Atomic conditional debit prevents overdraft / race conditions
    const updatedSender = await Account.findOneAndUpdate(
      {
        _id: sourceAccCheck._id,
        userId: senderUser._id,
        status: 'active',
        availableBalance: { $gte: normalizedAmount },
      },
      {
        $inc: { balance: -normalizedAmount, availableBalance: -normalizedAmount },
      },
      opts
    );

    if (!updatedSender) {
      throw new AppError('Insufficient balance or account unavailable.', 400, 'INSUFFICIENT_BALANCE');
    }

    // Round floating point representation safely
    updatedSender.balance = roundMoney(updatedSender.balance);
    updatedSender.availableBalance = roundMoney(updatedSender.availableBalance);
    await updatedSender.save(session ? { session } : undefined);

    // Atomic credit to recipient
    const updatedReceiver = await Account.findOneAndUpdate(
      { _id: recipientAccount._id, status: 'active' },
      { $inc: { balance: normalizedAmount, availableBalance: normalizedAmount } },
      opts
    );

    if (!updatedReceiver) {
      throw new AppError('Recipient account could not be credited.', 400, 'CREDIT_FAILED');
    }
    updatedReceiver.balance = roundMoney(updatedReceiver.balance);
    updatedReceiver.availableBalance = roundMoney(updatedReceiver.availableBalance);
    await updatedReceiver.save(session ? { session } : undefined);

    const flagReason = await detectSuspiciousActivity(senderUser._id, normalizedAmount, session);
    const txId = generateTransactionId('TXN');
    const cleanDesc = description.trim() || `Transfer to ${recipientUser.name}`;

    const [tx] = await Transaction.create(
      [
        {
          transactionId: txId,
          idempotencyKey: idempotencyKey || undefined,
          type: 'transfer',
          category: category || 'Transfer',
          status: 'success',
          amount: normalizedAmount,
          fee: 0,
          currency: updatedSender.currency,
          senderUserId: senderUser._id,
          senderAccountId: updatedSender._id,
          senderAccountCode: updatedSender.accountId,
          senderName: senderUser.name,
          receiverUserId: recipientUser._id,
          receiverAccountId: updatedReceiver._id,
          receiverAccountCode: updatedReceiver.accountId,
          receiverName: recipientUser.name,
          description: cleanDesc,
          referenceCode: generateReceiptNumber(),
          balanceAfterSender: updatedSender.balance,
          balanceAfterReceiver: updatedReceiver.balance,
          flagged: Boolean(flagReason),
          flagReason,
          isSimulated: true,
        },
      ],
      session ? { session } : undefined
    );

    // Notifications for sender & receiver (skip duplicate if internal own-account transfer)
    const notifications = [
      {
        userId: senderUser._id,
        type: 'transfer_sent',
        title: 'Money Sent Successfully',
        message: `You sent $${normalizedAmount.toFixed(2)} to ${recipientUser.name} (${updatedReceiver.accountId}). Ref: ${txId}.`,
        severity: 'success',
        relatedTransactionId: txId,
      },
    ];
    if (!senderUser._id.equals(recipientUser._id)) {
      notifications.push({
        userId: recipientUser._id,
        type: 'transfer_received',
        title: 'Money Received',
        message: `You received $${normalizedAmount.toFixed(2)} from ${senderUser.name} (${updatedSender.accountId}). Ref: ${txId}.`,
        severity: 'success',
        relatedTransactionId: txId,
      });
    }
    await Notification.create(notifications, session ? { session, ordered: true } : undefined);

    await createLowBalanceAlertIfNeeded(senderUser, updatedSender, session);

    return {
      transaction: tx,
      senderAccount: updatedSender,
      receiverAccount: {
        accountId: updatedReceiver.accountId,
        accountName: updatedReceiver.accountName,
        ownerName: recipientUser.name,
      },
      duplicate: false,
    };
  });
}

export async function resolveRecipientAccount(recipientQuery) {
  if (!recipientQuery) return null;
  if (typeof recipientQuery === 'object' && recipientQuery.accountMongoId) {
    return Account.findById(recipientQuery.accountMongoId);
  }
  const q = String(recipientQuery).trim();
  // Try exact accountId (FINxxxxxx) or accountNumber
  let acc = await Account.findOne({
    $or: [{ accountId: q.toUpperCase() }, { accountNumber: q }],
  });
  if (acc) return acc;

  // Try by email
  const user = await User.findOne({ email: q.toLowerCase() });
  if (user) {
    acc =
      (await Account.findOne({ userId: user._id, isPrimary: true, status: 'active' })) ||
      (await Account.findOne({ userId: user._id, status: 'active' }));
    if (acc) return acc;
  }
  return null;
}

/**
 * Simulated Deposit / Add Money
 */
export async function executeDeposit({
  user,
  accountId,
  amount,
  method = 'Simulated Debit Card',
  description = '',
  idempotencyKey = '',
}) {
  const normalizedAmount = roundMoney(amount);
  if (!Number.isFinite(normalizedAmount) || normalizedAmount < 1) {
    throw new AppError('Minimum deposit amount is $1.00.', 400, 'INVALID_AMOUNT');
  }
  if (normalizedAmount > 50000) {
    throw new AppError('Maximum single simulated deposit is $50,000.00.', 400, 'LIMIT_EXCEEDED');
  }

  if (idempotencyKey) {
    const existing = await Transaction.findOne({ idempotencyKey });
    if (existing) return { transaction: existing, duplicate: true };
  }

  return runWithTransaction(async (session) => {
    const opts = session ? { session, new: true } : { new: true };
    const filter = accountId
      ? { _id: accountId, userId: user._id, status: 'active' }
      : { userId: user._id, isPrimary: true, status: 'active' };

    const updatedAccount = await Account.findOneAndUpdate(
      filter,
      { $inc: { balance: normalizedAmount, availableBalance: normalizedAmount } },
      opts
    );
    if (!updatedAccount) {
      throw new AppError('Target account not found or inactive.', 404, 'ACCOUNT_NOT_FOUND');
    }
    updatedAccount.balance = roundMoney(updatedAccount.balance);
    updatedAccount.availableBalance = roundMoney(updatedAccount.availableBalance);
    await updatedAccount.save(session ? { session } : undefined);

    const txId = generateTransactionId('DEP');
    const flagReason = normalizedAmount >= 15000 ? `Large simulated deposit ($${normalizedAmount.toFixed(2)})` : '';

    const [tx] = await Transaction.create(
      [
        {
          transactionId: txId,
          idempotencyKey: idempotencyKey || undefined,
          type: 'deposit',
          category: 'Deposit',
          status: 'success',
          amount: normalizedAmount,
          fee: 0,
          currency: updatedAccount.currency,
          senderUserId: null,
          senderAccountId: null,
          senderAccountCode: 'EXT-GATEWAY',
          senderName: method,
          receiverUserId: user._id,
          receiverAccountId: updatedAccount._id,
          receiverAccountCode: updatedAccount.accountId,
          receiverName: user.name,
          description: description.trim() || `Added funds via ${method}`,
          gatewayMethod: method,
          referenceCode: generateReceiptNumber(),
          balanceAfterReceiver: updatedAccount.balance,
          flagged: Boolean(flagReason),
          flagReason,
          isSimulated: true,
        },
      ],
      session ? { session } : undefined
    );

    await Notification.create(
      [
        {
          userId: user._id,
          type: 'deposit',
          title: 'Funds Added to Account',
          message: `$${normalizedAmount.toFixed(2)} was deposited into ${updatedAccount.accountName} via ${method}. Ref: ${txId}.`,
          severity: 'success',
          relatedTransactionId: txId,
        },
      ],
      session ? { session } : undefined
    );

    return { transaction: tx, account: updatedAccount, duplicate: false };
  });
}

/**
 * Simulated Withdraw Money
 */
export async function executeWithdrawal({
  user,
  accountId,
  amount,
  destination = 'Linked External Bank (•••• 4821)',
  description = '',
  idempotencyKey = '',
}) {
  const normalizedAmount = roundMoney(amount);
  if (!Number.isFinite(normalizedAmount) || normalizedAmount < 1) {
    throw new AppError('Minimum withdrawal amount is $1.00.', 400, 'INVALID_AMOUNT');
  }
  if (normalizedAmount > 50000) {
    throw new AppError('Maximum single simulated withdrawal is $50,000.00.', 400, 'LIMIT_EXCEEDED');
  }

  if (idempotencyKey) {
    const existing = await Transaction.findOne({ idempotencyKey });
    if (existing) return { transaction: existing, duplicate: true };
  }

  const accCheck = accountId
    ? await Account.findOne({ _id: accountId, userId: user._id })
    : await Account.findOne({ userId: user._id, isPrimary: true });

  if (!accCheck) {
    throw new AppError('Account not found.', 404, 'ACCOUNT_NOT_FOUND');
  }
  if (accCheck.status !== 'active') {
    throw new AppError(`Account is ${accCheck.status}.`, 400, 'ACCOUNT_INACTIVE');
  }
  if (accCheck.availableBalance < normalizedAmount) {
    await recordFailedTransaction({
      type: 'withdrawal',
      category: 'Withdrawal',
      amount: normalizedAmount,
      senderUserId: user._id,
      senderAccountId: accCheck._id,
      senderAccountCode: accCheck.accountId,
      senderName: user.name,
      receiverName: destination,
      description: description || `Withdrawal to ${destination}`,
      metadata: { failureReason: 'Insufficient balance' },
    });
    throw new AppError(
      `Insufficient available balance ($${accCheck.availableBalance.toFixed(2)}).`,
      400,
      'INSUFFICIENT_BALANCE'
    );
  }

  return runWithTransaction(async (session) => {
    const opts = session ? { session, new: true } : { new: true };
    const updatedAccount = await Account.findOneAndUpdate(
      {
        _id: accCheck._id,
        userId: user._id,
        status: 'active',
        availableBalance: { $gte: normalizedAmount },
      },
      { $inc: { balance: -normalizedAmount, availableBalance: -normalizedAmount } },
      opts
    );

    if (!updatedAccount) {
      throw new AppError('Insufficient balance.', 400, 'INSUFFICIENT_BALANCE');
    }
    updatedAccount.balance = roundMoney(updatedAccount.balance);
    updatedAccount.availableBalance = roundMoney(updatedAccount.availableBalance);
    await updatedAccount.save(session ? { session } : undefined);

    const txId = generateTransactionId('WDR');
    const flagReason = await detectSuspiciousActivity(user._id, normalizedAmount, session);

    const [tx] = await Transaction.create(
      [
        {
          transactionId: txId,
          idempotencyKey: idempotencyKey || undefined,
          type: 'withdrawal',
          category: 'Withdrawal',
          status: 'success',
          amount: normalizedAmount,
          fee: 0,
          currency: updatedAccount.currency,
          senderUserId: user._id,
          senderAccountId: updatedAccount._id,
          senderAccountCode: updatedAccount.accountId,
          senderName: user.name,
          receiverUserId: null,
          receiverAccountId: null,
          receiverAccountCode: 'EXT-BANK',
          receiverName: destination,
          description: description.trim() || `Withdrawal to ${destination}`,
          gatewayMethod: destination,
          referenceCode: generateReceiptNumber(),
          balanceAfterSender: updatedAccount.balance,
          flagged: Boolean(flagReason),
          flagReason,
          isSimulated: true,
        },
      ],
      session ? { session } : undefined
    );

    await Notification.create(
      [
        {
          userId: user._id,
          type: 'withdrawal',
          title: 'Withdrawal Processed',
          message: `$${normalizedAmount.toFixed(2)} was withdrawn from ${updatedAccount.accountName} to ${destination}. Ref: ${txId}.`,
          severity: 'info',
          relatedTransactionId: txId,
        },
      ],
      session ? { session } : undefined
    );

    await createLowBalanceAlertIfNeeded(user, updatedAccount, session);

    return { transaction: tx, account: updatedAccount, duplicate: false };
  });
}

const BILL_CATEGORY_LABELS = {
  electricity: 'Electricity',
  water: 'Water',
  mobile: 'Mobile',
  internet: 'Internet',
  shopping: 'Shopping',
  education: 'Education',
  rent: 'Rent',
};

/**
 * Simulated Bill / Merchant Payment
 */
export async function executeBillPayment({
  user,
  accountId,
  category,
  providerName,
  consumerNumber,
  amount,
  description = '',
  cardId = null,
  idempotencyKey = '',
}) {
  const normalizedAmount = roundMoney(amount);
  if (!Number.isFinite(normalizedAmount) || normalizedAmount < 0.5) {
    throw new AppError('Payment amount must be at least $0.50.', 400, 'INVALID_AMOUNT');
  }
  if (!BILL_CATEGORY_LABELS[category]) {
    throw new AppError('Invalid bill payment category.', 400, 'INVALID_CATEGORY');
  }

  if (idempotencyKey) {
    const existing = await Transaction.findOne({ idempotencyKey });
    if (existing) {
      const existingPay = await Payment.findOne({ transactionRef: existing._id });
      return { transaction: existing, payment: existingPay, duplicate: true };
    }
  }

  let linkedCard = null;
  if (cardId) {
    linkedCard = await Card.findOne({ _id: cardId, userId: user._id });
    if (!linkedCard) throw new AppError('Selected card not found.', 404, 'CARD_NOT_FOUND');
    if (linkedCard.status !== 'active') {
      throw new AppError(`Card is currently ${linkedCard.status}. Unfreeze it to pay.`, 400, 'CARD_FROZEN');
    }
    if (normalizedAmount > linkedCard.spendingLimit) {
      throw new AppError(
        `Amount exceeds card spending limit of $${linkedCard.spendingLimit.toFixed(2)}.`,
        400,
        'CARD_LIMIT_EXCEEDED'
      );
    }
  }

  const accCheck = accountId
    ? await Account.findOne({ _id: accountId, userId: user._id })
    : linkedCard
      ? await Account.findOne({ _id: linkedCard.accountId, userId: user._id })
      : await Account.findOne({ userId: user._id, isPrimary: true });

  if (!accCheck) throw new AppError('Source account not found.', 404, 'ACCOUNT_NOT_FOUND');
  if (accCheck.status !== 'active') {
    throw new AppError(`Account is ${accCheck.status}.`, 400, 'ACCOUNT_INACTIVE');
  }
  if (accCheck.availableBalance < normalizedAmount) {
    await recordFailedTransaction({
      type: linkedCard ? 'card_payment' : 'bill_payment',
      category: BILL_CATEGORY_LABELS[category],
      amount: normalizedAmount,
      senderUserId: user._id,
      senderAccountId: accCheck._id,
      senderAccountCode: accCheck.accountId,
      senderName: user.name,
      receiverName: providerName,
      description: `${BILL_CATEGORY_LABELS[category]} bill - ${providerName}`,
      metadata: { failureReason: 'Insufficient balance' },
    });
    throw new AppError(
      `Insufficient available balance ($${accCheck.availableBalance.toFixed(2)}).`,
      400,
      'INSUFFICIENT_BALANCE'
    );
  }

  return runWithTransaction(async (session) => {
    const opts = session ? { session, new: true } : { new: true };
    const updatedAccount = await Account.findOneAndUpdate(
      {
        _id: accCheck._id,
        userId: user._id,
        status: 'active',
        availableBalance: { $gte: normalizedAmount },
      },
      { $inc: { balance: -normalizedAmount, availableBalance: -normalizedAmount } },
      opts
    );
    if (!updatedAccount) {
      throw new AppError('Insufficient balance.', 400, 'INSUFFICIENT_BALANCE');
    }
    updatedAccount.balance = roundMoney(updatedAccount.balance);
    updatedAccount.availableBalance = roundMoney(updatedAccount.availableBalance);
    await updatedAccount.save(session ? { session } : undefined);

    const txId = generateTransactionId('PAYTX');
    const payId = generatePaymentId();
    const rcpt = generateReceiptNumber();
    const catLabel = BILL_CATEGORY_LABELS[category];

    const [tx] = await Transaction.create(
      [
        {
          transactionId: txId,
          idempotencyKey: idempotencyKey || undefined,
          type: linkedCard ? 'card_payment' : 'bill_payment',
          category: catLabel,
          status: 'success',
          amount: normalizedAmount,
          fee: 0,
          currency: updatedAccount.currency,
          senderUserId: user._id,
          senderAccountId: updatedAccount._id,
          senderAccountCode: updatedAccount.accountId,
          senderName: user.name,
          receiverName: providerName,
          receiverAccountCode: consumerNumber,
          cardId: linkedCard ? linkedCard._id : null,
          description: description.trim() || `${catLabel} payment to ${providerName} (${consumerNumber})`,
          referenceCode: rcpt,
          balanceAfterSender: updatedAccount.balance,
          isSimulated: true,
          metadata: { billCategory: category, providerName, consumerNumber },
        },
      ],
      session ? { session } : undefined
    );

    const [payment] = await Payment.create(
      [
        {
          paymentId: payId,
          userId: user._id,
          accountId: updatedAccount._id,
          transactionRef: tx._id,
          transactionId: txId,
          category,
          providerName,
          consumerNumber,
          amount: normalizedAmount,
          fee: 0,
          status: 'success',
          receiptNumber: rcpt,
          description: description.trim() || `${catLabel} payment`,
          paidAt: new Date(),
          isSimulated: true,
        },
      ],
      session ? { session } : undefined
    );

    await Notification.create(
      [
        {
          userId: user._id,
          type: 'payment_success',
          title: `${catLabel} Payment Confirmed`,
          message: `Paid $${normalizedAmount.toFixed(2)} to ${providerName} (Acct: ${consumerNumber}). Receipt: ${rcpt}.`,
          severity: 'success',
          relatedTransactionId: txId,
        },
      ],
      session ? { session } : undefined
    );

    await createLowBalanceAlertIfNeeded(user, updatedAccount, session);

    return { transaction: tx, payment, account: updatedAccount, duplicate: false };
  });
}
