import { Router } from 'express';
import crypto from 'node:crypto';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { deliveryQuote, round2 } from '../utils/delivery.js';
import { wrap, HttpError } from '../utils/wrap.js';

const router = Router();

const FARMER_TRANSITIONS = {
  placed: ['accepted', 'cancelled'],
  accepted: ['shipped', 'cancelled'],
  shipped: ['delivered'],
};
const CUSTOMER_TRANSITIONS = { placed: ['cancelled'] };

// Price preview for a product + quantity (items + distance-based delivery)
router.get(
  '/quote',
  requireAuth,
  requireRole('customer'),
  wrap(async (req, res) => {
    const qty = Number(req.query.quantityKg);
    const product = await Product.findById(req.query.productId).populate('farmer');
    if (!product || !(qty > 0)) throw new HttpError(400, 'Product and quantity are required');
    const { distanceKm, deliveryFee } = deliveryQuote(product.farmer.location, req.user.location);
    const itemsTotal = round2(qty * product.pricePerKg);
    res.json({ itemsTotal, distanceKm, deliveryFee, total: round2(itemsTotal + deliveryFee) });
  })
);

router.post(
  '/',
  requireAuth,
  requireRole('customer'),
  wrap(async (req, res) => {
    const { productId, quantityKg, deliveryAddress } = req.body;
    const qty = Number(quantityKg);
    if (!(qty > 0)) throw new HttpError(400, 'Enter a valid quantity');

    const product = await Product.findById(productId).populate('farmer');
    if (!product || !product.available) throw new HttpError(404, 'Product is not available');
    if (qty < product.minOrderKg) throw new HttpError(400, `Minimum order is ${product.minOrderKg} kg`);

    // Atomic stock decrement so two customers cannot oversell the same stock
    const reserved = await Product.findOneAndUpdate(
      { _id: product._id, available: true, quantityKg: { $gte: qty } },
      { $inc: { quantityKg: -qty } }
    );
    if (!reserved) throw new HttpError(400, 'Not enough stock available');

    const { distanceKm, deliveryFee } = deliveryQuote(product.farmer.location, req.user.location);
    const itemsTotal = round2(qty * product.pricePerKg);

    const order = await Order.create({
      customer: req.user._id,
      farmer: product.farmer._id,
      product: product._id,
      productName: product.name,
      isOrganic: product.isOrganic,
      pricePerKg: product.pricePerKg,
      quantityKg: qty,
      itemsTotal,
      distanceKm,
      deliveryFee,
      total: round2(itemsTotal + deliveryFee),
      deliveryAddress: deliveryAddress || req.user.address,
      paymentRef: 'SIM-' + crypto.randomBytes(4).toString('hex').toUpperCase(),
    });
    res.status(201).json(order);
  })
);

router.get(
  '/mine',
  requireAuth,
  wrap(async (req, res) => {
    const filter = req.user.role === 'farmer' ? { farmer: req.user._id } : { customer: req.user._id };
    const orders = await Order.find(filter)
      .sort('-createdAt')
      .populate('customer', 'name phone')
      .populate('farmer', 'name phone ratingAvg ratingCount');
    res.json(orders);
  })
);

router.patch(
  '/:id/status',
  requireAuth,
  wrap(async (req, res) => {
    const { status } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) throw new HttpError(404, 'Order not found');

    const isFarmer = req.user.role === 'farmer' && String(order.farmer) === String(req.user._id);
    const isCustomer = req.user.role === 'customer' && String(order.customer) === String(req.user._id);
    if (!isFarmer && !isCustomer) throw new HttpError(403, 'Not your order');

    const allowed = (isFarmer ? FARMER_TRANSITIONS : CUSTOMER_TRANSITIONS)[order.status] || [];
    if (!allowed.includes(status)) throw new HttpError(400, `Cannot change from ${order.status} to ${status}`);

    order.status = status;
    if (status === 'cancelled') {
      order.paymentStatus = 'refunded';
      await Product.updateOne({ _id: order.product }, { $inc: { quantityKg: order.quantityKg } });
    }
    await order.save();
    res.json(order);
  })
);

export default router;
