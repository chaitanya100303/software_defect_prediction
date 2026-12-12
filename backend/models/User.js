const mongoose = require('mongoose');

const riskBandSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    maxRisk: { type: Number, required: true, min: 0, max: 1.05 },
    color: { type: String, default: 'slate' },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    riskBands: {
      type: [riskBandSchema],
      default: [
        { name: 'Low', maxRisk: 0.3, color: 'emerald' },
        { name: 'Moderate', maxRisk: 0.6, color: 'amber' },
        { name: 'High', maxRisk: 1.01, color: 'rose' },
      ],
    },
  },
  {
    timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
  }
);

module.exports = mongoose.model('User', userSchema);
