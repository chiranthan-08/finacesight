import { Router } from 'express';
import { z } from 'zod';
import { Payment } from '../models/payment.model.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { asyncHandler } from '../middleware/error.middleware.js';
import { executeBillPayment } from '../services/banking.service.js';

const router = Router();
router.use(requireAuth);

export const BILL_PROVIDERS = [
  { category: 'electricity', label: 'Electricity Bill', providers: ['Pacific Grid Power', 'National Electric Co.', 'BrightWatt Energy'], placeholder: 'Meter / Consumer ID (e.g. ELC-991042)', suggestedAmount: 124.5 },
  { category: 'water', label: 'Water Bill', providers: ['Metro Water Works', 'ClearFlow Utilities', 'City Aqua Service'], placeholder: 'Account ID (e.g. WTR-330189)', suggestedAmount: 48.0 },
  { category: 'mobile', label: 'Mobile Recharge', providers: ['ClearSignal Mobile', 'SkyTel 5G', 'Horizon Wireless'], placeholder: 'Mobile Number (e.g. +14155550192)', suggestedAmount: 45.0 },
  { category: 'internet', label: 'Internet Bill', providers: ['FiberWave Broadband', 'SwiftNet Fiber', 'Orbit Cable'], placeholder: 'Subscriber ID (e.g. NET-221908)', suggestedAmount: 79.99 },
  { category: 'shopping', label: 'Shopping Payment', providers: ['Nordic Home & Gear', 'TechNova Store', 'UrbanStyle Market'], placeholder: 'Order / Invoice # (e.g. ORD-44901)', suggestedAmount: 159.0 },
  { category: 'education', label: 'Education Fees', providers: ['CloudScale Academy', 'State University Tuition', 'GlobalEd Institute'], placeholder: 'Student ID (e.g. EDU-55012)', suggestedAmount: 490.0 },
  { category: 'rent', label: 'Rent Payment', providers: ['Bayview Residences', 'Harborview Apartments', 'Oakwood Properties'], placeholder: 'Unit / Lease # (e.g. RENT-4402)', suggestedAmount: 1850.0 },
];

// GET /api/payments/providers
router.get(
  '/providers',
  asyncHandler(async (_req, res) => {
    res.json({ providers: BILL_PROVIDERS });
  })
);

// GET /api/payments
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const payments = await Payment.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(50);
    res.json({ payments });
  })
);

const paySchema = z.object({
  accountId: z.string().optional(),
  cardId: z.string().optional().nullable(),
  category: z.enum(['electricity', 'water', 'mobile', 'internet', 'shopping', 'education', 'rent']),
  providerName: z.string().trim().min(2).max(100),
  consumerNumber: z.string().trim().min(2).max(60),
  amount: z.coerce.number().min(0.5, 'Amount must be at least $0.50.').max(50000),
  description: z.string().trim().max(200).optional().default(''),
  idempotencyKey: z.string().trim().max(120).optional().default(''),
});

// POST /api/payments
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const data = paySchema.parse(req.body);
    const result = await executeBillPayment({
      user: req.user,
      ...data,
    });
    res.status(result.duplicate ? 200 : 201).json({
      message: result.duplicate
        ? 'Duplicate payment prevented.'
        : 'Bill payment completed successfully!',
      duplicate: result.duplicate,
      payment: result.payment,
      transaction: result.transaction,
      account: result.account,
    });
  })
);

export default router;
