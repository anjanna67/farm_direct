import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    farmer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['grain', 'vegetable', 'fruit', 'pulse', 'spice', 'other'],
      default: 'other',
    },
    isOrganic: { type: Boolean, default: false },
    description: { type: String, trim: true },
    pricePerKg: { type: Number, required: true, min: 0 },
    quantityKg: { type: Number, required: true, min: 0 },
    minOrderKg: { type: Number, default: 1, min: 0 },
    harvestDate: Date,
    available: { type: Boolean, default: true },
  },
  { timestamps: true }
);

productSchema.index({ name: 'text', description: 'text' });

export default mongoose.model('Product', productSchema);
