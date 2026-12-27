import { useEffect, useState, useCallback } from 'react';
import {
  Users,
  DollarSign,
  CheckCircle2,
  XCircle,
  Building2,
  ShieldAlert,
  Flag,
  Search,
  Loader2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../lib/api';
import { formatCurrency, formatCompactCurrency, formatDateTime, STATUS_STYLES } from '../lib/format';

export default function AdminDashboardPage() {
  const [tab, setTab] = useState('overview'); // overview | users | transactions | suspicious
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [txs, setTxs] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [ovRes, uRes, tRes] = await Promise.all([
        api.get('/admin/overview'),
        api.get('/admin/users', { params: { search: tab === 'users' ? search : '' } }),
        api.get('/admin/transactions', {
          params: {
            flagged: tab === 'suspicious' ? 'true' : 'false',
            search: tab === 'transactions' || tab === 'suspicious' ? search : '',
          },
        }),
      ]);
      setOverview(ovRes.data);
      setUsers(uRes.data.users || []);
      setTxs(tRes.data.transactions || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [tab, search]);

  useEffect(() => {
    const t = setTimeout(loadData, 200);
    return () => clearTimeout(t);
  }, [loadData]);

  const toggleUserStatus = async (u) => {
    try {
      const next = u.status === 'active' ? 'suspended' : 'active';
      const { data } = await api.patch(`/admin/users/${u.id}/status`, { status: next });
      toast.success(data.message);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const toggleFlag = async (tx) => {
    try {
      const { data } = await api.patch(`/admin/transactions/${tx._id}/flag`, {
        flagged: !tx.flagged,
        flagReason: !tx.flagged ? 'Flagged during admin audit' : '',
      });
      toast.success(data.message);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const stats = overview?.stats;

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-rose-600">
            Risk, Operations & Oversight
          </p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-extrabold tracking-tight text-navy-900">
            <ShieldAlert className="h-6 w-6 text-navy-900" /> Admin Dashboard
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Monitor platform users, transaction volume, failures, and suspicious activity.
          </p>
        </div>

        <div className="inline-flex flex-wrap rounded-2xl border border-slate-200 bg-white p-1 shadow-sm">
          {[
            ['overview', 'Overview'],
            ['users', 'Users'],
            ['transactions', 'Transactions'],
            ['suspicious', 'Suspicious Activity'],
          ].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                tab === key ? 'bg-navy-900 text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Row */}
      {stats && (
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-5">
          <KpiCard icon={Users} label="Registered Users" value={stats.totalUsers} sub={`${stats.activeUsers} active`} />
          <KpiCard icon={DollarSign} label="Total Volume" value={formatCompactCurrency(stats.totalVolume)} sub={formatCurrency(stats.totalVolume)} />
          <KpiCard icon={CheckCircle2} label="Successful Tx" value={stats.successfulTransactions} sub="Completed ledger ops" tone="emerald" />
          <KpiCard icon={XCircle} label="Failed Tx" value={stats.failedTransactions} sub={`${stats.flaggedTransactions} flagged`} tone="rose" />
          <KpiCard icon={Building2} label="Active Accounts" value={stats.activeAccounts} sub={`Bal: ${formatCompactCurrency(stats.totalSystemBalance)}`} />
        </div>
      )}

      {tab === 'overview' && overview?.charts && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="card p-6 xl:col-span-8">
            <h2 className="mb-4 text-base font-bold text-navy-900">Monthly Transaction Volume</h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={overview.charts.volumeByMonth}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={formatCompactCurrency} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(val) => formatCurrency(val)} />
                  <Bar dataKey="volume" fill="#0F1E3A" radius={[6, 6, 0, 0]} maxBarSize={40} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card p-6 xl:col-span-4 space-y-3">
            <h2 className="text-base font-bold text-navy-900">Activity by Type</h2>
            {overview.charts.txByType.map((t) => (
              <div key={t.name} className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm">
                <span className="capitalize font-medium text-slate-700">{t.name.replace('_', ' ')}</span>
                <span className="money-num font-bold text-navy-900">{t.value}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab !== 'overview' && (
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 p-4">
            <div className="relative w-full max-w-sm">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tab === 'users' ? 'Search users by name or email...' : 'Search transaction ID or user...'}
                className="input pl-10"
              />
            </div>
          </div>

          {loading ? (
            <div className="py-16 text-center">
              <Loader2 className="mx-auto h-6 w-6 animate-spin text-brand-600" />
            </div>
          ) : tab === 'users' ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                    <th className="px-5 py-3">User</th>
                    <th className="px-4 py-3">Account ID</th>
                    <th className="px-4 py-3">Balance</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-navy-900">{u.name}</div>
                        <div className="text-xs text-slate-400">{u.email}</div>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-brand-600">
                        {u.primaryAccountCode} ({u.accountCount})
                      </td>
                      <td className="money-num px-4 py-3.5 font-bold text-navy-900">
                        {formatCurrency(u.totalBalance)}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="badge bg-navy-100 text-navy-800 capitalize">{u.role}</span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`badge capitalize ${
                            u.status === 'active'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {u.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          onClick={() => toggleUserStatus(u)}
                          className="btn-secondary px-3 py-1.5 text-xs"
                        >
                          {u.status === 'active' ? 'Suspend' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead>
                  <tr className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                    <th className="px-5 py-3">Transaction ID</th>
                    <th className="px-4 py-3">Participants</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Risk / Flag Reason</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {txs.map((tx) => (
                    <tr key={tx._id} className={tx.flagged ? 'bg-amber-50/40' : ''}>
                      <td className="px-5 py-3.5">
                        <div className="font-mono text-xs font-semibold text-navy-900">{tx.transactionId}</div>
                        <div className="text-[10px] text-slate-400">{formatDateTime(tx.createdAt)}</div>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <div className="font-semibold text-navy-900">
                          {tx.senderName} → {tx.receiverName}
                        </div>
                        <div className="text-slate-400">{tx.description}</div>
                      </td>
                      <td className="money-num px-4 py-3.5 font-bold text-navy-900">
                        {formatCurrency(tx.amount)}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`badge capitalize ${STATUS_STYLES[tx.status]}`}>{tx.status}</span>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        {tx.flagged ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-800">
                            <Flag className="h-3.5 w-3.5 text-amber-600" />
                            {tx.flagReason || 'Flagged'}
                          </span>
                        ) : (
                          <span className="text-slate-400">Clear</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          onClick={() => toggleFlag(tx)}
                          className="btn-secondary px-3 py-1.5 text-xs"
                        >
                          {tx.flagged ? 'Clear Flag' : 'Flag'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function KpiCard({ icon: Icon, label, value, sub, tone = 'navy' }) {
  const cls =
    tone === 'emerald'
      ? 'bg-emerald-50 text-emerald-600'
      : tone === 'rose'
        ? 'bg-rose-50 text-rose-600'
        : 'bg-navy-50 text-navy-800';
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase text-slate-500">{label}</span>
        <div className={`flex h-8 w-8 items-center justify-center rounded-xl ${cls}`}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <div className="money-num mt-2 text-2xl font-extrabold text-navy-900">{value}</div>
      <div className="mt-0.5 text-[11px] text-slate-500">{sub}</div>
    </div>
  );
}
