import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const secret = () => process.env.JWT_SECRET || 'dev-secret-change-me';

export const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, secret(), { expiresIn: '7d' });

async function loadUser(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return null;
  try {
    const payload = jwt.verify(token, secret());
    return await User.findById(payload.id);
  } catch {
    return null;
  }
}

// Attaches req.user if a valid token is present; never rejects.
export async function optionalAuth(req, _res, next) {
  req.user = await loadUser(req);
  next();
}

export async function requireAuth(req, res, next) {
  const user = await loadUser(req);
  if (!user) return res.status(401).json({ error: 'Please log in' });
  req.user = user;
  next();
}

export const requireRole = (...roles) => (req, res, next) =>
  roles.includes(req.user.role)
    ? next()
    : res.status(403).json({ error: 'This action is not available for your account type' });

export function requireVerifiedFarmer(req, res, next) {
  if (req.user.role !== 'farmer' || req.user.verification?.status !== 'verified') {
    return res
      .status(403)
      .json({ error: 'Your farmer account must be verified by an admin first (see Profile)' });
  }
  next();
}
