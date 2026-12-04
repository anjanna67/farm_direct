import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    phone: { type: String, trim: true },
    role: { type: String, enum: ['farmer', 'customer', 'admin'], required: true },

    // Contact verification by one-time code (separate from the admin's ID verification below)
    emailVerified: { type: Boolean, default: false },
    phoneVerified: { type: Boolean, default: false },
    address: { type: String, trim: true },
    location: { lat: Number, lng: Number },

    // Verification: farmers cannot list products or accept funded-farming requests until verified.
    verification: {
      status: { type: String, enum: ['pending', 'verified', 'rejected'], default: 'pending' },
      idType: String, // e.g. Aadhaar, Land record (Pattadar passbook), FPO membership
      idNumber: String,
      note: String, // admin note, e.g. rejection reason
      submittedAt: Date,
      reviewedAt: Date,
    },

    // Reputation (updated whenever a customer leaves a review)
    ratingAvg: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.password;
    delete ret.__v;
    return ret;
  },
});

export default mongoose.model('User', userSchema);
