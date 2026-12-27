import mongoose from 'mongoose';

const accountSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    accountId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    accountNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    accountName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    accountType: {
      type: String,
      enum: ['checking', 'savings', 'business', 'investment'],
      default: 'checking',
    },
    currency: {
      type: String,
      default: 'USD',
      uppercase: true,
    },
    balance: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    availableBalance: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    dailyTransferLimit: {
      type: Number,
      default: 25000,
      min: 100,
    },
    interestRate: {
      type: Number,
      default: 0.4,
    },
    isPrimary: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ['active', 'frozen', 'closed'],
      default: 'active',
      index: true,
    },
    isSimulated: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: 'accounts',
  }
);

accountSchema.index({ userId: 1, isPrimary: -1, createdAt: 1 });

export const Account = mongoose.model('Account', accountSchema);
