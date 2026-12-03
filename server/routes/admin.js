import { Router } from 'express';
import User from '../models/User.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { wrap, HttpError } from '../utils/wrap.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

// List users by verification status (default: waiting for review, with ID submitted)
router.get(
  '/users',
  wrap(async (req, res) => {
    const status = req.query.status || 'pending';
    const filter = { role: { $ne: 'admin' }, 'verification.status': status };
    if (status === 'pending') filter['verification.idNumber'] = { $exists: true, $ne: null };
    res.json(await User.find(filter).sort('verification.submittedAt'));
  })
);

router.patch(
  '/users/:id/verification',
  wrap(async (req, res) => {
    const { status, note } = req.body;
    if (!['verified', 'rejected'].includes(status)) throw new HttpError(400, 'Status must be verified or rejected');
    const user = await User.findById(req.params.id);
    if (!user || user.role === 'admin') throw new HttpError(404, 'User not found');
    user.verification.status = status;
    user.verification.note = note;
    user.verification.reviewedAt = new Date();
    await user.save();
    res.json(user);
  })
);

export default router;
