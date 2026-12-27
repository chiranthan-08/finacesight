import jwt from 'jsonwebtoken';
import { User } from '../models/user.model.js';

export function signToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
    },
    process.env.JWT_SECRET || 'finova_dev_super_secret_jwt_key_change_in_production_2026',
    {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    }
  );
}

export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    if (!token) {
      return res.status(401).json({ message: 'Authentication required. Please sign in.' });
    }

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET || 'finova_dev_super_secret_jwt_key_change_in_production_2026'
    );

    const user = await User.findById(decoded.sub);
    if (!user) {
      return res.status(401).json({ message: 'Account not found or session expired.' });
    }
    if (user.status === 'suspended') {
      return res.status(403).json({ message: 'Your account has been suspended. Contact support.' });
    }

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Session expired. Please sign in again.' });
    }
    return res.status(401).json({ message: 'Invalid authentication token.' });
  }
}

export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Admin privileges required to access this resource.' });
  }
  next();
}
