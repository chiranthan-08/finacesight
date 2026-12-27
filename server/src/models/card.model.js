import mongoose from 'mongoose';

const cardSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    accountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Account',
      required: true,
      index: true,
    },
    label: {
      type: String,
      default: 'Finova Virtual Debit',
      trim: true,
      maxlength: 50,
    },
    cardHolderName: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    cardNumberMasked: {
      type: String,
      required: true,
    },
    cardNumberSimulated: {
      type: String,
      required: true,
    },
    last4: {
      type: String,
      required: true,
    },
    brand: {
      type: String,
      enum: ['Visa', 'Mastercard'],
      default: 'Visa',
    },
    cardType: {
      type: String,
      enum: ['virtual_debit'],
      default: 'virtual_debit',
    },
    expiryMonth: {
      type: String,
      required: true,
    },
    expiryYear: {
      type: String,
      required: true,
    },
    cvvSimulated: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['active', 'frozen', 'cancelled'],
      default: 'active',
      index: true,
    },
    theme: {
      type: String,
      enum: ['navy', 'midnight', 'royal', 'emerald'],
      default: 'navy',
    },
    spendingLimit: {
      type: Number,
      default: 5000,
      min: 100,
    },
    controls: {
      onlinePayments: { type: Boolean, default: true },
      internationalPayments: { type: Boolean, default: false },
      contactless: { type: Boolean, default: true },
    },
    isSimulated: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: 'cards',
  }
);

export const Card = mongoose.model('Card', cardSchema);
