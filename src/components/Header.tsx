import { Activity, RefreshCw } from 'lucide-react';
import { signalColor, formatPrice } from '../utils/marketPhase';
import type { MarketSignal, MarketPhase } from '../utils/marketPhase';
import { PHASE_LABELS, PHASE_COLORS } from '../utils/marketPhase';

interface Props {
  signal: MarketSignal | null;
  currentPrice: number;
  currentPhase: MarketPhase | null;
  lastUpdated: Date | null;
  loading: boolean;
}

export function Header({ signal, currentPrice, currentPhase, lastUpdated, loading }: Props) {
  return (
    <header className="flex items-center justify-between px-4 py-2 border-b border-border shrink-0" style={{ background: '#0a0f1e' }}>
      {/* Logo */}
      <div className="flex items-center gap-2">
        <Activity size={16} className="text-orange-400" />
        <span className="text-sm font-bold tracking-widest uppercase text-text">Bitcoin Power Law</span>
        <span className="text-[10px] text-muted border border-border px-1.5 py-0.5 ml-1">OUTLINERS</span>
      </div>

      {/* Center: Signal */}
      {signal && (
        <div className="flex items-center gap-2">
          <div
            className="px-3 py-1 text-sm font-bold tracking-widest border"
            style={{
              color: signalColor(signal.type),
              borderColor: signalColor(signal.type),
              background: `${signalColor(signal.type)}18`,
            }}
          >
            {signal.type}
          </div>
          <span className="text-xs text-muted tabular">{signal.confidence}%</span>
        </div>
      )}

      {/* Right: Price + Phase + Last updated */}
      <div className="flex items-center gap-4">
        {currentPrice > 0 && (
          <div className="text-right">
            <div className="text-base font-bold text-orange-400 tabular">{formatPrice(currentPrice)}</div>
            <div className="text-[10px] text-muted">BTC/USD</div>
          </div>
        )}

        {currentPhase && (
          <div className="text-right hidden sm:block">
            <div className="text-xs font-bold" style={{ color: PHASE_COLORS[currentPhase] }}>
              {PHASE_LABELS[currentPhase]}
            </div>
            <div className="text-[10px] text-muted">Fase</div>
          </div>
        )}

        <div className="flex items-center gap-1.5">
          {loading ? (
            <RefreshCw size={12} className="text-orange-400 animate-spin" />
          ) : (
            <div className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
          )}
          {lastUpdated && (
            <span className="text-[10px] text-muted tabular hidden md:block">
              {lastUpdated.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
