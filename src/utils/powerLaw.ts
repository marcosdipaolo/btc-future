import { GENESIS_MS } from './constants';

export const MS_PER_DAY = 86400_000;

export interface PowerLawParams {
  exponent: number;
  coefficient: number;      // C in: price = C * days^exponent
  logC: number;             // log10(C)
  r2: number;
  sigma: number;            // std dev of log10 residuals
}

export interface PowerLawPoint {
  timestamp: number;
  dayIndex: number;
  price: number;
  fairValue: number;
  support: number;          // -2σ
  resistance: number;       // +2σ
  residual: number;         // log10(real) - log10(fair)
  zScore: number;
}

/** Días desde el génesis para un timestamp en ms */
export function daysSinceGenesis(ts: number): number {
  return (ts - GENESIS_MS) / MS_PER_DAY;
}

/** Precio predicho por power law */
export function predictPrice(days: number, params: PowerLawParams): number {
  return params.coefficient * Math.pow(days, params.exponent);
}

/** Regresión OLS en espacio log-log */
export function fitPowerLaw(data: [number, number][]): PowerLawParams {
  // Filtrar puntos válidos: dayIndex > 200 y price > 0
  const points = data
    .map(([ts, price]) => ({ ts, price, days: daysSinceGenesis(ts) }))
    .filter(p => p.days > 200 && p.price > 0);

  const n = points.length;
  if (n < 10) throw new Error('Datos insuficientes para regresión');

  // x = log10(días), y = log10(precio)
  const xs = points.map(p => Math.log10(p.days));
  const ys = points.map(p => Math.log10(p.price));

  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;

  let ssXX = 0, ssXY = 0, ssYY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    ssXX += dx * dx;
    ssXY += dx * dy;
    ssYY += dy * dy;
  }

  const exponent = ssXY / ssXX;
  const logC = meanY - exponent * meanX;
  const coefficient = Math.pow(10, logC);

  // R²
  const r2 = (ssXY * ssXY) / (ssXX * ssYY);

  // Sigma: std dev de residuos
  const residuals = points.map(p => Math.log10(p.price) - (exponent * Math.log10(p.days) + logC));
  const meanResidual = residuals.reduce((a, b) => a + b, 0) / n;
  const variance = residuals.reduce((a, r) => a + (r - meanResidual) ** 2, 0) / (n - 2);
  const sigma = Math.sqrt(variance);

  return { exponent, coefficient, logC, r2, sigma };
}

/** Computa todos los puntos de power law para el dataset */
export function computePowerLawPoints(
  data: [number, number][],
  params: PowerLawParams
): PowerLawPoint[] {
  return data
    .filter(([ts, price]) => {
      const days = daysSinceGenesis(ts);
      return days > 0 && price > 0;
    })
    .map(([ts, price]) => {
      const days = daysSinceGenesis(ts);
      const logFair = params.exponent * Math.log10(days) + params.logC;
      const fairValue = Math.pow(10, logFair);
      const residual = Math.log10(price) - logFair;
      const zScore = residual / params.sigma;
      return {
        timestamp: ts,
        dayIndex: days,
        price,
        fairValue,
        support: Math.pow(10, logFair - 2 * params.sigma),
        resistance: Math.pow(10, logFair + 2 * params.sigma),
        residual,
        zScore,
      };
    });
}

/** Genera la línea de power law para un rango extendido (incluyendo futuro) */
export function generatePowerLawLine(
  params: PowerLawParams,
  fromDays: number,
  toDays: number,
  steps = 500
): { dayIndex: number; timestamp: number; fair: number; support: number; resistance: number }[] {
  const result = [];
  const step = (toDays - fromDays) / steps;
  for (let i = 0; i <= steps; i++) {
    const days = fromDays + i * step;
    if (days <= 0) continue;
    const logFair = params.exponent * Math.log10(days) + params.logC;
    const fair = Math.pow(10, logFair);
    result.push({
      dayIndex: days,
      timestamp: GENESIS_MS + days * MS_PER_DAY,
      fair,
      support: Math.pow(10, logFair - 2 * params.sigma),
      resistance: Math.pow(10, logFair + 2 * params.sigma),
    });
  }
  return result;
}

/** Calcula percentil histórico de un residuo */
export function computePercentile(residuals: number[], currentResidual: number): number {
  const sorted = [...residuals].sort((a, b) => a - b);
  const below = sorted.filter(r => r <= currentResidual).length;
  return (below / sorted.length) * 100;
}

/** Estima el próximo pico: cuando el z-score alcanza ~2σ en la power law */
export function estimateNextPeak(
  params: PowerLawParams,
  currentTs: number,
  fourierForecast: { timestamp: number; reconstructed: number }[]
): { date: Date; price: number; daysRemaining: number } | null {
  // Busca en el forecast Fourier el próximo pico de la señal reconstruida
  // Filtra futuro
  const future = fourierForecast.filter(p => p.timestamp > currentTs);
  if (future.length === 0) return null;

  // Encuentra el máximo de la señal reconstruida en los próximos 730 días
  let peakPoint = future[0];
  for (const pt of future) {
    if (pt.reconstructed > peakPoint.reconstructed) peakPoint = pt;
  }

  // Precio estimado en ese pico: fair value en ese día + resistencia (1.5σ)
  const days = daysSinceGenesis(peakPoint.timestamp);
  const logFair = params.exponent * Math.log10(days) + params.logC;
  const peakPrice = Math.pow(10, logFair + 1.5 * params.sigma);

  const daysRemaining = (peakPoint.timestamp - currentTs) / MS_PER_DAY;

  return {
    date: new Date(peakPoint.timestamp),
    price: peakPrice,
    daysRemaining,
  };
}
