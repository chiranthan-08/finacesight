import { Copy, QrCode, X, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { formatCurrency } from '../lib/format';

export default function ReceiveMoneyModal({ open, onClose }) {
  const { user, primaryAccount } = useAuth();
  if (!open || !primaryAccount) return null;

  const copy = (label, value) => {
    navigator.clipboard?.writeText(value);
    toast.success(`${label} copied`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-md rounded-3xl bg-white p-6 shadow-elevated">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-navy-900"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
            <QrCode className="h-6 w-6" />
          </div>
          <h3 className="text-lg font-bold text-navy-900">Receive Money</h3>
          <p className="mt-1 text-sm text-slate-500">
            Share your Finova Account ID or email with another user to receive instant transfers.
          </p>
        </div>

        {/* Simulated stylized QR block */}
        <div className="my-5 flex flex-col items-center rounded-2xl border border-slate-200 bg-navy-50/50 p-5">
          <div className="grid grid-cols-7 gap-1 rounded-xl bg-white p-3 shadow-sm">
            {Array.from({ length: 49 }).map((_, i) => {
              const seed = (primaryAccount.accountId.charCodeAt(i % primaryAccount.accountId.length) + i * 7) % 3;
              const isCorner = (i < 3 || (i > 3 && i < 7)) && i < 7;
              const filled = seed !== 0 || isCorner || i === 24;
              return (
                <div
                  key={i}
                  className={`h-3.5 w-3.5 rounded-[3px] ${filled ? 'bg-navy-900' : 'bg-slate-100'}`}
                />
              );
            })}
          </div>
          <p className="mt-3 text-xs font-semibold text-navy-700">{user?.name}</p>
          <p className="font-mono text-sm font-bold text-brand-600">{primaryAccount.accountId}</p>
        </div>

        <div className="space-y-2.5">
          <CopyRow label="Account ID" value={primaryAccount.accountId} onCopy={() => copy('Account ID', primaryAccount.accountId)} />
          <CopyRow label="Account Number" value={primaryAccount.accountNumber} onCopy={() => copy('Account Number', primaryAccount.accountNumber)} />
          <CopyRow label="Registered Email" value={user?.email} onCopy={() => copy('Email', user?.email)} />
          <div className="flex items-center justify-between rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Current {primaryAccount.accountName} Balance
            </span>
            <span className="money-num font-bold">{formatCurrency(primaryAccount.balance)}</span>
          </div>
        </div>

        <button onClick={onClose} className="btn-primary mt-5 w-full">
          Done
        </button>
      </div>
    </div>
  );
}

function CopyRow({ label, value, onCopy }) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5">
      <div>
        <div className="text-[11px] font-medium text-slate-400">{label}</div>
        <div className="font-mono text-xs font-semibold text-navy-900">{value}</div>
      </div>
      <button onClick={onCopy} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-600">
        <Copy className="h-4 w-4" />
      </button>
    </div>
  );
}
