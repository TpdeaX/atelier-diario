// Hueco de «Completar frase». Límites de palabra Unicode: `\b` corta mal en tildes y ñ (LIF-30).
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Posición [inicio, fin) de la palabra (o de su forma flexionada) en el ejemplo; null si no aparece. */
export function findClozeRange(word: string, example: string): [number, number] | null {
  const clean = word.trim();
  if (!clean) return null;
  const find = (pattern: string): [number, number] | null => {
    const m = new RegExp(`(?<![\\p{L}\\p{N}])${pattern}(?![\\p{L}\\p{N}])`, 'iu').exec(example);
    return m ? [m.index, m.index + m[0].length] : null;
  };
  const exact = find(escapeRegex(clean));
  if (exact) return exact;
  const minStem = Math.max(4, Math.floor(clean.length * 0.6));
  for (let len = clean.length - 1; len >= minStem; len--) {
    const hit = find(`${escapeRegex(clean.slice(0, len))}\\p{L}*`);
    if (hit) return hit;
  }
  return null;
}
