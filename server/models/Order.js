import mongoose from 'mongoose';

const orderSchema = new mongoose.Schema(
  {
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    farmer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },

    // Snapshots, so later product edits never change past orders
    productName: String,
    isOrganic: Boolean,
    pricePerKg: Number,
    quantityKg: Number,

    itemsTotal: Number,
    distanceKm: Number,
    deliveryFee: Number,
    total: Number,

    deliveryAddress: String,
    status: {
      type: String,
      enum: ['placed', 'accepted', 'shipped', 'delivered', 'cancelled'],
      default: 'placed',
    },
    // Payments are simulated in this version (see README)
    paymentStatus: { type: String, enum: ['paid', 'refunded'], default: 'paid' },
    paymentRef: String,
    reviewed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.model('Order', orderSchema);
