import { Router } from 'express';
import { z } from 'zod';
import { Account } from '../models/account.model.js';
import { User } from '../models/user.model.js';
import { Notification } from '../models/notification.model.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { AppError, asyncHandler } from '../middleware/error.middleware.js';
import { escapeRegex, generateAccountId, generateAccountNumber } from '../utils/helpers.js';

const router = Router();
router.use(requireAuth);

// GET /api/accounts
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const accounts = await Account.find({ userId: req.user._id }).sort({ isPrimary: -1, createdAt: 1 });
    res.json({ accounts });
  })
);

// POST /api/accounts — Create additional account (Checking / Savings / Business / Investment)
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const schema = z.object({
      accountName: z.string().trim().min(2).max(60),
      accountType: z.enum(['checking', 'savings', 'business', 'investment']),
      dailyTransferLimit: z.number().min(100).max(100000).optional(),
    });
    const data = schema.parse(req.body);

    const existingCount = await Account.countDocuments({ userId: req.user._id });
    if (existingCount >= 6) {
      throw new AppError('Maximum of 6 simulated accounts allowed per user.', 400, 'LIMIT_REACHED');
    }

    const interestRates = {
      checking: 0.45,
      savings: 4.25,
      business: 0.85,
      investment: 5.1,
    };

    const account = await Account.create({
      userId: req.user._id,
      accountId: generateAccountId(),
      accountNumber: generateAccountNumber(),
      accountName: data.accountName,
      accountType: data.accountType,
      balance: 0,
      availableBalance: 0,
      dailyTransferLimit: data.dailyTransferLimit || (data.accountType === 'business' ? 50000 : 25000),
      interestRate: interestRates[data.accountType],
      isPrimary: existingCount === 0,
    });

    await Notification.create({
      userId: req.user._id,
      type: 'system',
      title: 'New Account Opened',
      message: `Your new ${data.accountType} account "${data.accountName}" (${account.accountId}) is ready to use.`,
      severity: 'success',
    });

    res.status(201).json({ message: 'Account created successfully.', account });
  })
);

// PATCH /api/accounts/:id/primary
router.patch(
  '/:id/primary',
  asyncHandler(async (req, res) => {
    const target = await Account.findOne({ _id: req.params.id, userId: req.user._id });
    if (!target) throw new AppError('Account not found.', 404);
    if (target.status !== 'active') throw new AppError('Only active accounts can be set as primary.', 400);

    await Account.updateMany({ userId: req.user._id }, { $set: { isPrimary: false } });
    target.isPrimary = true;
    await target.save();

    await User.findByIdAndUpdate(req.user._id, { primaryAccountId: target._id });
    res.json({ message: `${target.accountName} is now your primary account.`, account: target });
  })
);

// GET /api/accounts/search-recipients?q=...
router.get(
  '/search-recipients',
  asyncHandler(async (req, res) => {
    const q = String(req.query.q || '').trim();
    const safeRegex = q ? new RegExp(escapeRegex(q), 'i') : null;

    let matchingUsers = [];
    if (safeRegex) {
      matchingUsers = await User.find({
        status: 'active',
        $or: [{ name: safeRegex }, { email: safeRegex }],
      })
        .select('name email avatarColor')
        .limit(15);
    } else {
      // Return a few suggested Finova users when query is empty (great for testing!)
      matchingUsers = await User.find({
        status: 'active',
        _id: { $ne: req.user._id },
      })
        .select('name email avatarColor')
        .limit(6);
    }

    const userIds = matchingUsers.map((u) => u._id);

    const accountFilter = safeRegex
      ? {
          status: 'active',
          $or: [
            { accountId: safeRegex },
            { accountNumber: safeRegex },
            { userId: { $in: userIds } },
          ],
        }
      : {
          status: 'active',
          isPrimary: true,
          userId: { $in: userIds },
        };

    const accounts = await Account.find(accountFilter)
      .populate('userId', 'name email avatarColor status')
      .limit(12);

    const recipients = accounts
      .filter((a) => a.userId && a.userId.status === 'active')
      .map((a) => ({
        accountMongoId: a._id,
        accountId: a.accountId,
        accountNumber: a.accountNumber,
        accountName: a.accountName,
        accountType: a.accountType,
        ownerId: a.userId._id,
        ownerName: a.userId.name,
        ownerEmail: a.userId.email,
        avatarColor: a.userId.avatarColor,
        isOwnAccount: a.userId._id.equals(req.user._id),
      }));

    res.json({ recipients });
  })
);

export default router;
