import { Router } from 'express';
import { z } from 'zod';
import { User } from '../models/user.model.js';
import { Account } from '../models/account.model.js';
import { Card } from '../models/card.model.js';
import { Notification } from '../models/notification.model.js';
import { Transaction } from '../models/transaction.model.js';
import { requireAuth, signToken } from '../middleware/auth.middleware.js';
import { AppError, asyncHandler } from '../middleware/error.middleware.js';
import {
  generateAccountId,
  generateAccountNumber,
  generateFictionalCardNumber,
  generateFictionalCvv,
  generateRandomToken,
  generateTransactionId,
  generateReceiptNumber,
  hashToken,
  pickAvatarColor,
} from '../utils/helpers.js';

const router = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(80),
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .regex(/[A-Z]/, 'Password must include at least one uppercase letter.')
    .regex(/[0-9]/, 'Password must include at least one number.'),
  phone: z.string().trim().optional().default(''),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

// POST /api/auth/register
router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const data = registerSchema.parse(req.body);
    const email = data.email.toLowerCase();

    const existing = await User.findOne({ email });
    if (existing) {
      throw new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
    }

    const passwordHash = await User.hashPassword(data.password);
    const verificationToken = generateRandomToken();

    const user = await User.create({
      name: data.name,
      email,
      passwordHash,
      phone: data.phone,
      avatarColor: pickAvatarColor(email),
      isEmailVerified: false,
      emailVerificationTokenHash: hashToken(verificationToken),
      emailVerificationTokenRaw: verificationToken,
      emailVerificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    // Provision a default primary checking account with $1,000 simulated welcome balance
    const welcomeBalance = 1000;
    const account = await Account.create({
      userId: user._id,
      accountId: generateAccountId(),
      accountNumber: generateAccountNumber(),
      accountName: 'Primary Checking',
      accountType: 'checking',
      balance: welcomeBalance,
      availableBalance: welcomeBalance,
      dailyTransferLimit: 25000,
      interestRate: 0.45,
      isPrimary: true,
    });

    user.primaryAccountId = account._id;
    await user.save();

    // Auto-issue a fictional starter virtual debit card
    const cardData = generateFictionalCardNumber('Visa');
    await Card.create({
      userId: user._id,
      accountId: account._id,
      label: 'Starter Virtual Visa',
      cardHolderName: user.name.toUpperCase(),
      cardNumberMasked: cardData.masked,
      cardNumberSimulated: cardData.formatted,
      last4: cardData.last4,
      brand: 'Visa',
      expiryMonth: String(new Date().getMonth() + 1).padStart(2, '0'),
      expiryYear: String(new Date().getFullYear() + 4),
      cvvSimulated: generateFictionalCvv(),
      status: 'active',
      theme: 'navy',
      spendingLimit: 5000,
    });

    // Log welcome simulated deposit
    const txId = generateTransactionId('DEP');
    await Transaction.create({
      transactionId: txId,
      type: 'deposit',
      category: 'Deposit',
      status: 'success',
      amount: welcomeBalance,
      senderName: 'Finova Welcome Bonus (Simulated)',
      senderAccountCode: 'FNV-WELCOME',
      receiverUserId: user._id,
      receiverAccountId: account._id,
      receiverAccountCode: account.accountId,
      receiverName: user.name,
      description: 'Simulated starter balance for testing Finova',
      gatewayMethod: 'Finova Sandbox Credit',
      referenceCode: generateReceiptNumber(),
      balanceAfterReceiver: welcomeBalance,
      isSimulated: true,
    });

    await Notification.create({
      userId: user._id,
      type: 'system',
      title: 'Welcome to Finova!',
      message: `Your Primary Checking account (${account.accountId}) is active with $1,000.00 in simulated funds. Please verify your email.`,
      severity: 'info',
      relatedTransactionId: txId,
    });

    const token = signToken(user);
    console.log(`[SIMULATED EMAIL] Verify email for ${email}: token=${verificationToken}`);

    res.status(201).json({
      message: 'Account created! A simulated verification email has been generated.',
      token,
      user: user.toSafeJSON(),
      accounts: [account],
      simulatedVerificationToken: verificationToken,
    });
  })
);

// POST /api/auth/login
router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { email, password } = loginSchema.parse(req.body);
    const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
    if (!user) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    const match = await user.comparePassword(password);
    if (!match) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }
    if (user.status === 'suspended') {
      throw new AppError('Your account has been suspended. Contact an administrator.', 403, 'SUSPENDED');
    }

    user.lastLoginAt = new Date();
    await user.save();

    const accounts = await Account.find({ userId: user._id }).sort({ isPrimary: -1, createdAt: 1 });
    const token = signToken(user);

    res.json({
      message: 'Signed in successfully.',
      token,
      user: user.toSafeJSON(),
      accounts,
    });
  })
);

// POST /api/auth/verify-email
router.post(
  '/verify-email',
  asyncHandler(async (req, res) => {
    const { token } = z.object({ token: z.string().min(8) }).parse(req.body);
    const hash = hashToken(token.trim());

    const user = await User.findOne({
      emailVerificationTokenHash: hash,
      emailVerificationExpires: { $gt: new Date() },
    }).select('+emailVerificationTokenHash +emailVerificationTokenRaw');

    if (!user) {
      throw new AppError('Invalid or expired verification token.', 400, 'INVALID_TOKEN');
    }

    user.isEmailVerified = true;
    user.emailVerificationTokenHash = undefined;
    user.emailVerificationTokenRaw = undefined;
    user.emailVerificationExpires = undefined;
    await user.save();

    await Notification.create({
      userId: user._id,
      type: 'security',
      title: 'Email Verified',
      message: `Your email (${user.email}) has been successfully verified.`,
      severity: 'success',
    });

    res.json({ message: 'Email verified successfully!', user: user.toSafeJSON() });
  })
);

// POST /api/auth/resend-verification
router.post(
  '/resend-verification',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user._id);
    if (user.isEmailVerified) {
      return res.json({ message: 'Your email is already verified.' });
    }
    const verificationToken = generateRandomToken();
    user.emailVerificationTokenHash = hashToken(verificationToken);
    user.emailVerificationTokenRaw = verificationToken;
    user.emailVerificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await user.save();

    console.log(`[SIMULATED EMAIL] Resend verify for ${user.email}: token=${verificationToken}`);
    res.json({
      message: 'New simulated verification token generated.',
      simulatedVerificationToken: verificationToken,
    });
  })
);

// POST /api/auth/forgot-password
router.post(
  '/forgot-password',
  asyncHandler(async (req, res) => {
    const { email } = z.object({ email: z.string().trim().email() }).parse(req.body);
    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      // Do not leak whether user exists in production-style message
      return res.json({
        message: 'If an account matches that email, a password reset link has been generated.',
      });
    }

    const resetToken = generateRandomToken();
    user.passwordResetTokenHash = hashToken(resetToken);
    user.passwordResetTokenRaw = resetToken;
    user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    await user.save();

    console.log(`[SIMULATED EMAIL] Password reset for ${user.email}: token=${resetToken}`);
    res.json({
      message: 'Simulated password reset token generated. Use it within 1 hour to reset your password.',
      simulatedResetToken: resetToken,
    });
  })
);

// POST /api/auth/reset-password
router.post(
  '/reset-password',
  asyncHandler(async (req, res) => {
    const schema = z.object({
      token: z.string().min(8, 'Reset token is required.'),
      newPassword: z
        .string()
        .min(8, 'Password must be at least 8 characters.')
        .regex(/[A-Z]/, 'Must include an uppercase letter.')
        .regex(/[0-9]/, 'Must include a number.'),
    });
    const { token, newPassword } = schema.parse(req.body);
    const hash = hashToken(token.trim());

    const user = await User.findOne({
      passwordResetTokenHash: hash,
      passwordResetExpires: { $gt: new Date() },
    }).select('+passwordResetTokenHash +passwordResetTokenRaw +passwordHash');

    if (!user) {
      throw new AppError('Invalid or expired password reset token.', 400, 'INVALID_TOKEN');
    }

    user.passwordHash = await User.hashPassword(newPassword);
    user.passwordResetTokenHash = undefined;
    user.passwordResetTokenRaw = undefined;
    user.passwordResetExpires = undefined;
    await user.save();

    await Notification.create({
      userId: user._id,
      type: 'security',
      title: 'Password Reset Successful',
      message: 'Your Finova password was reset successfully.',
      severity: 'info',
    });

    res.json({ message: 'Password reset successfully. You can now sign in.' });
  })
);

// GET /api/auth/me
router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const accounts = await Account.find({ userId: req.user._id }).sort({ isPrimary: -1, createdAt: 1 });
    const unreadNotifications = await Notification.countDocuments({ userId: req.user._id, isRead: false });
    res.json({
      user: req.user.toSafeJSON(),
      accounts,
      unreadNotifications,
    });
  })
);

// PUT /api/auth/profile
router.put(
  '/profile',
  requireAuth,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      name: z.string().trim().min(2).max(80).optional(),
      phone: z.string().trim().max(30).optional(),
      address: z.string().trim().max(150).optional(),
      city: z.string().trim().max(60).optional(),
      country: z.string().trim().max(60).optional(),
      bio: z.string().trim().max(240).optional(),
      lowBalanceThreshold: z.number().min(0).max(50000).optional(),
    });
    const updates = schema.parse(req.body);
    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true });
    res.json({ message: 'Profile updated successfully.', user: user.toSafeJSON() });
  })
);

// PUT /api/auth/change-password
router.put(
  '/change-password',
  requireAuth,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      currentPassword: z.string().min(1),
      newPassword: z
        .string()
        .min(8, 'New password must be at least 8 characters.')
        .regex(/[A-Z]/, 'Must include an uppercase letter.')
        .regex(/[0-9]/, 'Must include a number.'),
    });
    const { currentPassword, newPassword } = schema.parse(req.body);
    const user = await User.findById(req.user._id).select('+passwordHash');
    const valid = await user.comparePassword(currentPassword);
    if (!valid) {
      throw new AppError('Current password is incorrect.', 400, 'WRONG_PASSWORD');
    }
    user.passwordHash = await User.hashPassword(newPassword);
    await user.save();

    await Notification.create({
      userId: user._id,
      type: 'security',
      title: 'Password Changed',
      message: 'Your account password was changed successfully.',
      severity: 'info',
    });

    res.json({ message: 'Password updated successfully.' });
  })
);

export default router;
