// Persistent Client-Side Simulated Banking Engine
// Automatically used when Finova runs on static hosting (e.g., Netlify) without a live Express/MongoDB backend.
// Stores all users, accounts, transactions, payments, notifications, budgets, and virtual cards in localStorage.

const DB_KEY = 'finova_standalone_db_v1';
const LARGE_TX_THRESHOLD = 5000;

const BILL_PROVIDERS = [
  { category: 'electricity', label: 'Electricity Bill', providers: ['Pacific Grid Power', 'National Electric Co.', 'BrightWatt Energy'], placeholder: 'Meter / Consumer ID (e.g. ELC-991042)', suggestedAmount: 124.5 },
  { category: 'water', label: 'Water Bill', providers: ['Metro Water Works', 'ClearFlow Utilities', 'City Aqua Service'], placeholder: 'Account ID (e.g. WTR-330189)', suggestedAmount: 48.0 },
  { category: 'mobile', label: 'Mobile Recharge', providers: ['ClearSignal Mobile', 'SkyTel 5G', 'Horizon Wireless'], placeholder: 'Mobile Number (e.g. +14155550192)', suggestedAmount: 45.0 },
  { category: 'internet', label: 'Internet Bill', providers: ['FiberWave Broadband', 'SwiftNet Fiber', 'Orbit Cable'], placeholder: 'Subscriber ID (e.g. NET-221908)', suggestedAmount: 79.99 },
  { category: 'shopping', label: 'Shopping Payment', providers: ['Nordic Home & Gear', 'TechNova Store', 'UrbanStyle Market'], placeholder: 'Order / Invoice # (e.g. ORD-44901)', suggestedAmount: 159.0 },
  { category: 'education', label: 'Education Fees', providers: ['CloudScale Academy', 'State University Tuition', 'GlobalEd Institute'], placeholder: 'Student ID (e.g. EDU-55012)', suggestedAmount: 490.0 },
  { category: 'rent', label: 'Rent Payment', providers: ['Bayview Residences', 'Harborview Apartments', 'Oakwood Properties'], placeholder: 'Unit / Lease # (e.g. RENT-4402)', suggestedAmount: 1850.0 },
];

const BILL_CATEGORY_LABELS = {
  electricity: 'Electricity',
  water: 'Water',
  mobile: 'Mobile',
  internet: 'Internet',
  shopping: 'Shopping',
  education: 'Education',
  rent: 'Rent',
};

const roundMoney = (v) => Math.round((Number(v) + Number.EPSILON) * 100) / 100;
const randHex = (len = 8) => Array.from({ length: len }, () => Math.floor(Math.random() * 16).toString(16)).join('').toUpperCase();
const randDigits = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const genObjectId = () => randHex(24).toLowerCase();
const genTxId = (prefix = 'TXN') => `${prefix}-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${randHex(8)}`;
const genReceipt = () => `RCPT-${randDigits(10000000, 99999999)}`;
const genAccId = () => `FIN${randDigits(100000, 999999)}`;
const genAccNum = () => `FNV-${randDigits(1000, 9999)}-${randDigits(1000, 9999)}-${randDigits(1000, 9999)}`;
const genCardNum = (brand = 'Visa') => {
  const p = brand === 'Mastercard' ? '5100' : '4000';
  const b2 = String(randDigits(1000, 9999));
  const b3 = String(randDigits(1000, 9999));
  const b4 = String(randDigits(1000, 9999));
  return { formatted: `${p} ${b2} ${b3} ${b4}`, masked: `${p} •••• •••• ${b4}`, last4: b4 };
};
const pickColor = (seed = '') => {
  const palette = ['#2563EB', '#0F1E3A', '#0D9488', '#4F46E5', '#0284C7', '#7C3AED', '#059669', '#D97706'];
  let sum = 0;
  for (let i = 0; i < seed.length; i += 1) sum += seed.charCodeAt(i);
  return palette[sum % palette.length];
};
const hashPw = (pw) => {
  let h = 2166136261;
  const s = `finova_salt_v1:${pw}`;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv_${(h >>> 0).toString(16)}`;
};
const encodeToken = (userId) => `finova_local.${btoa(JSON.stringify({ sub: userId, iat: Date.now() }))}`;
const decodeToken = (token) => {
  if (!token || !token.startsWith('finova_local.')) return null;
  try {
    return JSON.parse(atob(token.slice('finova_local.'.length)));
  } catch {
    return null;
  }
};
const daysAgoIso = (n, hoursOffset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(Math.max(1, Math.min(22, 10 + hoursOffset)), randDigits(0, 50), 0, 0);
  return d.toISOString();
};
const safeUser = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  role: u.role,
  status: u.status,
  phone: u.phone || '',
  address: u.address || '',
  city: u.city || '',
  country: u.country || 'United States',
  bio: u.bio || '',
  avatarColor: u.avatarColor || '#2563EB',
  isEmailVerified: Boolean(u.isEmailVerified),
  lowBalanceThreshold: u.lowBalanceThreshold ?? 500,
  primaryAccountId: u.primaryAccountId || null,
  lastLoginAt: u.lastLoginAt || null,
  createdAt: u.createdAt,
});

function createSeedDatabase() {
  const alexId = 'u_alex_001';
  const mayaId = 'u_maya_002';
  const liamId = 'u_liam_003';
  const priyaId = 'u_priya_004';
  const adminId = 'u_admin_005';
  const now = new Date().toISOString();

  const users = [
    {
      _id: alexId, name: 'Alex Morgan', email: 'alex@finova.demo', passwordHash: hashPw('Demo@1234'),
      role: 'user', status: 'active', phone: '+1 (415) 555-0192', address: '420 Market Street, Suite 900',
      city: 'San Francisco', country: 'United States', bio: 'Product designer managing personal savings & household bills.',
      avatarColor: '#2563EB', isEmailVerified: true, lowBalanceThreshold: 500, primaryAccountId: 'acc_alex_1', createdAt: daysAgoIso(180),
    },
    {
      _id: mayaId, name: 'Maya Patel', email: 'maya@finova.demo', passwordHash: hashPw('Demo@1234'),
      role: 'user', status: 'active', phone: '+1 (212) 555-0148', address: '75 Hudson Street',
      city: 'New York', country: 'United States', bio: 'Software engineer & freelance consultant.',
      avatarColor: '#0D9488', isEmailVerified: true, lowBalanceThreshold: 600, primaryAccountId: 'acc_maya_1', createdAt: daysAgoIso(160),
    },
    {
      _id: liamId, name: 'Liam Chen', email: 'liam@finova.demo', passwordHash: hashPw('Demo@1234'),
      role: 'user', status: 'active', phone: '+1 (312) 555-0167', address: '233 S Wacker Drive',
      city: 'Chicago', country: 'United States', bio: 'Small business founder & angel advisor.',
      avatarColor: '#4F46E5', isEmailVerified: true, lowBalanceThreshold: 1000, primaryAccountId: 'acc_liam_1', createdAt: daysAgoIso(150),
    },
    {
      _id: priyaId, name: 'Priya Sharma', email: 'priya@finova.demo', passwordHash: hashPw('Demo@1234'),
      role: 'user', status: 'active', phone: '+1 (512) 555-0115', address: '100 Congress Ave',
      city: 'Austin', country: 'United States', bio: 'Marketing lead & traveler.',
      avatarColor: '#7C3AED', isEmailVerified: true, lowBalanceThreshold: 400, primaryAccountId: 'acc_priya_1', createdAt: daysAgoIso(130),
    },
    {
      _id: adminId, name: 'Finova Admin', email: 'admin@finova.demo', passwordHash: hashPw('Admin@1234'),
      role: 'admin', status: 'active', phone: '+1 (800) 555-0199', address: '1 Finova Plaza',
      city: 'San Francisco', country: 'United States', bio: 'Platform Risk & Operations Administrator.',
      avatarColor: '#0F1E3A', isEmailVerified: true, lowBalanceThreshold: 500, primaryAccountId: 'acc_admin_1', createdAt: daysAgoIso(200),
    },
  ];

  const accounts = [
    { _id: 'acc_alex_1', userId: alexId, accountId: 'FIN100001', accountNumber: 'FNV-4102-8834-1129', accountName: 'Primary Checking', accountType: 'checking', currency: 'USD', balance: 14850.75, availableBalance: 14850.75, dailyTransferLimit: 25000, interestRate: 0.45, isPrimary: true, status: 'active', isSimulated: true, createdAt: daysAgoIso(180) },
    { _id: 'acc_alex_2', userId: alexId, accountId: 'FIN100002', accountNumber: 'FNV-4102-9910-5482', accountName: 'High-Yield Savings', accountType: 'savings', currency: 'USD', balance: 28400.0, availableBalance: 28400.0, dailyTransferLimit: 15000, interestRate: 4.25, isPrimary: false, status: 'active', isSimulated: true, createdAt: daysAgoIso(170) },
    { _id: 'acc_maya_1', userId: mayaId, accountId: 'FIN200001', accountNumber: 'FNV-5209-4418-7731', accountName: 'Everyday Checking', accountType: 'checking', currency: 'USD', balance: 9620.4, availableBalance: 9620.4, dailyTransferLimit: 20000, interestRate: 0.45, isPrimary: true, status: 'active', isSimulated: true, createdAt: daysAgoIso(160) },
    { _id: 'acc_liam_1', userId: liamId, accountId: 'FIN300001', accountNumber: 'FNV-6315-2280-9045', accountName: 'Business Checking', accountType: 'business', currency: 'USD', balance: 42380.25, availableBalance: 42380.25, dailyTransferLimit: 50000, interestRate: 0.85, isPrimary: true, status: 'active', isSimulated: true, createdAt: daysAgoIso(150) },
    { _id: 'acc_priya_1', userId: priyaId, accountId: 'FIN400001', accountNumber: 'FNV-7418-6602-3194', accountName: 'Personal Checking', accountType: 'checking', currency: 'USD', balance: 5410.5, availableBalance: 5410.5, dailyTransferLimit: 15000, interestRate: 0.45, isPrimary: true, status: 'active', isSimulated: true, createdAt: daysAgoIso(130) },
    { _id: 'acc_admin_1', userId: adminId, accountId: 'FIN900001', accountNumber: 'FNV-9999-1000-0001', accountName: 'Treasury Ops', accountType: 'business', currency: 'USD', balance: 250000.0, availableBalance: 250000.0, dailyTransferLimit: 100000, interestRate: 1.5, isPrimary: true, status: 'active', isSimulated: true, createdAt: daysAgoIso(200) },
  ];

  const c1 = genCardNum('Visa');
  const c2 = genCardNum('Mastercard');
  const c3 = genCardNum('Visa');
  const c4 = genCardNum('Mastercard');
  const cards = [
    { _id: 'card_alex_1', userId: alexId, accountId: 'acc_alex_1', label: 'Everyday Virtual Visa', cardHolderName: 'ALEX MORGAN', cardNumberMasked: c1.masked, cardNumberSimulated: c1.formatted, last4: c1.last4, brand: 'Visa', expiryMonth: '08', expiryYear: '2029', cvvSimulated: String(randDigits(100, 999)), status: 'active', theme: 'navy', spendingLimit: 5000, controls: { onlinePayments: true, internationalPayments: true, contactless: true }, isSimulated: true, createdAt: daysAgoIso(120) },
    { _id: 'card_alex_2', userId: alexId, accountId: 'acc_alex_2', label: 'Travel Reserve Card', cardHolderName: 'ALEX MORGAN', cardNumberMasked: c2.masked, cardNumberSimulated: c2.formatted, last4: c2.last4, brand: 'Mastercard', expiryMonth: '11', expiryYear: '2030', cvvSimulated: String(randDigits(100, 999)), status: 'active', theme: 'royal', spendingLimit: 8000, controls: { onlinePayments: true, internationalPayments: false, contactless: true }, isSimulated: true, createdAt: daysAgoIso(90) },
    { _id: 'card_maya_1', userId: mayaId, accountId: 'acc_maya_1', label: 'Maya Digital Visa', cardHolderName: 'MAYA PATEL', cardNumberMasked: c3.masked, cardNumberSimulated: c3.formatted, last4: c3.last4, brand: 'Visa', expiryMonth: '04', expiryYear: '2029', cvvSimulated: String(randDigits(100, 999)), status: 'active', theme: 'emerald', spendingLimit: 4000, controls: { onlinePayments: true, internationalPayments: false, contactless: true }, isSimulated: true, createdAt: daysAgoIso(80) },
    { _id: 'card_liam_1', userId: liamId, accountId: 'acc_liam_1', label: 'Business Expense Card', cardHolderName: 'LIAM CHEN', cardNumberMasked: c4.masked, cardNumberSimulated: c4.formatted, last4: c4.last4, brand: 'Mastercard', expiryMonth: '09', expiryYear: '2030', cvvSimulated: String(randDigits(100, 999)), status: 'active', theme: 'midnight', spendingLimit: 15000, controls: { onlinePayments: true, internationalPayments: true, contactless: true }, isSimulated: true, createdAt: daysAgoIso(70) },
  ];

  const makeTx = (r) => ({
    _id: genObjectId(),
    transactionId: genTxId(r.type === 'deposit' ? 'DEP' : r.type === 'withdrawal' ? 'WDR' : r.type === 'bill_payment' ? 'PAYTX' : 'TXN'),
    referenceCode: genReceipt(),
    currency: 'USD',
    fee: 0,
    flagged: false,
    flagReason: '',
    isSimulated: true,
    metadata: {},
    ...r,
  });

  const transactions = [
    makeTx({ type: 'deposit', category: 'Salary', status: 'success', amount: 6850, senderUserId: null, senderName: 'Horizon Labs Payroll', senderAccountCode: 'EXT-PAYROLL', receiverUserId: alexId, receiverAccountId: 'acc_alex_1', receiverAccountCode: 'FIN100001', receiverName: 'Alex Morgan', description: 'Monthly salary direct deposit', gatewayMethod: 'Direct Deposit (Simulated)', createdAt: daysAgoIso(2, -1) }),
    makeTx({ type: 'bill_payment', category: 'Rent', status: 'success', amount: 1850, senderUserId: alexId, senderAccountId: 'acc_alex_1', senderAccountCode: 'FIN100001', senderName: 'Alex Morgan', receiverUserId: null, receiverName: 'Bayview Residences', receiverAccountCode: 'RENT-4402', description: 'Monthly apartment rent payment', createdAt: daysAgoIso(3, 2) }),
    makeTx({ type: 'bill_payment', category: 'Electricity', status: 'success', amount: 142.6, senderUserId: alexId, senderAccountId: 'acc_alex_1', senderAccountCode: 'FIN100001', senderName: 'Alex Morgan', receiverUserId: null, receiverName: 'Pacific Grid Power', receiverAccountCode: 'ELC-991042', description: 'Electricity utility bill', createdAt: daysAgoIso(5, 1) }),
    makeTx({ type: 'bill_payment', category: 'Internet', status: 'success', amount: 79.99, senderUserId: alexId, senderAccountId: 'acc_alex_1', senderAccountCode: 'FIN100001', senderName: 'Alex Morgan', receiverUserId: null, receiverName: 'FiberWave Broadband', receiverAccountCode: 'NET-221908', description: 'Gigabit home internet plan', createdAt: daysAgoIso(6, 0) }),
    makeTx({ type: 'transfer', category: 'Transfer', status: 'success', amount: 420, senderUserId: alexId, senderAccountId: 'acc_alex_1', senderAccountCode: 'FIN100001', senderName: 'Alex Morgan', receiverUserId: mayaId, receiverAccountId: 'acc_maya_1', receiverAccountCode: 'FIN200001', receiverName: 'Maya Patel', description: 'Shared weekend trip expenses', createdAt: daysAgoIso(7, 4) }),
    makeTx({ type: 'card_payment', category: 'Shopping', status: 'success', amount: 348.9, cardId: 'card_alex_1', senderUserId: alexId, senderAccountId: 'acc_alex_1', senderAccountCode: 'FIN100001', senderName: 'Alex Morgan', receiverUserId: null, receiverName: 'Nordic Home & Gear', receiverAccountCode: 'SHOP-8821', description: 'Online desk accessories order', createdAt: daysAgoIso(8, 3) }),
    makeTx({ type: 'card_payment', category: 'Dining', status: 'success', amount: 86.4, cardId: 'card_alex_1', senderUserId: alexId, senderAccountId: 'acc_alex_1', senderAccountCode: 'FIN100001', senderName: 'Alex Morgan', receiverUserId: null, receiverName: 'Harbor Bistro', receiverAccountCode: 'POS-4410', description: 'Team dinner', createdAt: daysAgoIso(9, 8) }),
    makeTx({ type: 'transfer', category: 'Transfer', status: 'success', amount: 1200, senderUserId: liamId, senderAccountId: 'acc_liam_1', senderAccountCode: 'FIN300001', senderName: 'Liam Chen', receiverUserId: alexId, receiverAccountId: 'acc_alex_1', receiverAccountCode: 'FIN100001', receiverName: 'Alex Morgan', description: 'UI Design sprint invoice #204', createdAt: daysAgoIso(10, 1) }),
    makeTx({ type: 'bill_payment', category: 'Mobile', status: 'success', amount: 55.0, senderUserId: alexId, senderAccountId: 'acc_alex_1', senderAccountCode: 'FIN100001', senderName: 'Alex Morgan', receiverUserId: null, receiverName: 'ClearSignal Mobile', receiverAccountCode: 'MOB-4155550192', description: 'Unlimited 5G mobile plan', createdAt: daysAgoIso(11, -2) }),
    makeTx({ type: 'bill_payment', category: 'Water', status: 'success', amount: 48.25, senderUserId: alexId, senderAccountId: 'acc_alex_1', senderAccountCode: 'FIN100001', senderName: 'Alex Morgan', receiverUserId: null, receiverName: 'Metro Water Works', receiverAccountCode: 'WTR-330189', description: 'Monthly water utility bill', createdAt: daysAgoIso(12, 2) }),
    makeTx({ type: 'card_payment', category: 'Entertainment', status: 'success', amount: 289.0, cardId: 'card_alex_2', senderUserId: alexId, senderAccountId: 'acc_alex_2', senderAccountCode: 'FIN100002', senderName: 'Alex Morgan', receiverUserId: null, receiverName: 'City Concert Hall', receiverAccountCode: 'EVT-9012', description: 'Two VIP concert tickets', createdAt: daysAgoIso(14, 5) }),
    makeTx({ type: 'transfer', category: 'Transfer', status: 'failed', amount: 19500, senderUserId: alexId, senderAccountId: 'acc_alex_1', senderAccountCode: 'FIN100001', senderName: 'Alex Morgan', receiverUserId: liamId, receiverAccountId: 'acc_liam_1', receiverAccountCode: 'FIN300001', receiverName: 'Liam Chen', description: 'Equipment deposit attempt', flagged: true, flagReason: 'High-value failed attempt ($19,500.00)', metadata: { failureReason: 'Insufficient balance' }, createdAt: daysAgoIso(15, 3) }),
    makeTx({ type: 'deposit', category: 'Salary', status: 'success', amount: 6850, senderName: 'Horizon Labs Payroll', senderAccountCode: 'EXT-PAYROLL', receiverUserId: alexId, receiverAccountId: 'acc_alex_1', receiverAccountCode: 'FIN100001', receiverName: 'Alex Morgan', description: 'Monthly salary direct deposit', createdAt: daysAgoIso(32, -1) }),
    makeTx({ type: 'bill_payment', category: 'Rent', status: 'success', amount: 1850, senderUserId: alexId, senderAccountId: 'acc_alex_1', senderAccountCode: 'FIN100001', senderName: 'Alex Morgan', receiverName: 'Bayview Residences', receiverAccountCode: 'RENT-4402', description: 'Monthly apartment rent', createdAt: daysAgoIso(33, 0) }),
    makeTx({ type: 'bill_payment', category: 'Education', status: 'success', amount: 490, senderUserId: alexId, senderAccountId: 'acc_alex_1', senderAccountCode: 'FIN100001', senderName: 'Alex Morgan', receiverName: 'CloudScale Academy', receiverAccountCode: 'EDU-55012', description: 'Full-stack architecture course', createdAt: daysAgoIso(37, 2) }),
    makeTx({ type: 'card_payment', category: 'Shopping', status: 'success', amount: 610, cardId: 'card_alex_1', senderUserId: alexId, senderAccountId: 'acc_alex_1', senderAccountCode: 'FIN100001', senderName: 'Alex Morgan', receiverName: 'TechNova Store', receiverAccountCode: 'SHOP-1198', description: 'Monitor & dock upgrade', createdAt: daysAgoIso(40, 4) }),
    makeTx({ type: 'deposit', category: 'Salary', status: 'success', amount: 6500, senderName: 'Horizon Labs Payroll', senderAccountCode: 'EXT-PAYROLL', receiverUserId: alexId, receiverAccountId: 'acc_alex_1', receiverAccountCode: 'FIN100001', receiverName: 'Alex Morgan', description: 'Monthly salary direct deposit', createdAt: daysAgoIso(62, -1) }),
    makeTx({ type: 'bill_payment', category: 'Rent', status: 'success', amount: 1850, senderUserId: alexId, senderAccountId: 'acc_alex_1', senderAccountCode: 'FIN100001', senderName: 'Alex Morgan', receiverName: 'Bayview Residences', receiverAccountCode: 'RENT-4402', description: 'Monthly apartment rent', createdAt: daysAgoIso(63, 1) }),
    makeTx({ type: 'card_payment', category: 'Groceries', status: 'success', amount: 520.4, cardId: 'card_alex_1', senderUserId: alexId, senderAccountId: 'acc_alex_1', senderAccountCode: 'FIN100001', senderName: 'Alex Morgan', receiverName: 'FreshMarket Co.', receiverAccountCode: 'POS-9902', description: 'Monthly groceries', createdAt: daysAgoIso(66, 2) }),
    makeTx({ type: 'deposit', category: 'Salary', status: 'success', amount: 6500, senderName: 'Horizon Labs Payroll', senderAccountCode: 'EXT-PAYROLL', receiverUserId: alexId, receiverAccountId: 'acc_alex_1', receiverAccountCode: 'FIN100001', receiverName: 'Alex Morgan', description: 'Monthly salary direct deposit', createdAt: daysAgoIso(92, -1) }),
    makeTx({ type: 'bill_payment', category: 'Rent', status: 'success', amount: 1850, senderUserId: alexId, senderAccountId: 'acc_alex_1', senderAccountCode: 'FIN100001', senderName: 'Alex Morgan', receiverName: 'Bayview Residences', receiverAccountCode: 'RENT-4402', description: 'Monthly apartment rent', createdAt: daysAgoIso(94, 0) }),
    makeTx({ type: 'withdrawal', category: 'Withdrawal', status: 'success', amount: 750, senderUserId: alexId, senderAccountId: 'acc_alex_1', senderAccountCode: 'FIN100001', senderName: 'Alex Morgan', receiverName: 'Linked Chase Checking (•••• 4821)', receiverAccountCode: 'EXT-BANK', description: 'External savings sweep', createdAt: daysAgoIso(98, 2) }),
    makeTx({ type: 'deposit', category: 'Salary', status: 'success', amount: 6200, senderName: 'Horizon Labs Payroll', senderAccountCode: 'EXT-PAYROLL', receiverUserId: alexId, receiverAccountId: 'acc_alex_1', receiverAccountCode: 'FIN100001', receiverName: 'Alex Morgan', description: 'Monthly salary direct deposit', createdAt: daysAgoIso(122, -1) }),
    makeTx({ type: 'bill_payment', category: 'Rent', status: 'success', amount: 1850, senderUserId: alexId, senderAccountId: 'acc_alex_1', senderAccountCode: 'FIN100001', senderName: 'Alex Morgan', receiverName: 'Bayview Residences', receiverAccountCode: 'RENT-4402', description: 'Monthly apartment rent', createdAt: daysAgoIso(124, 1) }),
    makeTx({ type: 'transfer', category: 'Transfer', status: 'success', amount: 5800, senderUserId: liamId, senderAccountId: 'acc_liam_1', senderAccountCode: 'FIN300001', senderName: 'Liam Chen', receiverUserId: mayaId, receiverAccountId: 'acc_maya_1', receiverAccountCode: 'FIN200001', receiverName: 'Maya Patel', description: 'Q4 engineering retainer', flagged: true, flagReason: 'High-value transaction ($5,800.00)', createdAt: daysAgoIso(1, 2) }),
    makeTx({ type: 'deposit', category: 'Deposit', status: 'success', amount: 12000, senderName: 'Client Wire Settlement', senderAccountCode: 'EXT-WIRE', receiverUserId: liamId, receiverAccountId: 'acc_liam_1', receiverAccountCode: 'FIN300001', receiverName: 'Liam Chen', description: 'Business settlement wire', flagged: true, flagReason: 'Large simulated deposit ($12,000.00)', createdAt: daysAgoIso(6, -1) }),
  ];

  const catMap = { Rent: 'rent', Electricity: 'electricity', Internet: 'internet', Mobile: 'mobile', Water: 'water', Education: 'education', Shopping: 'shopping' };
  const payments = transactions
    .filter((t) => t.type === 'bill_payment' && t.senderUserId === alexId)
    .map((t) => ({
      _id: genObjectId(),
      paymentId: genTxId('PAY'),
      userId: alexId,
      accountId: t.senderAccountId,
      transactionId: t.transactionId,
      category: catMap[t.category] || 'shopping',
      providerName: t.receiverName,
      consumerNumber: t.receiverAccountCode,
      amount: t.amount,
      fee: 0,
      status: t.status,
      receiptNumber: t.referenceCode,
      description: t.description,
      paidAt: t.createdAt,
      isSimulated: true,
    }));

  const budgets = [
    { _id: 'bud_1', userId: alexId, category: 'Rent', monthlyLimit: 1900, month: 'recurring', alertThreshold: 95, color: '#0F1E3A' },
    { _id: 'bud_2', userId: alexId, category: 'Shopping', monthlyLimit: 500, month: 'recurring', alertThreshold: 80, color: '#2563EB' },
    { _id: 'bud_3', userId: alexId, category: 'Dining', monthlyLimit: 300, month: 'recurring', alertThreshold: 80, color: '#0D9488' },
    { _id: 'bud_4', userId: alexId, category: 'Entertainment', monthlyLimit: 250, month: 'recurring', alertThreshold: 80, color: '#7C3AED' },
    { _id: 'bud_5', userId: alexId, category: 'Electricity', monthlyLimit: 200, month: 'recurring', alertThreshold: 85, color: '#D97706' },
    { _id: 'bud_6', userId: alexId, category: 'Internet', monthlyLimit: 100, month: 'recurring', alertThreshold: 90, color: '#0284C7' },
  ];

  const notifications = [
    { _id: genObjectId(), userId: alexId, type: 'transfer_received', title: 'Money Received', message: 'You received $1,200.00 from Liam Chen (FIN300001) — UI Design sprint invoice #204.', severity: 'success', isRead: false, createdAt: daysAgoIso(10, 1) },
    { _id: genObjectId(), userId: alexId, type: 'deposit', title: 'Salary Direct Deposit Received', message: '$6,850.00 has been credited to Primary Checking (FIN100001).', severity: 'success', isRead: false, createdAt: daysAgoIso(2, -1) },
    { _id: genObjectId(), userId: alexId, type: 'payment_success', title: 'Rent Payment Confirmed', message: 'Paid $1,850.00 to Bayview Residences from Primary Checking.', severity: 'success', isRead: true, createdAt: daysAgoIso(3, 2) },
    { _id: genObjectId(), userId: alexId, type: 'failed_tx', title: 'Transfer Failed', message: 'Attempted transfer of $19,500.00 to Liam Chen failed due to insufficient available balance.', severity: 'error', isRead: false, createdAt: daysAgoIso(15, 3) },
  ];

  return { users, accounts, cards, transactions, payments, budgets, notifications, updatedAt: now };
}

function loadDB() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.users) && parsed.users.length > 0) return parsed;
    }
  } catch {
    // recreate cleanly
  }
  const db = createSeedDatabase();
  saveDB(db);
  return db;
}

function saveDB(db) {
  db.updatedAt = new Date().toISOString();
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

function makeErr(status, message, code = 'ERROR') {
  const err = new Error(message);
  err.response = { status, data: { message, code } };
  return err;
}

function requireUser(db, headers = {}) {
  const auth = headers.Authorization || headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : null;
  const payload = decodeToken(token);
  if (!payload?.sub) throw makeErr(401, 'Authentication required. Please sign in.', 'UNAUTHORIZED');
  const user = db.users.find((u) => u._id === payload.sub);
  if (!user) throw makeErr(401, 'Session expired. Please sign in again.', 'UNAUTHORIZED');
  if (user.status === 'suspended') throw makeErr(403, 'Your account has been suspended.', 'SUSPENDED');
  return user;
}

function populateCard(db, card) {
  const acc = db.accounts.find((a) => a._id === card.accountId);
  return {
    ...card,
    accountId: acc
      ? { _id: acc._id, accountId: acc.accountId, accountName: acc.accountName, accountType: acc.accountType, balance: acc.balance, availableBalance: acc.availableBalance }
      : card.accountId,
  };
}

function pushNotification(db, userId, type, title, message, severity = 'info', relatedTransactionId = '') {
  db.notifications.unshift({
    _id: genObjectId(),
    userId,
    type,
    title,
    message,
    severity,
    isRead: false,
    relatedTransactionId,
    createdAt: new Date().toISOString(),
  });
}

function maybeLowBalanceAlert(db, user, acc) {
  const threshold = user?.lowBalanceThreshold ?? 500;
  if (acc.availableBalance < threshold) {
    pushNotification(
      db,
      user._id,
      'low_balance',
      'Low Balance Alert',
      `Your ${acc.accountName} (${acc.accountId}) balance is now $${acc.availableBalance.toFixed(2)}, below your $${threshold.toFixed(2)} alert threshold.`,
      'warning'
    );
  }
}

function resolveRecipientAccount(db, body) {
  if (body.recipientAccountMongoId) {
    return db.accounts.find((a) => a._id === body.recipientAccountMongoId);
  }
  const q = String(body.recipientQuery || '').trim();
  if (!q) return null;
  let acc = db.accounts.find((a) => a.accountId.toUpperCase() === q.toUpperCase() || a.accountNumber === q);
  if (acc) return acc;
  const user = db.users.find((u) => u.email.toLowerCase() === q.toLowerCase());
  if (user) {
    return db.accounts.find((a) => a.userId === user._id && a.isPrimary && a.status === 'active')
      || db.accounts.find((a) => a.userId === user._id && a.status === 'active');
  }
  return null;
}

function buildSnapshot(db, userId) {
  const accounts = db.accounts.filter((a) => a.userId === userId);
  const totalBalance = roundMoney(accounts.reduce((s, a) => s + a.balance, 0));
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const prevMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);

  let monthIncome = 0;
  let monthExpenses = 0;
  let prevMonthExpenses = 0;
  const catTotals = {};
  const highExpenses = [];

  for (const tx of db.transactions) {
    if (tx.status !== 'success') continue;
    const d = new Date(tx.createdAt);
    if (d < prevMonthStart) continue;
    const isIn = tx.receiverUserId === userId;
    const isOut = tx.senderUserId === userId;
    if (isIn && isOut) continue;
    if (d >= monthStart) {
      if (isIn) monthIncome += tx.amount;
      else if (isOut) {
        monthExpenses += tx.amount;
        const cat = tx.category || 'Other';
        catTotals[cat] = roundMoney((catTotals[cat] || 0) + tx.amount);
        if (tx.amount >= 250 && ['Shopping', 'Dining', 'Entertainment', 'Subscriptions'].includes(cat)) {
          highExpenses.push({ description: tx.description || tx.receiverName, category: cat, amount: tx.amount });
        }
      }
    } else if (isOut) {
      prevMonthExpenses += tx.amount;
    }
  }

  monthIncome = roundMoney(monthIncome);
  monthExpenses = roundMoney(monthExpenses);
  prevMonthExpenses = roundMoney(prevMonthExpenses);
  const monthlySavings = roundMoney(monthIncome - monthExpenses);
  const savingsRate = monthIncome > 0 ? roundMoney((monthlySavings / monthIncome) * 100) : 0;
  const topCategories = Object.entries(catTotals)
    .map(([category, amount]) => ({ category, amount, share: monthExpenses > 0 ? roundMoney((amount / monthExpenses) * 100) : 0 }))
    .sort((a, b) => b.amount - a.amount);
  const budgetInsights = db.budgets
    .filter((b) => b.userId === userId)
    .map((b) => {
      const spent = catTotals[b.category] || 0;
      const pct = b.monthlyLimit > 0 ? roundMoney((spent / b.monthlyLimit) * 100) : 0;
      return { category: b.category, limit: b.monthlyLimit, spent, utilization: pct, status: pct >= 100 ? 'exceeded' : pct >= b.alertThreshold ? 'warning' : 'healthy' };
    });

  return {
    totalBalance,
    accountCount: accounts.length,
    monthIncome,
    monthExpenses,
    prevMonthExpenses,
    momExpenseChangePct: prevMonthExpenses > 0 ? roundMoney(((monthExpenses - prevMonthExpenses) / prevMonthExpenses) * 100) : 0,
    monthlySavings,
    savingsRate,
    discretionarySpend: roundMoney(topCategories.filter((c) => ['Shopping', 'Dining', 'Entertainment', 'Subscriptions', 'Travel'].includes(c.category)).reduce((s, c) => s + c.amount, 0)),
    topCategories,
    highExpenses: highExpenses.slice(0, 5),
    budgetInsights,
  };
}

function generateAiReply(message, snap, userName) {
  const q = message.toLowerCase();
  const top = snap.topCategories[0];
  const first = (userName || 'there').split(' ')[0];
  const fmt = (n) => `$${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  if (q.includes('summary') || q.includes('overview') || q.includes('report')) {
    return `Here is your **Monthly Financial Summary**, ${first}:\n\n• **Total Balance:** ${fmt(snap.totalBalance)} across ${snap.accountCount} account(s)\n• **Monthly Income:** ${fmt(snap.monthIncome)}\n• **Monthly Expenses:** ${fmt(snap.monthExpenses)}\n• **Net Savings:** ${fmt(snap.monthlySavings)} (${snap.savingsRate}% rate)\n• **Top Category:** ${top ? `${top.category} (${fmt(top.amount)}, ${top.share}%)` : 'No expenses yet'}\n\n**Tip:** ${snap.savingsRate >= 20 ? 'Strong savings pace! Consider moving surplus cash into High-Yield Savings.' : 'Try the 50/30/20 rule and automate a savings transfer after income arrives.'}`;
  }
  if (q.includes('unnecessary') || q.includes('waste') || q.includes('cut')) {
    const saveEst = roundMoney(snap.discretionarySpend * 0.25);
    return `I reviewed your spending for **potentially reducible expenses**:\n\n• **Discretionary Spend:** ${fmt(snap.discretionarySpend)}\n${snap.highExpenses.length ? snap.highExpenses.map((e) => `• ${e.description} — **${fmt(e.amount)}** (${e.category})`).join('\n') : '• No large discretionary spikes flagged this month.'}\n\n**Actionable Tip:** Trimming discretionary spend by 25% saves roughly **${fmt(saveEst)}/month** (${fmt(saveEst * 12)}/year).`;
  }
  if (q.includes('save') || q.includes('strategy')) {
    const target = roundMoney(Math.max(snap.monthIncome * 0.2, 200));
    return `Personalized **Saving Strategies** for ${first}:\n\n1. **20% Monthly Target:** Aim for **${fmt(target)}/mo** (currently ${fmt(snap.monthlySavings)}).\n2. **Emergency Fund:** 6 months of expenses is **${fmt(Math.max(snap.monthExpenses * 6, 3000))}**.\n3. **Bucket Strategy:** Keep bills in Checking and surplus in High-Yield Savings (4.25% APY sim).`;
  }
  if (q.includes('budget') || q.includes('recommend') || q.includes('plan')) {
    const base = snap.monthIncome > 0 ? snap.monthIncome : Math.max(snap.monthExpenses * 1.25, 3000);
    return `Recommended **50/30/20 Budget Plan** (baseline **${fmt(base)}/mo**):\n\n• **Needs (50%):** ${fmt(base * 0.5)}\n• **Wants (30%):** ${fmt(base * 0.3)}\n• **Savings (20%):** ${fmt(base * 0.2)}\n\nVisit **Budgets** to set category caps and track live progress.`;
  }
  if (q.includes('spend') || q.includes('analyze') || q.includes('category')) {
    if (!snap.topCategories.length) return 'No outgoing expenses recorded this month yet. Send a transfer or pay a bill to see your breakdown!';
    return `**Spending Breakdown** (${fmt(snap.monthExpenses)} total):\n\n${snap.topCategories.slice(0, 6).map((c, i) => `${i + 1}. **${c.category}** — ${fmt(c.amount)} (${c.share}%)`).join('\n')}`;
  }
  return `Hi ${first}! Your live balance is **${fmt(snap.totalBalance)}** with **${fmt(snap.monthIncome)}** income and **${fmt(snap.monthExpenses)}** expenses this month (${snap.savingsRate}% savings rate).\n\nTry asking: *"Give me my monthly financial summary"*, *"Analyze my spending"*, *"Identify unnecessary expenses"*, or *"Recommend a budget"*.`;
}

export async function handleStandaloneRequest(config) {
  const method = (config.method || 'get').toLowerCase();
  const rawUrl = config.url || '';
  const [pathPart, qs] = rawUrl.split('?');
  const path = pathPart.replace(/^\/api/, '').replace(/\/+$/, '') || '/';
  const params = { ...(config.params || {}) };
  if (qs) {
    new URLSearchParams(qs).forEach((v, k) => {
      if (params[k] === undefined) params[k] = v;
    });
  }
  const body = typeof config.data === 'string' ? (config.data ? JSON.parse(config.data) : {}) : (config.data || {});
  const headers = config.headers || {};
  const db = loadDB();

  const ok = (data, status = 200) => ({ data, status, statusText: 'OK', headers: {}, config });

  // Health
  if (method === 'get' && path === '/health') {
    return ok({ status: 'ok', platform: 'Finova', environment: 'standalone-browser', db: { mode: 'localStorage', supportsTransactions: true } });
  }

  // ---- AUTH ----
  if (method === 'post' && path === '/auth/register') {
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (name.length < 2) throw makeErr(400, 'Please enter your full name (at least 2 characters).');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw makeErr(400, 'Please enter a valid email address.');
    if (password.length < 6) throw makeErr(400, 'Password must be at least 6 characters.');
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      throw makeErr(409, 'An account with this email already exists. Please sign in instead.', 'EMAIL_EXISTS');
    }

    const userId = genObjectId();
    const accMongoId = genObjectId();
    const verificationToken = randHex(24).toLowerCase();
    const accCode = genAccId();
    const welcomeBalance = 1000;
    const now = new Date().toISOString();

    const user = {
      _id: userId,
      name,
      email,
      passwordHash: hashPw(password),
      role: 'user',
      status: 'active',
      phone: String(body.phone || '').trim(),
      address: '',
      city: '',
      country: 'United States',
      bio: '',
      avatarColor: pickColor(email),
      isEmailVerified: false,
      emailVerificationToken: verificationToken,
      lowBalanceThreshold: 500,
      primaryAccountId: accMongoId,
      lastLoginAt: now,
      createdAt: now,
    };

    const account = {
      _id: accMongoId,
      userId,
      accountId: accCode,
      accountNumber: genAccNum(),
      accountName: 'Primary Checking',
      accountType: 'checking',
      currency: 'USD',
      balance: welcomeBalance,
      availableBalance: welcomeBalance,
      dailyTransferLimit: 25000,
      interestRate: 0.45,
      isPrimary: true,
      status: 'active',
      isSimulated: true,
      createdAt: now,
    };

    const cNum = genCardNum('Visa');
    db.cards.push({
      _id: genObjectId(),
      userId,
      accountId: accMongoId,
      label: 'Starter Virtual Visa',
      cardHolderName: name.toUpperCase(),
      cardNumberMasked: cNum.masked,
      cardNumberSimulated: cNum.formatted,
      last4: cNum.last4,
      brand: 'Visa',
      expiryMonth: String(new Date().getMonth() + 1).padStart(2, '0'),
      expiryYear: String(new Date().getFullYear() + 4),
      cvvSimulated: String(randDigits(100, 999)),
      status: 'active',
      theme: 'navy',
      spendingLimit: 5000,
      controls: { onlinePayments: true, internationalPayments: false, contactless: true },
      isSimulated: true,
      createdAt: now,
    });

    const txId = genTxId('DEP');
    db.transactions.unshift({
      _id: genObjectId(),
      transactionId: txId,
      type: 'deposit',
      category: 'Deposit',
      status: 'success',
      amount: welcomeBalance,
      fee: 0,
      currency: 'USD',
      senderUserId: null,
      senderAccountCode: 'FNV-WELCOME',
      senderName: 'Finova Welcome Bonus (Simulated)',
      receiverUserId: userId,
      receiverAccountId: accMongoId,
      receiverAccountCode: accCode,
      receiverName: name,
      description: 'Simulated starter balance for testing Finova',
      referenceCode: genReceipt(),
      balanceAfterReceiver: welcomeBalance,
      isSimulated: true,
      createdAt: now,
    });

    db.users.push(user);
    db.accounts.push(account);
    pushNotification(db, userId, 'system', 'Welcome to Finova!', `Your Primary Checking account (${accCode}) is ready with $1,000.00 in simulated funds.`, 'success', txId);
    saveDB(db);

    return ok({
      message: 'Account created with $1,000 simulated balance!',
      token: encodeToken(userId),
      user: safeUser(user),
      accounts: [account],
      simulatedVerificationToken: verificationToken,
    }, 201);
  }

  if (method === 'post' && path === '/auth/login') {
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const user = db.users.find((u) => u.email.toLowerCase() === email);
    if (!user || user.passwordHash !== hashPw(password)) {
      throw makeErr(401, 'Invalid email or password. Try a one-click demo account or create a new account!', 'INVALID_CREDENTIALS');
    }
    if (user.status === 'suspended') {
      throw makeErr(403, 'Your account has been suspended. Contact an administrator.', 'SUSPENDED');
    }
    user.lastLoginAt = new Date().toISOString();
    saveDB(db);
    const accounts = db.accounts.filter((a) => a.userId === user._id).sort((a, b) => (b.isPrimary ? 1 : 0) - (a.isPrimary ? 1 : 0));
    return ok({ message: 'Signed in successfully.', token: encodeToken(user._id), user: safeUser(user), accounts });
  }

  if (method === 'post' && path === '/auth/verify-email') {
    const token = String(body.token || '').trim();
    const user = db.users.find((u) => u.emailVerificationToken === token);
    if (!user) throw makeErr(400, 'Invalid or expired verification token.');
    user.isEmailVerified = true;
    delete user.emailVerificationToken;
    pushNotification(db, user._id, 'security', 'Email Verified', `Your email (${user.email}) is now verified.`, 'success');
    saveDB(db);
    return ok({ message: 'Email verified successfully!', user: safeUser(user) });
  }

  if (method === 'post' && path === '/auth/forgot-password') {
    const email = String(body.email || '').trim().toLowerCase();
    const user = db.users.find((u) => u.email.toLowerCase() === email);
    if (!user) {
      return ok({ message: 'If an account matches that email, a reset token has been generated.' });
    }
    const resetToken = randHex(20).toLowerCase();
    user.passwordResetToken = resetToken;
    saveDB(db);
    return ok({ message: 'Simulated password reset token generated.', simulatedResetToken: resetToken });
  }

  if (method === 'post' && path === '/auth/reset-password') {
    const token = String(body.token || '').trim();
    const newPassword = String(body.newPassword || '');
    if (newPassword.length < 6) throw makeErr(400, 'Password must be at least 6 characters.');
    const user = db.users.find((u) => u.passwordResetToken === token);
    if (!user) throw makeErr(400, 'Invalid or expired password reset token.');
    user.passwordHash = hashPw(newPassword);
    delete user.passwordResetToken;
    saveDB(db);
    return ok({ message: 'Password reset successfully. You can now sign in.' });
  }

  // ---- PROTECTED ROUTES ----
  const user = requireUser(db, headers);

  if (method === 'get' && path === '/auth/me') {
    const accounts = db.accounts.filter((a) => a.userId === user._id).sort((a, b) => (b.isPrimary ? 1 : 0) - (a.isPrimary ? 1 : 0));
    const unreadNotifications = db.notifications.filter((n) => n.userId === user._id && !n.isRead).length;
    return ok({ user: safeUser(user), accounts, unreadNotifications });
  }

  if (method === 'post' && path === '/auth/resend-verification') {
    if (user.isEmailVerified) return ok({ message: 'Your email is already verified.' });
    const t = randHex(24).toLowerCase();
    user.emailVerificationToken = t;
    saveDB(db);
    return ok({ message: 'New verification token generated.', simulatedVerificationToken: t });
  }

  if (method === 'put' && path === '/auth/profile') {
    ['name', 'phone', 'address', 'city', 'country', 'bio', 'lowBalanceThreshold'].forEach((k) => {
      if (body[k] !== undefined) user[k] = body[k];
    });
    saveDB(db);
    return ok({ message: 'Profile updated successfully.', user: safeUser(user) });
  }

  if (method === 'put' && path === '/auth/change-password') {
    if (user.passwordHash !== hashPw(String(body.currentPassword || ''))) {
      throw makeErr(400, 'Current password is incorrect.');
    }
    if (String(body.newPassword || '').length < 6) throw makeErr(400, 'New password must be at least 6 characters.');
    user.passwordHash = hashPw(body.newPassword);
    saveDB(db);
    return ok({ message: 'Password updated successfully.' });
  }

  // ---- DASHBOARD ----
  if (method === 'get' && path === '/dashboard') {
    const accounts = db.accounts.filter((a) => a.userId === user._id).sort((a, b) => (b.isPrimary ? 1 : 0) - (a.isPrimary ? 1 : 0));
    const totalBalance = roundMoney(accounts.reduce((s, a) => s + a.balance, 0));
    const availableBalance = roundMoney(accounts.filter((a) => a.status === 'active').reduce((s, a) => s + a.availableBalance, 0));
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthlyMap = new Map();
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      monthlyMap.set(key, { key, month: d.toLocaleString('en-US', { month: 'short' }), income: 0, expenses: 0, savings: 0 });
    }

    let totalIncome = 0, totalExpenses = 0, monthlyIncome = 0, monthlyExpenses = 0;
    const catSpending = {};
    const mySuccess = db.transactions.filter((t) => t.status === 'success' && (t.senderUserId === user._id || t.receiverUserId === user._id));
    for (const tx of mySuccess) {
      const isIn = tx.receiverUserId === user._id;
      const isOut = tx.senderUserId === user._id;
      if (isIn && isOut) continue;
      const d = new Date(tx.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const bucket = monthlyMap.get(key);
      if (isIn) {
        totalIncome += tx.amount;
        if (d >= monthStart) monthlyIncome += tx.amount;
        if (bucket) bucket.income += tx.amount;
      } else if (isOut) {
        totalExpenses += tx.amount;
        if (d >= monthStart) {
          monthlyExpenses += tx.amount;
          catSpending[tx.category || 'Other'] = roundMoney((catSpending[tx.category || 'Other'] || 0) + tx.amount);
        }
        if (bucket) bucket.expenses += tx.amount;
      }
    }

    const incomeVsExpense = Array.from(monthlyMap.values()).map((b) => ({
      ...b, income: roundMoney(b.income), expenses: roundMoney(b.expenses), savings: roundMoney(b.income - b.expenses),
    }));
    const balanceHistory = [];
    let running = totalBalance;
    for (let i = incomeVsExpense.length - 1; i >= 0; i -= 1) {
      balanceHistory.unshift({ month: incomeVsExpense[i].month, balance: Math.max(0, roundMoney(running)) });
      running -= incomeVsExpense[i].income - incomeVsExpense[i].expenses;
    }

    const recentTransactions = db.transactions
      .filter((t) => t.senderUserId === user._id || t.receiverUserId === user._id)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 8);

    return ok({
      summary: {
        totalBalance,
        availableBalance,
        totalIncome: roundMoney(totalIncome),
        totalExpenses: roundMoney(totalExpenses),
        monthlyIncome: roundMoney(monthlyIncome),
        monthlyExpenses: roundMoney(monthlyExpenses),
        monthlySavings: roundMoney(monthlyIncome - monthlyExpenses),
        savingsRate: monthlyIncome > 0 ? roundMoney(((monthlyIncome - monthlyExpenses) / monthlyIncome) * 100) : 0,
      },
      accounts,
      cards: db.cards.filter((c) => c.userId === user._id && c.status !== 'cancelled').slice(0, 3),
      recentTransactions,
      charts: {
        incomeVsExpense,
        balanceHistory,
        spendingByCategory: Object.entries(catSpending).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value),
      },
    });
  }

  // ---- ACCOUNTS ----
  if (method === 'get' && path === '/accounts') {
    const accounts = db.accounts.filter((a) => a.userId === user._id).sort((a, b) => (b.isPrimary ? 1 : 0) - (a.isPrimary ? 1 : 0));
    return ok({ accounts });
  }

  if (method === 'post' && path === '/accounts') {
    const myAccs = db.accounts.filter((a) => a.userId === user._id);
    if (myAccs.length >= 6) throw makeErr(400, 'Maximum of 6 simulated accounts allowed.');
    const rates = { checking: 0.45, savings: 4.25, business: 0.85, investment: 5.1 };
    const account = {
      _id: genObjectId(),
      userId: user._id,
      accountId: genAccId(),
      accountNumber: genAccNum(),
      accountName: String(body.accountName || 'New Account').trim(),
      accountType: body.accountType || 'savings',
      currency: 'USD',
      balance: 0,
      availableBalance: 0,
      dailyTransferLimit: body.accountType === 'business' ? 50000 : 25000,
      interestRate: rates[body.accountType] || 0.45,
      isPrimary: myAccs.length === 0,
      status: 'active',
      isSimulated: true,
      createdAt: new Date().toISOString(),
    };
    db.accounts.push(account);
    pushNotification(db, user._id, 'system', 'New Account Opened', `Your ${account.accountType} account "${account.accountName}" (${account.accountId}) is active.`, 'success');
    saveDB(db);
    return ok({ message: 'Account created successfully.', account }, 201);
  }

  const primaryMatch = path.match(/^\/accounts\/([^/]+)\/primary$/);
  if (method === 'patch' && primaryMatch) {
    const target = db.accounts.find((a) => a._id === primaryMatch[1] && a.userId === user._id);
    if (!target) throw makeErr(404, 'Account not found.');
    db.accounts.filter((a) => a.userId === user._id).forEach((a) => { a.isPrimary = false; });
    target.isPrimary = true;
    user.primaryAccountId = target._id;
    saveDB(db);
    return ok({ message: `${target.accountName} is now your primary account.`, account: target });
  }

  if (method === 'get' && path === '/accounts/search-recipients') {
    const q = String(params.q || '').trim().toLowerCase();
    const list = db.accounts
      .filter((a) => a.status === 'active')
      .map((a) => {
        const owner = db.users.find((u) => u._id === a.userId && u.status === 'active');
        if (!owner) return null;
        return {
          accountMongoId: a._id,
          accountId: a.accountId,
          accountNumber: a.accountNumber,
          accountName: a.accountName,
          accountType: a.accountType,
          ownerId: owner._id,
          ownerName: owner.name,
          ownerEmail: owner.email,
          avatarColor: owner.avatarColor,
          isOwnAccount: owner._id === user._id,
        };
      })
      .filter(Boolean)
      .filter((r) => !q ? !r.isOwnAccount : (
        r.ownerName.toLowerCase().includes(q)
        || r.ownerEmail.toLowerCase().includes(q)
        || r.accountId.toLowerCase().includes(q)
        || r.accountNumber.toLowerCase().includes(q)
      ))
      .slice(0, 12);
    return ok({ recipients: list });
  }

  // ---- TRANSFERS ----
  if (method === 'post' && path === '/transfers/preview') {
    const amt = roundMoney(body.amount);
    if (!amt || amt <= 0) throw makeErr(400, 'Transfer amount must be greater than zero.');
    const src = db.accounts.find((a) => a._id === body.sourceAccountId && a.userId === user._id);
    if (!src) throw makeErr(404, 'Source account not found.');
    const rec = resolveRecipientAccount(db, body);
    if (!rec) throw makeErr(404, 'Recipient account not found.');
    if (rec._id === src._id) throw makeErr(400, 'Cannot transfer to the same account.');
    if (src.availableBalance < amt) throw makeErr(400, `Insufficient available balance ($${src.availableBalance.toFixed(2)}).`);
    const recUser = db.users.find((u) => u._id === rec.userId);
    return ok({
      valid: true,
      preview: {
        sourceAccount: { id: src._id, accountId: src.accountId, accountName: src.accountName, currentBalance: src.availableBalance, balanceAfter: roundMoney(src.availableBalance - amt) },
        recipient: { accountMongoId: rec._id, accountId: rec.accountId, accountName: rec.accountName, ownerName: recUser?.name || 'Finova User', ownerEmail: recUser?.email || '', avatarColor: recUser?.avatarColor || '#2563EB' },
        amount: amt,
        fee: 0,
        totalDebit: amt,
        description: String(body.description || `Transfer to ${recUser?.name || 'recipient'}`),
        estimatedArrival: 'Instant (Simulated)',
      },
    });
  }

  if (method === 'post' && path === '/transfers') {
    const amt = roundMoney(body.amount);
    if (!amt || amt <= 0) throw makeErr(400, 'Transfer amount must be greater than zero.');
    if (body.idempotencyKey) {
      const existing = db.transactions.find((t) => t.idempotencyKey === body.idempotencyKey);
      if (existing) return ok({ message: 'Duplicate transfer prevented.', duplicate: true, transaction: existing });
    }
    const src = db.accounts.find((a) => a._id === body.sourceAccountId && a.userId === user._id);
    if (!src) throw makeErr(404, 'Source account not found.');
    const rec = resolveRecipientAccount(db, body);
    if (!rec) throw makeErr(404, 'Recipient account not found.');
    if (rec._id === src._id) throw makeErr(400, 'Cannot transfer to the same account.');
    const recUser = db.users.find((u) => u._id === rec.userId);
    if (src.availableBalance < amt) {
      const failTx = {
        _id: genObjectId(), transactionId: genTxId('TXN'), type: 'transfer', category: body.category || 'Transfer',
        status: 'failed', amount: amt, fee: 0, currency: 'USD', senderUserId: user._id, senderAccountId: src._id,
        senderAccountCode: src.accountId, senderName: user.name, receiverUserId: recUser?._id, receiverAccountId: rec._id,
        receiverAccountCode: rec.accountId, receiverName: recUser?.name || 'Recipient',
        description: body.description || 'Transfer failed', metadata: { failureReason: 'Insufficient balance' }, isSimulated: true, createdAt: new Date().toISOString(),
      };
      db.transactions.unshift(failTx);
      pushNotification(db, user._id, 'failed_tx', 'Transaction Failed', `Transfer of $${amt.toFixed(2)} failed: Insufficient balance.`, 'error', failTx.transactionId);
      saveDB(db);
      throw makeErr(400, `Insufficient available balance ($${src.availableBalance.toFixed(2)}).`);
    }

    src.balance = roundMoney(src.balance - amt);
    src.availableBalance = roundMoney(src.availableBalance - amt);
    rec.balance = roundMoney(rec.balance + amt);
    rec.availableBalance = roundMoney(rec.availableBalance + amt);
    const txId = genTxId('TXN');
    const flagged = amt >= LARGE_TX_THRESHOLD;
    const tx = {
      _id: genObjectId(), transactionId: txId, idempotencyKey: body.idempotencyKey || undefined,
      type: 'transfer', category: body.category || 'Transfer', status: 'success', amount: amt, fee: 0, currency: 'USD',
      senderUserId: user._id, senderAccountId: src._id, senderAccountCode: src.accountId, senderName: user.name,
      receiverUserId: recUser._id, receiverAccountId: rec._id, receiverAccountCode: rec.accountId, receiverName: recUser.name,
      description: String(body.description || `Transfer to ${recUser.name}`).trim(), referenceCode: genReceipt(),
      balanceAfterSender: src.balance, balanceAfterReceiver: rec.balance,
      flagged, flagReason: flagged ? `High-value transaction ($${amt.toFixed(2)})` : '', isSimulated: true, createdAt: new Date().toISOString(),
    };
    db.transactions.unshift(tx);
    pushNotification(db, user._id, 'transfer_sent', 'Money Sent Successfully', `Sent $${amt.toFixed(2)} to ${recUser.name} (${rec.accountId}). Ref: ${txId}.`, 'success', txId);
    if (recUser._id !== user._id) {
      pushNotification(db, recUser._id, 'transfer_received', 'Money Received', `Received $${amt.toFixed(2)} from ${user.name} (${src.accountId}). Ref: ${txId}.`, 'success', txId);
    }
    maybeLowBalanceAlert(db, user, src);
    saveDB(db);
    return ok({ message: 'Transfer completed successfully!', duplicate: false, transaction: tx, senderAccount: src }, 201);
  }

  // ---- WALLET ----
  if (method === 'post' && path === '/wallet/deposit') {
    const amt = roundMoney(body.amount);
    if (!amt || amt < 1) throw makeErr(400, 'Minimum deposit is $1.00.');
    const acc = db.accounts.find((a) => a._id === body.accountId && a.userId === user._id) || db.accounts.find((a) => a.userId === user._id && a.isPrimary);
    if (!acc) throw makeErr(404, 'Account not found.');
    acc.balance = roundMoney(acc.balance + amt);
    acc.availableBalance = roundMoney(acc.availableBalance + amt);
    const txId = genTxId('DEP');
    const tx = {
      _id: genObjectId(), transactionId: txId, idempotencyKey: body.idempotencyKey || undefined,
      type: 'deposit', category: 'Deposit', status: 'success', amount: amt, fee: 0, currency: 'USD',
      senderUserId: null, senderAccountCode: 'EXT-GATEWAY', senderName: body.method || 'Simulated Debit Card',
      receiverUserId: user._id, receiverAccountId: acc._id, receiverAccountCode: acc.accountId, receiverName: user.name,
      description: String(body.description || `Added funds via ${body.method || 'Simulated Gateway'}`), referenceCode: genReceipt(),
      balanceAfterReceiver: acc.balance, flagged: amt >= 15000, flagReason: amt >= 15000 ? `Large deposit ($${amt.toFixed(2)})` : '', isSimulated: true, createdAt: new Date().toISOString(),
    };
    db.transactions.unshift(tx);
    pushNotification(db, user._id, 'deposit', 'Funds Added to Account', `$${amt.toFixed(2)} deposited into ${acc.accountName}. Ref: ${txId}.`, 'success', txId);
    saveDB(db);
    return ok({ message: `$${amt.toFixed(2)} added successfully (Simulated)!`, transaction: tx, account: acc }, 201);
  }

  if (method === 'post' && path === '/wallet/withdraw') {
    const amt = roundMoney(body.amount);
    if (!amt || amt < 1) throw makeErr(400, 'Minimum withdrawal is $1.00.');
    const acc = db.accounts.find((a) => a._id === body.accountId && a.userId === user._id) || db.accounts.find((a) => a.userId === user._id && a.isPrimary);
    if (!acc) throw makeErr(404, 'Account not found.');
    if (acc.availableBalance < amt) throw makeErr(400, `Insufficient available balance ($${acc.availableBalance.toFixed(2)}).`);
    acc.balance = roundMoney(acc.balance - amt);
    acc.availableBalance = roundMoney(acc.availableBalance - amt);
    const txId = genTxId('WDR');
    const tx = {
      _id: genObjectId(), transactionId: txId, idempotencyKey: body.idempotencyKey || undefined,
      type: 'withdrawal', category: 'Withdrawal', status: 'success', amount: amt, fee: 0, currency: 'USD',
      senderUserId: user._id, senderAccountId: acc._id, senderAccountCode: acc.accountId, senderName: user.name,
      receiverUserId: null, receiverAccountCode: 'EXT-BANK', receiverName: body.destination || 'Linked External Bank',
      description: String(body.description || 'Simulated withdrawal'), referenceCode: genReceipt(),
      balanceAfterSender: acc.balance, isSimulated: true, createdAt: new Date().toISOString(),
    };
    db.transactions.unshift(tx);
    pushNotification(db, user._id, 'withdrawal', 'Withdrawal Processed', `$${amt.toFixed(2)} withdrawn from ${acc.accountName}. Ref: ${txId}.`, 'info', txId);
    maybeLowBalanceAlert(db, user, acc);
    saveDB(db);
    return ok({ message: `$${amt.toFixed(2)} withdrawn successfully (Simulated)!`, transaction: tx, account: acc }, 201);
  }

  // ---- TRANSACTIONS ----
  if (method === 'get' && path === '/transactions') {
    let list = db.transactions.filter((t) => {
      if (params.direction === 'incoming') return t.receiverUserId === user._id;
      if (params.direction === 'outgoing') return t.senderUserId === user._id;
      return t.senderUserId === user._id || t.receiverUserId === user._id;
    });
    if (params.accountId && params.accountId !== 'all') list = list.filter((t) => t.senderAccountId === params.accountId || t.receiverAccountId === params.accountId);
    if (params.type && params.type !== 'all') list = list.filter((t) => t.type === params.type);
    if (params.status && params.status !== 'all') list = list.filter((t) => t.status === params.status);
    if (params.startDate) list = list.filter((t) => new Date(t.createdAt) >= new Date(params.startDate));
    if (params.endDate) {
      const end = new Date(params.endDate);
      end.setHours(23, 59, 59, 999);
      list = list.filter((t) => new Date(t.createdAt) <= end);
    }
    if (params.search?.trim()) {
      const q = params.search.trim().toLowerCase();
      list = list.filter((t) =>
        [t.transactionId, t.senderName, t.receiverName, t.description, t.category, t.referenceCode]
          .some((f) => String(f || '').toLowerCase().includes(q))
      );
    }
    const order = params.sortOrder === 'asc' ? 1 : -1;
    const field = ['createdAt', 'amount', 'status', 'type'].includes(params.sortBy) ? params.sortBy : 'createdAt';
    list.sort((a, b) => {
      if (field === 'createdAt') return (new Date(a.createdAt) - new Date(b.createdAt)) * order;
      if (field === 'amount') return (a.amount - b.amount) * order;
      return String(a[field]).localeCompare(String(b[field])) * order;
    });
    const page = Math.max(1, Number(params.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(params.limit) || 20));
    const total = list.length;
    return ok({
      transactions: list.slice((page - 1) * limit, page * limit),
      pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
    });
  }

  // ---- PAYMENTS ----
  if (method === 'get' && path === '/payments/providers') return ok({ providers: BILL_PROVIDERS });
  if (method === 'get' && path === '/payments') {
    return ok({ payments: db.payments.filter((p) => p.userId === user._id).sort((a, b) => new Date(b.paidAt) - new Date(a.paidAt)) });
  }
  if (method === 'post' && path === '/payments') {
    const amt = roundMoney(body.amount);
    if (!amt || amt < 0.5) throw makeErr(400, 'Payment amount must be at least $0.50.');
    let linkedCard = null;
    if (body.cardId) {
      linkedCard = db.cards.find((c) => c._id === body.cardId && c.userId === user._id);
      if (!linkedCard) throw makeErr(404, 'Selected card not found.');
      if (linkedCard.status !== 'active') throw makeErr(400, `Card is ${linkedCard.status}. Unfreeze it to pay.`);
      if (amt > linkedCard.spendingLimit) throw makeErr(400, `Amount exceeds card spending limit of $${linkedCard.spendingLimit.toFixed(2)}.`);
    }
    const acc = db.accounts.find((a) => a._id === (body.accountId || linkedCard?.accountId) && a.userId === user._id) || db.accounts.find((a) => a.userId === user._id && a.isPrimary);
    if (!acc) throw makeErr(404, 'Source account not found.');
    if (acc.availableBalance < amt) throw makeErr(400, `Insufficient available balance ($${acc.availableBalance.toFixed(2)}).`);

    acc.balance = roundMoney(acc.balance - amt);
    acc.availableBalance = roundMoney(acc.availableBalance - amt);
    const catLabel = BILL_CATEGORY_LABELS[body.category] || 'Bill';
    const txId = genTxId('PAYTX');
    const rcpt = genReceipt();
    const now = new Date().toISOString();
    const tx = {
      _id: genObjectId(), transactionId: txId, type: linkedCard ? 'card_payment' : 'bill_payment',
      category: catLabel, status: 'success', amount: amt, fee: 0, currency: 'USD',
      senderUserId: user._id, senderAccountId: acc._id, senderAccountCode: acc.accountId, senderName: user.name,
      receiverName: body.providerName, receiverAccountCode: body.consumerNumber, cardId: linkedCard?._id || null,
      description: body.description || `${catLabel} payment to ${body.providerName}`, referenceCode: rcpt,
      balanceAfterSender: acc.balance, isSimulated: true, createdAt: now,
    };
    const payment = {
      _id: genObjectId(), paymentId: genTxId('PAY'), userId: user._id, accountId: acc._id, transactionId: txId,
      category: body.category, providerName: body.providerName, consumerNumber: body.consumerNumber,
      amount: amt, fee: 0, status: 'success', receiptNumber: rcpt, description: tx.description, paidAt: now, isSimulated: true,
    };
    db.transactions.unshift(tx);
    db.payments.unshift(payment);
    pushNotification(db, user._id, 'payment_success', `${catLabel} Payment Confirmed`, `Paid $${amt.toFixed(2)} to ${body.providerName}. Receipt: ${rcpt}.`, 'success', txId);
    maybeLowBalanceAlert(db, user, acc);
    saveDB(db);
    return ok({ message: 'Bill payment completed successfully!', payment, transaction: tx, account: acc }, 201);
  }

  // ---- CARDS ----
  if (method === 'get' && path === '/cards') {
    return ok({ cards: db.cards.filter((c) => c.userId === user._id && c.status !== 'cancelled').map((c) => populateCard(db, c)) });
  }
  if (method === 'post' && path === '/cards') {
    const num = genCardNum(body.brand || 'Visa');
    const card = {
      _id: genObjectId(), userId: user._id, accountId: body.accountId, label: body.label || 'Virtual Card',
      cardHolderName: user.name.toUpperCase(), cardNumberMasked: num.masked, cardNumberSimulated: num.formatted,
      last4: num.last4, brand: body.brand || 'Visa', expiryMonth: String(new Date().getMonth() + 1).padStart(2, '0'),
      expiryYear: String(new Date().getFullYear() + 4), cvvSimulated: String(randDigits(100, 999)),
      status: 'active', theme: body.theme || 'navy', spendingLimit: Number(body.spendingLimit) || 5000,
      controls: { onlinePayments: true, internationalPayments: false, contactless: true }, isSimulated: true, createdAt: new Date().toISOString(),
    };
    db.cards.push(card);
    saveDB(db);
    return ok({ message: 'Virtual debit card issued (Simulated).', card: populateCard(db, card) }, 201);
  }
  const freezeMatch = path.match(/^\/cards\/([^/]+)\/toggle-freeze$/);
  if (method === 'patch' && freezeMatch) {
    const card = db.cards.find((c) => c._id === freezeMatch[1] && c.userId === user._id);
    if (!card) throw makeErr(404, 'Card not found.');
    card.status = card.status === 'frozen' ? 'active' : 'frozen';
    saveDB(db);
    return ok({ message: `Card ${card.status === 'frozen' ? 'frozen' : 'activated'} successfully.`, card: populateCard(db, card) });
  }
  const ctrlMatch = path.match(/^\/cards\/([^/]+)\/controls$/);
  if (method === 'patch' && ctrlMatch) {
    const card = db.cards.find((c) => c._id === ctrlMatch[1] && c.userId === user._id);
    if (!card) throw makeErr(404, 'Card not found.');
    if (body.spendingLimit !== undefined) card.spendingLimit = Number(body.spendingLimit);
    if (body.controls) card.controls = { ...card.controls, ...body.controls };
    saveDB(db);
    return ok({ message: 'Card settings updated.', card: populateCard(db, card) });
  }
  const cardTxMatch = path.match(/^\/cards\/([^/]+)\/transactions$/);
  if (method === 'get' && cardTxMatch) {
    return ok({ transactions: db.transactions.filter((t) => t.cardId === cardTxMatch[1] && t.senderUserId === user._id) });
  }

  // ---- BUDGETS ----
  if (method === 'get' && path === '/budgets') {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const spent = {};
    for (const tx of db.transactions) {
      if (tx.senderUserId === user._id && tx.receiverUserId !== user._id && tx.status === 'success' && new Date(tx.createdAt) >= monthStart) {
        spent[tx.category || 'Other'] = roundMoney((spent[tx.category || 'Other'] || 0) + tx.amount);
      }
    }
    const budgets = db.budgets.filter((b) => b.userId === user._id).map((b) => {
      const s = spent[b.category] || 0;
      const pct = b.monthlyLimit > 0 ? roundMoney((s / b.monthlyLimit) * 100) : 0;
      return { ...b, spent: s, remaining: roundMoney(Math.max(0, b.monthlyLimit - s)), utilization: pct, status: pct >= 100 ? 'exceeded' : pct >= b.alertThreshold ? 'warning' : 'healthy' };
    });
    const totalLimit = roundMoney(budgets.reduce((s, b) => s + b.monthlyLimit, 0));
    const totalSpent = roundMoney(budgets.reduce((s, b) => s + b.spent, 0));
    return ok({ budgets, summary: { totalLimit, totalSpent, remaining: roundMoney(Math.max(0, totalLimit - totalSpent)) } });
  }
  if (method === 'post' && path === '/budgets') {
    const existing = db.budgets.find((b) => b.userId === user._id && b.category === body.category);
    if (existing) {
      existing.monthlyLimit = Number(body.monthlyLimit);
      existing.alertThreshold = Number(body.alertThreshold) || 80;
      existing.color = body.color || existing.color;
      saveDB(db);
      return ok({ message: 'Budget saved.', budget: existing }, 201);
    }
    const budget = { _id: genObjectId(), userId: user._id, category: body.category, monthlyLimit: Number(body.monthlyLimit), month: 'recurring', alertThreshold: Number(body.alertThreshold) || 80, color: body.color || '#2563EB' };
    db.budgets.push(budget);
    saveDB(db);
    return ok({ message: 'Budget saved.', budget }, 201);
  }
  const budDel = path.match(/^\/budgets\/([^/]+)$/);
  if (method === 'delete' && budDel) {
    db.budgets = db.budgets.filter((b) => !(b._id === budDel[1] && b.userId === user._id));
    saveDB(db);
    return ok({ message: 'Budget deleted.' });
  }

  // ---- ASSISTANT ----
  if (method === 'get' && path === '/assistant/insights') return ok({ snapshot: buildSnapshot(db, user._id) });
  if (method === 'post' && path === '/assistant/chat') {
    const snapshot = buildSnapshot(db, user._id);
    return ok({ reply: generateAiReply(String(body.message || ''), snapshot, user.name), snapshot, engine: 'finova-analytics' });
  }

  // ---- NOTIFICATIONS ----
  if (method === 'get' && path === '/notifications') {
    let list = db.notifications.filter((n) => n.userId === user._id);
    const unreadCount = list.filter((n) => !n.isRead).length;
    if (String(params.unreadOnly) === 'true') list = list.filter((n) => !n.isRead);
    return ok({ notifications: list.slice(0, 60), unreadCount });
  }
  if (method === 'patch' && path === '/notifications/read-all') {
    db.notifications.filter((n) => n.userId === user._id).forEach((n) => { n.isRead = true; });
    saveDB(db);
    return ok({ message: 'All notifications marked as read.', unreadCount: 0 });
  }
  const notifRead = path.match(/^\/notifications\/([^/]+)\/read$/);
  if (method === 'patch' && notifRead) {
    const n = db.notifications.find((x) => x._id === notifRead[1] && x.userId === user._id);
    if (n) n.isRead = true;
    saveDB(db);
    return ok({ notification: n, unreadCount: db.notifications.filter((x) => x.userId === user._id && !x.isRead).length });
  }
  const notifDel = path.match(/^\/notifications\/([^/]+)$/);
  if (method === 'delete' && notifDel) {
    db.notifications = db.notifications.filter((x) => !(x._id === notifDel[1] && x.userId === user._id));
    saveDB(db);
    return ok({ message: 'Notification removed.', unreadCount: db.notifications.filter((x) => x.userId === user._id && !x.isRead).length });
  }

  // ---- ADMIN ----
  if (path.startsWith('/admin')) {
    if (user.role !== 'admin') throw makeErr(403, 'Admin privileges required.');
    if (method === 'get' && path === '/admin/overview') {
      const successTxs = db.transactions.filter((t) => t.status === 'success');
      const now = new Date();
      const months = new Map();
      for (let i = 5; i >= 0; i -= 1) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        months.set(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, { month: d.toLocaleString('en-US', { month: 'short' }), volume: 0, count: 0 });
      }
      const typeCounts = {};
      for (const t of successTxs) {
        typeCounts[t.type] = (typeCounts[t.type] || 0) + 1;
        const d = new Date(t.createdAt);
        const b = months.get(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
        if (b) { b.volume = roundMoney(b.volume + t.amount); b.count += 1; }
      }
      return ok({
        stats: {
          totalUsers: db.users.length,
          activeUsers: db.users.filter((u) => u.status === 'active').length,
          activeAccounts: db.accounts.filter((a) => a.status === 'active').length,
          totalTransactions: db.transactions.length,
          successfulTransactions: successTxs.length,
          failedTransactions: db.transactions.filter((t) => t.status === 'failed').length,
          pendingTransactions: db.transactions.filter((t) => t.status === 'pending').length,
          flaggedTransactions: db.transactions.filter((t) => t.flagged).length,
          totalVolume: roundMoney(successTxs.reduce((s, t) => s + t.amount, 0)),
          totalSystemBalance: roundMoney(db.accounts.reduce((s, a) => s + a.balance, 0)),
        },
        charts: {
          volumeByMonth: Array.from(months.values()),
          txByType: Object.entries(typeCounts).map(([name, value]) => ({ name, value })),
        },
      });
    }
    if (method === 'get' && path === '/admin/users') {
      const q = String(params.search || '').trim().toLowerCase();
      const users = db.users
        .filter((u) => !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q))
        .map((u) => {
          const accs = db.accounts.filter((a) => a.userId === u._id);
          return {
            ...safeUser(u),
            accountCount: accs.length,
            totalBalance: roundMoney(accs.reduce((s, a) => s + a.balance, 0)),
            primaryAccountCode: accs.find((a) => a.isPrimary)?.accountId || accs[0]?.accountId || '—',
          };
        });
      return ok({ users });
    }
    const statusMatch = path.match(/^\/admin\/users\/([^/]+)\/status$/);
    if (method === 'patch' && statusMatch) {
      const target = db.users.find((u) => u._id === statusMatch[1]);
      if (!target) throw makeErr(404, 'User not found.');
      if (target._id === user._id && body.status === 'suspended') throw makeErr(400, 'Admins cannot suspend themselves.');
      target.status = body.status;
      saveDB(db);
      return ok({ message: `User status updated to ${body.status}.`, user: safeUser(target) });
    }
    if (method === 'get' && path === '/admin/transactions') {
      let list = [...db.transactions];
      if (String(params.flagged) === 'true') list = list.filter((t) => t.flagged);
      if (params.search?.trim()) {
        const q = params.search.trim().toLowerCase();
        list = list.filter((t) => [t.transactionId, t.senderName, t.receiverName, t.description].some((f) => String(f || '').toLowerCase().includes(q)));
      }
      return ok({ transactions: list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 100) });
    }
    const flagMatch = path.match(/^\/admin\/transactions\/([^/]+)\/flag$/);
    if (method === 'patch' && flagMatch) {
      const tx = db.transactions.find((t) => t._id === flagMatch[1]);
      if (!tx) throw makeErr(404, 'Transaction not found.');
      tx.flagged = Boolean(body.flagged);
      tx.flagReason = tx.flagged ? (body.flagReason || 'Manually flagged by admin') : '';
      saveDB(db);
      return ok({ message: tx.flagged ? 'Transaction flagged.' : 'Flag cleared.', transaction: tx });
    }
  }

  throw makeErr(404, `Route not found in standalone mode: ${method.toUpperCase()} ${path}`);
}
