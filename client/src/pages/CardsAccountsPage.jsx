import { useEffect, useState } from 'react';
import {
  Plus,
  Snowflake,
  Sun,
  Eye,
  EyeOff,
  Copy,
  Building2,
  Star,
  Globe,
  ShoppingCart,
  Wifi,
  Loader2,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatDateTime } from '../lib/format';
import VirtualCardVisual from '../components/VirtualCardVisual';

export default function CardsAccountsPage() {
  const { accounts, refreshMe } = useAuth();
  const [cards, setCards] = useState([]);
  const [selectedCardId, setSelectedCardId] = useState('');
  const [cardTxs, setCardTxs] = useState([]);
  const [revealed, setRevealed] = useState(false);
  const [loading, setLoading] = useState(true);

  const [newAccModal, setNewAccModal] = useState(false);
  const [newCardModal, setNewCardModal] = useState(false);
  const [accForm, setAccForm] = useState({ accountName: '', accountType: 'savings' });
  const [cardForm, setCardForm] = useState({
    accountId: '',
    label: '',
    brand: 'Visa',
    theme: 'navy',
    spendingLimit: 5000,
  });

  const loadCards = async () => {
    try {
      const { data } = await api.get('/cards');
      const list = data.cards || [];
      setCards(list);
      if (list.length > 0 && !selectedCardId) {
        setSelectedCardId(list[0]._id);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCards();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!cardForm.accountId && accounts[0]) {
      setCardForm((p) => ({ ...p, accountId: accounts[0]._id }));
    }
  }, [accounts, cardForm.accountId]);

  useEffect(() => {
    if (!selectedCardId) return;
    api
      .get(`/cards/${selectedCardId}/transactions`)
      .then(({ data }) => setCardTxs(data.transactions || []))
      .catch(() => setCardTxs([]));
  }, [selectedCardId]);

  const activeCard = cards.find((c) => c._id === selectedCardId) || cards[0];

  const toggleFreeze = async (card) => {
    try {
      const { data } = await api.patch(`/cards/${card._id}/toggle-freeze`);
      setCards((prev) => prev.map((c) => (c._id === card._id ? data.card : c)));
      toast.success(data.message);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const toggleControl = async (card, key) => {
    try {
      const next = !card.controls?.[key];
      const { data } = await api.patch(`/cards/${card._id}/controls`, {
        controls: { [key]: next },
      });
      setCards((prev) => prev.map((c) => (c._id === card._id ? data.card : c)));
      toast.success('Card control updated');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const updateLimit = async (card, spendingLimit) => {
    try {
      const { data } = await api.patch(`/cards/${card._id}/controls`, {
        spendingLimit: Number(spendingLimit),
      });
      setCards((prev) => prev.map((c) => (c._id === card._id ? data.card : c)));
      toast.success('Spending limit updated');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleCreateAccount = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/accounts', accForm);
      toast.success(data.message);
      setNewAccModal(false);
      setAccForm({ accountName: '', accountType: 'savings' });
      await refreshMe();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleSetPrimary = async (id) => {
    try {
      const { data } = await api.patch(`/accounts/${id}/primary`);
      toast.success(data.message);
      await refreshMe();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleIssueCard = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/cards', cardForm);
      toast.success(data.message);
      setCards((prev) => [...prev, data.card]);
      setSelectedCardId(data.card._id);
      setNewCardModal(false);
      setCardForm((p) => ({ ...p, label: '' }));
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
    <div className="space-y-8 animate-fadeIn">
      {/* Bank Accounts Section */}
      <section className="space-y-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
              Multi-Account Banking
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-navy-900">
              Cards & Accounts
            </h1>
          </div>
          <div className="flex gap-2.5">
            <button onClick={() => setNewAccModal(true)} className="btn-secondary">
              <Plus className="h-4 w-4" /> New Account
            </button>
            <button onClick={() => setNewCardModal(true)} className="btn-primary">
              <Plus className="h-4 w-4" /> Issue Virtual Card
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {accounts.map((acc) => (
            <div key={acc._id} className="card-hover p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 text-sky-300">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="font-bold text-navy-900">{acc.accountName}</div>
                      <div className="text-[11px] font-medium uppercase text-slate-400">
                        {acc.accountType} • {acc.interestRate}% APY (sim)
                      </div>
                    </div>
                  </div>
                  {acc.isPrimary ? (
                    <span className="badge bg-brand-50 text-brand-700 ring-1 ring-brand-200">
                      <Star className="h-3 w-3" /> Primary
                    </span>
                  ) : (
                    <button
                      onClick={() => handleSetPrimary(acc._id)}
                      className="text-[11px] font-semibold text-slate-400 hover:text-brand-600"
                    >
                      Set Primary
                    </button>
                  )}
                </div>

                <div className="money-num mt-5 text-2xl font-extrabold text-navy-900">
                  {formatCurrency(acc.balance)}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  Available: {formatCurrency(acc.availableBalance)}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                <div>
                  <span className="font-mono font-bold text-brand-600">{acc.accountId}</span>
                  <div className="font-mono text-[10px] text-slate-400">{acc.accountNumber}</div>
                </div>
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(acc.accountId);
                    toast.success('Account ID copied');
                  }}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-navy-900"
                >
                  <Copy className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Virtual Debit Cards Section */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-5">
          <h2 className="text-base font-bold text-navy-900">Virtual Debit Cards (Fictional Only)</h2>
          <div className="space-y-4">
            {cards.map((card) => (
              <div
                key={card._id}
                onClick={() => {
                  setSelectedCardId(card._id);
                  setRevealed(false);
                }}
                className={`cursor-pointer rounded-2xl p-1 transition ${
                  activeCard?._id === card._id ? 'ring-2 ring-brand-500 ring-offset-2' : 'opacity-90 hover:opacity-100'
                }`}
              >
                <VirtualCardVisual card={card} revealed={revealed && activeCard?._id === card._id} />
              </div>
            ))}
          </div>
        </div>

        {activeCard && (
          <div className="space-y-5 xl:col-span-7">
            <div className="card p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-navy-900">{activeCard.label}</h3>
                  <p className="text-xs text-slate-500">
                    Linked to {activeCard.accountId?.accountName} ({activeCard.accountId?.accountId})
                  </p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setRevealed((r) => !r)} className="btn-secondary py-2 text-xs">
                    {revealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    {revealed ? 'Hide Demo Details' : 'Reveal Demo Details'}
                  </button>
                  <button
                    onClick={() => toggleFreeze(activeCard)}
                    className={`py-2 text-xs ${
                      activeCard.status === 'frozen' ? 'btn-brand' : 'btn-primary'
                    }`}
                  >
                    {activeCard.status === 'frozen' ? (
                      <>
                        <Sun className="h-4 w-4" /> Unfreeze Card
                      </>
                    ) : (
                      <>
                        <Snowflake className="h-4 w-4" /> Freeze Card
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <ToggleControl
                  icon={ShoppingCart}
                  label="Online Payments"
                  enabled={activeCard.controls?.onlinePayments}
                  onToggle={() => toggleControl(activeCard, 'onlinePayments')}
                />
                <ToggleControl
                  icon={Globe}
                  label="International"
                  enabled={activeCard.controls?.internationalPayments}
                  onToggle={() => toggleControl(activeCard, 'internationalPayments')}
                />
                <ToggleControl
                  icon={Wifi}
                  label="Contactless Tap"
                  enabled={activeCard.controls?.contactless}
                  onToggle={() => toggleControl(activeCard, 'contactless')}
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-semibold mb-2">
                  <span className="text-slate-500">Per-Transaction Spending Limit</span>
                  <span className="money-num text-navy-900">
                    {formatCurrency(activeCard.spendingLimit)}
                  </span>
                </div>
                <input
                  type="range"
                  min={500}
                  max={25000}
                  step={500}
                  defaultValue={activeCard.spendingLimit}
                  onMouseUp={(e) => updateLimit(activeCard, e.target.value)}
                  onTouchEnd={(e) => updateLimit(activeCard, e.target.value)}
                  className="w-full accent-brand-600"
                />
              </div>
            </div>

            {/* Card Transaction History */}
            <div className="card p-6">
              <h3 className="mb-3 text-base font-bold text-navy-900">
                Card Transaction History (•••• {activeCard.last4})
              </h3>
              {cardTxs.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  No card transactions recorded for this card yet. Use it on the Bills & Payments page!
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {cardTxs.map((tx) => (
                    <div key={tx._id} className="flex items-center justify-between py-3 text-sm">
                      <div>
                        <div className="font-semibold text-navy-900">{tx.receiverName}</div>
                        <div className="text-[11px] text-slate-400">
                          {tx.category} • {formatDateTime(tx.createdAt)}
                        </div>
                      </div>
                      <div className="money-num font-bold text-navy-900">
                        -{formatCurrency(tx.amount)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* New Account Modal */}
      {newAccModal && (
        <Modal title="Open New Simulated Account" onClose={() => setNewAccModal(false)}>
          <form onSubmit={handleCreateAccount} className="space-y-4">
            <div>
              <label className="label">Account Name</label>
              <input
                required
                value={accForm.accountName}
                onChange={(e) => setAccForm((p) => ({ ...p, accountName: e.target.value }))}
                placeholder="e.g. Emergency Savings, Travel Vault"
                className="input"
              />
            </div>
            <div>
              <label className="label">Account Type</label>
              <select
                value={accForm.accountType}
                onChange={(e) => setAccForm((p) => ({ ...p, accountType: e.target.value }))}
                className="input"
              >
                <option value="savings">High-Yield Savings (4.25% APY sim)</option>
                <option value="checking">Checking (0.45% APY sim)</option>
                <option value="business">Business Checking (0.85% APY sim)</option>
                <option value="investment">Investment Cash (5.10% APY sim)</option>
              </select>
            </div>
            <button type="submit" className="btn-brand w-full py-2.5">
              Create Account
            </button>
          </form>
        </Modal>
      )}

      {/* Issue Virtual Card Modal */}
      {newCardModal && (
        <Modal title="Issue Virtual Debit Card (Fictional)" onClose={() => setNewCardModal(false)}>
          <form onSubmit={handleIssueCard} className="space-y-4">
            <div>
              <label className="label">Card Label</label>
              <input
                required
                value={cardForm.label}
                onChange={(e) => setCardForm((p) => ({ ...p, label: e.target.value }))}
                placeholder="e.g. Subscriptions Visa"
                className="input"
              />
            </div>
            <div>
              <label className="label">Link to Account</label>
              <select
                value={cardForm.accountId}
                onChange={(e) => setCardForm((p) => ({ ...p, accountId: e.target.value }))}
                className="input"
              >
                {accounts.map((a) => (
                  <option key={a._id} value={a._id}>
                    {a.accountName} ({a.accountId})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Network</label>
                <select
                  value={cardForm.brand}
                  onChange={(e) => setCardForm((p) => ({ ...p, brand: e.target.value }))}
                  className="input"
                >
                  <option value="Visa">Visa (4000 test)</option>
                  <option value="Mastercard">Mastercard (5100 test)</option>
                </select>
              </div>
              <div>
                <label className="label">Card Theme</label>
                <select
                  value={cardForm.theme}
                  onChange={(e) => setCardForm((p) => ({ ...p, theme: e.target.value }))}
                  className="input"
                >
                  <option value="navy">Dark Navy</option>
                  <option value="royal">Royal Blue</option>
                  <option value="emerald">Emerald</option>
                  <option value="midnight">Midnight</option>
                </select>
              </div>
            </div>
            <div>
              <label className="label">Spending Limit (USD)</label>
              <input
                type="number"
                min={100}
                max={50000}
                value={cardForm.spendingLimit}
                onChange={(e) => setCardForm((p) => ({ ...p, spendingLimit: Number(e.target.value) }))}
                className="input money-num"
              />
            </div>
            <button type="submit" className="btn-primary w-full py-2.5">
              Issue Fictional Virtual Card
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}

function ToggleControl({ icon: Icon, label, enabled, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className={`flex items-center justify-between rounded-xl border p-3 text-left transition ${
        enabled ? 'border-brand-200 bg-brand-50/50' : 'border-slate-200 bg-slate-50'
      }`}
    >
      <span className="flex items-center gap-2 text-xs font-semibold text-navy-900">
        <Icon className="h-4 w-4 text-brand-600" />
        {label}
      </span>
      <span
        className={`h-5 w-9 rounded-full p-0.5 transition ${enabled ? 'bg-brand-600' : 'bg-slate-300'}`}
      >
        <span
          className={`block h-4 w-4 rounded-full bg-white shadow transition-transform ${
            enabled ? 'translate-x-4' : ''
          }`}
        />
      </span>
    </button>
  );
}

function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-md rounded-3xl bg-white p-6 shadow-elevated">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-navy-900"
        >
          <X className="h-5 w-5" />
        </button>
        <h3 className="mb-4 text-lg font-bold text-navy-900">{title}</h3>
        {children}
      </div>
    </div>
  );
}
