// Evaluación de postura sin DOM: calibración neutra (mediana de varias muestras) + filtro EMA de ~2.5 s.
// Un fotograma suelto o un pequeño movimiento no dispara alerta; hace falta una desviación sostenida.

export type PostureTolerance = 'strict' | 'normal' | 'inclined_tall';
export type PostureStatus = 'good' | 'warn' | 'bad';
export type PostureReason = 'ok' | 'drop' | 'close';

export interface PostureMeasure {
  /** Altura relativa de la cabeza en el cuadro (0 arriba, 1 abajo). */
  yNorm: number;
  /** Tamaño relativo del rostro; crece al acercarte a la pantalla. */
  sizeNorm: number;
}

export interface PostureState {
  baseline: PostureMeasure;
  /** Caída suavizada de la cabeza respecto a la línea base (positivo = más abajo). */
  dropEma: number;
  /** Razón suavizada de tamaño respecto a la línea base (1 = igual). */
  sizeEma: number;
  lastAtMs: number | null;
  status: PostureStatus;
}

/** Constante de tiempo del filtro: tarda ~2.5 s en reflejar un cambio sostenido. */
export const POSTURE_EMA_TAU_MS = 2500;

interface Thresholds {
  dropWarn: number;
  dropBad: number;
  sizeWarn: number;
  sizeBad: number;
}

export const POSTURE_TOLERANCE: Record<PostureTolerance, Thresholds & { label: string; hint: string }> = {
  strict: {
    label: 'Estricto',
    hint: 'Avisa con pequeñas caídas. Para escritorio con monitor a la altura de los ojos.',
    dropWarn: 0.035,
    dropBad: 0.065,
    sizeWarn: 1.1,
    sizeBad: 1.2,
  },
  normal: {
    label: 'Normal',
    hint: 'Equilibrio entre avisos y falsas alarmas.',
    dropWarn: 0.045,
    dropBad: 0.085,
    sizeWarn: 1.16,
    sizeBad: 1.28,
  },
  inclined_tall: {
    label: 'Laptop inclinada / Alto',
    hint: 'Más holgura si la cámara te ve desde abajo o eres alto y te inclinas hacia la pantalla.',
    dropWarn: 0.07,
    dropBad: 0.12,
    sizeWarn: 1.22,
    sizeBad: 1.38,
  },
};

export function isPostureTolerance(v: unknown): v is PostureTolerance {
  return v === 'strict' || v === 'normal' || v === 'inclined_tall';
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Línea base neutra: mediana de las muestras tomadas mientras el usuario está erguido (mínimo 3). */
export function baselineFromSamples(samples: PostureMeasure[]): PostureMeasure | null {
  if (samples.length < 3) return null;
  return {
    yNorm: median(samples.map((s) => s.yNorm)),
    sizeNorm: Math.max(0.08, median(samples.map((s) => s.sizeNorm))),
  };
}

export function createPostureState(baseline: PostureMeasure): PostureState {
  return { baseline, dropEma: 0, sizeEma: 1, lastAtMs: null, status: 'good' };
}

export function evaluatePostureSample(
  state: PostureState,
  measure: PostureMeasure,
  mode: PostureTolerance,
  atMs: number
): { state: PostureState; status: PostureStatus; reason: PostureReason } {
  const t = POSTURE_TOLERANCE[mode];
  const dt = state.lastAtMs === null ? 450 : Math.max(0, Math.min(5000, atMs - state.lastAtMs));
  const alpha = 1 - Math.exp(-dt / POSTURE_EMA_TAU_MS);

  // Un fotograma erróneo no puede pasar de 1.5 veces el umbral de alerta.
  const rawDrop = Math.min(measure.yNorm - state.baseline.yNorm, t.dropBad * 1.5);
  const rawSize = Math.min(measure.sizeNorm / Math.max(0.08, state.baseline.sizeNorm), 1 + (t.sizeBad - 1) * 1.5);
  const dropEma = state.dropEma + alpha * (rawDrop - state.dropEma);
  const sizeEma = state.sizeEma + alpha * (rawSize - state.sizeEma);

  // Histéresis: para salir de un estado hay que bajar un 15% bajo su umbral.
  const k = (level: PostureStatus) => (state.status === level ? 0.85 : 1);
  const dropBad = dropEma > t.dropBad * k('bad');
  const sizeBad = sizeEma - 1 > (t.sizeBad - 1) * k('bad');
  const dropWarn = dropEma > t.dropWarn * (state.status === 'good' ? 1 : 0.85);
  const sizeWarn = sizeEma - 1 > (t.sizeWarn - 1) * (state.status === 'good' ? 1 : 0.85);

  const status: PostureStatus = dropBad || sizeBad ? 'bad' : dropWarn || sizeWarn ? 'warn' : 'good';
  const reason: PostureReason =
    status === 'good' ? 'ok' : (sizeEma - 1) / (t.sizeBad - 1) > dropEma / t.dropBad ? 'close' : 'drop';

  return { state: { ...state, dropEma, sizeEma, lastAtMs: atMs, status }, status, reason };
}
