import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.middleware.js';
import { asyncHandler } from '../middleware/error.middleware.js';
import { executeDeposit, executeWithdrawal } from '../services/banking.service.js';

const router = Router();
router.use(requireAuth);

const depositSchema = z.object({
  accountId: z.string().optional(),
  amount: z.coerce.number().min(1, 'Minimum deposit is $1.00.').max(50000, 'Max simulated deposit is $50,000.'),
  method: z.string().trim().min(2).max(80).default('Simulated Debit Card'),
  description: z.string().trim().max(200).optional().default(''),
  idempotencyKey: z.string().trim().max(120).optional().default(''),
});

const withdrawSchema = z.object({
  accountId: z.string().optional(),
  amount: z.coerce.number().min(1, 'Minimum withdrawal is $1.00.').max(50000, 'Max simulated withdrawal is $50,000.'),
  destination: z.string().trim().min(2).max(120).default('Linked External Bank (•••• 4821)'),
  description: z.string().trim().max(200).optional().default(''),
  idempotencyKey: z.string().trim().max(120).optional().default(''),
});

// POST /api/wallet/deposit
router.post(
  '/deposit',
  asyncHandler(async (req, res) => {
    const data = depositSchema.parse(req.body);
    const result = await executeDeposit({ user: req.user, ...data });
    res.status(result.duplicate ? 200 : 201).json({
      message: result.duplicate
        ? 'Duplicate deposit prevented.'
        : `$${Number(data.amount).toFixed(2)} added successfully (Simulated)!`,
      duplicate: result.duplicate,
      transaction: result.transaction,
      account: result.account,
    });
  })
);

// POST /api/wallet/withdraw
router.post(
  '/withdraw',
  asyncHandler(async (req, res) => {
    const data = withdrawSchema.parse(req.body);
    const result = await executeWithdrawal({ user: req.user, ...data });
    res.status(result.duplicate ? 200 : 201).json({
      message: result.duplicate
        ? 'Duplicate withdrawal prevented.'
        : `$${Number(data.amount).toFixed(2)} withdrawn successfully (Simulated)!`,
      duplicate: result.duplicate,
      transaction: result.transaction,
      account: result.account,
    });
  })
);

export default router;
