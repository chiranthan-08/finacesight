import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema(
  {
    transactionId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    idempotencyKey: {
      type: String,
      unique: true,
      sparse: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['transfer', 'deposit', 'withdrawal', 'bill_payment', 'card_payment'],
      required: true,
      index: true,
    },
    category: {
      type: String,
      default: 'Transfer',
      index: true,
    },
    status: {
      type: String,
      enum: ['success', 'pending', 'failed'],
      default: 'success',
      index: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0.01,
    },
    fee: {
      type: Number,
      default: 0,
      min: 0,
    },
    currency: {
      type: String,
      default: 'USD',
    },
    senderUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    senderAccountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Account',
      default: null,
      index: true,
    },
    senderAccountCode: { type: String, default: '' },
    senderName: { type: String, default: 'External Source' },
    receiverUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    receiverAccountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Account',
      default: null,
      index: true,
    },
    receiverAccountCode: { type: String, default: '' },
    receiverName: { type: String, default: 'External Destination' },
    cardId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Card',
      default: null,
      index: true,
    },
    description: {
      type: String,
      default: '',
      maxlength: 280,
    },
    gatewayMethod: {
      type: String,
      default: '',
    },
    referenceCode: {
      type: String,
      default: '',
    },
    balanceAfterSender: {
      type: Number,
      default: null,
    },
    balanceAfterReceiver: {
      type: Number,
      default: null,
    },
    flagged: {
      type: Boolean,
      default: false,
      index: true,
    },
    flagReason: {
      type: String,
      default: '',
    },
    isSimulated: {
      type: Boolean,
      default: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
    collection: 'transactions',
  }
);

transactionSchema.index({ createdAt: -1 });
transactionSchema.index({ senderUserId: 1, createdAt: -1 });
transactionSchema.index({ receiverUserId: 1, createdAt: -1 });

export const Transaction = mongoose.model('Transaction', transactionSchema);
