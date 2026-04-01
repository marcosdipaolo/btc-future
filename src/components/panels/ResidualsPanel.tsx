import { useRef, useEffect } from 'react';
import { createChart, HistogramSeries } from 'lightweight-charts';
import { Maximize2, HelpCircle } from 'lucide-react';
import type { PowerLawPoint } from '../../utils/powerLaw';
import { COLORS } from '../../utils/constants';

interface Props {
  points: PowerLawPoint[];
  sigma: number;
  onExpand?: () => void;
  onHelp?: () => void;
  isMain?: boolean;
}

export function ResidualsPanel({ points, sigma, onExpand, onHelp, isMain }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<ReturnType<typeof createChart> | null>(null);

  useEffect(() => {
    if (!containerRef.current || points.length === 0) return;

    const container = containerRef.current;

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
        secondsVisible: false,
      },
      crosshair: {
        vertLine: { color: '#334155', style: 1 },
        horzLine: { color: '#334155', style: 1 },
      },
      handleScroll: true,
      handleScale: true,
    });

    chartRef.current = chart;

    // Histogram series
    const histSeries = chart.addSeries(HistogramSeries, {
      color: COLORS.orange,
      priceFormat: { type: 'price', precision: 3 },
      title: 'Residuo',
    });

    const data = points.map(pt => ({
      time: Math.floor(pt.timestamp / 1000) as unknown as import('lightweight-charts').Time,
      value: pt.residual,
      color: pt.residual > 0
        ? `rgba(249,115,22,${Math.min(0.4 + Math.abs(pt.residual) * 1.5, 1)})`
        : `rgba(59,130,246,${Math.min(0.4 + Math.abs(pt.residual) * 1.5, 1)})`,
    }));

    histSeries.setData(data);

    // Price lines for ±2σ and 0
    histSeries.createPriceLine({
      price: 2 * sigma,
      color: COLORS.red,
      lineWidth: 1,
      lineStyle: 1, // dashed
      axisLabelVisible: true,
      title: '+2σ',
    });

    histSeries.createPriceLine({
      price: -2 * sigma,
      color: COLORS.blue,
      lineWidth: 1,
      lineStyle: 1,
      axisLabelVisible: true,
      title: '-2σ',
    });

    histSeries.createPriceLine({
      price: 0,
      color: '#475569',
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
  }, [points, sigma]);

  const currentResidual = points[points.length - 1]?.residual ?? 0;

  return (
    <div className="flex flex-col h-full">
      {/* Panel header */}
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-border shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-xs uppercase tracking-widest text-muted">Residuos</span>
          <span className={`text-xs font-bold tabular ${currentResidual >= 0 ? 'text-orange-400' : 'text-blue-400'}`}>
            {currentResidual >= 0 ? '+' : ''}{currentResidual.toFixed(3)}
          </span>
        </div>
        <div className="flex items-center gap-1">
          {onHelp && (
            <button onClick={onHelp} className="text-muted hover:text-orange-400 p-1 transition-colors" title="¿Qué son los residuos?">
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

      {/* Chart container */}
      <div ref={containerRef} className="flex-1 min-h-0" />
    </div>
  );
}
