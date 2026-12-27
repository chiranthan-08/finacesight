import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Send,
  Download,
  PlusCircle,
  Receipt,
  TrendingUp,
  TrendingDown,
  Wallet,
  PiggyBank,
  ArrowUpRight,
  ArrowDownLeft,
  ChevronRight,
  CreditCard,
  Loader2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import {
  formatCurrency,
  formatCompactCurrency,
  formatShortDate,
  txDirection,
  STATUS_STYLES,
} from '../lib/format';
import VirtualCardVisual from '../components/VirtualCardVisual';
import ReceiveMoneyModal from '../components/ReceiveMoneyModal';
import ReceiptModal from '../components/ReceiptModal';

const PIE_COLORS = ['#0F1E3A', '#2563EB', '#0EA5E9', '#10B981', '#8B5CF6', '#F59E0B', '#EC4899'];

export default function DashboardPage() {
  const { user, refreshMe } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [selectedTx, setSelectedTx] = useState(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data: res } = await api.get('/dashboard');
        if (active) setData(res);
        refreshMe();
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshMe]);

  if (loading || !data) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
      </div>
    );
  }

  const { summary, accounts, cards, recentTransactions, charts } = data;

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Greeting & Quick Actions */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
            Financial Overview
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-navy-900 sm:text-3xl">
            Good to see you, {user?.name?.split(' ')[0]}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Here is your live balance, cash flow, and recent simulated activity.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link to="/transfer" className="btn-primary">
            <Send className="h-4 w-4" /> Send Money
          </Link>
          <button onClick={() => setReceiveOpen(true)} className="btn-secondary">
            <Download className="h-4 w-4" /> Receive
          </button>
          <Link to="/wallet" className="btn-secondary">
            <PlusCircle className="h-4 w-4 text-emerald-600" /> Add Money
          </Link>
          <Link to="/payments" className="btn-brand">
            <Receipt className="h-4 w-4" /> Pay Bills
          </Link>
        </div>
      </div>

      {/* Hero Balance + Metric Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-navy-950 via-navy-900 to-navy-700 p-5 text-white shadow-elevated md:col-span-2 xl:col-span-2">
          <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-brand-500/25 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-sky-200/90">
              Total Account Balance
            </span>
            <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-sky-100">
              {accounts.length} account{accounts.length !== 1 ? 's' : ''}
            </span>
          </div>
          <div className="money-num relative mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
            {formatCurrency(summary.totalBalance)}
          </div>
          <div className="relative mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3.5 text-xs">
            <div>
              <span className="text-slate-300">Available: </span>
              <span className="money-num font-bold text-emerald-300">
                {formatCurrency(summary.availableBalance)}
              </span>
            </div>
            <Link to="/cards" className="inline-flex items-center gap-1 font-semibold text-sky-300 hover:text-white">
              Manage accounts <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <StatCard
          label="Total Income"
          value={formatCurrency(summary.totalIncome)}
          sub={`${formatCurrency(summary.monthlyIncome)} this month`}
          icon={TrendingUp}
          tone="emerald"
        />
        <StatCard
          label="Total Expenses"
          value={formatCurrency(summary.totalExpenses)}
          sub={`${formatCurrency(summary.monthlyExpenses)} this month`}
          icon={TrendingDown}
          tone="rose"
        />
        <StatCard
          label="Monthly Savings"
          value={formatCurrency(summary.monthlySavings)}
          sub={`${summary.savingsRate}% savings rate`}
          icon={PiggyBank}
          tone={summary.monthlySavings >= 0 ? 'blue' : 'amber'}
        />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Income vs Expense */}
        <div className="card p-5 sm:p-6 xl:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-navy-900">Income vs. Expenses</h2>
              <p className="text-xs text-slate-500">6-month cash flow comparison</p>
            </div>
            <div className="flex items-center gap-4 text-xs font-medium text-slate-500">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-navy-900" /> Income
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-brand-500" /> Expenses
              </span>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.incomeVsExpense} barGap={6}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis
                  tickFormatter={formatCompactCurrency}
                  tick={{ fontSize: 12, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(val) => formatCurrency(val)}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #E2E8F0',
                    boxShadow: '0 8px 24px -6px rgba(10,20,40,0.12)',
                  }}
                />
                <Bar dataKey="income" name="Income" fill="#0F1E3A" radius={[6, 6, 0, 0]} maxBarSize={28} />
                <Bar dataKey="expenses" name="Expenses" fill="#3B82F6" radius={[6, 6, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Account Balance History */}
        <div className="card p-5 sm:p-6 xl:col-span-5">
          <div className="mb-4">
            <h2 className="text-base font-bold text-navy-900">Account Balance History</h2>
            <p className="text-xs text-slate-500">Projected net balance trend (6 months)</p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.balanceHistory}>
                <defs>
                  <linearGradient id="balGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis
                  tickFormatter={formatCompactCurrency}
                  tick={{ fontSize: 12, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(val) => formatCurrency(val)}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #E2E8F0',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="balance"
                  name="Balance"
                  stroke="#2563EB"
                  strokeWidth={2.5}
                  fill="url(#balGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Row: Recent Transactions, Monthly Spending Pie, Virtual Card */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Recent Transactions */}
        <div className="card p-5 sm:p-6 xl:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-navy-900">Recent Transactions</h2>
              <p className="text-xs text-slate-500">Click any row to view its receipt</p>
            </div>
            <Link to="/transactions" className="text-xs font-semibold text-brand-600 hover:text-brand-700">
              View all →
            </Link>
          </div>

          <div className="divide-y divide-slate-100">
            {recentTransactions.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-400">
                No transactions yet. Try sending money or adding funds!
              </div>
            ) : (
              recentTransactions.slice(0, 6).map((tx) => {
                const dir = txDirection(tx, user?.id);
                const incoming = dir === 'in';
                return (
                  <button
                    key={tx._id}
                    onClick={() => setSelectedTx(tx)}
                    className="flex w-full items-center justify-between gap-3 py-3 text-left transition hover:bg-slate-50/80 rounded-xl px-2 -mx-2"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          incoming
                            ? 'bg-emerald-50 text-emerald-600'
                            : 'bg-navy-50 text-navy-700'
                        }`}
                      >
                        {incoming ? (
                          <ArrowDownLeft className="h-4 w-4" />
                        ) : (
                          <ArrowUpRight className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-navy-900">
                          {incoming ? tx.senderName : tx.receiverName}
                        </div>
                        <div className="truncate text-[11px] text-slate-400">
                          {tx.category} • {formatShortDate(tx.createdAt)}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div
                        className={`money-num text-sm font-bold ${
                          tx.status === 'failed'
                            ? 'text-slate-400 line-through'
                            : incoming
                              ? 'text-emerald-600'
                              : 'text-navy-900'
                        }`}
                      >
                        {incoming ? '+' : '-'}
                        {formatCurrency(tx.amount)}
                      </div>
                      <span className={`badge mt-0.5 capitalize ${STATUS_STYLES[tx.status]}`}>
                        {tx.status}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Monthly Spending Analytics */}
        <div className="card p-5 sm:p-6 xl:col-span-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-navy-900">Spending Analytics</h2>
              <p className="text-xs text-slate-500">Top expense categories</p>
            </div>
            <Link to="/budgets" className="text-xs font-semibold text-brand-600 hover:text-brand-700">
              Budgets →
            </Link>
          </div>
          {charts.spendingByCategory.length === 0 ? (
            <div className="flex h-56 items-center justify-center text-sm text-slate-400">
              No expense data yet.
            </div>
          ) : (
            <>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={charts.spendingByCategory.slice(0, 6)}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={3}
                    >
                      {charts.spendingByCategory.slice(0, 6).map((_, i) => (
                        <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val) => formatCurrency(val)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 space-y-2">
                {charts.spendingByCategory.slice(0, 4).map((item, i) => (
                  <div key={item.name} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-medium text-slate-700">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }}
                      />
                      {item.name}
                    </span>
                    <span className="money-num font-semibold text-navy-900">
                      {formatCurrency(item.value)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Active Virtual Card */}
        <div className="card p-5 sm:p-6 xl:col-span-3 flex flex-col justify-between">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-bold text-navy-900">Virtual Card</h2>
              <Link to="/cards" className="text-xs font-semibold text-brand-600 hover:text-brand-700">
                All cards →
              </Link>
            </div>
            {cards[0] ? (
              <VirtualCardVisual card={cards[0]} compact />
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400">
                No card issued yet.
              </div>
            )}
          </div>

          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs">
              <span className="flex items-center gap-1.5 text-slate-500">
                <CreditCard className="h-3.5 w-3.5" /> Spending Limit
              </span>
              <span className="money-num font-bold text-navy-900">
                {cards[0] ? formatCurrency(cards[0].spendingLimit) : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs">
              <span className="flex items-center gap-1.5 text-slate-500">
                <Wallet className="h-3.5 w-3.5" /> Primary Account
              </span>
              <span className="font-mono font-bold text-brand-600">
                {accounts[0]?.accountId || '—'}
              </span>
            </div>
          </div>
        </div>
      </div>

      <ReceiveMoneyModal open={receiveOpen} onClose={() => setReceiveOpen(false)} />
      <ReceiptModal transaction={selectedTx} onClose={() => setSelectedTx(null)} />
    </div>
  );
}

function StatCard({ label, value, sub, icon: Icon, tone }) {
  const tones = {
    emerald: 'bg-emerald-50 text-emerald-600',
    rose: 'bg-rose-50 text-rose-600',
    blue: 'bg-brand-50 text-brand-600',
    amber: 'bg-amber-50 text-amber-600',
  };
  return (
    <div className="card p-5 flex flex-col justify-between">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span>
        <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${tones[tone]}`}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <div className="mt-3">
        <div className="money-num text-2xl font-extrabold text-navy-900">{value}</div>
        <div className="mt-1 text-xs font-medium text-slate-500">{sub}</div>
      </div>
    </div>
  );
}
