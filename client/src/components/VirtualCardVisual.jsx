import { Wifi, Snowflake } from 'lucide-react';

const THEMES = {
  navy: 'from-navy-950 via-navy-900 to-navy-700',
  midnight: 'from-slate-950 via-slate-900 to-indigo-950',
  royal: 'from-brand-700 via-blue-800 to-navy-900',
  emerald: 'from-emerald-800 via-teal-800 to-navy-900',
};

export default function VirtualCardVisual({ card, revealed = false, compact = false }) {
  if (!card) return null;
  const gradient = THEMES[card.theme] || THEMES.navy;
  const isFrozen = card.status === 'frozen';

  return (
    <div
      className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${gradient} text-white shadow-elevated transition-all duration-300 ${
        compact ? 'p-4' : 'p-5 sm:p-6'
      } ${isFrozen ? 'opacity-75 grayscale-[45%]' : ''}`}
    >
      {/* Decorative circles */}
      <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10 blur-xl" />
      <div className="pointer-events-none absolute -bottom-12 -left-8 h-36 w-36 rounded-full bg-brand-400/20 blur-xl" />

      <div className="relative flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-widest text-sky-200/90">
              Finova
            </span>
            <span className="rounded-md bg-white/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white/90">
              Simulated
            </span>
          </div>
          <div className="mt-0.5 text-[11px] text-white/70">{card.label}</div>
        </div>
        <div className="flex items-center gap-2">
          {isFrozen && (
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-400/25 px-2 py-0.5 text-[10px] font-bold text-sky-100 ring-1 ring-sky-300/40">
              <Snowflake className="h-3 w-3" /> Frozen
            </span>
          )}
          <Wifi className="h-4 w-4 rotate-90 text-white/70" />
        </div>
      </div>

      {/* Chip */}
      <div className={`${compact ? 'my-3' : 'my-5'} flex items-center gap-3`}>
        <div className="h-7 w-10 rounded-md border border-amber-200/50 bg-gradient-to-br from-amber-200/90 to-amber-400/70 shadow-inner" />
        <span className="font-mono text-[11px] text-white/60">DEBIT</span>
      </div>

      <div className={`font-mono font-semibold tracking-[0.18em] ${compact ? 'text-sm' : 'text-base sm:text-lg'}`}>
        {revealed ? card.cardNumberSimulated : card.cardNumberMasked}
      </div>

      <div className={`relative flex items-end justify-between ${compact ? 'mt-3' : 'mt-5'}`}>
        <div>
          <div className="text-[9px] uppercase tracking-wider text-white/55">Card Holder</div>
          <div className="text-xs font-semibold tracking-wide">{card.cardHolderName}</div>
        </div>
        <div className="flex items-end gap-4">
          <div>
            <div className="text-[9px] uppercase tracking-wider text-white/55">Expires</div>
            <div className="font-mono text-xs font-semibold">
              {card.expiryMonth}/{String(card.expiryYear).slice(-2)}
            </div>
          </div>
          {revealed && (
            <div>
              <div className="text-[9px] uppercase tracking-wider text-white/55">CVV</div>
              <div className="font-mono text-xs font-semibold">{card.cvvSimulated}</div>
            </div>
          )}
          <div className="text-sm font-extrabold italic tracking-tight text-white/95">
            {card.brand}
          </div>
        </div>
      </div>
    </div>
  );
}
