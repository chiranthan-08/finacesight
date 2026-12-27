import { useEffect, useState, useCallback } from 'react';
import {
  Search,
  Download,
  ArrowUpRight,
  ArrowDownLeft,
  ChevronLeft,
  ChevronRight,
  Filter,
  Loader2,
} from 'lucide-react';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import {
  formatCurrency,
  formatDateTime,
  txDirection,
  TX_TYPE_LABELS,
  STATUS_STYLES,
} from '../lib/format';
import ReceiptModal from '../components/ReceiptModal';

export default function TransactionsPage() {
  const { user, accounts } = useAuth();
  const [transactions, setTransactions] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [selectedTx, setSelectedTx] = useState(null);

  const [filters, setFilters] = useState({
    search: '',
    type: 'all',
    status: 'all',
    direction: 'all',
    accountId: 'all',
    startDate: '',
    endDate: '',
    sortBy: 'createdAt',
    sortOrder: 'desc',
    page: 1,
  });

  const updateFilter = (k, v) =>
    setFilters((prev) => ({ ...prev, [k]: v, page: k === 'page' ? v : 1 }));

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/transactions', { params: { ...filters, limit: 15 } });
      setTransactions(data.transactions || []);
      setPagination(data.pagination || { page: 1, pages: 1, total: 0 });
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const t = setTimeout(fetchTransactions, 200);
    return () => clearTimeout(t);
  }, [fetchTransactions]);

  const exportCsv = () => {
    const headers = ['Transaction ID', 'Date', 'Type', 'Category', 'Sender', 'Receiver', 'Amount', 'Status', 'Description'];
    const rows = transactions.map((tx) => [
      tx.transactionId,
      new Date(tx.createdAt).toISOString(),
      tx.type,
      tx.category,
      `"${(tx.senderName || '').replace(/"/g, '""')}"`,
      `"${(tx.receiverName || '').replace(/"/g, '""')}"`,
      tx.amount,
      tx.status,
      `"${(tx.description || '').replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `finova-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
            Complete Account Ledger
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-navy-900">
            Transaction History
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {pagination.total} transaction{pagination.total !== 1 ? 's' : ''} recorded in MongoDB.
          </p>
        </div>

        <button onClick={exportCsv} disabled={transactions.length === 0} className="btn-secondary">
          <Download className="h-4 w-4" /> Export CSV
        </button>
      </div>

      {/* Filters Card */}
      <div className="card p-4 space-y-3">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={filters.search}
              onChange={(e) => updateFilter('search', e.target.value)}
              placeholder="Search ID, sender, receiver, note..."
              className="input pl-10"
            />
          </div>
          <select
            value={filters.type}
            onChange={(e) => updateFilter('type', e.target.value)}
            className="input md:col-span-2"
          >
            <option value="all">All Types</option>
            <option value="transfer">Transfers</option>
            <option value="deposit">Deposits</option>
            <option value="withdrawal">Withdrawals</option>
            <option value="bill_payment">Bill Payments</option>
            <option value="card_payment">Card Payments</option>
          </select>
          <select
            value={filters.status}
            onChange={(e) => updateFilter('status', e.target.value)}
            className="input md:col-span-2"
          >
            <option value="all">All Statuses</option>
            <option value="success">Success</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
          </select>
          <select
            value={filters.direction}
            onChange={(e) => updateFilter('direction', e.target.value)}
            className="input md:col-span-2"
          >
            <option value="all">All Directions</option>
            <option value="incoming">Money In</option>
            <option value="outgoing">Money Out</option>
          </select>
          <select
            value={filters.accountId}
            onChange={(e) => updateFilter('accountId', e.target.value)}
            className="input md:col-span-2"
          >
            <option value="all">All Accounts</option>
            {accounts.map((a) => (
              <option key={a._id} value={a._id}>
                {a.accountName}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Filter className="h-3.5 w-3.5" /> Date Range:
          </div>
          <input
            type="date"
            value={filters.startDate}
            onChange={(e) => updateFilter('startDate', e.target.value)}
            className="input w-auto py-1.5 text-xs"
          />
          <span className="text-xs text-slate-400">to</span>
          <input
            type="date"
            value={filters.endDate}
            onChange={(e) => updateFilter('endDate', e.target.value)}
            className="input w-auto py-1.5 text-xs"
          />
          <select
            value={`${filters.sortBy}:${filters.sortOrder}`}
            onChange={(e) => {
              const [sortBy, sortOrder] = e.target.value.split(':');
              setFilters((p) => ({ ...p, sortBy, sortOrder, page: 1 }));
            }}
            className="input w-auto py-1.5 text-xs ml-auto"
          >
            <option value="createdAt:desc">Newest First</option>
            <option value="createdAt:asc">Oldest First</option>
            <option value="amount:desc">Highest Amount</option>
            <option value="amount:asc">Lowest Amount</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3.5">Transaction ID</th>
                <th className="px-4 py-3.5">Sender → Receiver</th>
                <th className="px-4 py-3.5">Type & Description</th>
                <th className="px-4 py-3.5">Date & Time</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center">
                    <Loader2 className="mx-auto h-6 w-6 animate-spin text-brand-600" />
                  </td>
                </tr>
              ) : transactions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-14 text-center text-sm text-slate-400">
                    No transactions match your current filters.
                  </td>
                </tr>
              ) : (
                transactions.map((tx) => {
                  const dir = txDirection(tx, user?.id);
                  const incoming = dir === 'in';
                  return (
                    <tr
                      key={tx._id}
                      onClick={() => setSelectedTx(tx)}
                      className="cursor-pointer transition hover:bg-brand-50/35"
                    >
                      <td className="px-5 py-3.5 font-mono text-xs font-semibold text-navy-900">
                        {tx.transactionId}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                              incoming ? 'bg-emerald-50 text-emerald-600' : 'bg-navy-50 text-navy-700'
                            }`}
                          >
                            {incoming ? (
                              <ArrowDownLeft className="h-4 w-4" />
                            ) : (
                              <ArrowUpRight className="h-4 w-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-navy-900 text-xs">
                              {tx.senderName} → {tx.receiverName}
                            </div>
                            <div className="font-mono text-[10px] text-slate-400">
                              {tx.category}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="text-xs font-semibold text-navy-800">
                          {TX_TYPE_LABELS[tx.type] || tx.type}
                        </div>
                        <div className="max-w-[240px] truncate text-[11px] text-slate-500">
                          {tx.description || '—'}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                        {formatDateTime(tx.createdAt)}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`badge capitalize ${STATUS_STYLES[tx.status]}`}>
                          {tx.status}
                        </span>
                      </td>
                      <td
                        className={`money-num px-5 py-3.5 text-right text-sm font-bold whitespace-nowrap ${
                          tx.status === 'failed'
                            ? 'text-slate-400 line-through'
                            : incoming
                              ? 'text-emerald-600'
                              : 'text-navy-900'
                        }`}
                      >
                        {incoming ? '+' : '-'}
                        {formatCurrency(tx.amount)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
          <span>
            Page <strong>{pagination.page}</strong> of <strong>{pagination.pages}</strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              disabled={pagination.page <= 1}
              onClick={() => updateFilter('page', pagination.page - 1)}
              className="btn-secondary px-2.5 py-1.5 text-xs"
            >
              <ChevronLeft className="h-4 w-4" /> Prev
            </button>
            <button
              disabled={pagination.page >= pagination.pages}
              onClick={() => updateFilter('page', pagination.page + 1)}
              className="btn-secondary px-2.5 py-1.5 text-xs"
            >
              Next <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <ReceiptModal transaction={selectedTx} onClose={() => setSelectedTx(null)} />
    </div>
  );
}
