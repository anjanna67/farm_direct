import { Router } from 'express';
import Review from '../models/Review.js';
import Order from '../models/Order.js';
import FundingRequest from '../models/FundingRequest.js';
import User from '../models/User.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { wrap, HttpError } from '../utils/wrap.js';

const router = Router();

// Customers rate a farmer after a delivered order or a completed funded-farming request
router.post(
  '/',
  requireAuth,
  requireRole('customer'),
  wrap(async (req, res) => {
    const { kind, refId, comment } = req.body;
    const rating = Number(req.body.rating);
    if (!(rating >= 1 && rating <= 5)) throw new HttpError(400, 'Rating must be 1 to 5');

    let doc;
    if (kind === 'order') {
      doc = await Order.findById(refId);
      if (!doc || doc.status !== 'delivered') throw new HttpError(400, 'You can review an order once it is delivered');
    } else if (kind === 'funding') {
      doc = await FundingRequest.findById(refId);
      if (!doc || doc.status !== 'completed') throw new HttpError(400, 'You can review once the request is completed');
    } else {
      throw new HttpError(400, 'Unknown review type');
    }
    if (String(doc.customer) !== String(req.user._id)) throw new HttpError(403, 'Not yours to review');
    if (doc.reviewed) throw new HttpError(409, 'Already reviewed');

    const review = await Review.create({ customer: req.user._id, farmer: doc.farmer, kind, refId, rating, comment });

    // Running average on the farmer
    const farmer = await User.findById(doc.farmer);
    farmer.ratingAvg = Math.round(((farmer.ratingAvg * farmer.ratingCount + rating) / (farmer.ratingCount + 1)) * 10) / 10;
    farmer.ratingCount += 1;
    await farmer.save();

    doc.reviewed = true;
    await doc.save();
    res.status(201).json(review);
  })
);

router.get(
  '/farmer/:id',
  wrap(async (req, res) => {
    const reviews = await Review.find({ farmer: req.params.id }).sort('-createdAt').limit(50).populate('customer', 'name');
    res.json(reviews);
  })
);

export default router;
