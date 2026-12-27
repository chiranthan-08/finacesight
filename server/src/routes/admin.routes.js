import { Router } from 'express';
import { z } from 'zod';
import { User } from '../models/user.model.js';
import { Account } from '../models/account.model.js';
import { Transaction } from '../models/transaction.model.js';
import { requireAuth, requireAdmin } from '../middleware/auth.middleware.js';
import { AppError, asyncHandler } from '../middleware/error.middleware.js';
import { escapeRegex, roundMoney } from '../utils/helpers.js';

const router = Router();
router.use(requireAuth, requireAdmin);

// GET /api/admin/overview
router.get(
  '/overview',
  asyncHandler(async (_req, res) => {
    const [
      totalUsers,
      activeUsers,
      activeAccounts,
      totalTransactions,
      successfulTransactions,
      failedTransactions,
      pendingTransactions,
      flaggedTransactions,
      volumeAgg,
      balanceAgg,
      recentTxs,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ status: 'active' }),
      Account.countDocuments({ status: 'active' }),
      Transaction.countDocuments(),
      Transaction.countDocuments({ status: 'success' }),
      Transaction.countDocuments({ status: 'failed' }),
      Transaction.countDocuments({ status: 'pending' }),
      Transaction.countDocuments({ flagged: true }),
      Transaction.aggregate([
        { $match: { status: 'success' } },
        { $group: { _id: null, totalVolume: { $sum: '$amount' } } },
      ]),
      Account.aggregate([{ $group: { _id: null, totalSystemBalance: { $sum: '$balance' } } }]),
      Transaction.find({ status: 'success' })
        .sort({ createdAt: -1 })
        .limit(300)
        .select('amount type createdAt'),
    ]);

    // Build 6-month volume breakdown
    const now = new Date();
    const monthBuckets = new Map();
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      monthBuckets.set(key, {
        month: d.toLocaleString('en-US', { month: 'short' }),
        volume: 0,
        count: 0,
      });
    }
    const typeCounts = {};
    for (const tx of recentTxs) {
      typeCounts[tx.type] = (typeCounts[tx.type] || 0) + 1;
      const key = `${tx.createdAt.getFullYear()}-${String(tx.createdAt.getMonth() + 1).padStart(2, '0')}`;
      const b = monthBuckets.get(key);
      if (b) {
        b.volume = roundMoney(b.volume + tx.amount);
        b.count += 1;
      }
    }

    res.json({
      stats: {
        totalUsers,
        activeUsers,
        activeAccounts,
        totalTransactions,
        successfulTransactions,
        failedTransactions,
        pendingTransactions,
        flaggedTransactions,
        totalVolume: roundMoney(volumeAgg[0]?.totalVolume || 0),
        totalSystemBalance: roundMoney(balanceAgg[0]?.totalSystemBalance || 0),
      },
      charts: {
        volumeByMonth: Array.from(monthBuckets.values()),
        txByType: Object.entries(typeCounts).map(([name, value]) => ({ name, value })),
      },
    });
  })
);

// GET /api/admin/users
router.get(
  '/users',
  asyncHandler(async (req, res) => {
    const q = String(req.query.search || '').trim();
    const filter = q
      ? {
          $or: [
            { name: new RegExp(escapeRegex(q), 'i') },
            { email: new RegExp(escapeRegex(q), 'i') },
          ],
        }
      : {};

    const users = await User.find(filter).sort({ createdAt: -1 }).limit(100);
    const accounts = await Account.find({ userId: { $in: users.map((u) => u._id) } });

    const accByUser = new Map();
    for (const acc of accounts) {
      const k = acc.userId.toString();
      if (!accByUser.has(k)) accByUser.set(k, []);
      accByUser.get(k).push(acc);
    }

    const data = users.map((u) => {
      const uAccs = accByUser.get(u._id.toString()) || [];
      return {
        ...u.toSafeJSON(),
        accountCount: uAccs.length,
        totalBalance: roundMoney(uAccs.reduce((s, a) => s + a.balance, 0)),
        primaryAccountCode: uAccs.find((a) => a.isPrimary)?.accountId || uAccs[0]?.accountId || '—',
      };
    });

    res.json({ users: data });
  })
);

// PATCH /api/admin/users/:id/status
router.patch(
  '/users/:id/status',
  asyncHandler(async (req, res) => {
    const { status } = z.object({ status: z.enum(['active', 'suspended']) }).parse(req.body);
    if (req.user._id.toString() === req.params.id && status === 'suspended') {
      throw new AppError('Admins cannot suspend their own account.', 400);
    }
    const user = await User.findByIdAndUpdate(req.params.id, { status }, { new: true });
    if (!user) throw new AppError('User not found.', 404);
    res.json({ message: `User status updated to ${status}.`, user: user.toSafeJSON() });
  })
);

// PATCH /api/admin/users/:id/role
router.patch(
  '/users/:id/role',
  asyncHandler(async (req, res) => {
    const { role } = z.object({ role: z.enum(['user', 'admin']) }).parse(req.body);
    const user = await User.findByIdAndUpdate(req.params.id, { role }, { new: true });
    if (!user) throw new AppError('User not found.', 404);
    res.json({ message: `User role updated to ${role}.`, user: user.toSafeJSON() });
  })
);

// GET /api/admin/transactions
router.get(
  '/transactions',
  asyncHandler(async (req, res) => {
    const { status = 'all', flagged = 'false', search = '' } = req.query;
    const filter = {};
    if (status !== 'all') filter.status = status;
    if (flagged === 'true') filter.flagged = true;
    if (search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [
        { transactionId: rx },
        { senderName: rx },
        { receiverName: rx },
        { description: rx },
      ];
    }

    const transactions = await Transaction.find(filter).sort({ createdAt: -1 }).limit(100);
    res.json({ transactions });
  })
);

// PATCH /api/admin/transactions/:id/flag
router.patch(
  '/transactions/:id/flag',
  asyncHandler(async (req, res) => {
    const { flagged, flagReason = '' } = z
      .object({ flagged: z.boolean(), flagReason: z.string().max(200).optional() })
      .parse(req.body);
    const tx = await Transaction.findByIdAndUpdate(
      req.params.id,
      { flagged, flagReason: flagged ? flagReason || 'Manually flagged by admin' : '' },
      { new: true }
    );
    if (!tx) throw new AppError('Transaction not found.', 404);
    res.json({ message: flagged ? 'Transaction flagged.' : 'Flag cleared.', transaction: tx });
  })
);

export default router;
