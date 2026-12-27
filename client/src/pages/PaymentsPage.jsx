import { useEffect, useState } from 'react';
import {
  Zap,
  Droplets,
  Smartphone,
  Wifi,
  ShoppingBag,
  GraduationCap,
  Home,
  CheckCircle2,
  Receipt,
  Loader2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { createIdempotencyKey, getErrorMessage } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatDateTime, STATUS_STYLES } from '../lib/format';
import ReceiptModal from '../components/ReceiptModal';

const CATEGORY_META = {
  electricity: { icon: Zap, color: 'bg-amber-50 text-amber-600' },
  water: { icon: Droplets, color: 'bg-sky-50 text-sky-600' },
  mobile: { icon: Smartphone, color: 'bg-violet-50 text-violet-600' },
  internet: { icon: Wifi, color: 'bg-brand-50 text-brand-600' },
  shopping: { icon: ShoppingBag, color: 'bg-pink-50 text-pink-600' },
  education: { icon: GraduationCap, color: 'bg-emerald-50 text-emerald-600' },
  rent: { icon: Home, color: 'bg-navy-100 text-navy-800' },
};

export default function PaymentsPage() {
  const { accounts, refreshMe } = useAuth();
  const [providers, setProviders] = useState([]);
  const [history, setHistory] = useState([]);
  const [cards, setCards] = useState([]);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({
    accountId: '',
    cardId: '',
    providerName: '',
    consumerNumber: '',
    amount: '',
    description: '',
  });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState(null);

  const loadAll = async () => {
    try {
      const [provRes, histRes, cardRes] = await Promise.all([
        api.get('/payments/providers'),
        api.get('/payments'),
        api.get('/cards'),
      ]);
      const list = provRes.data.providers || [];
      setProviders(list);
      setHistory(histRes.data.payments || []);
      setCards(cardRes.data.cards || []);
      if (list.length > 0 && !selected) {
        pickCategory(list[0]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!form.accountId && accounts.length > 0) {
      setForm((p) => ({ ...p, accountId: (accounts.find((a) => a.isPrimary) || accounts[0])._id }));
    }
  }, [accounts, form.accountId]);

  const pickCategory = (cat) => {
    setSelected(cat);
    setForm((p) => ({
      ...p,
      providerName: cat.providers[0] || '',
      consumerNumber: '',
      amount: String(cat.suggestedAmount || ''),
      description: `${cat.label}`,
    }));
  };

  const handlePay = async (e) => {
    e.preventDefault();
    if (!selected) return;
    setSubmitting(true);
    try {
      const { data } = await api.post('/payments', {
        accountId: form.accountId,
        cardId: form.cardId || null,
        category: selected.category,
        providerName: form.providerName,
        consumerNumber: form.consumerNumber,
        amount: Number(form.amount),
        description: form.description,
        idempotencyKey: createIdempotencyKey('bill'),
      });
      toast.success(data.message);
      setReceipt(data.transaction);
      await Promise.all([refreshMe(), loadAll()]);
      setForm((p) => ({ ...p, consumerNumber: '' }));
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fadeIn">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
          Utilities, Recharges & Recurring Bills
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-navy-900">
          Payments & Bill Management
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Simulate instant payments for utilities, education, shopping, and rent with full receipt tracking.
        </p>
      </div>

      {/* Category Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
        {providers.map((p) => {
          const meta = CATEGORY_META[p.category] || { icon: Receipt, color: 'bg-slate-100 text-slate-600' };
          const Icon = meta.icon;
          const active = selected?.category === p.category;
          return (
            <button
              key={p.category}
              onClick={() => pickCategory(p)}
              className={`flex flex-col items-center rounded-2xl border p-4 text-center transition ${
                active
                  ? 'border-brand-600 bg-navy-900 text-white shadow-elevated'
                  : 'border-slate-200 bg-white text-navy-900 hover:border-brand-300 hover:shadow-card'
              }`}
            >
              <div
                className={`mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl ${
                  active ? 'bg-white/15 text-sky-300' : meta.color
                }`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <span className="text-xs font-semibold leading-tight">
                {p.label.replace(' Payment', '').replace(' Bill', '')}
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Payment Form */}
        {selected && (
          <form onSubmit={handlePay} className="card p-6 lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-navy-900">Pay {selected.label}</h2>
              <span className="badge bg-amber-50 text-amber-700 ring-1 ring-amber-200">Simulated</span>
            </div>

            <div>
              <label className="label">Biller / Provider</label>
              <select
                value={form.providerName}
                onChange={(e) => setForm((p) => ({ ...p, providerName: e.target.value }))}
                className="input"
              >
                {selected.providers.map((pr) => (
                  <option key={pr} value={pr}>
                    {pr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label">Account / Consumer Reference</label>
              <input
                required
                value={form.consumerNumber}
                onChange={(e) => setForm((p) => ({ ...p, consumerNumber: e.target.value }))}
                placeholder={selected.placeholder}
                className="input font-mono text-xs"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="label">Amount (USD)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.50"
                  required
                  value={form.amount}
                  onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
                  className="input money-num font-bold"
                />
              </div>
              <div>
                <label className="label">Pay From Account</label>
                <select
                  value={form.accountId}
                  onChange={(e) => setForm((p) => ({ ...p, accountId: e.target.value }))}
                  className="input"
                >
                  {accounts.map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.accountName} ({formatCurrency(a.availableBalance)})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {cards.length > 0 && (
              <div>
                <label className="label">Charge Virtual Card (Optional)</label>
                <select
                  value={form.cardId}
                  onChange={(e) => setForm((p) => ({ ...p, cardId: e.target.value }))}
                  className="input"
                >
                  <option value="">Direct Account Debit (No Card)</option>
                  {cards.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.label} (•••• {c.last4}) — {c.status}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="label">Description</label>
              <input
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                className="input"
              />
            </div>

            <button type="submit" disabled={submitting} className="btn-brand w-full py-3">
              <CheckCircle2 className="h-4 w-4" />
              {submitting ? 'Processing Payment...' : `Pay ${form.amount ? formatCurrency(form.amount) : 'Now'}`}
            </button>
          </form>
        )}

        {/* Recent Bill History */}
        <div className="card p-6 lg:col-span-7">
          <h2 className="mb-4 text-base font-bold text-navy-900">Recent Bill Payments</h2>
          {history.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              No bill payments recorded yet. Submit your first simulated payment on the left.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {history.map((pay) => {
                const meta = CATEGORY_META[pay.category] || { icon: Receipt, color: 'bg-slate-100 text-slate-600' };
                const Icon = meta.icon;
                return (
                  <div key={pay._id} className="flex items-center justify-between gap-3 py-3.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${meta.color}`}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-navy-900">
                          {pay.providerName}
                        </div>
                        <div className="truncate text-[11px] text-slate-500">
                          <span className="capitalize">{pay.category}</span> • {pay.consumerNumber} •{' '}
                          {formatDateTime(pay.paidAt)}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="money-num text-sm font-bold text-navy-900">
                        -{formatCurrency(pay.amount)}
                      </div>
                      <span className={`badge mt-0.5 capitalize ${STATUS_STYLES[pay.status]}`}>
                        {pay.status}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <ReceiptModal transaction={receipt} onClose={() => setReceipt(null)} />
    </div>
  );
}
