import { useEffect, useState } from 'react';
import { Plus, Trash2, AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../lib/api';
import { formatCurrency } from '../lib/format';

const CATEGORIES = [
  'Rent',
  'Shopping',
  'Dining',
  'Entertainment',
  'Groceries',
  'Electricity',
  'Water',
  'Internet',
  'Mobile',
  'Education',
  'Travel',
  'Transfer',
];
const COLORS = ['#0F1E3A', '#2563EB', '#0D9488', '#7C3AED', '#D97706', '#0284C7', '#E11D48'];

export default function BudgetsPage() {
  const [budgets, setBudgets] = useState([]);
  const [summary, setSummary] = useState({ totalLimit: 0, totalSpent: 0, remaining: 0 });
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    category: 'Groceries',
    monthlyLimit: '400',
    alertThreshold: '80',
    color: '#2563EB',
  });

  const loadBudgets = async () => {
    try {
      const { data } = await api.get('/budgets');
      setBudgets(data.budgets || []);
      setSummary(data.summary || { totalLimit: 0, totalSpent: 0, remaining: 0 });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBudgets();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/budgets', {
        category: form.category,
        monthlyLimit: Number(form.monthlyLimit),
        alertThreshold: Number(form.alertThreshold),
        color: form.color,
      });
      toast.success(data.message);
      loadBudgets();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/budgets/${id}`);
      toast.success('Budget removed');
      loadBudgets();
    } catch (err) {
      toast.error(getErrorMessage(err));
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
          Monthly Spending Caps
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-navy-900">Budgets</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Track live monthly spending from your MongoDB transactions against category limits.
        </p>
      </div>

      {/* Summary Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="card p-5">
          <div className="text-xs font-semibold uppercase text-slate-500">Total Monthly Budget</div>
          <div className="money-num mt-1 text-2xl font-extrabold text-navy-900">
            {formatCurrency(summary.totalLimit)}
          </div>
        </div>
        <div className="card p-5">
          <div className="text-xs font-semibold uppercase text-slate-500">Spent This Month</div>
          <div className="money-num mt-1 text-2xl font-extrabold text-brand-600">
            {formatCurrency(summary.totalSpent)}
          </div>
        </div>
        <div className="card p-5">
          <div className="text-xs font-semibold uppercase text-slate-500">Remaining Room</div>
          <div className="money-num mt-1 text-2xl font-extrabold text-emerald-600">
            {formatCurrency(summary.remaining)}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Budget List */}
        <div className="space-y-3 lg:col-span-8">
          {budgets.length === 0 ? (
            <div className="card p-10 text-center text-sm text-slate-400">
              No budgets configured yet. Add one on the right!
            </div>
          ) : (
            budgets.map((b) => {
              const barPct = Math.min(100, b.utilization);
              const barColor =
                b.status === 'exceeded'
                  ? '#E11D48'
                  : b.status === 'warning'
                    ? '#F59E0B'
                    : b.color || '#2563EB';
              return (
                <div key={b._id} className="card p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: b.color || '#2563EB' }}
                        />
                        <h3 className="font-bold text-navy-900">{b.category}</h3>
                        {b.status === 'exceeded' ? (
                          <span className="badge bg-rose-50 text-rose-700 ring-1 ring-rose-200">
                            <AlertTriangle className="h-3 w-3" /> Exceeded
                          </span>
                        ) : b.status === 'warning' ? (
                          <span className="badge bg-amber-50 text-amber-700 ring-1 ring-amber-200">
                            Near Limit
                          </span>
                        ) : (
                          <span className="badge bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
                            <CheckCircle2 className="h-3 w-3" /> On Track
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        <span className="money-num font-bold text-navy-900">{formatCurrency(b.spent)}</span>{' '}
                        spent of{' '}
                        <span className="money-num font-semibold">{formatCurrency(b.monthlyLimit)}</span> ({b.utilization}%)
                      </p>
                    </div>
                    <button
                      onClick={() => handleDelete(b._id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${barPct}%`, backgroundColor: barColor }}
                    />
                  </div>
                  <div className="mt-2 text-right text-[11px] font-medium text-slate-500">
                    Remaining: <strong className="money-num text-navy-900">{formatCurrency(b.remaining)}</strong>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Add/Update Form */}
        <form onSubmit={handleSave} className="card h-fit p-6 lg:col-span-4 space-y-4">
          <h2 className="text-base font-bold text-navy-900">Set Category Budget</h2>
          <div>
            <label className="label">Category</label>
            <select
              value={form.category}
              onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              className="input"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Monthly Limit (USD)</label>
            <input
              type="number"
              min={10}
              required
              value={form.monthlyLimit}
              onChange={(e) => setForm((p) => ({ ...p, monthlyLimit: e.target.value }))}
              className="input money-num font-bold"
            />
          </div>
          <div>
            <label className="label">Alert Threshold (%)</label>
            <input
              type="number"
              min={10}
              max={100}
              value={form.alertThreshold}
              onChange={(e) => setForm((p) => ({ ...p, alertThreshold: e.target.value }))}
              className="input"
            />
          </div>
          <div>
            <label className="label">Accent Color</label>
            <div className="flex gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, color: c }))}
                  className={`h-7 w-7 rounded-full transition ${
                    form.color === c ? 'ring-2 ring-offset-2 ring-navy-900 scale-110' : ''
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
          <button type="submit" className="btn-primary w-full py-2.5">
            <Plus className="h-4 w-4" /> Save Budget
          </button>
        </form>
      </div>
    </div>
  );
}
