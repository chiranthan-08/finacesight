import { useState, useEffect } from 'react';
import {
  PlusCircle,
  MinusCircle,
  CreditCard,
  Building2,
  Smartphone,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { createIdempotencyKey, getErrorMessage } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatCurrency } from '../lib/format';
import ReceiptModal from '../components/ReceiptModal';

const DEPOSIT_METHODS = [
  { id: 'Simulated Debit Card', label: 'Debit / Credit Card', desc: 'Instant • 0% Fee (Test)', icon: CreditCard },
  { id: 'Simulated Bank Transfer (ACH)', label: 'Bank Transfer (ACH)', desc: 'Instant Simulated Settlement', icon: Building2 },
  { id: 'Simulated Digital Wallet', label: 'Digital Wallet / UPI', desc: 'Instant • Virtual Gateway', icon: Smartphone },
];

export default function WalletPage() {
  const { accounts, refreshMe } = useAuth();
  const [tab, setTab] = useState('deposit');
  const [accountId, setAccountId] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState(DEPOSIT_METHODS[0].id);
  const [destination, setDestination] = useState('Linked Chase Checking (•••• 4821)');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState(null);

  useEffect(() => {
    if (!accountId && accounts.length > 0) {
      setAccountId((accounts.find((a) => a.isPrimary) || accounts[0])._id);
    }
  }, [accounts, accountId]);

  const selectedAcc = accounts.find((a) => a._id === accountId);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const num = Number(amount);
    if (!num || num < 1) return toast.error('Minimum amount is $1.00.');

    setSubmitting(true);
    try {
      const idempotencyKey = createIdempotencyKey(tab);
      const endpoint = tab === 'deposit' ? '/wallet/deposit' : '/wallet/withdraw';
      const payload =
        tab === 'deposit'
          ? { accountId, amount: num, method, description, idempotencyKey }
          : { accountId, amount: num, destination, description, idempotencyKey };

      const { data } = await api.post(endpoint, payload);
      toast.success(data.message);
      setReceipt(data.transaction);
      setAmount('');
      setDescription('');
      await refreshMe();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 animate-fadeIn">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
          Simulated Payment Gateway
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-navy-900">
          Add & Withdraw Money
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Top up your virtual balance or simulate withdrawals to an external linked bank account.
        </p>
      </div>

      {/* Mode Tabs */}
      <div className="inline-flex rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
        <button
          onClick={() => setTab('deposit')}
          className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition ${
            tab === 'deposit' ? 'bg-navy-900 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <PlusCircle className="h-4 w-4" /> Add Money
        </button>
        <button
          onClick={() => setTab('withdraw')}
          className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition ${
            tab === 'withdraw' ? 'bg-navy-900 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <MinusCircle className="h-4 w-4" /> Withdraw Money
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form onSubmit={handleSubmit} className="card p-6 lg:col-span-7 space-y-5">
          <div>
            <label className="label">{tab === 'deposit' ? 'Deposit To Account' : 'Withdraw From Account'}</label>
            <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className="input">
              {accounts.map((acc) => (
                <option key={acc._id} value={acc._id}>
                  {acc.accountName} ({acc.accountId}) — {formatCurrency(acc.availableBalance)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label">Amount (USD)</label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-lg font-bold text-slate-400">
                $
              </span>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="input money-num pl-8 text-xl font-bold"
              />
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[100, 500, 1000, 2500, 5000].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setAmount(String(v))}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs font-semibold text-navy-800 hover:border-brand-400 hover:bg-brand-50"
                >
                  ${v.toLocaleString()}
                </button>
              ))}
            </div>
          </div>

          {tab === 'deposit' ? (
            <div>
              <label className="label">Simulated Payment Method</label>
              <div className="space-y-2">
                {DEPOSIT_METHODS.map(({ id, label, desc, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setMethod(id)}
                    className={`flex w-full items-center justify-between rounded-xl border p-3.5 text-left transition ${
                      method === id
                        ? 'border-brand-500 bg-brand-50/70'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900/5 text-navy-800">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-navy-900">{label}</div>
                        <div className="text-[11px] text-slate-500">{desc}</div>
                      </div>
                    </div>
                    {method === id && <CheckCircle2 className="h-5 w-5 text-brand-600" />}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div>
              <label className="label">External Destination</label>
              <input
                required
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className="input"
                placeholder="Linked External Bank Account"
              />
            </div>
          )}

          <div>
            <label className="label">Reference Note (Optional)</label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={tab === 'deposit' ? 'Monthly funding top-up' : 'Savings withdrawal'}
              className="input"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className={`w-full py-3 ${tab === 'deposit' ? 'btn-brand' : 'btn-primary'}`}
          >
            {submitting
              ? 'Processing...'
              : tab === 'deposit'
                ? 'Simulate Instant Deposit'
                : 'Withdraw Funds'}
          </button>
        </form>

        {/* Live Account Summary Sidebar */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl bg-gradient-to-br from-navy-950 to-navy-800 p-6 text-white shadow-elevated">
            <div className="text-xs font-semibold uppercase tracking-wider text-sky-200">
              Selected Account
            </div>
            <div className="mt-1 text-lg font-bold">{selectedAcc?.accountName || '—'}</div>
            <div className="font-mono text-xs text-slate-300">{selectedAcc?.accountId}</div>
            <div className="money-num mt-5 text-3xl font-extrabold">
              {formatCurrency(selectedAcc?.availableBalance || 0)}
            </div>
            <div className="mt-1 text-xs text-emerald-300">Available Balance</div>
          </div>

          <div className="card p-5 space-y-3 text-xs text-slate-600">
            <div className="flex items-center gap-2 text-sm font-bold text-navy-900">
              <ShieldCheck className="h-4 w-4 text-brand-600" />
              Validation & Safety Rules
            </div>
            <ul className="space-y-2 list-disc pl-4">
              <li>Simulated deposits credit your MongoDB balance immediately ($1 – $50,000).</li>
              <li>Withdrawals validate available balance atomically and prevent overdrafts.</li>
              <li>Every operation generates a unique Transaction ID & receipt.</li>
              <li>No real cards, bank credentials, or funds are ever used.</li>
            </ul>
          </div>
        </div>
      </div>

      <ReceiptModal transaction={receipt} onClose={() => setReceipt(null)} />
    </div>
  );
}
