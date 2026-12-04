import mongoose from 'mongoose';

// One pending code per user per channel. Only a hash of the code is stored.
const otpSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  channel: { type: String, enum: ['email', 'phone'], required: true },
  target: { type: String, required: true }, // the email address or phone number the code was sent to
  codeHash: { type: String, required: true },
  attempts: { type: Number, default: 0 },
  lastSentAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true },
});

otpSchema.index({ user: 1, channel: 1 }, { unique: true });
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // Mongo deletes expired codes automatically

export default mongoose.model('Otp', otpSchema);
