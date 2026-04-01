export type MarketPhase = 'acumulacion' | 'alcista' | 'distribucion' | 'bajista';
export type SignalType = 'COMPRA' | 'VENTA' | 'HOLD';

export interface MarketSignal {
  type: SignalType;
  confidence: number;    // porcentaje
  reason: string;
}

export interface PhasePoint {
  timestamp: number;
  phase: MarketPhase;
  reconstructedValue: number;
  derivative: number;
}

const PHASE_LABELS: Record<MarketPhase, string> = {
  acumulacion: 'Acumulación',
  alcista: 'Alcista',
  distribucion: 'Distribución',
  bajista: 'Bajista',
};

const PHASE_COLORS: Record<MarketPhase, string> = {
  acumulacion: '#3b82f6',  // azul
  alcista: '#22c55e',      // verde
  distribucion: '#f97316', // naranja
  bajista: '#ef4444',      // rojo
};

export { PHASE_LABELS, PHASE_COLORS };

/** Detecta la fase de mercado usando la señal reconstruida y su derivada */
export function detectPhase(reconstructedValue: number, derivative: number): MarketPhase {
  const isPositive = reconstructedValue > 0;
  const isRising = derivative > 0;

  if (!isPositive && isRising) return 'acumulacion';
  if (isPositive && isRising) return 'alcista';
  if (isPositive && !isRising) return 'distribucion';
  return 'bajista';
}

/** Detecta fase para un array de valores reconstruidos */
export function detectPhaseArray(
  reconstructed: number[],
  timestamps: number[]
): PhasePoint[] {
  return reconstructed.map((val, i) => {
    const prev = i > 0 ? reconstructed[i - 1] : val;
    const derivative = val - prev;
    return {
      timestamp: timestamps[i],
      phase: detectPhase(val, derivative),
      reconstructedValue: val,
      derivative,
    };
  });
}

/** Genera la señal de compra/venta/hold */
export function generateSignal(zScore: number, phase: MarketPhase): MarketSignal {
  // COMPRA fuerte
  if (zScore < -1.5) {
    return {
      type: 'COMPRA',
      confidence: 95,
      reason: 'Bitcoin muy barato vs tendencia histórica',
    };
  }

  // COMPRA moderada
  if (zScore < 0 && (phase === 'acumulacion' || phase === 'alcista')) {
    const conf = phase === 'acumulacion' ? 70 : 60;
    return {
      type: 'COMPRA',
      confidence: conf,
      reason: phase === 'acumulacion'
        ? 'Precio bajo en fase de acumulación'
        : 'Mercado en tendencia alcista con precio razonable',
    };
  }

  // VENTA fuerte
  if (zScore > 1.5) {
    return {
      type: 'VENTA',
      confidence: 95,
      reason: 'Bitcoin muy caro vs tendencia histórica (posible burbuja)',
    };
  }

  // VENTA moderada
  if (zScore > 1.0 && phase === 'bajista') {
    return {
      type: 'VENTA',
      confidence: 75,
      reason: 'Precio alto en mercado bajista',
    };
  }

  if (zScore > 0.5 && phase === 'distribucion') {
    return {
      type: 'VENTA',
      confidence: 60,
      reason: 'Fase de distribución con precio elevado',
    };
  }

  return {
    type: 'HOLD',
    confidence: 50,
    reason: 'Precio dentro del rango histórico normal',
  };
}

/** Colores semánticos por tipo de señal */
export function signalColor(type: SignalType): string {
  switch (type) {
    case 'COMPRA': return '#22c55e';
    case 'VENTA': return '#ef4444';
    case 'HOLD': return '#f97316';
  }
}

/** Formato de precio */
export function formatPrice(price: number): string {
  if (price >= 1_000_000) return `$${(price / 1_000_000).toFixed(2)}M`;
  if (price >= 1_000) return `$${price.toLocaleString('es-AR', { maximumFractionDigits: 0 })}`;
  if (price >= 1) return `$${price.toFixed(2)}`;
  return `$${price.toFixed(4)}`;
}

/** Formato de número con signo */
export function formatSigned(n: number, decimals = 2): string {
  const sign = n >= 0 ? '+' : '';
  return `${sign}${n.toFixed(decimals)}`;
}
