import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.middleware.js';
import { asyncHandler, AppError } from '../middleware/error.middleware.js';
import { executeTransfer, resolveRecipientAccount } from '../services/banking.service.js';
import { Account } from '../models/account.model.js';
import { User } from '../models/user.model.js';

const router = Router();
router.use(requireAuth);

const transferSchema = z.object({
  sourceAccountId: z.string().min(1, 'Source account is required.'),
  recipientAccountMongoId: z.string().optional(),
  recipientQuery: z.string().optional(),
  amount: z.coerce.number().positive('Transfer amount must be greater than zero.'),
  description: z.string().trim().max(200).optional().default(''),
  category: z.string().trim().max(40).optional().default('Transfer'),
  idempotencyKey: z.string().trim().max(120).optional().default(''),
});

// POST /api/transfers/preview — Validate transfer before final confirmation
router.post(
  '/preview',
  asyncHandler(async (req, res) => {
    const data = transferSchema.parse(req.body);
    const sourceAccount = await Account.findOne({ _id: data.sourceAccountId, userId: req.user._id });
    if (!sourceAccount) throw new AppError('Source account not found.', 404);

    const recipientAccount = await resolveRecipientAccount(
      data.recipientAccountMongoId
        ? { accountMongoId: data.recipientAccountMongoId }
        : data.recipientQuery
    );
    if (!recipientAccount) throw new AppError('Recipient not found.', 404);
    if (recipientAccount._id.equals(sourceAccount._id)) {
      throw new AppError('Cannot transfer to the same account.', 400);
    }

    const recipientUser = await User.findById(recipientAccount.userId).select('name email avatarColor');
    if (sourceAccount.availableBalance < data.amount) {
      throw new AppError(
        `Insufficient available balance ($${sourceAccount.availableBalance.toFixed(2)}).`,
        400,
        'INSUFFICIENT_BALANCE'
      );
    }

    res.json({
      valid: true,
      preview: {
        sourceAccount: {
          id: sourceAccount._id,
          accountId: sourceAccount.accountId,
          accountName: sourceAccount.accountName,
          currentBalance: sourceAccount.availableBalance,
          balanceAfter: Math.round((sourceAccount.availableBalance - data.amount) * 100) / 100,
        },
        recipient: {
          accountMongoId: recipientAccount._id,
          accountId: recipientAccount.accountId,
          accountName: recipientAccount.accountName,
          ownerName: recipientUser?.name || 'Finova User',
          ownerEmail: recipientUser?.email || '',
          avatarColor: recipientUser?.avatarColor || '#2563EB',
        },
        amount: Math.round(data.amount * 100) / 100,
        fee: 0,
        totalDebit: Math.round(data.amount * 100) / 100,
        description: data.description || `Transfer to ${recipientUser?.name}`,
        estimatedArrival: 'Instant (Simulated)',
      },
    });
  })
);

// POST /api/transfers — Execute atomic money transfer
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const data = transferSchema.parse(req.body);
    const result = await executeTransfer({
      senderUser: req.user,
      sourceAccountId: data.sourceAccountId,
      recipientQuery: data.recipientAccountMongoId
        ? { accountMongoId: data.recipientAccountMongoId }
        : data.recipientQuery,
      amount: data.amount,
      description: data.description,
      category: data.category,
      idempotencyKey: data.idempotencyKey,
    });

    res.status(result.duplicate ? 200 : 201).json({
      message: result.duplicate
        ? 'Duplicate transfer prevented — returning original receipt.'
        : 'Transfer completed successfully!',
      duplicate: result.duplicate,
      transaction: result.transaction,
      senderAccount: result.senderAccount,
      receiverAccount: result.receiverAccount,
    });
  })
);

export default router;
