import { useRef, useEffect, useState, useCallback } from 'react';
import { Maximize2, HelpCircle } from 'lucide-react';
import { MS_PER_DAY } from '../../utils/powerLaw';
import { GENESIS_MS } from '../../utils/constants';
import { HALVINGS, BUBBLE_PEAKS, COLORS } from '../../utils/constants';
import type { PowerLawParams, PowerLawPoint } from '../../utils/powerLaw';

interface Props {
  params: PowerLawParams | null;
  points: PowerLawPoint[];
  futurePoints: { dayIndex: number; timestamp: number; fair: number; support: number; resistance: number }[];
  currentPrice: number;
  onExpand?: () => void;
  onHelp?: () => void;
  isMain?: boolean;
}

interface TooltipInfo {
  x: number;
  y: number;
  date: string;
  price: string;
  fairValue: string;
  residual: string;
}

const PRICE_TICKS = [0.01, 0.1, 1, 10, 100, 1000, 10000, 100000, 1000000];
const YEAR_TICKS = [2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026, 2027, 2028];

function formatPrice(p: number): string {
  if (p >= 1_000_000) return `$${p / 1_000_000}M`;
  if (p >= 1_000) return `$${p / 1_000}k`;
  if (p >= 1) return `$${p}`;
  return `$${p}`;
}

function dateToTimestamp(dateStr: string): number {
  return new Date(dateStr + 'T00:00:00Z').getTime();
}

export function PowerLawPanel({ params, points, futurePoints, currentPrice, onExpand, onHelp, isMain }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [tooltip, setTooltip] = useState<TooltipInfo | null>(null);
  const [hovered, setHovered] = useState(false);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container || !params || points.length === 0) return;

    const dpr = window.devicePixelRatio || 1;
    const W = container.clientWidth;
    const H = container.clientHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;

    const ctx = canvas.getContext('2d')!;
    ctx.scale(dpr, dpr);

    // Margins
    const marginLeft = 55;
    const marginRight = 20;
    const marginTop = 15;
    const marginBottom = 28;
    const plotW = W - marginLeft - marginRight;
    const plotH = H - marginTop - marginBottom;

    // Data range
    const minDays = 200;
    const maxDays = daysSinceGenesis(new Date('2028-01-01').getTime());
    const minLogDays = Math.log10(minDays);
    const maxLogDays = Math.log10(maxDays);
    const minLogPrice = Math.log10(0.01);
    const maxLogPrice = Math.log10(1_500_000);

    function xOfLogDays(logDays: number) {
      return marginLeft + ((logDays - minLogDays) / (maxLogDays - minLogDays)) * plotW;
    }
    function yOfLogPrice(logPrice: number) {
      return marginTop + (1 - (logPrice - minLogPrice) / (maxLogPrice - minLogPrice)) * plotH;
    }
    function xOfTs(ts: number) {
      const days = daysSinceGenesis(ts);
      if (days <= 0) return marginLeft;
      return xOfLogDays(Math.log10(days));
    }

    // Background
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, W, H);

    // Grid lines (light)
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.5;

    for (const year of YEAR_TICKS) {
      const ts = new Date(`${year}-01-01T00:00:00Z`).getTime();
      const days = daysSinceGenesis(ts);
      if (days <= 0) continue;
      const x = xOfLogDays(Math.log10(days));
      if (x < marginLeft || x > W - marginRight) continue;
      ctx.beginPath();
      ctx.moveTo(x, marginTop);
      ctx.lineTo(x, H - marginBottom);
      ctx.stroke();
    }

    for (const price of PRICE_TICKS) {
      const y = yOfLogPrice(Math.log10(price));
      if (y < marginTop || y > H - marginBottom) continue;
      ctx.beginPath();
      ctx.moveTo(marginLeft, y);
      ctx.lineTo(W - marginRight, y);
      ctx.stroke();
    }

    // Band between support and resistance
    const allLine = [...futurePoints];
    if (allLine.length > 1) {
      ctx.save();
      ctx.beginPath();
      let started = false;
      for (const pt of allLine) {
        const x = xOfTs(pt.timestamp);
        const y = yOfLogPrice(Math.log10(pt.support));
        if (!started) { ctx.moveTo(x, y); started = true; }
        else ctx.lineTo(x, y);
      }
      for (let i = allLine.length - 1; i >= 0; i--) {
        const pt = allLine[i];
        const x = xOfTs(pt.timestamp);
        const y = yOfLogPrice(Math.log10(pt.resistance));
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(34,197,94,0.04)';
      ctx.fill();
      ctx.restore();
    }

    // Halving vertical lines
    for (const halving of HALVINGS) {
      const ts = dateToTimestamp(halving.date);
      const x = xOfTs(ts);
      if (x < marginLeft || x > W - marginRight) continue;
      ctx.save();
      ctx.strokeStyle = 'rgba(148,163,184,0.3)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(x, marginTop);
      ctx.lineTo(x, H - marginBottom);
      ctx.stroke();
      ctx.restore();

      // Label
      ctx.fillStyle = '#475569';
      ctx.font = '9px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('H', x, marginTop + 8);
    }

    // Support line (-2σ) — dashed blue
    if (futurePoints.length > 1) {
      ctx.save();
      ctx.strokeStyle = COLORS.blue;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      let started = false;
      for (const pt of futurePoints) {
        const x = xOfTs(pt.timestamp);
        const y = yOfLogPrice(Math.log10(pt.support));
        if (x < marginLeft || x > W - marginRight) continue;
        if (!started) { ctx.moveTo(x, y); started = true; }
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Resistance line (+2σ) — dashed red
    if (futurePoints.length > 1) {
      ctx.save();
      ctx.strokeStyle = COLORS.red;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      let started = false;
      for (const pt of futurePoints) {
        const x = xOfTs(pt.timestamp);
        const y = yOfLogPrice(Math.log10(pt.resistance));
        if (x < marginLeft || x > W - marginRight) continue;
        if (!started) { ctx.moveTo(x, y); started = true; }
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Fair value line — solid green
    if (futurePoints.length > 1) {
      ctx.save();
      ctx.strokeStyle = COLORS.green;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([]);
      ctx.beginPath();
      let started = false;
      for (const pt of futurePoints) {
        const x = xOfTs(pt.timestamp);
        const y = yOfLogPrice(Math.log10(pt.fair));
        if (x < marginLeft || x > W - marginRight) continue;
        if (!started) { ctx.moveTo(x, y); started = true; }
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // BTC price line — orange
    if (points.length > 1) {
      ctx.save();
      ctx.strokeStyle = COLORS.orange;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([]);
      ctx.beginPath();
      let started = false;
      for (const pt of points) {
        if (pt.dayIndex <= 200) continue;
        const x = xOfLogDays(Math.log10(pt.dayIndex));
        const y = yOfLogPrice(Math.log10(pt.price));
        if (x < marginLeft || x > W - marginRight) continue;
        if (!started) { ctx.moveTo(x, y); started = true; }
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Bubble peaks (red dots)
    for (const peak of BUBBLE_PEAKS) {
      const ts = dateToTimestamp(peak.date);
      const days = daysSinceGenesis(ts);
      if (days <= 200) continue;
      const x = xOfLogDays(Math.log10(days));
      const y = yOfLogPrice(Math.log10(peak.price));
      ctx.save();
      ctx.fillStyle = COLORS.red;
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Current price dot (big orange)
    const currentDays = daysSinceGenesis(Date.now());
    if (currentDays > 200 && currentPrice > 0) {
      const x = xOfLogDays(Math.log10(currentDays));
      const y = yOfLogPrice(Math.log10(currentPrice));
      ctx.save();
      ctx.fillStyle = COLORS.orange;
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Axis labels — Y (prices)
    ctx.fillStyle = COLORS.muted;
    ctx.font = '10px JetBrains Mono, monospace';
    ctx.textAlign = 'right';
    for (const price of PRICE_TICKS) {
      const y = yOfLogPrice(Math.log10(price));
      if (y < marginTop || y > H - marginBottom) continue;
      ctx.fillText(formatPrice(price), marginLeft - 4, y + 3);
    }

    // Axis labels — X (years)
    ctx.textAlign = 'center';
    const visibleYears = isMain ? YEAR_TICKS : YEAR_TICKS.filter((y) => y % 2 === 1);
    for (const year of visibleYears) {
      const ts = new Date(`${year}-01-01T00:00:00Z`).getTime();
      const days = daysSinceGenesis(ts);
      if (days <= 0) continue;
      const x = xOfLogDays(Math.log10(days));
      if (x < marginLeft || x > W - marginRight) continue;
      ctx.fillText(`${year}`, x, H - marginBottom + 14);
    }

    // Border around plot area
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1;
    ctx.setLineDash([]);
    ctx.strokeRect(marginLeft, marginTop, plotW, plotH);

    // Legend
    const legendY = marginTop + 12;
    const legendX = marginLeft + 10;
    const items = [
      { color: COLORS.green, label: 'Fair Value', dashed: false },
      { color: COLORS.blue, label: 'Soporte -2σ', dashed: true },
      { color: COLORS.red, label: 'Resistencia +2σ', dashed: true },
      { color: COLORS.orange, label: 'Precio BTC', dashed: false },
    ];
    let lx = legendX;
    for (const item of items) {
      ctx.save();
      ctx.strokeStyle = item.color;
      ctx.lineWidth = 1.5;
      if (item.dashed) ctx.setLineDash([3, 3]);
      else ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(lx, legendY);
      ctx.lineTo(lx + 16, legendY);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = COLORS.muted;
      ctx.font = '9px JetBrains Mono, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(item.label, lx + 20, legendY + 3);
      lx += ctx.measureText(item.label).width + 44;
    }
  }, [params, points, futurePoints, currentPrice, isMain]);

  useEffect(() => {
    draw();
    const ro = new ResizeObserver(draw);
    if (containerRef.current) ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, [draw]);

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container || !params || points.length === 0) return;

    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    const W = container.clientWidth;
    const H = container.clientHeight;
    const marginLeft = 55, marginRight = 20, marginTop = 15, marginBottom = 28;
    const plotW = W - marginLeft - marginRight;
    const plotH = H - marginTop - marginBottom;

    if (mx < marginLeft || mx > W - marginRight || my < marginTop || my > H - marginBottom) {
      setTooltip(null);
      return;
    }

    const minDays = 200;
    const maxDays = daysSinceGenesis(new Date('2028-01-01').getTime());
    const minLogDays = Math.log10(minDays);
    const maxLogDays = Math.log10(maxDays);
    const logDays = minLogDays + ((mx - marginLeft) / plotW) * (maxLogDays - minLogDays);
    const days = Math.pow(10, logDays);
    const ts = GENESIS_MS + days * MS_PER_DAY;
    const date = new Date(ts);

    const minLogPrice = Math.log10(0.01);
    const maxLogPrice = Math.log10(1_500_000);
    const logPrice = minLogPrice + (1 - (my - marginTop) / plotH) * (maxLogPrice - minLogPrice);
    const mousePrice = Math.pow(10, logPrice);

    // Find nearest real data point
    let nearest: PowerLawPoint | null = null;
    let minDist = Infinity;
    for (const pt of points) {
      const dist = Math.abs(pt.timestamp - ts);
      if (dist < minDist) { minDist = dist; nearest = pt; }
    }

    const fairValue = Math.pow(10, params.exponent * Math.log10(days) + params.logC);

    const _ = mousePrice; // consumed

    setTooltip({
      x: mx,
      y: my,
      date: date.toLocaleDateString('es-AR', { year: 'numeric', month: 'short', day: 'numeric' }),
      price: nearest ? `$${nearest.price.toLocaleString('es-AR', { maximumFractionDigits: 0 })}` : '—',
      fairValue: `$${fairValue.toLocaleString('es-AR', { maximumFractionDigits: 0 })}`,
      residual: nearest ? (nearest.residual >= 0 ? `+${nearest.residual.toFixed(3)}` : nearest.residual.toFixed(3)) : '—',
    });
  }, [params, points]);

  return (
    <div className="flex flex-col h-full" ref={containerRef}>
      {/* Panel header */}
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-border shrink-0">
        <span className="text-xs uppercase tracking-widest text-muted">Power Law — Log-Log</span>
        <div className="flex items-center gap-1">
          {onHelp && (
            <button onClick={onHelp} className="text-muted hover:text-orange-400 p-1 transition-colors" title="¿Qué es esto?">
              <HelpCircle size={13} />
            </button>
          )}
          {onExpand && !isMain && (
            <button
              onClick={onExpand}
              className="text-muted hover:text-text p-1 transition-colors"
              title="Expandir"
            >
              <Maximize2 size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Canvas */}
      <div className="relative flex-1 min-h-0">
        <canvas
          ref={canvasRef}
          className="absolute inset-0"
          onMouseMove={handleMouseMove}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => { setHovered(false); setTooltip(null); }}
          style={{ cursor: hovered ? 'crosshair' : 'default' }}
        />
        {tooltip && (
          <div
            className="absolute z-10 bg-surface border border-border px-2 py-1.5 text-xs pointer-events-none"
            style={{
              left: tooltip.x + 12,
              top: tooltip.y - 10,
              transform: tooltip.x > containerRef.current!.clientWidth * 0.7 ? 'translateX(-110%)' : undefined,
            }}
          >
            <div className="text-muted mb-0.5">{tooltip.date}</div>
            <div className="flex gap-3">
              <div>
                <div className="text-muted text-[10px]">PRECIO</div>
                <div className="text-orange-400 font-bold tabular">{tooltip.price}</div>
              </div>
              <div>
                <div className="text-muted text-[10px]">FAIR VALUE</div>
                <div className="text-green-400 font-bold tabular">{tooltip.fairValue}</div>
              </div>
              <div>
                <div className="text-muted text-[10px]">RESIDUO</div>
                <div className={`font-bold tabular ${parseFloat(tooltip.residual) >= 0 ? 'text-orange-400' : 'text-blue-400'}`}>{tooltip.residual}</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function daysSinceGenesis(ts: number): number {
  return (ts - GENESIS_MS) / MS_PER_DAY;
}
