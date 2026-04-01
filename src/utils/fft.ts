/** Cooley-Tukey radix-2 FFT — implementación custom ~60 líneas */

type Complex = { re: number; im: number };

function nextPow2(n: number): number {
  let p = 1;
  while (p < n) p <<= 1;
  return p;
}

/** FFT in-place sobre array de complejos (longitud debe ser potencia de 2) */
function fftInPlace(data: Complex[]): void {
  const n = data.length;
  if (n <= 1) return;

  // Bit-reversal permutation
  let j = 0;
  for (let i = 1; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tmp = data[i];
      data[i] = data[j];
      data[j] = tmp;
    }
  }

  // Butterfly operations
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wRe = Math.cos(ang);
    const wIm = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let curRe = 1, curIm = 0;
      for (let k = 0; k < len / 2; k++) {
        const uRe = data[i + k].re;
        const uIm = data[i + k].im;
        const vRe = data[i + k + len / 2].re * curRe - data[i + k + len / 2].im * curIm;
        const vIm = data[i + k + len / 2].re * curIm + data[i + k + len / 2].im * curRe;
        data[i + k] = { re: uRe + vRe, im: uIm + vIm };
        data[i + k + len / 2] = { re: uRe - vRe, im: uIm - vIm };
        const newCurRe = curRe * wRe - curIm * wIm;
        curIm = curRe * wIm + curIm * wRe;
        curRe = newCurRe;
      }
    }
  }
}

export interface FrequencyComponent {
  index: number;
  frequencyPerDay: number;
  periodDays: number;
  amplitude: number;
  phase: number;
  label: string;
}

export interface FFTResult {
  components: FrequencyComponent[];
  paddedLength: number;
  sampleCount: number;
}

/** Aplica FFT a los residuos y extrae las top N frecuencias dominantes */
export function analyzeResiduals(residuals: number[], topN = 8): FFTResult {
  const n = residuals.length;
  const paddedLength = nextPow2(n);

  // Zero-pad
  const data: Complex[] = Array.from({ length: paddedLength }, (_, i) => ({
    re: i < n ? residuals[i] : 0,
    im: 0,
  }));

  fftInPlace(data);

  // Calcular amplitudes y fases (solo mitad positiva)
  const half = Math.floor(paddedLength / 2);
  const freqComponents: { idx: number; amp: number; phase: number; freq: number }[] = [];

  for (let k = 1; k < half; k++) {
    const re = data[k].re;
    const im = data[k].im;
    const amp = (2 * Math.sqrt(re * re + im * im)) / paddedLength;
    const phase = Math.atan2(im, re);
    const freq = k / paddedLength; // ciclos por muestra (1 muestra = 1 día aprox)
    freqComponents.push({ idx: k, amp, phase, freq });
  }

  // Ordenar por amplitud descendente
  freqComponents.sort((a, b) => b.amp - a.amp);

  const top = freqComponents.slice(0, topN);

  const components: FrequencyComponent[] = top.map((c, i) => {
    const periodDays = 1 / c.freq;
    const periodYears = periodDays / 365.25;
    let label: string;
    if (i === 0) {
      label = `Fundamental (~${periodYears.toFixed(1)} años)`;
    } else {
      label = `Armónico ${i} (~${periodYears < 1 ? (periodDays).toFixed(0) + 'd' : periodYears.toFixed(1) + 'a'})`;
    }
    return {
      index: c.idx,
      frequencyPerDay: c.freq,
      periodDays,
      amplitude: c.amp,
      phase: c.phase,
      label,
    };
  });

  return { components, paddedLength, sampleCount: n };
}

/** Reconstruye la señal sumando las sinusoides seleccionadas */
export function reconstructSignal(
  components: FrequencyComponent[],
  activeIndices: Set<number>,
  length: number,
  offsetDays = 0
): number[] {
  const result = new Array(length).fill(0);
  for (const comp of components) {
    if (!activeIndices.has(comp.index)) continue;
    for (let t = 0; t < length; t++) {
      // t + offsetDays da la posición real en días
      result[t] += comp.amplitude * Math.cos(2 * Math.PI * comp.frequencyPerDay * (t + offsetDays) + comp.phase);
    }
  }
  return result;
}

/** Proyecta la señal hacia el futuro (extrapolando las sinusoides) */
export function forecastSignal(
  components: FrequencyComponent[],
  activeIndices: Set<number>,
  historyLength: number,
  forecastDays: number
): number[] {
  return reconstructSignal(components, activeIndices, forecastDays, historyLength);
}
