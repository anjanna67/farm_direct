import { Router } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { wrap, HttpError } from '../utils/wrap.js';

const router = Router();

const cleanLocation = (loc) => {
  if (!loc) return undefined;
  const lat = Number(loc.lat);
  const lng = Number(loc.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return undefined;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) throw new HttpError(400, 'Invalid location');
  return { lat, lng };
};

router.post(
  '/register',
  wrap(async (req, res) => {
    const { name, email, password, role, phone, address, location } = req.body;
    if (!name || !email || !password) throw new HttpError(400, 'Name, email and password are required');
    if (password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters');
    if (!['farmer', 'customer'].includes(role)) throw new HttpError(400, 'Choose farmer or customer');
    if (await User.findOne({ email: email.toLowerCase() })) throw new HttpError(409, 'Email already registered');

    const user = await User.create({
      name,
      email,
      role,
      phone,
      address,
      location: cleanLocation(location),
      password: await bcrypt.hash(password, 10),
    });
    res.status(201).json({ token: signToken(user), user });
  })
);

router.post(
  '/login',
  wrap(async (req, res) => {
    const { email, password } = req.body;
    const user = await User.findOne({ email: String(email || '').toLowerCase() });
    if (!user || !(await bcrypt.compare(password || '', user.password))) {
      throw new HttpError(401, 'Wrong email or password');
    }
    res.json({ token: signToken(user), user });
  })
);

router.get('/me', requireAuth, (req, res) => res.json({ user: req.user }));

router.put(
  '/me',
  requireAuth,
  wrap(async (req, res) => {
    const { name, phone, address, location } = req.body;
    if (name) req.user.name = name;
    if (phone !== undefined) req.user.phone = phone;
    if (address !== undefined) req.user.address = address;
    const loc = cleanLocation(location);
    if (loc) req.user.location = loc;
    await req.user.save();
    res.json({ user: req.user });
  })
);

// Submit (or re-submit) ID details for admin verification
router.post(
  '/verification',
  requireAuth,
  wrap(async (req, res) => {
    const { idType, idNumber } = req.body;
    if (!idType || !idNumber) throw new HttpError(400, 'ID type and number are required');
    if (req.user.role === 'admin') throw new HttpError(400, 'Admins do not need verification');
    req.user.verification = {
      status: 'pending',
      idType,
      idNumber,
      submittedAt: new Date(),
    };
    await req.user.save();
    res.json({ user: req.user });
  })
);

export default router;
