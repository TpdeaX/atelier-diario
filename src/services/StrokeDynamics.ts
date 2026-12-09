// Matemática de trazos sin DOM, compartida por Caligrafía y Dibujo.
import type { DifficultyLevel } from '../types.ts';

/** Ancho del plumín según la rapidez: lento engrosa, rápido adelgaza (con tope en ambos lados). */
export function computeVelocityWidth(baseWidth: number, speedPxPerMs: number): number {
  return Math.max(1.8, Math.min(baseWidth * 1.4, baseWidth * (1.25 - speedPxPerMs * 0.2)));
}

export interface PauteBand {
  minY: number;
  maxY: number;
}

/** Banda vertical donde debe caer el trazo; se estrecha al subir la dificultad. */
export function pauteBand(diff: DifficultyLevel): PauteBand {
  if (diff === 'avanzado') return { minY: 85, maxY: 245 };
  if (diff === 'intermedio') return { minY: 75, maxY: 260 };
  return { minY: 65, maxY: 275 };
}

/** Porcentaje de puntos dentro de la banda; null si todavía no hay puntos. */
export function computeLivePrecisionPct(strokes: { y: number }[][], band: PauteBand): number | null {
  let total = 0;
  let inside = 0;
  for (const s of strokes) {
    for (const p of s) {
      total += 1;
      if (p.y >= band.minY && p.y <= band.maxY) inside += 1;
    }
  }
  return total === 0 ? null : Math.round((inside / total) * 100);
}
