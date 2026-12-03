import mongoose from 'mongoose';

const updateSchema = new mongoose.Schema(
  {
    text: { type: String, trim: true },
    imageUrl: String,
    at: { type: Date, default: Date.now },
  },
  { _id: true }
);

const paymentSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['advance', 'balance'] },
    amount: Number,
    ref: String,
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

// Customer-funded farming: a customer posts a requirement, a verified farmer accepts,
// the customer pays an advance, the farmer posts progress, then harvest and final payment.
const fundingSchema = new mongoose.Schema(
  {
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    farmer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },

    crop: { type: String, required: true, trim: true }, // e.g. "Organic Sona Masuri paddy"
    isOrganic: { type: Boolean, default: true },
    quantityKg: { type: Number, required: true, min: 1 },
    pricePerKg: { type: Number, required: true, min: 0 }, // customer's offered price
    advancePercent: { type: Number, default: 30, min: 10, max: 70 },
    expectedHarvestDate: Date,
    notes: String,

    // Filled in when a farmer accepts
    produceTotal: Number,
    advanceAmount: Number,
    deliveryFee: Number,
    distanceKm: Number,
    balanceAmount: Number, // produceTotal - advance + deliveryFee

    status: {
      type: String,
      enum: ['open', 'accepted', 'funded', 'harvested', 'completed', 'cancelled'],
      default: 'open',
      index: true,
    },
    updates: [updateSchema],
    payments: [paymentSchema],

    deliveryAddress: String,
    acceptedAt: Date,
    fundedAt: Date,
    harvestedAt: Date,
    completedAt: Date,
    reviewed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.model('FundingRequest', fundingSchema);
