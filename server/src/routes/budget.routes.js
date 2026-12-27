import { Router } from 'express';
import { z } from 'zod';
import { Budget } from '../models/budget.model.js';
import { Transaction } from '../models/transaction.model.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { AppError, asyncHandler } from '../middleware/error.middleware.js';
import { roundMoney } from '../utils/helpers.js';

const router = Router();
router.use(requireAuth);

// GET /api/budgets — returns budgets enriched with live current-month spending
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const [budgets, txs] = await Promise.all([
      Budget.find({ userId }).sort({ createdAt: 1 }),
      Transaction.find({
        senderUserId: userId,
        status: 'success',
        createdAt: { $gte: monthStart },
      }),
    ]);

    const spentByCategory = {};
    for (const tx of txs) {
      if (tx.receiverUserId && tx.receiverUserId.equals(userId)) continue;
      const cat = tx.category || 'Other';
      spentByCategory[cat] = roundMoney((spentByCategory[cat] || 0) + tx.amount);
    }

    const enriched = budgets.map((b) => {
      const spent = spentByCategory[b.category] || 0;
      const remaining = roundMoney(Math.max(0, b.monthlyLimit - spent));
      const pct = b.monthlyLimit > 0 ? roundMoney((spent / b.monthlyLimit) * 100) : 0;
      return {
        ...b.toObject(),
        spent,
        remaining,
        utilization: pct,
        status: pct >= 100 ? 'exceeded' : pct >= b.alertThreshold ? 'warning' : 'healthy',
      };
    });

    const totalLimit = roundMoney(enriched.reduce((s, b) => s + b.monthlyLimit, 0));
    const totalSpent = roundMoney(enriched.reduce((s, b) => s + b.spent, 0));

    res.json({
      budgets: enriched,
      summary: { totalLimit, totalSpent, remaining: roundMoney(Math.max(0, totalLimit - totalSpent)) },
    });
  })
);

const budgetSchema = z.object({
  category: z.string().trim().min(2).max(40),
  monthlyLimit: z.coerce.number().min(10).max(100000),
  alertThreshold: z.coerce.number().min(10).max(100).default(80),
  color: z.string().trim().default('#2563EB'),
});

// POST /api/budgets
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const data = budgetSchema.parse(req.body);
    const budget = await Budget.findOneAndUpdate(
      { userId: req.user._id, category: data.category, month: 'recurring' },
      { ...data, userId: req.user._id, month: 'recurring' },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    res.status(201).json({ message: 'Budget saved.', budget });
  })
);

// DELETE /api/budgets/:id
router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const deleted = await Budget.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!deleted) throw new AppError('Budget not found.', 404);
    res.json({ message: 'Budget deleted.' });
  })
);

export default router;
