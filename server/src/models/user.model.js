import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
      index: true,
    },
    status: {
      type: String,
      enum: ['active', 'suspended'],
      default: 'active',
      index: true,
    },
    phone: { type: String, default: '', trim: true },
    address: { type: String, default: '', trim: true },
    city: { type: String, default: '', trim: true },
    country: { type: String, default: 'United States', trim: true },
    bio: { type: String, default: '', maxlength: 240 },
    avatarColor: { type: String, default: '#2563EB' },
    isEmailVerified: { type: Boolean, default: false },
    emailVerificationTokenHash: { type: String, select: false },
    emailVerificationTokenRaw: { type: String, select: false }, // Only for simulated environment preview
    emailVerificationExpires: { type: Date },
    passwordResetTokenHash: { type: String, select: false },
    passwordResetTokenRaw: { type: String, select: false }, // Only for simulated environment preview
    passwordResetExpires: { type: Date },
    lowBalanceThreshold: { type: Number, default: 500, min: 0 },
    primaryAccountId: { type: mongoose.Schema.Types.ObjectId, ref: 'Account', default: null },
    lastLoginAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'users',
  }
);

userSchema.methods.comparePassword = async function comparePassword(plainPassword) {
  return bcrypt.compare(plainPassword, this.passwordHash);
};

userSchema.statics.hashPassword = async function hashPassword(plainPassword) {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(plainPassword, salt);
};

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    status: this.status,
    phone: this.phone,
    address: this.address,
    city: this.city,
    country: this.country,
    bio: this.bio,
    avatarColor: this.avatarColor,
    isEmailVerified: this.isEmailVerified,
    lowBalanceThreshold: this.lowBalanceThreshold,
    primaryAccountId: this.primaryAccountId,
    lastLoginAt: this.lastLoginAt,
    createdAt: this.createdAt,
  };
};

export const User = mongoose.model('User', userSchema);
