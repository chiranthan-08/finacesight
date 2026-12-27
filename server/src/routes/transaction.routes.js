import { Router } from 'express';
import { Transaction } from '../models/transaction.model.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { AppError, asyncHandler } from '../middleware/error.middleware.js';
import { escapeRegex } from '../utils/helpers.js';

const router = Router();
router.use(requireAuth);

// GET /api/transactions
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const {
      search = '',
      type = 'all',
      status = 'all',
      direction = 'all',
      accountId = 'all',
      startDate,
      endDate,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      page = 1,
      limit = 20,
    } = req.query;

    const andConditions = [];

    if (direction === 'incoming') {
      andConditions.push({ receiverUserId: userId });
    } else if (direction === 'outgoing') {
      andConditions.push({ senderUserId: userId });
    } else {
      andConditions.push({ $or: [{ senderUserId: userId }, { receiverUserId: userId }] });
    }

    if (accountId && accountId !== 'all') {
      andConditions.push({
        $or: [{ senderAccountId: accountId }, { receiverAccountId: accountId }],
      });
    }

    if (type && type !== 'all') {
      andConditions.push({ type });
    }

    if (status && status !== 'all') {
      andConditions.push({ status });
    }

    if (startDate || endDate) {
      const range = {};
      if (startDate) range.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        range.$lte = end;
      }
      andConditions.push({ createdAt: range });
    }

    if (search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');
      andConditions.push({
        $or: [
          { transactionId: rx },
          { senderName: rx },
          { receiverName: rx },
          { description: rx },
          { category: rx },
          { referenceCode: rx },
        ],
      });
    }

    const filter = andConditions.length > 0 ? { $and: andConditions } : {};
    const allowedSort = { createdAt: 'createdAt', amount: 'amount', status: 'status', type: 'type' };
    const sortField = allowedSort[sortBy] || 'createdAt';
    const order = sortOrder === 'asc' ? 1 : -1;

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 20));
    const skip = (pageNum - 1) * limitNum;

    const [transactions, total] = await Promise.all([
      Transaction.find(filter)
        .sort({ [sortField]: order })
        .skip(skip)
        .limit(limitNum),
      Transaction.countDocuments(filter),
    ]);

    res.json({
      transactions,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        pages: Math.max(1, Math.ceil(total / limitNum)),
      },
    });
  })
);

// GET /api/transactions/:id (supports either Mongo _id or transactionId string)
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const tx = await Transaction.findOne({
      $and: [
        { $or: [{ transactionId: id }, ...(id.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: id }] : [])] },
        req.user.role === 'admin'
          ? {}
          : { $or: [{ senderUserId: req.user._id }, { receiverUserId: req.user._id }] },
      ],
    });
    if (!tx) throw new AppError('Transaction not found.', 404);
    res.json({ transaction: tx });
  })
);

export default router;
