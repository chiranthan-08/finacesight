import { Router } from 'express';
import { z } from 'zod';
import { Card } from '../models/card.model.js';
import { Account } from '../models/account.model.js';
import { Transaction } from '../models/transaction.model.js';
import { Notification } from '../models/notification.model.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { AppError, asyncHandler } from '../middleware/error.middleware.js';
import { generateFictionalCardNumber, generateFictionalCvv } from '../utils/helpers.js';

const router = Router();
router.use(requireAuth);

// GET /api/cards
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const cards = await Card.find({ userId: req.user._id, status: { $ne: 'cancelled' } })
      .populate('accountId', 'accountId accountName accountType balance availableBalance')
      .sort({ createdAt: 1 });
    res.json({ cards });
  })
);

// POST /api/cards — Issue new fictional virtual debit card
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const schema = z.object({
      accountId: z.string().min(1),
      label: z.string().trim().min(2).max(50),
      brand: z.enum(['Visa', 'Mastercard']).default('Visa'),
      theme: z.enum(['navy', 'midnight', 'royal', 'emerald']).default('navy'),
      spendingLimit: z.coerce.number().min(100).max(50000).default(5000),
    });
    const data = schema.parse(req.body);

    const account = await Account.findOne({ _id: data.accountId, userId: req.user._id });
    if (!account) throw new AppError('Linked account not found.', 404);

    const count = await Card.countDocuments({ userId: req.user._id, status: { $ne: 'cancelled' } });
    if (count >= 5) {
      throw new AppError('Maximum of 5 active virtual cards per user.', 400);
    }

    const num = generateFictionalCardNumber(data.brand);
    const card = await Card.create({
      userId: req.user._id,
      accountId: account._id,
      label: data.label,
      cardHolderName: req.user.name.toUpperCase(),
      cardNumberMasked: num.masked,
      cardNumberSimulated: num.formatted,
      last4: num.last4,
      brand: data.brand,
      theme: data.theme,
      expiryMonth: String(new Date().getMonth() + 1).padStart(2, '0'),
      expiryYear: String(new Date().getFullYear() + 4),
      cvvSimulated: generateFictionalCvv(),
      spendingLimit: data.spendingLimit,
      status: 'active',
      isSimulated: true,
    });

    await card.populate('accountId', 'accountId accountName accountType balance availableBalance');

    await Notification.create({
      userId: req.user._id,
      type: 'card',
      title: 'Virtual Card Issued',
      message: `Your simulated ${data.brand} card "${data.label}" (•••• ${num.last4}) is now active.`,
      severity: 'success',
    });

    res.status(201).json({ message: 'Virtual debit card issued (Simulated).', card });
  })
);

// PATCH /api/cards/:id/toggle-freeze
router.patch(
  '/:id/toggle-freeze',
  asyncHandler(async (req, res) => {
    const card = await Card.findOne({ _id: req.params.id, userId: req.user._id });
    if (!card) throw new AppError('Card not found.', 404);
    if (card.status === 'cancelled') throw new AppError('Cancelled cards cannot be modified.', 400);

    card.status = card.status === 'frozen' ? 'active' : 'frozen';
    await card.save();
    await card.populate('accountId', 'accountId accountName accountType balance availableBalance');

    await Notification.create({
      userId: req.user._id,
      type: 'card',
      title: card.status === 'frozen' ? 'Virtual Card Frozen' : 'Virtual Card Unfrozen',
      message: `Card "${card.label}" (•••• ${card.last4}) is now ${card.status}.`,
      severity: card.status === 'frozen' ? 'warning' : 'success',
    });

    res.json({
      message: `Card ${card.status === 'frozen' ? 'frozen' : 'activated'} successfully.`,
      card,
    });
  })
);

// PATCH /api/cards/:id/controls
router.patch(
  '/:id/controls',
  asyncHandler(async (req, res) => {
    const schema = z.object({
      spendingLimit: z.coerce.number().min(100).max(50000).optional(),
      controls: z
        .object({
          onlinePayments: z.boolean().optional(),
          internationalPayments: z.boolean().optional(),
          contactless: z.boolean().optional(),
        })
        .optional(),
    });
    const data = schema.parse(req.body);
    const card = await Card.findOne({ _id: req.params.id, userId: req.user._id });
    if (!card) throw new AppError('Card not found.', 404);

    if (data.spendingLimit !== undefined) card.spendingLimit = data.spendingLimit;
    if (data.controls) {
      card.controls = { ...card.controls.toObject(), ...data.controls };
    }
    await card.save();
    await card.populate('accountId', 'accountId accountName accountType balance availableBalance');

    res.json({ message: 'Card settings updated.', card });
  })
);

// GET /api/cards/:id/transactions
router.get(
  '/:id/transactions',
  asyncHandler(async (req, res) => {
    const card = await Card.findOne({ _id: req.params.id, userId: req.user._id });
    if (!card) throw new AppError('Card not found.', 404);

    const transactions = await Transaction.find({
      cardId: card._id,
      senderUserId: req.user._id,
    })
      .sort({ createdAt: -1 })
      .limit(30);

    res.json({ transactions });
  })
);

export default router;
