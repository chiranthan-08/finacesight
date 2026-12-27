import mongoose from 'mongoose';

const budgetSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
    },
    monthlyLimit: {
      type: Number,
      required: true,
      min: 1,
    },
    month: {
      type: String,
      default: 'recurring', // 'YYYY-MM' or 'recurring'
      trim: true,
    },
    alertThreshold: {
      type: Number,
      default: 80,
      min: 10,
      max: 100,
    },
    color: {
      type: String,
      default: '#2563EB',
    },
  },
  {
    timestamps: true,
    collection: 'budgets',
  }
);

budgetSchema.index({ userId: 1, category: 1, month: 1 }, { unique: true });

export const Budget = mongoose.model('Budget', budgetSchema);
