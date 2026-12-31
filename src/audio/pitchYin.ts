// YIN (de Cheveigné y Kawahara): diferencia normalizada acumulada (CMNDF) + interpolación parabólica.
// Sin dependencias del DOM para poder probarlo con node:test.

export function detectPitchYin(
  samples: Float32Array,
  sampleRate: number,
  minHz = 65,
  maxHz = 900
): { freq: number; clarity: number } | null {
  const minTau = Math.max(2, Math.floor(sampleRate / maxHz));
  const maxTau = Math.min(Math.ceil(sampleRate / minHz), Math.floor(samples.length / 2));
  if (maxTau <= minTau || samples.length < minTau * 2 + 2) return null;
  // shortcut: ventana tope 2048 para no cargar el hilo principal; subir si se quieren notas bajo 65 Hz.
  const win = Math.min(2048, samples.length - maxTau);
  if (win < 2) return null;

  const cmnd = new Float32Array(maxTau + 1);
  cmnd[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= maxTau; tau++) {
    let diff = 0;
    for (let i = 0; i < win; i++) {
      const d = samples[i] - samples[i + tau];
      diff += d * d;
    }
    running += diff;
    cmnd[tau] = running > 0 ? (diff * tau) / running : 1;
  }

  // El primer valle bajo el umbral es el periodo fundamental (evita saltos de octava).
  let tau = minTau;
  while (tau <= maxTau && cmnd[tau] >= 0.15) tau++;
  if (tau > maxTau) {
    tau = minTau;
    for (let t = minTau + 1; t <= maxTau; t++) if (cmnd[t] < cmnd[tau]) tau = t;
    if (cmnd[tau] > 0.3) return null;
  }
  while (tau < maxTau && cmnd[tau + 1] < cmnd[tau]) tau++;

  let refined = tau;
  if (tau > 1 && tau < maxTau) {
    const a = cmnd[tau - 1];
    const b = cmnd[tau];
    const c = cmnd[tau + 1];
    const denom = a - 2 * b + c;
    if (denom !== 0) refined = tau + (a - c) / (2 * denom);
  }
  return { freq: sampleRate / refined, clarity: Math.max(0, Math.min(1, 1 - cmnd[tau])) };
}

/** Agrega `next` a la ventana (máx. `size`) y devuelve su mediana: un salto de octava aislado no pasa. */
export function pushMedian(window: number[], next: number, size = 5): number {
  window.push(next);
  while (window.length > size) window.shift();
  const sorted = [...window].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}
