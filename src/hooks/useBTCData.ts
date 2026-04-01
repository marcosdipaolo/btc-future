import { useState, useEffect, useCallback, useRef } from 'react';
import { btcHistorical } from '../data/btc-historical';
import { fitPowerLaw, computePowerLawPoints, generatePowerLawLine, computePercentile, daysSinceGenesis, estimateNextPeak, MS_PER_DAY } from '../utils/powerLaw';
import { analyzeResiduals, reconstructSignal, forecastSignal } from '../utils/fft';
import { detectPhaseArray, generateSignal, detectPhase } from '../utils/marketPhase';
import type { PowerLawParams, PowerLawPoint } from '../utils/powerLaw';
import type { FFTResult, FrequencyComponent } from '../utils/fft';
import type { MarketSignal, PhasePoint } from '../utils/marketPhase';

export interface BTCDataState {
  // Datos combinados [timestamp_ms, precio]
  mergedData: [number, number][];
  currentPrice: number;
  lastUpdated: Date | null;

  // Power Law
  params: PowerLawParams | null;
  points: PowerLawPoint[];
  futurePoints: ReturnType<typeof generatePowerLawLine>;
  residuals: number[];
  currentPercentile: number;

  // FFT
  fftResult: FFTResult | null;
  activeHarmonics: Set<number>;
  reconstructedHistory: number[];
  forecastValues: number[];
  forecastTimestamps: number[];

  // Market Phase
  phaseHistory: PhasePoint[];
  currentPhase: PhasePoint | null;
  signal: MarketSignal | null;
  nextPeak: { date: Date; price: number; daysRemaining: number } | null;

  // Estado
  loading: boolean;
  error: string | null;
}

const FORECAST_DAYS = 730;
const COINGECKO_URL = 'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd';
const REFRESH_INTERVAL_PRICE = 60_000;    // 60 segundos

function mergeData(historical: [number, number][], live: [number, number][]): [number, number][] {
  const map = new Map<string, [number, number]>();

  const toKey = (ts: number) => {
    const d = new Date(ts);
    return `${d.getUTCFullYear()}-${d.getUTCMonth()}-${d.getUTCDate()}`;
  };

  for (const point of historical) {
    map.set(toKey(point[0]), point);
  }
  for (const point of live) {
    map.set(toKey(point[0]), point); // live overrides historical for same day
  }

  return Array.from(map.values()).sort((a, b) => a[0] - b[0]);
}

function computeAll(data: [number, number][], currentPrice: number): Omit<BTCDataState, 'mergedData' | 'currentPrice' | 'lastUpdated' | 'loading' | 'error' | 'activeHarmonics' | 'fftResult'> & { fftResult: FFTResult | null } {
  try {
    const params = fitPowerLaw(data);
    const points = computePowerLawPoints(data, params);
    const currentDays = daysSinceGenesis(Date.now());
    const futureDays = currentDays + FORECAST_DAYS;
    const futurePoints = generatePowerLawLine(params, 210, futureDays, 600);
    const residuals = points.map(p => p.residual);

    const currentPoint = points[points.length - 1];
    const currentPercentile = computePercentile(residuals, currentPoint?.residual ?? 0);

    // FFT sobre residuos
    const fftResult = analyzeResiduals(residuals, 8);
    const allActive = new Set(fftResult.components.map(c => c.index));

    // Señal reconstruida (historia)
    const reconstructedHistory = reconstructSignal(
      fftResult.components,
      allActive,
      residuals.length,
      0
    );

    // Forecast
    const forecastValues = forecastSignal(
      fftResult.components,
      allActive,
      residuals.length,
      FORECAST_DAYS
    );

    const forecastTimestamps = Array.from({ length: FORECAST_DAYS }, (_, i) =>
      points[points.length - 1].timestamp + (i + 1) * MS_PER_DAY
    );

    // Fourier points combinados para estimación de pico
    const allFourierPoints = [
      ...reconstructedHistory.map((v, i) => ({ timestamp: points[i].timestamp, reconstructed: v })),
      ...forecastValues.map((v, i) => ({ timestamp: forecastTimestamps[i], reconstructed: v })),
    ];

    const nextPeak = estimateNextPeak(params, Date.now(), allFourierPoints);

    // Fases
    const phaseHistory = detectPhaseArray(reconstructedHistory, points.map(p => p.timestamp));
    const currentReconstructed = reconstructedHistory[reconstructedHistory.length - 1] ?? 0;
    const prevReconstructed = reconstructedHistory[reconstructedHistory.length - 2] ?? currentReconstructed;
    const derivative = currentReconstructed - prevReconstructed;
    const currentPhaseType = detectPhase(currentReconstructed, derivative);
    const currentPhase: PhasePoint = {
      timestamp: Date.now(),
      phase: currentPhaseType,
      reconstructedValue: currentReconstructed,
      derivative,
    };

    // Usar precio actual para z-score en tiempo real
    const currentDaysSince = daysSinceGenesis(Date.now());
    const logFair = params.exponent * Math.log10(currentDaysSince) + params.logC;
    const currentZScore = (Math.log10(currentPrice) - logFair) / params.sigma;

    const signal = generateSignal(currentZScore, currentPhaseType);

    return {
      params,
      points,
      futurePoints,
      residuals,
      currentPercentile,
      fftResult,
      reconstructedHistory,
      forecastValues,
      forecastTimestamps,
      phaseHistory,
      currentPhase,
      signal,
      nextPeak,
    };
  } catch (e) {
    console.error('Error computing power law:', e);
    throw e;
  }
}

export function useBTCData() {
  const [state, setState] = useState<BTCDataState>({
    mergedData: [],
    currentPrice: 0,
    lastUpdated: null,
    params: null,
    points: [],
    futurePoints: [],
    residuals: [],
    currentPercentile: 0,
    fftResult: null,
    activeHarmonics: new Set(),
    reconstructedHistory: [],
    forecastValues: [],
    forecastTimestamps: [],
    phaseHistory: [],
    currentPhase: null,
    signal: null,
    nextPeak: null,
    loading: true,
    error: null,
  });

  const activeHarmonicsRef = useRef<Set<number>>(new Set());

  const fetchCurrentPrice = useCallback(async (): Promise<number | null> => {
    try {
      const resp = await fetch(COINGECKO_URL);
      if (!resp.ok) throw new Error('CoinGecko error');
      const data = await resp.json();
      return data?.bitcoin?.usd ?? null;
    } catch {
      return null;
    }
  }, []);

  const fetchLiveData = useCallback(async (): Promise<[number, number][]> => {
    try {
      const resp = await fetch(
        'https://api.coingecko.com/api/v3/coins/bitcoin/market_chart?vs_currency=usd&days=365&interval=daily'
      );
      if (!resp.ok) throw new Error('CoinGecko live error');
      const data = await resp.json();
      return (data?.prices ?? []) as [number, number][];
    } catch {
      return [];
    }
  }, []);

  // Inicialización
  useEffect(() => {
    async function init() {
      try {
        // Precio en vivo
        const [livePrice, liveData] = await Promise.all([
          fetchCurrentPrice(),
          fetchLiveData(),
        ]);

        const mergedData = mergeData(btcHistorical, liveData);
        const currentPrice = livePrice ?? btcHistorical[btcHistorical.length - 1][1];

        // Agregar punto de hoy con precio actual
        const todayTs = Date.now();
        mergedData.push([todayTs, currentPrice]);

        const computed = computeAll(mergedData, currentPrice);
        const allHarmonics = computed.fftResult
          ? new Set(computed.fftResult.components.map((c: FrequencyComponent) => c.index))
          : new Set<number>();

        activeHarmonicsRef.current = allHarmonics;

        setState(prev => ({
          ...prev,
          mergedData,
          currentPrice,
          lastUpdated: new Date(),
          ...computed,
          activeHarmonics: allHarmonics,
          loading: false,
          error: null,
        }));
      } catch (e) {
        // Fallback: solo datos históricos
        try {
          const mergedData = [...btcHistorical];
          const currentPrice = btcHistorical[btcHistorical.length - 1][1];
          const computed = computeAll(mergedData, currentPrice);
          const allHarmonics = computed.fftResult
            ? new Set(computed.fftResult.components.map((c: FrequencyComponent) => c.index))
            : new Set<number>();

          activeHarmonicsRef.current = allHarmonics;

          setState(prev => ({
            ...prev,
            mergedData,
            currentPrice,
            lastUpdated: new Date(),
            ...computed,
            activeHarmonics: allHarmonics,
            loading: false,
            error: 'Usando datos históricos (sin conexión a CoinGecko)',
          }));
        } catch (fallbackErr) {
          setState(prev => ({
            ...prev,
            loading: false,
            error: `Error al cargar datos: ${fallbackErr}`,
          }));
        }
      }
    }
    init();
  }, [fetchCurrentPrice, fetchLiveData]);

  // Actualización periódica del precio
  useEffect(() => {
    const interval = setInterval(async () => {
      const price = await fetchCurrentPrice();
      if (price === null) return;

      setState(prev => {
        if (prev.loading || !prev.params) return prev;
        const currentDaysSince = daysSinceGenesis(Date.now());
        const logFair = prev.params.exponent * Math.log10(currentDaysSince) + prev.params.logC;
        const currentZScore = (Math.log10(price) - logFair) / prev.params.sigma;
        const currentPhaseType = prev.currentPhase?.phase ?? 'alcista';
        const signal = generateSignal(currentZScore, currentPhaseType);

        return {
          ...prev,
          currentPrice: price,
          lastUpdated: new Date(),
          signal,
        };
      });
    }, REFRESH_INTERVAL_PRICE);

    return () => clearInterval(interval);
  }, [fetchCurrentPrice]);

  // Toggle armónico
  const toggleHarmonic = useCallback((index: number) => {
    setState(prev => {
      if (!prev.fftResult) return prev;

      const newActive = new Set(prev.activeHarmonics);
      if (newActive.has(index)) {
        newActive.delete(index);
      } else {
        newActive.add(index);
      }

      const reconstructedHistory = reconstructSignal(prev.fftResult.components, newActive, prev.residuals.length, 0);
      const forecastValues = forecastSignal(prev.fftResult.components, newActive, prev.residuals.length, FORECAST_DAYS);

      return { ...prev, activeHarmonics: newActive, reconstructedHistory, forecastValues };
    });
  }, []);

  const setAllHarmonics = useCallback((active: boolean) => {
    setState(prev => {
      if (!prev.fftResult) return prev;
      const newActive = active
        ? new Set(prev.fftResult.components.map((c: FrequencyComponent) => c.index))
        : new Set<number>();

      const reconstructedHistory = reconstructSignal(prev.fftResult.components, newActive, prev.residuals.length, 0);
      const forecastValues = forecastSignal(prev.fftResult.components, newActive, prev.residuals.length, FORECAST_DAYS);

      return { ...prev, activeHarmonics: newActive, reconstructedHistory, forecastValues };
    });
  }, []);

  return { state, toggleHarmonic, setAllHarmonics };
}
