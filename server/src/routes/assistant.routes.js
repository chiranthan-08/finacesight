import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.middleware.js';
import { asyncHandler } from '../middleware/error.middleware.js';
import { askAssistant, buildFinancialSnapshot } from '../services/assistant.service.js';

const router = Router();
router.use(requireAuth);

// GET /api/assistant/insights
router.get(
  '/insights',
  asyncHandler(async (req, res) => {
    const snapshot = await buildFinancialSnapshot(req.user._id);
    res.json({ snapshot });
  })
);

// POST /api/assistant/chat
router.post(
  '/chat',
  asyncHandler(async (req, res) => {
    const { message } = z.object({ message: z.string().trim().min(1).max(1000) }).parse(req.body);
    const result = await askAssistant(req.user, message);
    res.json(result);
  })
);

export default router;
