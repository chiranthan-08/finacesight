import { useEffect, useState, useRef } from 'react';
import { Sparkles, Send, TrendingUp, PiggyBank, AlertCircle, Loader2, Bot } from 'lucide-react';
import api, { getErrorMessage } from '../lib/api';
import { formatCurrency } from '../lib/format';
import toast from 'react-hot-toast';

const QUICK_PROMPTS = [
  'Give me my monthly financial summary',
  'Analyze my spending by category',
  'Identify unnecessary expenses',
  'Suggest saving strategies',
  'Recommend a personalized budget',
];

function renderFormattedText(text) {
  return text.split('\n').map((line, i) => {
    const parts = line.split(/(\*\*.*?\*\*)/g).map((seg, j) => {
      if (seg.startsWith('**') && seg.endsWith('**')) {
        return (
          <strong key={j} className="font-semibold text-navy-900">
            {seg.slice(2, -2)}
          </strong>
        );
      }
      if (seg.startsWith('*') && seg.endsWith('*') && seg.length > 2) {
        return <em key={j}>{seg.slice(1, -1)}</em>;
      }
      return seg;
    });
    return (
      <p key={i} className={`${line.trim() === '' ? 'h-2' : 'leading-relaxed'}`}>
        {parts}
      </p>
    );
  });
}

export default function AssistantPage() {
  const [snapshot, setSnapshot] = useState(null);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: "Hello! I'm **Finova AI**, your personal finance assistant connected directly to your live MongoDB ledger. Ask me anything about your monthly spending, savings rate, unnecessary expenses, or budget recommendations!",
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    api
      .get('/assistant/insights')
      .then(({ data }) => setSnapshot(data.snapshot))
      .catch(() => {});
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendMessage = async (textToSend) => {
    const text = (textToSend ?? input).trim();
    if (!text || sending) return;
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', text }]);
    setSending(true);
    try {
      const { data } = await api.post('/assistant/chat', { message: text });
      setMessages((prev) => [...prev, { role: 'assistant', text: data.reply, engine: data.engine }]);
      if (data.snapshot) setSnapshot(data.snapshot);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
          Powered by Your Live Ledger
        </p>
        <h1 className="mt-1 flex items-center gap-2 text-2xl font-extrabold tracking-tight text-navy-900">
          <Sparkles className="h-6 w-6 text-brand-600" /> AI Finance Assistant
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Analyze spending habits, flag unnecessary expenses, and generate tailored savings plans.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Chat Interface */}
        <div className="card flex h-[600px] flex-col overflow-hidden lg:col-span-8">
          <div className="flex items-center justify-between border-b border-slate-100 bg-navy-900 px-5 py-3.5 text-white">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-500/30 text-sky-300">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-bold leading-none">Finova AI Coach</div>
                <div className="mt-0.5 text-[10px] text-emerald-300">● Live MongoDB analytics active</div>
              </div>
            </div>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto bg-slate-50/50 p-5">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm shadow-sm ${
                    m.role === 'user'
                      ? 'bg-navy-900 text-white'
                      : 'border border-slate-200/80 bg-white text-slate-700'
                  }`}
                >
                  {m.role === 'user' ? m.text : renderFormattedText(m.text)}
                </div>
              </div>
            ))}
            {sending && (
              <div className="flex justify-start">
                <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
                  Analyzing your transactions...
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex gap-2.5 border-t border-slate-100 bg-white p-4"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about spending, savings, budgets, or finance tips..."
              className="input flex-1"
            />
            <button type="submit" disabled={sending || !input.trim()} className="btn-brand px-5">
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>

        {/* Live Snapshot + Quick Prompts */}
        <div className="space-y-4 lg:col-span-4">
          {snapshot && (
            <div className="card p-5 space-y-3">
              <h2 className="text-sm font-bold text-navy-900">This Month's Snapshot</h2>
              <div className="grid grid-cols-2 gap-3">
                <MiniMetric
                  icon={TrendingUp}
                  label="Income"
                  value={formatCurrency(snapshot.monthIncome)}
                  color="text-emerald-600"
                />
                <MiniMetric
                  icon={AlertCircle}
                  label="Expenses"
                  value={formatCurrency(snapshot.monthExpenses)}
                  color="text-rose-600"
                />
              </div>
              <div className="flex items-center justify-between rounded-xl bg-navy-50 px-3.5 py-2.5 text-xs">
                <span className="flex items-center gap-1.5 font-semibold text-navy-800">
                  <PiggyBank className="h-4 w-4 text-brand-600" /> Savings Rate
                </span>
                <span className="money-num font-extrabold text-brand-700">
                  {snapshot.savingsRate}%
                </span>
              </div>
              {snapshot.topCategories?.[0] && (
                <div className="text-xs text-slate-500">
                  Top category:{' '}
                  <strong className="text-navy-900">{snapshot.topCategories[0].category}</strong> (
                  {formatCurrency(snapshot.topCategories[0].amount)})
                </div>
              )}
            </div>
          )}

          <div className="card p-5 space-y-2.5">
            <h2 className="text-sm font-bold text-navy-900">Suggested Questions</h2>
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                onClick={() => sendMessage(prompt)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left text-xs font-medium text-navy-800 transition hover:border-brand-300 hover:bg-brand-50"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function MiniMetric({ icon: Icon, label, value, color }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
      <div className="flex items-center gap-1 text-[10px] font-semibold uppercase text-slate-500">
        <Icon className={`h-3.5 w-3.5 ${color}`} /> {label}
      </div>
      <div className="money-num mt-1 text-sm font-bold text-navy-900">{value}</div>
    </div>
  );
}
