import { User } from '../models/user.model.js';
import { Account } from '../models/account.model.js';
import { Transaction } from '../models/transaction.model.js';
import { Payment } from '../models/payment.model.js';
import { Notification } from '../models/notification.model.js';
import { Budget } from '../models/budget.model.js';
import { Card } from '../models/card.model.js';
import {
  generateTransactionId,
  generatePaymentId,
  generateReceiptNumber,
  generateFictionalCardNumber,
  generateFictionalCvv,
} from '../utils/helpers.js';

function daysAgo(n, hoursOffset = 0) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(Math.max(1, Math.min(22, 10 + hoursOffset)), Math.floor(Math.random() * 50), 0, 0);
  return d;
}

export async function seedDatabaseIfEmpty() {
  const userCount = await User.countDocuments();
  if (userCount > 0) {
    console.log(`[SEED] Database already has ${userCount} users. Skipping auto-seed.`);
    return;
  }

  console.log('[SEED] Populating Finova simulated banking database...');
  const demoPass = await User.hashPassword('Demo@1234');
  const adminPass = await User.hashPassword('Admin@1234');

  const [alex, maya, liam, priya, admin] = await User.create([
    {
      name: 'Alex Morgan',
      email: 'alex@finova.demo',
      passwordHash: demoPass,
      role: 'user',
      status: 'active',
      phone: '+1 (415) 555-0192',
      address: '420 Market Street, Suite 900',
      city: 'San Francisco',
      country: 'United States',
      bio: 'Product designer managing personal savings & household bills.',
      avatarColor: '#2563EB',
      isEmailVerified: true,
      lowBalanceThreshold: 500,
    },
    {
      name: 'Maya Patel',
      email: 'maya@finova.demo',
      passwordHash: demoPass,
      role: 'user',
      status: 'active',
      phone: '+1 (212) 555-0148',
      address: '75 Hudson Street',
      city: 'New York',
      country: 'United States',
      bio: 'Software engineer & freelance consultant.',
      avatarColor: '#0D9488',
      isEmailVerified: true,
      lowBalanceThreshold: 600,
    },
    {
      name: 'Liam Chen',
      email: 'liam@finova.demo',
      passwordHash: demoPass,
      role: 'user',
      status: 'active',
      phone: '+1 (312) 555-0167',
      address: '233 S Wacker Drive',
      city: 'Chicago',
      country: 'United States',
      bio: 'Small business founder & angel advisor.',
      avatarColor: '#4F46E5',
      isEmailVerified: true,
      lowBalanceThreshold: 1000,
    },
    {
      name: 'Priya Sharma',
      email: 'priya@finova.demo',
      passwordHash: demoPass,
      role: 'user',
      status: 'active',
      phone: '+1 (512) 555-0115',
      address: '100 Congress Ave',
      city: 'Austin',
      country: 'United States',
      bio: 'Marketing lead & traveler.',
      avatarColor: '#7C3AED',
      isEmailVerified: true,
      lowBalanceThreshold: 400,
    },
    {
      name: 'Finova Admin',
      email: 'admin@finova.demo',
      passwordHash: adminPass,
      role: 'admin',
      status: 'active',
      phone: '+1 (800) 555-0199',
      address: '1 Finova Plaza',
      city: 'San Francisco',
      country: 'United States',
      bio: 'Platform Risk & Operations Administrator.',
      avatarColor: '#0F1E3A',
      isEmailVerified: true,
      lowBalanceThreshold: 500,
    },
  ]);

  // Create accounts
  const accounts = await Account.create([
    {
      userId: alex._id,
      accountId: 'FIN100001',
      accountNumber: 'FNV-4102-8834-1129',
      accountName: 'Primary Checking',
      accountType: 'checking',
      balance: 14850.75,
      availableBalance: 14850.75,
      dailyTransferLimit: 25000,
      interestRate: 0.45,
      isPrimary: true,
    },
    {
      userId: alex._id,
      accountId: 'FIN100002',
      accountNumber: 'FNV-4102-9910-5482',
      accountName: 'High-Yield Savings',
      accountType: 'savings',
      balance: 28400.0,
      availableBalance: 28400.0,
      dailyTransferLimit: 15000,
      interestRate: 4.25,
      isPrimary: false,
    },
    {
      userId: maya._id,
      accountId: 'FIN200001',
      accountNumber: 'FNV-5209-4418-7731',
      accountName: 'Everyday Checking',
      accountType: 'checking',
      balance: 9620.4,
      availableBalance: 9620.4,
      dailyTransferLimit: 20000,
      interestRate: 0.45,
      isPrimary: true,
    },
    {
      userId: liam._id,
      accountId: 'FIN300001',
      accountNumber: 'FNV-6315-2280-9045',
      accountName: 'Business Checking',
      accountType: 'business',
      balance: 42380.25,
      availableBalance: 42380.25,
      dailyTransferLimit: 50000,
      interestRate: 0.85,
      isPrimary: true,
    },
    {
      userId: priya._id,
      accountId: 'FIN400001',
      accountNumber: 'FNV-7418-6602-3194',
      accountName: 'Personal Checking',
      accountType: 'checking',
      balance: 5410.5,
      availableBalance: 5410.5,
      dailyTransferLimit: 15000,
      interestRate: 0.45,
      isPrimary: true,
    },
    {
      userId: admin._id,
      accountId: 'FIN900001',
      accountNumber: 'FNV-9999-1000-0001',
      accountName: 'Treasury Ops',
      accountType: 'business',
      balance: 250000.0,
      availableBalance: 250000.0,
      dailyTransferLimit: 100000,
      interestRate: 1.5,
      isPrimary: true,
    },
  ]);

  const accByCode = Object.fromEntries(accounts.map((a) => [a.accountId, a]));

  alex.primaryAccountId = accByCode.FIN100001._id;
  maya.primaryAccountId = accByCode.FIN200001._id;
  liam.primaryAccountId = accByCode.FIN300001._id;
  priya.primaryAccountId = accByCode.FIN400001._id;
  admin.primaryAccountId = accByCode.FIN900001._id;
  await Promise.all([alex.save(), maya.save(), liam.save(), priya.save(), admin.save()]);

  // Virtual debit cards (fictional numbers only)
  const c1 = generateFictionalCardNumber('Visa');
  const c2 = generateFictionalCardNumber('Mastercard');
  const c3 = generateFictionalCardNumber('Visa');
  const c4 = generateFictionalCardNumber('Mastercard');

  const [alexCard1, alexCard2] = await Card.create([
    {
      userId: alex._id,
      accountId: accByCode.FIN100001._id,
      label: 'Everyday Virtual Visa',
      cardHolderName: 'ALEX MORGAN',
      cardNumberMasked: c1.masked,
      cardNumberSimulated: c1.formatted,
      last4: c1.last4,
      brand: 'Visa',
      expiryMonth: '08',
      expiryYear: '2029',
      cvvSimulated: generateFictionalCvv(),
      status: 'active',
      theme: 'navy',
      spendingLimit: 5000,
      controls: { onlinePayments: true, internationalPayments: true, contactless: true },
    },
    {
      userId: alex._id,
      accountId: accByCode.FIN100002._id,
      label: 'Travel Reserve Card',
      cardHolderName: 'ALEX MORGAN',
      cardNumberMasked: c2.masked,
      cardNumberSimulated: c2.formatted,
      last4: c2.last4,
      brand: 'Mastercard',
      expiryMonth: '11',
      expiryYear: '2030',
      cvvSimulated: generateFictionalCvv(),
      status: 'active',
      theme: 'royal',
      spendingLimit: 8000,
      controls: { onlinePayments: true, internationalPayments: false, contactless: true },
    },
    {
      userId: maya._id,
      accountId: accByCode.FIN200001._id,
      label: 'Maya Digital Visa',
      cardHolderName: 'MAYA PATEL',
      cardNumberMasked: c3.masked,
      cardNumberSimulated: c3.formatted,
      last4: c3.last4,
      brand: 'Visa',
      expiryMonth: '04',
      expiryYear: '2029',
      cvvSimulated: generateFictionalCvv(),
      status: 'active',
      theme: 'emerald',
      spendingLimit: 4000,
    },
    {
      userId: liam._id,
      accountId: accByCode.FIN300001._id,
      label: 'Business Expense Card',
      cardHolderName: 'LIAM CHEN',
      cardNumberMasked: c4.masked,
      cardNumberSimulated: c4.formatted,
      last4: c4.last4,
      brand: 'Mastercard',
      expiryMonth: '09',
      expiryYear: '2030',
      cvvSimulated: generateFictionalCvv(),
      status: 'active',
      theme: 'midnight',
      spendingLimit: 15000,
    },
  ]);

  // Seed rich transaction history spanning ~150 days for compelling charts
  const txRecords = [
    // Current month income & expenses for Alex
    {
      type: 'deposit', category: 'Salary', status: 'success', amount: 6850,
      senderName: 'Horizon Labs Payroll', senderAccountCode: 'EXT-PAYROLL',
      receiverUserId: alex._id, receiverAccountId: accByCode.FIN100001._id, receiverAccountCode: 'FIN100001', receiverName: alex.name,
      description: 'Monthly salary direct deposit', gatewayMethod: 'Direct Deposit (Simulated)', createdAt: daysAgo(2, -1),
    },
    {
      type: 'bill_payment', category: 'Rent', status: 'success', amount: 1850,
      senderUserId: alex._id, senderAccountId: accByCode.FIN100001._id, senderAccountCode: 'FIN100001', senderName: alex.name,
      receiverName: 'Bayview Residences', receiverAccountCode: 'RENT-4402',
      description: 'Monthly apartment rent payment', createdAt: daysAgo(3, 2),
    },
    {
      type: 'bill_payment', category: 'Electricity', status: 'success', amount: 142.6,
      senderUserId: alex._id, senderAccountId: accByCode.FIN100001._id, senderAccountCode: 'FIN100001', senderName: alex.name,
      receiverName: 'Pacific Grid Power', receiverAccountCode: 'ELC-991042',
      description: 'Electricity utility bill', createdAt: daysAgo(5, 1),
    },
    {
      type: 'bill_payment', category: 'Internet', status: 'success', amount: 79.99,
      senderUserId: alex._id, senderAccountId: accByCode.FIN100001._id, senderAccountCode: 'FIN100001', senderName: alex.name,
      receiverName: 'FiberWave Broadband', receiverAccountCode: 'NET-221908',
      description: 'Gigabit home internet plan', createdAt: daysAgo(6, 0),
    },
    {
      type: 'transfer', category: 'Transfer', status: 'success', amount: 420,
      senderUserId: alex._id, senderAccountId: accByCode.FIN100001._id, senderAccountCode: 'FIN100001', senderName: alex.name,
      receiverUserId: maya._id, receiverAccountId: accByCode.FIN200001._id, receiverAccountCode: 'FIN200001', receiverName: maya.name,
      description: 'Shared weekend trip expenses', createdAt: daysAgo(7, 4),
    },
    {
      type: 'card_payment', category: 'Shopping', status: 'success', amount: 348.9, cardId: alexCard1._id,
      senderUserId: alex._id, senderAccountId: accByCode.FIN100001._id, senderAccountCode: 'FIN100001', senderName: alex.name,
      receiverName: 'Nordic Home & Gear', receiverAccountCode: 'SHOP-8821',
      description: 'Online desk accessories order', createdAt: daysAgo(8, 3),
    },
    {
      type: 'card_payment', category: 'Dining', status: 'success', amount: 86.4, cardId: alexCard1._id,
      senderUserId: alex._id, senderAccountId: accByCode.FIN100001._id, senderAccountCode: 'FIN100001', senderName: alex.name,
      receiverName: 'Harbor Bistro', receiverAccountCode: 'POS-4410',
      description: 'Team dinner', createdAt: daysAgo(9, 8),
    },
    {
      type: 'transfer', category: 'Transfer', status: 'success', amount: 1200,
      senderUserId: liam._id, senderAccountId: accByCode.FIN300001._id, senderAccountCode: 'FIN300001', senderName: liam.name,
      receiverUserId: alex._id, receiverAccountId: accByCode.FIN100001._id, receiverAccountCode: 'FIN100001', receiverName: alex.name,
      description: 'UI Design sprint invoice #204', createdAt: daysAgo(10, 1),
    },
    {
      type: 'bill_payment', category: 'Mobile', status: 'success', amount: 55.0,
      senderUserId: alex._id, senderAccountId: accByCode.FIN100001._id, senderAccountCode: 'FIN100001', senderName: alex.name,
      receiverName: 'ClearSignal Mobile', receiverAccountCode: 'MOB-4155550192',
      description: 'Unlimited 5G mobile plan', createdAt: daysAgo(11, -2),
    },
    {
      type: 'bill_payment', category: 'Water', status: 'success', amount: 48.25,
      senderUserId: alex._id, senderAccountId: accByCode.FIN100001._id, senderAccountCode: 'FIN100001', senderName: alex.name,
      receiverName: 'Metro Water Works', receiverAccountCode: 'WTR-330189',
      description: 'Monthly water utility bill', createdAt: daysAgo(12, 2),
    },
    {
      type: 'card_payment', category: 'Entertainment', status: 'success', amount: 289.0, cardId: alexCard2._id,
      senderUserId: alex._id, senderAccountId: accByCode.FIN100002._id, senderAccountCode: 'FIN100002', senderName: alex.name,
      receiverName: 'City Concert Hall', receiverAccountCode: 'EVT-9012',
      description: 'Two VIP concert tickets', createdAt: daysAgo(14, 5),
    },
    {
      type: 'transfer', category: 'Transfer', status: 'failed', amount: 19500,
      senderUserId: alex._id, senderAccountId: accByCode.FIN100001._id, senderAccountCode: 'FIN100001', senderName: alex.name,
      receiverUserId: liam._id, receiverAccountId: accByCode.FIN300001._id, receiverAccountCode: 'FIN300001', receiverName: liam.name,
      description: 'Equipment deposit attempt', flagged: true, flagReason: 'High-value failed attempt ($19,500.00)',
      metadata: { failureReason: 'Insufficient balance' }, createdAt: daysAgo(15, 3),
    },
    // Month -1
    {
      type: 'deposit', category: 'Salary', status: 'success', amount: 6850,
      senderName: 'Horizon Labs Payroll', senderAccountCode: 'EXT-PAYROLL',
      receiverUserId: alex._id, receiverAccountId: accByCode.FIN100001._id, receiverAccountCode: 'FIN100001', receiverName: alex.name,
      description: 'Monthly salary direct deposit', gatewayMethod: 'Direct Deposit (Simulated)', createdAt: daysAgo(32, -1),
    },
    {
      type: 'bill_payment', category: 'Rent', status: 'success', amount: 1850,
      senderUserId: alex._id, senderAccountId: accByCode.FIN100001._id, senderAccountCode: 'FIN100001', senderName: alex.name,
      receiverName: 'Bayview Residences', receiverAccountCode: 'RENT-4402',
      description: 'Monthly apartment rent', createdAt: daysAgo(33, 0),
    },
    {
      type: 'bill_payment', category: 'Education', status: 'success', amount: 490,
      senderUserId: alex._id, senderAccountId: accByCode.FIN100001._id, senderAccountCode: 'FIN100001', senderName: alex.name,
      receiverName: 'CloudScale Academy', receiverAccountCode: 'EDU-55012',
      description: 'Full-stack architecture course', createdAt: daysAgo(37, 2),
    },
    {
      type: 'card_payment', category: 'Shopping', status: 'success', amount: 610, cardId: alexCard1._id,
      senderUserId: alex._id, senderAccountId: accByCode.FIN100001._id, senderAccountCode: 'FIN100001', senderName: alex.name,
      receiverName: 'TechNova Store', receiverAccountCode: 'SHOP-1198',
      description: 'Monitor & dock upgrade', createdAt: daysAgo(40, 4),
    },
    {
      type: 'transfer', category: 'Transfer', status: 'success', amount: 300,
      senderUserId: priya._id, senderAccountId: accByCode.FIN400001._id, senderAccountCode: 'FIN400001', senderName: priya.name,
      receiverUserId: alex._id, receiverAccountId: accByCode.FIN100001._id, receiverAccountCode: 'FIN100001', receiverName: alex.name,
      description: 'Reimbursement for dinner', createdAt: daysAgo(42, 1),
    },
    // Month -2
    {
      type: 'deposit', category: 'Salary', status: 'success', amount: 6500,
      senderName: 'Horizon Labs Payroll', senderAccountCode: 'EXT-PAYROLL',
      receiverUserId: alex._id, receiverAccountId: accByCode.FIN100001._id, receiverAccountCode: 'FIN100001', receiverName: alex.name,
      description: 'Monthly salary direct deposit', createdAt: daysAgo(62, -1),
    },
    {
      type: 'bill_payment', category: 'Rent', status: 'success', amount: 1850,
      senderUserId: alex._id, senderAccountId: accByCode.FIN100001._id, senderAccountCode: 'FIN100001', senderName: alex.name,
      receiverName: 'Bayview Residences', receiverAccountCode: 'RENT-4402',
      description: 'Monthly apartment rent', createdAt: daysAgo(63, 1),
    },
    {
      type: 'card_payment', category: 'Groceries', status: 'success', amount: 520.4, cardId: alexCard1._id,
      senderUserId: alex._id, senderAccountId: accByCode.FIN100001._id, senderAccountCode: 'FIN100001', senderName: alex.name,
      receiverName: 'FreshMarket Co.', receiverAccountCode: 'POS-9902',
      description: 'Monthly groceries', createdAt: daysAgo(66, 2),
    },
    // Month -3
    {
      type: 'deposit', category: 'Salary', status: 'success', amount: 6500,
      senderName: 'Horizon Labs Payroll', senderAccountCode: 'EXT-PAYROLL',
      receiverUserId: alex._id, receiverAccountId: accByCode.FIN100001._id, receiverAccountCode: 'FIN100001', receiverName: alex.name,
      description: 'Monthly salary direct deposit', createdAt: daysAgo(92, -1),
    },
    {
      type: 'bill_payment', category: 'Rent', status: 'success', amount: 1850,
      senderUserId: alex._id, senderAccountId: accByCode.FIN100001._id, senderAccountCode: 'FIN100001', senderName: alex.name,
      receiverName: 'Bayview Residences', receiverAccountCode: 'RENT-4402',
      description: 'Monthly apartment rent', createdAt: daysAgo(94, 0),
    },
    {
      type: 'withdrawal', category: 'Withdrawal', status: 'success', amount: 750,
      senderUserId: alex._id, senderAccountId: accByCode.FIN100001._id, senderAccountCode: 'FIN100001', senderName: alex.name,
      receiverName: 'Linked Chase Checking (•••• 4821)', receiverAccountCode: 'EXT-BANK',
      description: 'External savings sweep', createdAt: daysAgo(98, 2),
    },
    // Month -4
    {
      type: 'deposit', category: 'Salary', status: 'success', amount: 6200,
      senderName: 'Horizon Labs Payroll', senderAccountCode: 'EXT-PAYROLL',
      receiverUserId: alex._id, receiverAccountId: accByCode.FIN100001._id, receiverAccountCode: 'FIN100001', receiverName: alex.name,
      description: 'Monthly salary direct deposit', createdAt: daysAgo(122, -1),
    },
    {
      type: 'bill_payment', category: 'Rent', status: 'success', amount: 1850,
      senderUserId: alex._id, senderAccountId: accByCode.FIN100001._id, senderAccountCode: 'FIN100001', senderName: alex.name,
      receiverName: 'Bayview Residences', receiverAccountCode: 'RENT-4402',
      description: 'Monthly apartment rent', createdAt: daysAgo(124, 1),
    },
    // Activity for other users (so Admin dashboard looks rich immediately)
    {
      type: 'transfer', category: 'Transfer', status: 'success', amount: 5800,
      senderUserId: liam._id, senderAccountId: accByCode.FIN300001._id, senderAccountCode: 'FIN300001', senderName: liam.name,
      receiverUserId: maya._id, receiverAccountId: accByCode.FIN200001._id, receiverAccountCode: 'FIN200001', receiverName: maya.name,
      description: 'Q4 engineering retainer', flagged: true, flagReason: 'High-value transaction ($5,800.00)',
      createdAt: daysAgo(1, 2),
    },
    {
      type: 'transfer', category: 'Transfer', status: 'success', amount: 650,
      senderUserId: maya._id, senderAccountId: accByCode.FIN200001._id, senderAccountCode: 'FIN200001', senderName: maya.name,
      receiverUserId: priya._id, receiverAccountId: accByCode.FIN400001._id, receiverAccountCode: 'FIN400001', receiverName: priya.name,
      description: 'Campaign creative consulting', createdAt: daysAgo(4, 3),
    },
    {
      type: 'deposit', category: 'Deposit', status: 'success', amount: 12000,
      senderName: 'Client Wire Settlement', senderAccountCode: 'EXT-WIRE',
      receiverUserId: liam._id, receiverAccountId: accByCode.FIN300001._id, receiverAccountCode: 'FIN300001', receiverName: liam.name,
      description: 'Business settlement wire', flagged: true, flagReason: 'Large simulated deposit ($12,000.00)',
      createdAt: daysAgo(6, -1),
    },
    {
      type: 'bill_payment', category: 'Electricity', status: 'pending', amount: 118.4,
      senderUserId: priya._id, senderAccountId: accByCode.FIN400001._id, senderAccountCode: 'FIN400001', senderName: priya.name,
      receiverName: 'Austin Energy', receiverAccountCode: 'ELC-77820',
      description: 'Monthly power bill', createdAt: daysAgo(2, 4),
    },
  ];

  const createdTxs = await Transaction.create(
    txRecords.map((r) => ({
      transactionId: generateTransactionId(
        r.type === 'deposit' ? 'DEP' : r.type === 'withdrawal' ? 'WDR' : r.type === 'bill_payment' ? 'PAYTX' : 'TXN'
      ),
      referenceCode: generateReceiptNumber(),
      currency: 'USD',
      isSimulated: true,
      ...r,
    }))
  );

  // Seed Payments collection from recent bill_payment transactions for Alex
  const billTxs = createdTxs.filter(
    (t) => t.type === 'bill_payment' && t.senderUserId && t.senderUserId.equals(alex._id)
  );
  const categoryMap = {
    Rent: 'rent',
    Electricity: 'electricity',
    Internet: 'internet',
    Mobile: 'mobile',
    Water: 'water',
    Education: 'education',
    Shopping: 'shopping',
  };
  await Payment.create(
    billTxs.map((t) => ({
      paymentId: generatePaymentId(),
      userId: alex._id,
      accountId: t.senderAccountId,
      transactionRef: t._id,
      transactionId: t.transactionId,
      category: categoryMap[t.category] || 'shopping',
      providerName: t.receiverName,
      consumerNumber: t.receiverAccountCode,
      amount: t.amount,
      fee: 0,
      status: t.status,
      receiptNumber: t.referenceCode,
      description: t.description,
      paidAt: t.createdAt,
      isSimulated: true,
    }))
  );

  // Seed Budgets for Alex
  await Budget.create([
    { userId: alex._id, category: 'Rent', monthlyLimit: 1900, month: 'recurring', alertThreshold: 95, color: '#0F1E3A' },
    { userId: alex._id, category: 'Shopping', monthlyLimit: 500, month: 'recurring', alertThreshold: 80, color: '#2563EB' },
    { userId: alex._id, category: 'Dining', monthlyLimit: 300, month: 'recurring', alertThreshold: 80, color: '#0D9488' },
    { userId: alex._id, category: 'Entertainment', monthlyLimit: 250, month: 'recurring', alertThreshold: 80, color: '#7C3AED' },
    { userId: alex._id, category: 'Electricity', monthlyLimit: 200, month: 'recurring', alertThreshold: 85, color: '#D97706' },
    { userId: alex._id, category: 'Internet', monthlyLimit: 100, month: 'recurring', alertThreshold: 90, color: '#0284C7' },
  ]);

  // Seed Notifications for Alex
  await Notification.create([
    {
      userId: alex._id,
      type: 'transfer_received',
      title: 'Money Received',
      message: 'You received $1,200.00 from Liam Chen (FIN300001) — UI Design sprint invoice #204.',
      severity: 'success',
      isRead: false,
      createdAt: daysAgo(10, 1),
    },
    {
      userId: alex._id,
      type: 'deposit',
      title: 'Salary Direct Deposit Received',
      message: '$6,850.00 has been credited to Primary Checking (FIN100001).',
      severity: 'success',
      isRead: false,
      createdAt: daysAgo(2, -1),
    },
    {
      userId: alex._id,
      type: 'payment_success',
      title: 'Rent Payment Confirmed',
      message: 'Paid $1,850.00 to Bayview Residences from Primary Checking.',
      severity: 'success',
      isRead: true,
      createdAt: daysAgo(3, 2),
    },
    {
      userId: alex._id,
      type: 'failed_tx',
      title: 'Transfer Failed',
      message: 'Attempted transfer of $19,500.00 to Liam Chen failed due to insufficient available balance.',
      severity: 'error',
      isRead: false,
      createdAt: daysAgo(15, 3),
    },
  ]);

  console.log('[SEED] Completed! Demo accounts ready (alex@finova.demo / Demo@1234, admin@finova.demo / Admin@1234).');
}
