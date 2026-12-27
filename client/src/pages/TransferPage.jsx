import { useState, useEffect, useCallback } from 'react';
import {
  Search,
  Send,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  XCircle,
  Loader2,
  Building2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { createIdempotencyKey, getErrorMessage } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, getInitials } from '../lib/format';
import ReceiptModal from '../components/ReceiptModal';

const PRESETS = [50, 100, 250, 500, 1000];

export default function TransferPage() {
  const { accounts, refreshMe } = useAuth();
  const [step, setStep] = useState('form'); // form | review
  const [sourceAccountId, setSourceAccountId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [recipients, setRecipients] = useState([]);
  const [searching, setSearching] = useState(false);
  const [selectedRecipient, setSelectedRecipient] = useState(null);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Transfer');
  const [preview, setPreview] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [receipt, setReceipt] = useState(null);

  useEffect(() => {
    if (!sourceAccountId && accounts.length > 0) {
      const primary = accounts.find((a) => a.isPrimary && a.status === 'active') || accounts[0];
      setSourceAccountId(primary._id);
    }
  }, [accounts, sourceAccountId]);

  const fetchRecipients = useCallback(async (q) => {
    setSearching(true);
    try {
      const { data } = await api.get('/accounts/search-recipients', { params: { q } });
      setRecipients(data.recipients || []);
    } catch {
      // ignore
    } finally {
      setSearching(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => fetchRecipients(searchQuery), 220);
    return () => clearTimeout(t);
  }, [searchQuery, fetchRecipients]);

  const sourceAccount = accounts.find((a) => a._id === sourceAccountId);

  const handleReview = async (e) => {
    e.preventDefault();
    if (!selectedRecipient && !searchQuery.trim()) {
      return toast.error('Please select or search for a recipient.');
    }
    const amt = Number(amount);
    if (!amt || amt <= 0) return toast.error('Enter a valid positive amount.');

    setSubmitting(true);
    try {
      const { data } = await api.post('/transfers/preview', {
        sourceAccountId,
        recipientAccountMongoId: selectedRecipient?.accountMongoId,
        recipientQuery: selectedRecipient ? undefined : searchQuery.trim(),
        amount: amt,
        description,
        category,
      });
      setPreview(data.preview);
      setIdempotencyKey(createIdempotencyKey('trf'));
      setStep('review');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirm = async () => {
    if (!preview) return;
    setSubmitting(true);
    try {
      const { data } = await api.post('/transfers', {
        sourceAccountId: preview.sourceAccount.id,
        recipientAccountMongoId: preview.recipient.accountMongoId,
        amount: preview.amount,
        description: preview.description,
        category,
        idempotencyKey,
      });
      toast.success('Money sent successfully!');
      setReceipt(data.transaction);
      await refreshMe();
      setStep('form');
      setAmount('');
      setDescription('');
      setSelectedRecipient(null);
      setPreview(null);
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
          Instant Peer-to-Peer Transfer
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-navy-900">Send Money</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Transfer funds atomically to any registered Finova user by name, email, or Account ID.
        </p>
      </div>

      {/* Stepper */}
      <div className="flex items-center gap-3 text-xs font-semibold">
        <span
          className={`flex items-center gap-2 rounded-full px-3.5 py-1.5 ${
            step === 'form' ? 'bg-navy-900 text-white' : 'bg-emerald-100 text-emerald-700'
          }`}
        >
          {step === 'form' ? '1' : <CheckCircle2 className="h-3.5 w-3.5" />} Transfer Details
        </span>
        <div className="h-px flex-1 bg-slate-200" />
        <span
          className={`flex items-center gap-2 rounded-full px-3.5 py-1.5 ${
            step === 'review' ? 'bg-navy-900 text-white' : 'bg-slate-200 text-slate-500'
          }`}
        >
          2 Review & Confirm
        </span>
      </div>

      {step === 'form' ? (
        <form onSubmit={handleReview} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Recipient Search */}
          <div className="card p-5 sm:p-6 lg:col-span-6 space-y-4">
            <h2 className="text-sm font-bold text-navy-900">1. Choose Recipient</h2>

            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSelectedRecipient(null);
                }}
                placeholder="Search name, email, or FIN Account ID..."
                className="input pl-10"
              />
            </div>

            {selectedRecipient && (
              <div className="flex items-center justify-between rounded-xl border border-brand-200 bg-brand-50/70 p-3">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-full text-xs font-bold text-white"
                    style={{ backgroundColor: selectedRecipient.avatarColor || '#2563EB' }}
                  >
                    {getInitials(selectedRecipient.ownerName)}
                  </div>
                  <div>
                    <div className="text-sm font-bold text-navy-900">{selectedRecipient.ownerName}</div>
                    <div className="font-mono text-[11px] text-brand-700">
                      {selectedRecipient.accountId} • {selectedRecipient.accountName}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedRecipient(null)}
                  className="text-slate-400 hover:text-rose-600"
                >
                  <XCircle className="h-5 w-5" />
                </button>
              </div>
            )}

            <div>
              <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                <span>{searchQuery ? 'Search Results' : 'Suggested Recipients'}</span>
                {searching && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              </div>
              <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                {recipients.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
                    No matching active accounts found.
                  </div>
                ) : (
                  recipients
                    .filter((r) => r.accountMongoId !== sourceAccountId)
                    .map((r) => {
                      const active = selectedRecipient?.accountMongoId === r.accountMongoId;
                      return (
                        <button
                          key={r.accountMongoId}
                          type="button"
                          onClick={() => setSelectedRecipient(r)}
                          className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition ${
                            active
                              ? 'border-brand-500 bg-brand-50'
                              : 'border-slate-100 bg-slate-50/70 hover:border-slate-300 hover:bg-white'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                              style={{ backgroundColor: r.avatarColor || '#0F1E3A' }}
                            >
                              {getInitials(r.ownerName)}
                            </div>
                            <div className="min-w-0">
                              <div className="truncate text-sm font-semibold text-navy-900">
                                {r.ownerName}
                                {r.isOwnAccount && (
                                  <span className="ml-1.5 rounded bg-navy-100 px-1.5 py-0.5 text-[10px] font-bold text-navy-700">
                                    My Account
                                  </span>
                                )}
                              </div>
                              <div className="truncate text-[11px] text-slate-500">
                                {r.ownerEmail}
                              </div>
                            </div>
                          </div>
                          <span className="shrink-0 font-mono text-[11px] font-semibold text-slate-600">
                            {r.accountId}
                          </span>
                        </button>
                      );
                    })
                )}
              </div>
            </div>
          </div>

          {/* Right: Amount & Source Account */}
          <div className="card p-5 sm:p-6 lg:col-span-6 space-y-4">
            <h2 className="text-sm font-bold text-navy-900">2. Transfer Details</h2>

            <div>
              <label className="label">From Account</label>
              <select
                value={sourceAccountId}
                onChange={(e) => setSourceAccountId(e.target.value)}
                className="input"
              >
                {accounts.map((acc) => (
                  <option key={acc._id} value={acc._id} disabled={acc.status !== 'active'}>
                    {acc.accountName} ({acc.accountId}) — {formatCurrency(acc.availableBalance)}
                  </option>
                ))}
              </select>
              {sourceAccount && (
                <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-500">
                  <Building2 className="h-3.5 w-3.5" />
                  Available: <strong className="money-num text-navy-900">{formatCurrency(sourceAccount.availableBalance)}</strong> •
                  Daily limit: {formatCurrency(sourceAccount.dailyTransferLimit)}
                </p>
              )}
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
                  min="0.01"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="input money-num pl-8 text-xl font-bold"
                />
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {PRESETS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setAmount(String(p))}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs font-semibold text-navy-800 hover:border-brand-400 hover:bg-brand-50"
                  >
                    +${p}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="label">Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="input">
                <option value="Transfer">General Transfer</option>
                <option value="Rent">Rent</option>
                <option value="Dining">Dining / Split Bill</option>
                <option value="Shopping">Shopping</option>
                <option value="Groceries">Groceries</option>
                <option value="Education">Education</option>
                <option value="Travel">Travel</option>
              </select>
            </div>

            <div>
              <label className="label">Description / Note</label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Rent split, invoice payment, dinner..."
                className="input"
                maxLength={200}
              />
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
              {submitting ? 'Validating...' : 'Review Transfer'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>
      ) : (
        /* Review & Confirmation Screen */
        <div className="card mx-auto max-w-xl p-6 sm:p-8 space-y-6">
          <div className="text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
              <Send className="h-6 w-6" />
            </div>
            <h2 className="text-xl font-extrabold text-navy-900">Confirm Your Transfer</h2>
            <p className="mt-1 text-sm text-slate-500">
              Please review the details below before authorizing this atomic transfer.
            </p>
          </div>

          <div className="rounded-2xl bg-navy-900 p-5 text-center text-white">
            <div className="text-xs uppercase tracking-wider text-sky-200">You are sending</div>
            <div className="money-num mt-1 text-4xl font-extrabold">
              {formatCurrency(preview.amount)}
            </div>
            <div className="mt-1 text-xs text-slate-300">Fee: $0.00 • Instant (Simulated)</div>
          </div>

          <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-sm">
            <ReviewRow
              label="From Account"
              value={`${preview.sourceAccount.accountName} (${preview.sourceAccount.accountId})`}
            />
            <ReviewRow
              label="Balance After Transfer"
              value={
                <span className="money-num font-bold text-navy-900">
                  {formatCurrency(preview.sourceAccount.balanceAfter)}
                </span>
              }
            />
            <div className="border-t border-slate-200 pt-3">
              <ReviewRow label="Recipient Name" value={preview.recipient.ownerName} />
              <div className="mt-2">
                <ReviewRow
                  label="Recipient Account"
                  value={`${preview.recipient.accountId} (${preview.recipient.accountName})`}
                />
              </div>
              <div className="mt-2">
                <ReviewRow label="Description" value={preview.description} />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
            <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
            Protected with idempotency key to prevent duplicate transfers.
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setStep('form')}
              disabled={submitting}
              className="btn-secondary flex-1 py-3"
            >
              Cancel & Edit
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={submitting}
              className="btn-brand flex-1 py-3"
            >
              {submitting ? 'Processing...' : 'Confirm & Send Money'}
            </button>
          </div>
        </div>
      )}

      <ReceiptModal transaction={receipt} onClose={() => setReceipt(null)} />
    </div>
  );
}

function ReviewRow({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-slate-500">{label}</span>
      <span className="text-right font-semibold text-navy-900">{value}</span>
    </div>
  );
}
