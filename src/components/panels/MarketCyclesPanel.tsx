import { Maximize2, HelpCircle } from 'lucide-react';
import { HALVINGS, BUBBLE_PEAKS, BEAR_BOTTOMS, COLORS } from '../../utils/constants';
import { PHASE_LABELS, PHASE_COLORS } from '../../utils/marketPhase';
import type { PhasePoint } from '../../utils/marketPhase';
import { formatPrice } from '../../utils/marketPhase';

interface Props {
  phaseHistory: PhasePoint[];
  nextPeak: { date: Date; price: number; daysRemaining: number } | null;
  currentPrice: number;
  onExpand?: () => void;
  onHelp?: () => void;
  isMain?: boolean;
}

export function MarketCyclesPanel({ phaseHistory, nextPeak, currentPrice, onExpand, onHelp, isMain }: Props) {
  const currentPhase = phaseHistory[phaseHistory.length - 1];

  // Build phase segments for timeline visualization
  const phaseSegments: { phase: typeof phaseHistory[number]['phase']; start: number; end: number; pct: number }[] = [];
  if (phaseHistory.length > 0) {
    let segStart = 0;
    let curPhase = phaseHistory[0].phase;
    for (let i = 1; i < phaseHistory.length; i++) {
      if (phaseHistory[i].phase !== curPhase) {
        phaseSegments.push({
          phase: curPhase,
          start: segStart,
          end: i - 1,
          pct: (i - segStart) / phaseHistory.length,
        });
        segStart = i;
        curPhase = phaseHistory[i].phase;
      }
    }
    phaseSegments.push({
      phase: curPhase,
      start: segStart,
      end: phaseHistory.length - 1,
      pct: (phaseHistory.length - segStart) / phaseHistory.length,
    });
  }

  // Recent segments (last 20 for visibility)
  const recentSegments = phaseSegments.slice(-20);
  const totalPct = recentSegments.reduce((s, seg) => s + seg.pct, 0);

  return (
    <div className="flex flex-col h-full">
      {/* Panel header */}
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-border shrink-0">
        <span className="text-xs uppercase tracking-widest text-muted">Ciclos de Mercado</span>
        <div className="flex items-center gap-1">
          {onHelp && (
            <button onClick={onHelp} className="text-muted hover:text-orange-400 p-1 transition-colors" title="¿Cómo funciona el pronóstico?">
              <HelpCircle size={13} />
            </button>
          )}
          {onExpand && !isMain && (
            <button onClick={onExpand} className="text-muted hover:text-text p-1 transition-colors" title="Expandir">
              <Maximize2 size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 flex flex-col justify-between gap-3">

        {/* Próximo pico */}
        {nextPeak && (
          <div className="border border-border p-2">
            <div className="text-[10px] text-muted uppercase tracking-widest mb-1.5">Próximo Pico Estimado</div>
            <div className="flex items-end justify-between">
              <div>
                <div className="text-lg font-bold text-orange-400 tabular">{formatPrice(nextPeak.price)}</div>
                <div className="text-xs text-muted">
                  {nextPeak.date.toLocaleDateString('es-AR', { year: 'numeric', month: 'long', day: 'numeric' })}
                </div>
              </div>
              <div className="text-right">
                <div className="text-sm font-bold text-text tabular">{Math.round(nextPeak.daysRemaining)}d</div>
                <div className="text-[10px] text-muted">restantes</div>
              </div>
            </div>
            {currentPrice > 0 && nextPeak.price > currentPrice && (
              <div className="mt-1.5 text-xs text-green-400">
                +{((nextPeak.price / currentPrice - 1) * 100).toFixed(0)}% desde precio actual
              </div>
            )}
          </div>
        )}

        {/* Fase actual */}
        {currentPhase && (
          <div className="border border-border p-2">
            <div className="text-[10px] text-muted uppercase tracking-widest mb-1">Fase Actual</div>
            <div className="flex items-center gap-2">
              <div
                className="w-2.5 h-2.5 rounded-none shrink-0"
                style={{ background: PHASE_COLORS[currentPhase.phase] }}
              />
              <span className="text-sm font-bold" style={{ color: PHASE_COLORS[currentPhase.phase] }}>
                {PHASE_LABELS[currentPhase.phase]}
              </span>
            </div>
          </div>
        )}

        {/* Phase timeline bar */}
        <div>
          <div className="text-[10px] text-muted uppercase tracking-widest mb-1.5">Timeline Reciente</div>
          <div className="flex h-4 overflow-hidden border border-border">
            {recentSegments.map((seg, i) => (
              <div
                key={i}
                style={{
                  width: `${(seg.pct / totalPct) * 100}%`,
                  background: PHASE_COLORS[seg.phase],
                  opacity: 0.7,
                }}
                title={PHASE_LABELS[seg.phase]}
              />
            ))}
          </div>
          <div className="flex items-center gap-3 mt-1.5 flex-wrap">
            {(Object.keys(PHASE_LABELS) as (keyof typeof PHASE_LABELS)[]).map(phase => (
              <div key={phase} className="flex items-center gap-1">
                <div className="w-2 h-2" style={{ background: PHASE_COLORS[phase] }} />
                <span className="text-[10px] text-muted">{PHASE_LABELS[phase]}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Halvings */}
        <div>
          <div className="text-[10px] text-muted uppercase tracking-widest mb-1.5">Halvings</div>
          <div className="space-y-1">
            {HALVINGS.map(h => {
              const d = new Date(h.date + 'T00:00:00Z');
              const isPast = d < new Date();
              return (
                <div key={h.date} className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <div className="w-1.5 h-1.5 rounded-full" style={{ background: isPast ? '#475569' : COLORS.orange }} />
                    <span className="text-xs text-muted">{h.label}</span>
                  </div>
                  <span className="text-xs tabular" style={{ color: isPast ? '#475569' : COLORS.muted }}>
                    {d.toLocaleDateString('es-AR', { year: 'numeric', month: 'short', day: 'numeric' })}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bubble peaks */}
        <div>
          <div className="text-[10px] text-muted uppercase tracking-widest mb-1.5">Picos de Burbujas</div>
          <div className="space-y-1">
            {BUBBLE_PEAKS.map(peak => (
              <div key={peak.date} className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-red-500" />
                  <span className="text-xs text-muted">{new Date(peak.date + 'T00:00:00Z').getFullYear()}</span>
                </div>
                <span className="text-xs text-red-400 tabular font-bold">{formatPrice(peak.price)}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Bear bottoms */}
        <div>
          <div className="text-[10px] text-muted uppercase tracking-widest mb-1.5">Fondos de Bear</div>
          <div className="space-y-1">
            {BEAR_BOTTOMS.map(bottom => (
              <div key={bottom.date} className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-green-500" />
                  <span className="text-xs text-muted">{new Date(bottom.date + 'T00:00:00Z').getFullYear()}</span>
                </div>
                <span className="text-xs text-green-400 tabular font-bold">{formatPrice(bottom.price)}</span>
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}
