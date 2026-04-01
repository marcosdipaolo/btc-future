import { signalColor, formatPrice, formatSigned, PHASE_LABELS, PHASE_COLORS } from '../utils/marketPhase';
import type { MarketSignal, PhasePoint } from '../utils/marketPhase';
import type { PowerLawParams } from '../utils/powerLaw';
import { daysSinceGenesis } from '../utils/powerLaw';

interface Props {
  signal: MarketSignal | null;
  currentPrice: number;
  params: PowerLawParams | null;
  currentPercentile: number;
  currentPhase: PhasePoint | null;
  nextPeak: { date: Date; price: number; daysRemaining: number } | null;
}

interface MetricCardProps {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  valueColor?: string;
}

function MetricCard({ label, value, sub, valueColor }: MetricCardProps) {
  return (
    <div className="border border-border p-2.5">
      <div className="text-[10px] text-muted uppercase tracking-widest mb-1">{label}</div>
      <div className="text-xl font-bold tabular leading-none" style={{ color: valueColor ?? '#f8fafc' }}>{value}</div>
      {sub && <div className="text-xs text-muted mt-0.5 tabular">{sub}</div>}
    </div>
  );
}

export function SummaryPanel({ signal, currentPrice, params, currentPercentile, currentPhase, nextPeak }: Props) {
  const currentDays = daysSinceGenesis(Date.now());
  const fairValue = params
    ? Math.pow(10, params.exponent * Math.log10(currentDays) + params.logC)
    : null;

  const zScore = params && currentPrice > 0 && fairValue
    ? (Math.log10(currentPrice) - Math.log10(fairValue)) / params.sigma
    : null;

  const zScoreColor = zScore === null
    ? '#f8fafc'
    : zScore > 1 ? '#ef4444'
    : zScore < -1 ? '#22c55e'
    : '#f97316';

  return (
    <aside
      className="border-l border-border flex flex-col overflow-y-auto"
      style={{ width: '300px', background: '#0a0f1e' }}
    >
      <div className="px-3 py-2 border-b border-border">
        <span className="text-[10px] text-muted uppercase tracking-widest">Resumen</span>
      </div>

      <div className="p-2 space-y-2 flex-1">
        {/* Señal */}
        {signal && (
          <MetricCard
            label="Señal"
            value={`${signal.type} ${signal.confidence}%`}
            sub={signal.reason}
            valueColor={signalColor(signal.type)}
          />
        )}

        {/* Precio actual */}
        <MetricCard
          label="Precio Actual"
          value={currentPrice > 0 ? formatPrice(currentPrice) : '—'}
          sub={fairValue ? `Fair Value: ${formatPrice(fairValue)}` : undefined}
          valueColor="#f97316"
        />

        {/* Z-Score */}
        {zScore !== null && (
          <MetricCard
            label="Z-Score"
            value={formatSigned(zScore)}
            sub={
              zScore > 1.5 ? 'Muy caro vs tendencia' :
              zScore > 0.5 ? 'Algo caro vs tendencia' :
              zScore < -1.5 ? 'Muy barato vs tendencia' :
              zScore < -0.5 ? 'Algo barato vs tendencia' :
              'Precio en rango normal'
            }
            valueColor={zScoreColor}
          />
        )}

        {/* Percentil */}
        <MetricCard
          label="Percentil Histórico"
          value={`${currentPercentile.toFixed(1)}%`}
          sub={
            currentPercentile > 85 ? 'Históricamente caro' :
            currentPercentile < 15 ? 'Históricamente barato' :
            'Rango histórico normal'
          }
          valueColor={
            currentPercentile > 85 ? '#ef4444' :
            currentPercentile < 15 ? '#22c55e' :
            '#f8fafc'
          }
        />

        {/* R² */}
        {params && (
          <MetricCard
            label="R² del Modelo"
            value={params.r2.toFixed(4)}
            sub="Ajuste al historial (1 = perfecto)"
            valueColor="#22c55e"
          />
        )}

        {/* Exponente */}
        {params && (
          <MetricCard
            label="Exponente"
            value={params.exponent.toFixed(4)}
            sub={`C = ${params.coefficient.toExponential(2)}`}
          />
        )}

        {/* Sigma */}
        {params && (
          <MetricCard
            label="Sigma (σ)"
            value={params.sigma.toFixed(4)}
            sub="Desviación estándar de residuos"
          />
        )}

        {/* Fase */}
        {currentPhase && (
          <MetricCard
            label="Fase de Mercado"
            value={PHASE_LABELS[currentPhase.phase]}
            sub={`Señal: ${formatSigned(currentPhase.reconstructedValue, 3)}`}
            valueColor={PHASE_COLORS[currentPhase.phase]}
          />
        )}

        {/* Próximo pico */}
        {nextPeak && (
          <MetricCard
            label="Próximo Pico Est."
            value={formatPrice(nextPeak.price)}
            sub={`${nextPeak.date.toLocaleDateString('es-AR', { month: 'short', year: 'numeric' })} · ${Math.round(nextPeak.daysRemaining)}d`}
            valueColor="#f97316"
          />
        )}
      </div>

      {/* Disclaimer */}
      <div className="px-3 py-2 border-t border-border">
        <p className="text-[10px] text-red-400/70 leading-relaxed">
          ⚠ Modelo matemático histórico. No es consejo financiero. Los mercados son impredecibles.
        </p>
      </div>
    </aside>
  );
}
