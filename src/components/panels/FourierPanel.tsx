import { useRef, useEffect } from 'react';
import { createChart, LineSeries } from 'lightweight-charts';
import { Maximize2, HelpCircle } from 'lucide-react';
import { COLORS, HARMONIC_COLORS } from '../../utils/constants';
import type { FFTResult } from '../../utils/fft';
import type { PowerLawPoint } from '../../utils/powerLaw';


interface Props {
  fftResult: FFTResult | null;
  activeHarmonics: Set<number>;
  residuals: number[];
  reconstructedHistory: number[];
  forecastValues: number[];
  forecastTimestamps: number[];
  points: PowerLawPoint[];
  onToggleHarmonic: (index: number) => void;
  onSetAll: (active: boolean) => void;
  onExpand?: () => void;
  onHelp?: () => void;
  isMain?: boolean;
}

export function FourierPanel({
  fftResult,
  activeHarmonics,
  residuals,
  reconstructedHistory,
  forecastValues,
  forecastTimestamps,
  points,
  onToggleHarmonic,
  onSetAll,
  onExpand,
  onHelp,
  isMain,
}: Props) {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<ReturnType<typeof createChart> | null>(null);

  useEffect(() => {
    if (!chartContainerRef.current || points.length === 0) return;

    const container = chartContainerRef.current;

    if (chartRef.current) {
      chartRef.current.remove();
      chartRef.current = null;
    }

    const chart = createChart(container, {
      layout: {
        background: { color: COLORS.bg },
        textColor: COLORS.muted,
        fontFamily: 'JetBrains Mono, monospace',
        fontSize: 10,
      },
      grid: {
        vertLines: { color: '#1e293b', style: 1 },
        horzLines: { color: '#1e293b', style: 1 },
      },
      rightPriceScale: {
        borderColor: '#1e293b',
        scaleMargins: { top: 0.1, bottom: 0.1 },
      },
      timeScale: {
        borderColor: '#1e293b',
        timeVisible: true,
      },
      crosshair: {
        vertLine: { color: '#334155', style: 1 },
        horzLine: { color: '#334155', style: 1 },
      },
    });

    chartRef.current = chart;

    // Residuos reales (gris tenue)
    const residualSeries = chart.addSeries(LineSeries, {
      color: 'rgba(100,116,139,0.4)',
      lineWidth: 1,
      title: 'Residuos',
      priceFormat: { type: 'price', precision: 3 },
    });

    const residualData = points.slice(0, residuals.length).map((pt, i) => ({
      time: Math.floor(pt.timestamp / 1000) as unknown as import('lightweight-charts').Time,
      value: residuals[i],
    }));
    residualSeries.setData(residualData);

    // Señal reconstruida (naranja)
    const reconstructedSeries = chart.addSeries(LineSeries, {
      color: COLORS.orange,
      lineWidth: 2,
      title: 'Reconstruida',
      priceFormat: { type: 'price', precision: 3 },
    });

    const reconstructedData = points.slice(0, reconstructedHistory.length).map((pt, i) => ({
      time: Math.floor(pt.timestamp / 1000) as unknown as import('lightweight-charts').Time,
      value: reconstructedHistory[i],
    }));
    reconstructedSeries.setData(reconstructedData);

    // Forecast (verde punteado)
    if (forecastValues.length > 0 && forecastTimestamps.length > 0) {
      const forecastSeries = chart.addSeries(LineSeries, {
        color: COLORS.green,
        lineWidth: 1,
        lineStyle: 2, // dashed
        title: 'Pronóstico',
        priceFormat: { type: 'price', precision: 3 },
      });

      const forecastData = forecastTimestamps.map((ts, i) => ({
        time: Math.floor(ts / 1000) as unknown as import('lightweight-charts').Time,
        value: forecastValues[i],
      }));
      forecastSeries.setData(forecastData);
    }

    // Línea cero
    reconstructedSeries.createPriceLine({
      price: 0,
      color: '#334155',
      lineWidth: 1,
      lineStyle: 0,
      axisLabelVisible: false,
      title: '',
    });

    chart.timeScale().fitContent();

    const ro = new ResizeObserver(() => {
      chart.applyOptions({
        width: container.clientWidth,
        height: container.clientHeight,
      });
    });
    ro.observe(container);

    return () => {
      ro.disconnect();
      chart.remove();
      chartRef.current = null;
    };
  }, [points, residuals, reconstructedHistory, forecastValues, forecastTimestamps]);

  const components = fftResult?.components ?? [];

  return (
    <div className="flex flex-col h-full">
      {/* Panel header */}
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-border shrink-0">
        <span className="text-xs uppercase tracking-widest text-muted">Análisis de Fourier</span>
        <div className="flex items-center gap-1">
          {onHelp && (
            <button onClick={onHelp} className="text-muted hover:text-orange-400 p-1 transition-colors" title="¿Qué es Fourier?">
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

      {/* Harmonic selector */}
      <div className="px-3 py-2 border-b border-border shrink-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            onClick={() => onSetAll(true)}
            className="text-[10px] px-2 py-0.5 border border-border text-muted hover:text-text hover:border-orange-400 transition-colors"
          >
            Todas
          </button>
          <button
            onClick={() => onSetAll(false)}
            className="text-[10px] px-2 py-0.5 border border-border text-muted hover:text-text hover:border-orange-400 transition-colors"
          >
            Ninguna
          </button>
          {components.map((comp, i) => {
            const isActive = activeHarmonics.has(comp.index);
            const color = HARMONIC_COLORS[i] ?? COLORS.muted;
            const shortLabel = i === 0 ? 'Fund.' : `Arm.${i}`;
            const period = comp.periodDays >= 365
              ? `${(comp.periodDays / 365.25).toFixed(1)}a`
              : `${Math.round(comp.periodDays)}d`;
            return (
              <button
                key={comp.index}
                onClick={() => onToggleHarmonic(comp.index)}
                title={comp.label}
                className="text-[10px] px-2 py-0.5 border transition-colors"
                style={{
                  borderColor: isActive ? color : '#1e293b',
                  color: isActive ? color : '#64748b',
                  background: isActive ? `${color}15` : 'transparent',
                }}
              >
                {shortLabel} ({period})
              </button>
            );
          })}
        </div>
      </div>

      {/* Chart */}
      <div ref={chartContainerRef} className="flex-1 min-h-0" />
    </div>
  );
}

