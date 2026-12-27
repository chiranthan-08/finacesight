import { Router } from 'express';
import { Account } from '../models/account.model.js';
import { Transaction } from '../models/transaction.model.js';
import { Card } from '../models/card.model.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { asyncHandler } from '../middleware/error.middleware.js';
import { roundMoney } from '../utils/helpers.js';

const router = Router();
router.use(requireAuth);

// GET /api/dashboard
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const accounts = await Account.find({ userId }).sort({ isPrimary: -1, createdAt: 1 });
    const totalBalance = roundMoney(accounts.reduce((s, a) => s + a.balance, 0));
    const availableBalance = roundMoney(
      accounts.filter((a) => a.status === 'active').reduce((s, a) => s + a.availableBalance, 0)
    );

    const now = new Date();
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const allSuccessTxs = await Transaction.find({
      status: 'success',
      $or: [{ senderUserId: userId }, { receiverUserId: userId }],
    }).sort({ createdAt: -1 });

    let totalIncome = 0;
    let totalExpenses = 0;
    let monthlyIncome = 0;
    let monthlyExpenses = 0;
    const categorySpending = {};

    // Initialize 6 monthly buckets
    const monthlyMap = new Map();
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      monthlyMap.set(key, {
        key,
        month: d.toLocaleString('en-US', { month: 'short' }),
        income: 0,
        expenses: 0,
        savings: 0,
      });
    }

    for (const tx of allSuccessTxs) {
      const isIn = tx.receiverUserId && tx.receiverUserId.equals(userId);
      const isOut = tx.senderUserId && tx.senderUserId.equals(userId);
      if (isIn && isOut) continue; // Ignore own-account internal sweeps for net stats

      const txMonthKey = `${tx.createdAt.getFullYear()}-${String(tx.createdAt.getMonth() + 1).padStart(2, '0')}`;
      const bucket = monthlyMap.get(txMonthKey);

      if (isIn) {
        totalIncome += tx.amount;
        if (tx.createdAt >= monthStart) monthlyIncome += tx.amount;
        if (bucket) bucket.income += tx.amount;
      } else if (isOut) {
        totalExpenses += tx.amount;
        if (tx.createdAt >= monthStart) {
          monthlyExpenses += tx.amount;
          const cat = tx.category || 'Other';
          categorySpending[cat] = roundMoney((categorySpending[cat] || 0) + tx.amount);
        }
        if (bucket) bucket.expenses += tx.amount;
      }
    }

    const incomeVsExpense = Array.from(monthlyMap.values()).map((b) => ({
      ...b,
      income: roundMoney(b.income),
      expenses: roundMoney(b.expenses),
      savings: roundMoney(b.income - b.expenses),
    }));

    // Reconstruct approximate historical balance curve backwards from current totalBalance
    const balanceHistory = [];
    let runningBalance = totalBalance;
    for (let i = incomeVsExpense.length - 1; i >= 0; i -= 1) {
      const m = incomeVsExpense[i];
      balanceHistory.unshift({
        month: m.month,
        balance: Math.max(0, roundMoney(runningBalance)),
      });
      runningBalance -= m.income - m.expenses;
    }

    const spendingByCategory = Object.entries(categorySpending)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    // If current month has no spending yet, include recent 6-month category breakdown so chart stays helpful
    if (spendingByCategory.length === 0) {
      const fallbackCats = {};
      for (const tx of allSuccessTxs) {
        if (tx.createdAt < sixMonthsAgo) continue;
        const isOut = tx.senderUserId && tx.senderUserId.equals(userId);
        const isIn = tx.receiverUserId && tx.receiverUserId.equals(userId);
        if (isOut && !isIn) {
          const cat = tx.category || 'Other';
          fallbackCats[cat] = roundMoney((fallbackCats[cat] || 0) + tx.amount);
        }
      }
      for (const [name, value] of Object.entries(fallbackCats)) {
        spendingByCategory.push({ name, value });
      }
      spendingByCategory.sort((a, b) => b.value - a.value);
    }

    const recentTransactions = await Transaction.find({
      $or: [{ senderUserId: userId }, { receiverUserId: userId }],
    })
      .sort({ createdAt: -1 })
      .limit(8);

    const cards = await Card.find({ userId, status: { $ne: 'cancelled' } })
      .sort({ createdAt: 1 })
      .limit(3);

    res.json({
      summary: {
        totalBalance,
        availableBalance,
        totalIncome: roundMoney(totalIncome),
        totalExpenses: roundMoney(totalExpenses),
        monthlyIncome: roundMoney(monthlyIncome),
        monthlyExpenses: roundMoney(monthlyExpenses),
        monthlySavings: roundMoney(monthlyIncome - monthlyExpenses),
        savingsRate:
          monthlyIncome > 0 ? roundMoney(((monthlyIncome - monthlyExpenses) / monthlyIncome) * 100) : 0,
      },
      accounts,
      cards,
      recentTransactions,
      charts: {
        incomeVsExpense,
        balanceHistory,
        spendingByCategory,
      },
    });
  })
);

export default router;
