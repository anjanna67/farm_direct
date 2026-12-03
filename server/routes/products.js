import { Router } from 'express';
import Product from '../models/Product.js';
import { optionalAuth, requireAuth, requireVerifiedFarmer } from '../middleware/auth.js';
import { deliveryQuote } from '../utils/delivery.js';
import { wrap, HttpError } from '../utils/wrap.js';

const router = Router();
const FARMER_FIELDS = 'name address location ratingAvg ratingCount verification.status';

// Adds a delivery estimate for logged-in customers, and strips the farmer's exact coordinates.
function present(product, viewer) {
  const p = product.toObject ? product.toObject() : product;
  if (p.farmer && viewer?.role === 'customer') {
    p.deliveryEstimate = deliveryQuote(p.farmer.location, viewer.location);
  }
  if (p.farmer) delete p.farmer.location;
  return p;
}

// Public browse + search
router.get(
  '/',
  optionalAuth,
  wrap(async (req, res) => {
    const { q, category, organic, maxPrice } = req.query;
    const filter = { available: true, quantityKg: { $gt: 0 } };
    if (q) filter.name = { $regex: String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
    if (category) filter.category = category;
    if (organic === 'true') filter.isOrganic = true;
    if (maxPrice) filter.pricePerKg = { $lte: Number(maxPrice) };

    const products = await Product.find(filter).sort('-createdAt').limit(100).populate('farmer', FARMER_FIELDS);
    res.json(products.map((p) => present(p, req.user)));
  })
);

// Farmer's own listings (including unavailable ones)
router.get(
  '/mine',
  requireAuth,
  wrap(async (req, res) => {
    const products = await Product.find({ farmer: req.user._id }).sort('-createdAt');
    res.json(products);
  })
);

router.get(
  '/:id',
  optionalAuth,
  wrap(async (req, res) => {
    const product = await Product.findById(req.params.id).populate('farmer', FARMER_FIELDS);
    if (!product) throw new HttpError(404, 'Product not found');
    res.json(present(product, req.user));
  })
);

const pick = (b) => ({
  name: b.name,
  category: b.category,
  isOrganic: !!b.isOrganic,
  description: b.description,
  pricePerKg: Number(b.pricePerKg),
  quantityKg: Number(b.quantityKg),
  minOrderKg: b.minOrderKg === '' || b.minOrderKg == null ? 1 : Number(b.minOrderKg),
  harvestDate: b.harvestDate || undefined,
});

function validate(data) {
  if (!data.name) throw new HttpError(400, 'Product name is required');
  if (!(data.pricePerKg >= 0) || !(data.quantityKg >= 0)) throw new HttpError(400, 'Price and quantity must be numbers');
}

router.post(
  '/',
  requireAuth,
  requireVerifiedFarmer,
  wrap(async (req, res) => {
    const data = pick(req.body);
    validate(data);
    const product = await Product.create({ ...data, farmer: req.user._id });
    res.status(201).json(product);
  })
);

router.put(
  '/:id',
  requireAuth,
  requireVerifiedFarmer,
  wrap(async (req, res) => {
    const product = await Product.findOne({ _id: req.params.id, farmer: req.user._id });
    if (!product) throw new HttpError(404, 'Product not found');
    const data = pick({ ...product.toObject(), ...req.body });
    validate(data);
    Object.assign(product, data);
    if (req.body.available !== undefined) product.available = !!req.body.available;
    await product.save();
    res.json(product);
  })
);

router.delete(
  '/:id',
  requireAuth,
  wrap(async (req, res) => {
    const result = await Product.deleteOne({ _id: req.params.id, farmer: req.user._id });
    if (!result.deletedCount) throw new HttpError(404, 'Product not found');
    res.json({ ok: true });
  })
);

export default router;
