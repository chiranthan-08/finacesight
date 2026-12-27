import crypto from 'crypto';

export function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function generateTransactionId(prefix = 'TXN') {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `${prefix}-${datePart}-${rand}`;
}

export function generatePaymentId() {
  return generateTransactionId('PAY');
}

export function generateReceiptNumber() {
  const num = crypto.randomInt(10000000, 99999999);
  return `RCPT-${num}`;
}

export function generateAccountNumber() {
  const p1 = crypto.randomInt(1000, 9999);
  const p2 = crypto.randomInt(1000, 9999);
  const p3 = crypto.randomInt(1000, 9999);
  return `FNV-${p1}-${p2}-${p3}`;
}

export function generateAccountId() {
  const digits = crypto.randomInt(100000, 999999);
  return `FIN${digits}`;
}

export function generateFictionalCardNumber(brand = 'Visa') {
  // Always uses clearly fictional demo ranges: 4000 (Visa test) or 5100 (Mastercard test)
  const prefix = brand === 'Mastercard' ? '5100' : '4000';
  const b2 = String(crypto.randomInt(1000, 9999));
  const b3 = String(crypto.randomInt(1000, 9999));
  const b4 = String(crypto.randomInt(1000, 9999));
  const raw = `${prefix}${b2}${b3}${b4}`;
  return {
    formatted: `${prefix} ${b2} ${b3} ${b4}`,
    masked: `${prefix} •••• •••• ${b4}`,
    last4: b4,
    raw,
  };
}

export function generateFictionalCvv() {
  return String(crypto.randomInt(100, 999));
}

export function generateRandomToken() {
  return crypto.randomBytes(24).toString('hex');
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function pickAvatarColor(seed = '') {
  const palette = [
    '#2563EB', '#0F1E3A', '#0D9488', '#4F46E5', '#0284C7', '#7C3AED', '#059669', '#D97706',
  ];
  let sum = 0;
  for (let i = 0; i < seed.length; i += 1) sum += seed.charCodeAt(i);
  return palette[sum % palette.length];
}

export function currentMonthKey(date = new Date()) {
  return date.toISOString().slice(0, 7);
}

export function escapeRegex(str = '') {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
