import { Router } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import FundingRequest from '../models/FundingRequest.js';
import { requireAuth, requireRole, requireVerifiedFarmer } from '../middleware/auth.js';
import { deliveryQuote, round2 } from '../utils/delivery.js';
import { wrap, HttpError } from '../utils/wrap.js';

const router = Router();

// ---- photo uploads for progress updates ----
const uploadDir = path.resolve('uploads');
fs.mkdirSync(uploadDir, { recursive: true });
const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (_req, file, cb) =>
      cb(null, Date.now() + '-' + crypto.randomBytes(4).toString('hex') + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) =>
    /^image\/(jpeg|png|webp)$/.test(file.mimetype) ? cb(null, true) : cb(new HttpError(400, 'Only JPG, PNG or WebP images')),
});

const same = (a, b) => a && b && String(a._id || a) === String(b._id || b);
const simRef = () => 'SIM-' + crypto.randomBytes(4).toString('hex').toUpperCase();

async function load(id) {
  const fr = await FundingRequest.findById(id);
  if (!fr) throw new HttpError(404, 'Request not found');
  return fr;
}
const ensureCustomer = (fr, user) => {
  if (user.role !== 'customer' || !same(fr.customer, user)) throw new HttpError(403, 'Only the customer who posted this can do that');
};
const ensureFarmer = (fr, user) => {
  if (user.role !== 'farmer' || !same(fr.farmer, user)) throw new HttpError(403, 'Only the assigned farmer can do that');
};
const ensureStatus = (fr, ...allowed) => {
  if (!allowed.includes(fr.status)) throw new HttpError(400, `Not possible while the request is "${fr.status}"`);
};

// Farmers see the customer's address/phone only after the advance is paid.
async function present(fr, viewer) {
  await fr.populate([
    { path: 'customer', select: 'name phone ratingAvg verification.status' },
    { path: 'farmer', select: 'name phone ratingAvg ratingCount verification.status' },
  ]);
  const o = fr.toObject();
  if (viewer.role === 'farmer' && ['open', 'accepted'].includes(o.status)) {
    delete o.deliveryAddress;
    if (o.customer) delete o.customer.phone;
  }
  if (viewer.role === 'customer' && o.farmer && o.status === 'accepted') delete o.farmer.phone;
  return o;
}

// ---- customer posts a requirement ----
router.post(
  '/',
  requireAuth,
  requireRole('customer'),
  wrap(async (req, res) => {
    const { crop, isOrganic, quantityKg, pricePerKg, advancePercent, expectedHarvestDate, notes } = req.body;
    const qty = Number(quantityKg);
    const price = Number(pricePerKg);
    if (!crop) throw new HttpError(400, 'Tell us which crop you need');
    if (!(qty >= 1) || !(price > 0)) throw new HttpError(400, 'Enter a valid quantity and price per kg');
    const pct = advancePercent === undefined || advancePercent === '' ? 30 : Number(advancePercent);
    if (!(pct >= 10 && pct <= 70)) throw new HttpError(400, 'Advance must be between 10% and 70%');

    const fr = await FundingRequest.create({
      customer: req.user._id,
      crop,
      isOrganic: isOrganic !== false,
      quantityKg: qty,
      pricePerKg: price,
      advancePercent: pct,
      expectedHarvestDate: expectedHarvestDate || undefined,
      notes,
      deliveryAddress: req.user.address,
    });
    res.status(201).json(fr);
  })
);

// ---- verified farmers browse open requirements ----
router.get(
  '/open',
  requireAuth,
  requireVerifiedFarmer,
  wrap(async (req, res) => {
    const list = await FundingRequest.find({ status: 'open' }).sort('-createdAt').limit(100).populate('customer', 'name location verification.status');
    res.json(
      list.map((fr) => {
        const o = fr.toObject();
        o.deliveryEstimate = deliveryQuote(req.user.location, o.customer?.location);
        if (o.customer) delete o.customer.location;
        delete o.deliveryAddress;
        return o;
      })
    );
  })
);

router.get(
  '/mine',
  requireAuth,
  wrap(async (req, res) => {
    const filter = req.user.role === 'farmer' ? { farmer: req.user._id } : { customer: req.user._id };
    const list = await FundingRequest.find(filter).sort('-createdAt');
    res.json(await Promise.all(list.map((fr) => present(fr, req.user))));
  })
);

router.get(
  '/:id',
  requireAuth,
  wrap(async (req, res) => {
    const fr = await load(req.params.id);
    const verifiedFarmer = req.user.role === 'farmer' && req.user.verification?.status === 'verified';
    const allowed =
      req.user.role === 'admin' ||
      same(fr.customer, req.user) ||
      same(fr.farmer, req.user) ||
      (verifiedFarmer && fr.status === 'open');
    if (!allowed) throw new HttpError(403, 'You cannot view this request');
    res.json(await present(fr, req.user));
  })
);

// ---- farmer accepts: delivery and payment amounts are fixed here ----
router.post(
  '/:id/accept',
  requireAuth,
  requireVerifiedFarmer,
  wrap(async (req, res) => {
    const fr = await load(req.params.id);
    ensureStatus(fr, 'open');
    const customer = await fr.populate('customer', 'location');
    const { distanceKm, deliveryFee } = deliveryQuote(req.user.location, customer.customer.location);

    fr.farmer = req.user._id;
    fr.status = 'accepted';
    fr.acceptedAt = new Date();
    fr.distanceKm = distanceKm;
    fr.deliveryFee = deliveryFee;
    fr.produceTotal = round2(fr.quantityKg * fr.pricePerKg);
    fr.advanceAmount = round2((fr.produceTotal * fr.advancePercent) / 100);
    fr.balanceAmount = round2(fr.produceTotal - fr.advanceAmount + deliveryFee);
    await fr.save();
    res.json(await present(fr, req.user));
  })
);

// Farmer withdraws before any money moved: request returns to the open board
router.post(
  '/:id/withdraw',
  requireAuth,
  wrap(async (req, res) => {
    const fr = await load(req.params.id);
    ensureFarmer(fr, req.user);
    ensureStatus(fr, 'accepted');
    Object.assign(fr, {
      farmer: null,
      status: 'open',
      acceptedAt: undefined,
      distanceKm: undefined,
      deliveryFee: undefined,
      produceTotal: undefined,
      advanceAmount: undefined,
      balanceAmount: undefined,
    });
    await fr.save();
    res.json(await present(fr, req.user));
  })
);

// Customer cancels before paying the advance
router.post(
  '/:id/cancel',
  requireAuth,
  wrap(async (req, res) => {
    const fr = await load(req.params.id);
    ensureCustomer(fr, req.user);
    ensureStatus(fr, 'open', 'accepted');
    fr.status = 'cancelled';
    await fr.save();
    res.json(await present(fr, req.user));
  })
);

// ---- customer pays the advance (simulated payment) ----
router.post(
  '/:id/pay-advance',
  requireAuth,
  wrap(async (req, res) => {
    const fr = await load(req.params.id);
    ensureCustomer(fr, req.user);
    ensureStatus(fr, 'accepted');
    fr.payments.push({ type: 'advance', amount: fr.advanceAmount, ref: simRef() });
    fr.status = 'funded';
    fr.fundedAt = new Date();
    await fr.save();
    res.json(await present(fr, req.user));
  })
);

// ---- farmer posts a progress update, optionally with a photo ----
router.post(
  '/:id/updates',
  requireAuth,
  upload.single('photo'),
  wrap(async (req, res) => {
    const fr = await load(req.params.id);
    ensureFarmer(fr, req.user);
    ensureStatus(fr, 'funded');
    const text = (req.body.text || '').trim();
    if (!text && !req.file) throw new HttpError(400, 'Add a note or a photo');
    fr.updates.push({ text, imageUrl: req.file ? `/uploads/${req.file.filename}` : undefined });
    await fr.save();
    res.status(201).json(await present(fr, req.user));
  })
);

router.post(
  '/:id/harvested',
  requireAuth,
  wrap(async (req, res) => {
    const fr = await load(req.params.id);
    ensureFarmer(fr, req.user);
    ensureStatus(fr, 'funded');
    if (!fr.updates.length) throw new HttpError(400, 'Post at least one progress update before marking harvest');
    fr.status = 'harvested';
    fr.harvestedAt = new Date();
    await fr.save();
    res.json(await present(fr, req.user));
  })
);

// ---- customer pays the balance + delivery, completing the request (simulated) ----
router.post(
  '/:id/pay-balance',
  requireAuth,
  wrap(async (req, res) => {
    const fr = await load(req.params.id);
    ensureCustomer(fr, req.user);
    ensureStatus(fr, 'harvested');
    fr.payments.push({ type: 'balance', amount: fr.balanceAmount, ref: simRef() });
    fr.status = 'completed';
    fr.completedAt = new Date();
    await fr.save();
    res.json(await present(fr, req.user));
  })
);

export default router;
