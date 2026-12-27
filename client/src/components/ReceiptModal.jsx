import { CheckCircle2, XCircle, Clock, Copy, Printer, X, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { formatCurrency, formatDateTime, TX_TYPE_LABELS } from '../lib/format';

export default function ReceiptModal({ transaction, onClose }) {
  if (!transaction) return null;

  const isSuccess = transaction.status === 'success';
  const isFailed = transaction.status === 'failed';

  const copyId = () => {
    navigator.clipboard?.writeText(transaction.transactionId);
    toast.success('Transaction ID copied');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-elevated">
        <button
          onClick={onClose}
          className="no-print absolute right-4 top-4 rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-navy-900"
          aria-label="Close receipt"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Top header */}
        <div
          className={`px-6 pb-6 pt-8 text-center ${
            isSuccess
              ? 'bg-gradient-to-b from-emerald-50 to-white'
              : isFailed
                ? 'bg-gradient-to-b from-rose-50 to-white'
                : 'bg-gradient-to-b from-amber-50 to-white'
          }`}
        >
          <div
            className={`mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl ${
              isSuccess
                ? 'bg-emerald-100 text-emerald-600'
                : isFailed
                  ? 'bg-rose-100 text-rose-600'
                  : 'bg-amber-100 text-amber-600'
            }`}
          >
            {isSuccess ? (
              <CheckCircle2 className="h-8 w-8" />
            ) : isFailed ? (
              <XCircle className="h-8 w-8" />
            ) : (
              <Clock className="h-8 w-8" />
            )}
          </div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {TX_TYPE_LABELS[transaction.type] || 'Transaction'} Receipt
          </p>
          <h3 className="money-num mt-1 text-3xl font-extrabold text-navy-900">
            {formatCurrency(transaction.amount, transaction.currency)}
          </h3>
          <span
            className={`mt-2 inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-xs font-semibold capitalize ${
              isSuccess
                ? 'bg-emerald-100 text-emerald-700'
                : isFailed
                  ? 'bg-rose-100 text-rose-700'
                  : 'bg-amber-100 text-amber-700'
            }`}
          >
            {transaction.status}
          </span>
        </div>

        {/* Details */}
        <div className="space-y-3 border-t border-dashed border-slate-200 px-6 py-5 text-sm">
          <Row
            label="Transaction ID"
            value={
              <button
                onClick={copyId}
                className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-navy-900 hover:text-brand-600"
              >
                {transaction.transactionId}
                <Copy className="h-3.5 w-3.5" />
              </button>
            }
          />
          {transaction.referenceCode && (
            <Row label="Receipt Ref" value={<span className="font-mono text-xs">{transaction.referenceCode}</span>} />
          )}
          <Row label="From" value={transaction.senderName || 'External Source'} sub={transaction.senderAccountCode} />
          <Row label="To" value={transaction.receiverName || 'External Destination'} sub={transaction.receiverAccountCode} />
          <Row label="Category" value={transaction.category || 'Transfer'} />
          <Row label="Fee" value={formatCurrency(transaction.fee || 0)} />
          <Row label="Date & Time" value={formatDateTime(transaction.createdAt)} />
          {transaction.description && <Row label="Description" value={transaction.description} />}
          {transaction.balanceAfterSender !== null && transaction.balanceAfterSender !== undefined && (
            <Row label="Sender Balance After" value={formatCurrency(transaction.balanceAfterSender)} />
          )}
          {transaction.metadata?.failureReason && (
            <Row
              label="Failure Reason"
              value={<span className="text-rose-600 font-semibold">{transaction.metadata.failureReason}</span>}
            />
          )}
        </div>

        <div className="mx-6 mb-5 flex items-center justify-center gap-1.5 rounded-xl bg-navy-50 px-3 py-2 text-[11px] font-medium text-navy-700">
          <ShieldCheck className="h-3.5 w-3.5 text-brand-600" />
          Simulated Banking Environment — No real money transferred
        </div>

        <div className="no-print flex gap-2.5 border-t border-slate-100 px-6 py-4">
          <button onClick={() => window.print()} className="btn-secondary flex-1">
            <Printer className="h-4 w-4" />
            Print
          </button>
          <button onClick={onClose} className="btn-primary flex-1">
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value, sub }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="text-slate-500">{label}</span>
      <div className="text-right">
        <div className="font-semibold text-navy-900">{value}</div>
        {sub && <div className="font-mono text-[11px] text-slate-400">{sub}</div>}
      </div>
    </div>
  );
}
