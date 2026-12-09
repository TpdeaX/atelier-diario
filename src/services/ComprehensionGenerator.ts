// Preguntas de comprensión generadas en el navegador, sin API key ni red: puro y testeable en Node.
export type ComprehensionKind = 'cloze' | 'tf' | 'open_check' | 'order';

export interface ComprehensionQuestion {
  /** Estable para el mismo pasaje: sirve para no repetir preguntas ya hechas. */
  id: string;
  kind: ComprehensionKind;
  prompt: string;
  /** cloze: alternativas; tf: Verdadero/Falso; order: ideas desordenadas; open_check: vacío. */
  options: string[];
  /** cloze/tf: [índice correcto]; order: índices de `options` en el orden correcto; open_check: []. */
  answer: number[];
  /** open_check: conceptos que debería mencionar la respuesta. */
  keywords: string[];
  explanation: string;
}

interface Sentence {
  text: string;
  para: number;
}

interface Term {
  key: string;
  shown: string;
  score: number;
  numeric: boolean;
  proper: boolean;
}

const STOPWORDS = new Set(
  (
    'de la que el en y a los del se las por un para con no una su al lo como mas pero sus le ya o este si porque esta entre cuando muy sin sobre tambien me hasta hay donde quien desde todo nos durante todos uno les ni contra otros ese eso ante ellos e esto antes algunos que unos yo otro otras otra el tanto esa estos mucho quienes nada muchos cual poco ella estar estas algunas algo nosotros mi mis tu te ti tus ellas nosotras vosotros vosotras os es son fue era ser ha han habia habian he sido esta estan estaba tiene tienen tenia hacer hace hizo puede pueden poder asi aqui alli cada misma mismo siempre nunca solo ademas aunque mientras segun tras bien como cuando donde'
  ).split(/\s+/)
);

export const norm = (s: string): string => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

function rng(seed: number): () => number {
  let a = (Math.trunc(seed) || 1) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

function shuffled<T>(list: readonly T[], rand: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const wordsOf = (s: string): string[] => s.match(/[\p{L}\p{N}]+/gu) ?? [];

export function splitSentences(text: string): Sentence[] {
  const out: Sentence[] = [];
  text
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s*\n\s*/g, ' ').trim())
    .filter(Boolean)
    .forEach((para, p) => {
      for (const m of para.matchAll(/[^.!?…]+(?:[.!?…]+["»”)]*|$)/g)) {
        const s = m[0].trim();
        const n = wordsOf(s).length;
        if (n >= 7 && n <= 45 && /\p{Ll}/u.test(s) && !/^\d+[.)]?$/.test(s)) out.push({ text: s, para: p });
      }
    });
  return out;
}

/** Términos del texto con su peso: frecuencia, nombres propios, años y palabras largas. */
function termTable(sentences: Sentence[]): Map<string, Term> {
  const table = new Map<string, Term>();
  for (const { text } of sentences) {
    const found = [...text.matchAll(/[\p{L}\p{N}]+/gu)];
    found.forEach((m, i) => {
      const shown = m[0];
      const key = norm(shown);
      const numeric = /^\d{3,4}$/.test(shown);
      if (!numeric && (key.length < 5 || STOPWORDS.has(key))) return;
      const proper = i > 0 && /^\p{Lu}/u.test(shown);
      const prev = table.get(key);
      const gain = 1 + (proper ? 2 : 0) + (numeric ? 1 : 0) + (key.length >= 8 ? 0.4 : 0);
      if (prev) prev.score += gain;
      else table.set(key, { key, shown: proper || numeric ? shown : shown.toLowerCase(), score: gain, numeric, proper });
    });
  }
  return table;
}

function termsIn(sentence: string, table: Map<string, Term>): Term[] {
  const seen = new Set<string>();
  const out: Term[] = [];
  for (const w of wordsOf(sentence)) {
    const t = table.get(norm(w));
    if (t && !seen.has(t.key)) {
      seen.add(t.key);
      out.push(t);
    }
  }
  return out.sort((a, b) => b.score - a.score);
}

/** Sustituye la primera aparición exacta del término (por palabras, no por subcadena). */
function swapTerm(sentence: string, term: Term, replacement: string): string | null {
  for (const m of sentence.matchAll(/[\p{L}\p{N}]+/gu)) {
    if (norm(m[0]) === term.key) {
      return sentence.slice(0, m.index) + replacement + sentence.slice(m.index + m[0].length);
    }
  }
  return null;
}

const clip = (s: string, n = 14): string => {
  const w = s.split(/\s+/);
  return w.length > n ? `${w.slice(0, n).join(' ')}…` : s;
};

type Maker = (rand: () => number) => ComprehensionQuestion | null;

/** Otros términos parecidos al objetivo (mismo tipo) que no aparecen en la frase. */
function alike(pool: Term[], target: Term, sentence: string): Term[] {
  const kin = pool.filter((t) => t.key !== target.key && t.numeric === target.numeric && !norm(sentence).includes(t.key));
  const same = kin.filter((t) => t.proper === target.proper);
  return same.length >= 3 ? same : kin;
}

function clozeMaker(s: Sentence, table: Map<string, Term>, pool: Term[]): { id: string; make: Maker } | null {
  const target = termsIn(s.text, table)[0];
  if (!target) return null;
  return {
    id: `cloze:${hash(s.text)}`,
    make: (rand) => {
      const kin = alike(pool, target, s.text);
      const distractors = shuffled(kin, rand).slice(0, 3);
      if (distractors.length < 3) return null;
      const blanked = swapTerm(s.text, target, '______');
      if (!blanked) return null;
      const options = shuffled([target, ...distractors], rand).map((t) => t.shown);
      return {
        id: `cloze:${hash(s.text)}`,
        kind: 'cloze',
        prompt: `Completa la idea del texto: «${blanked}»`,
        options,
        answer: [options.indexOf(target.shown)],
        keywords: [],
        explanation: `El texto dice: «${s.text}»`,
      };
    },
  };
}

function tfMaker(s: Sentence, table: Map<string, Term>, pool: Term[]): { id: string; make: Maker } | null {
  const target = termsIn(s.text, table)[0];
  if (!target) return null;
  return {
    id: `tf:${hash(s.text)}`,
    make: (rand) => {
      const kin = alike(pool, target, s.text);
      const swap = kin.length ? kin[Math.floor(rand() * kin.length)] : null;
      const falsified = swap ? swapTerm(s.text, target, swap.shown) : null;
      const isTrue = !falsified || rand() < 0.5;
      return {
        id: `tf:${hash(s.text)}`,
        kind: 'tf',
        prompt: `¿Verdadero o falso según el texto? «${isTrue ? s.text : falsified}»`,
        options: ['Verdadero', 'Falso'],
        answer: [isTrue ? 0 : 1],
        keywords: [],
        explanation: isTrue ? `Así lo dice el texto: «${s.text}»` : `El texto dice: «${s.text}»`,
      };
    },
  };
}

function openMaker(term: Term, sentences: Sentence[], table: Map<string, Term>): { id: string; make: Maker } | null {
  const around = sentences.filter((s) => norm(s.text).includes(term.key));
  if (around.length === 0) return null;
  const extra = new Map<string, Term>();
  for (const s of around) for (const t of termsIn(s.text, table)) if (t.key !== term.key) extra.set(t.key, t);
  const keywords = [term.shown, ...[...extra.values()].sort((a, b) => b.score - a.score).slice(0, 4).map((t) => t.shown)];
  if (keywords.length < 3) return null;
  return {
    id: `open:${term.key}`,
    make: () => ({
      id: `open:${term.key}`,
      kind: 'open_check',
      prompt: `Con tus palabras: ¿qué dice el texto sobre «${term.shown}»?`,
      options: [],
      answer: [],
      keywords,
      explanation: `Pista del texto: «${around[0].text}»`,
    }),
  };
}

function orderMaker(group: Sentence[]): { id: string; make: Maker } {
  return {
    id: `order:${hash(group[0].text)}`,
    make: (rand) => {
      let options = shuffled(group, rand);
      for (let tries = 0; tries < 5 && options.every((s, i) => s === group[i]); tries++) options = shuffled(group, rand);
      if (options.every((s, i) => s === group[i])) options = [...group.slice(1), group[0]];
      return {
        id: `order:${hash(group[0].text)}`,
        kind: 'order',
        prompt: 'Ordena estas ideas como aparecen en el texto: toca primero la que va antes y así hasta la última.',
        options: options.map((s) => clip(s.text)),
        answer: group.map((s) => options.indexOf(s)),
        keywords: [],
        explanation: `Orden del texto: ${group.map((s) => clip(s.text, 8)).join(' → ')}`,
      };
    },
  };
}

/**
 * Genera `count` preguntas distintas del mismo texto. Otra `seed` baraja otros pasajes;
 * `exclude` (ids ya vistos) evita repetir. Devuelve [] si el texto ya no da más preguntas.
 */
export function generateComprehensionPack(
  text: string,
  seed = 1,
  count = 4,
  exclude: Iterable<string> = []
): ComprehensionQuestion[] {
  const sentences = splitSentences(text);
  if (sentences.length < 3) return [];
  const table = termTable(sentences);
  const pool = [...table.values()].sort((a, b) => b.score - a.score).slice(0, 80);
  const skip = new Set(exclude);
  const rand = rng(seed);

  const byKind: Record<ComprehensionKind, { id: string; make: Maker }[]> = { cloze: [], tf: [], open_check: [], order: [] };
  for (const s of sentences) {
    const c = clozeMaker(s, table, pool);
    if (c) byKind.cloze.push(c);
    const t = tfMaker(s, table, pool);
    if (t) byKind.tf.push(t);
  }
  for (const term of pool.filter((t) => !t.numeric).slice(0, 14)) {
    const o = openMaker(term, sentences, table);
    if (o) byKind.open_check.push(o);
  }
  for (let i = 0; i + 2 < sentences.length; i++) {
    const g = sentences.slice(i, i + 3);
    if (g.every((s) => s.para === g[0].para)) byKind.order.push(orderMaker(g));
  }

  const kinds = shuffled<ComprehensionKind>(['cloze', 'tf', 'open_check', 'order'], rand);
  const queues = new Map(kinds.map((k) => [k, shuffled(byKind[k].filter((c) => !skip.has(c.id)), rand)] as const));
  const out: ComprehensionQuestion[] = [];
  let progressed = true;
  while (out.length < count && progressed) {
    progressed = false;
    for (const k of kinds) {
      const queue = queues.get(k)!;
      while (queue.length && out.length < count) {
        const q = queue.pop()!.make(rand);
        if (!q) continue;
        out.push(q);
        progressed = true;
        break;
      }
    }
  }
  return out;
}

function stem(word: string): string {
  return norm(word).replace(/(?:mente|ciones|cion|ando|iendo|ados|adas|idos|idas|ado|ada|ido|ida|es|s)$/, '');
}

export function evaluateOpenAnswer(
  userAnswer: string,
  expectedKeywords: string[]
): { score: number; matched: string[]; missing: string[] } {
  const typed = wordsOf(userAnswer).map(stem).filter((w) => w.length >= 3);
  const matched: string[] = [];
  const missing: string[] = [];
  for (const kw of expectedKeywords) {
    const k = stem(kw);
    const hit = typed.some((w) => w === k || (Math.min(w.length, k.length) >= 4 && (w.startsWith(k) || k.startsWith(w))));
    (hit ? matched : missing).push(kw);
  }
  const score = expectedKeywords.length ? Math.round((matched.length / expectedKeywords.length) * 100) : 0;
  return { score, matched, missing };
}

/** cloze/tf: [índice elegido]; order: índices en el orden que eligió la persona. */
export function checkChoiceAnswer(q: ComprehensionQuestion, picked: number[]): boolean {
  return q.kind !== 'open_check' && picked.length === q.answer.length && picked.every((v, i) => v === q.answer[i]);
}

/** Texto para pegar en cualquier chat gratuito; la respuesta se carga con parseAiQuestionsJson. */
export function buildAiPrompt(text: string, count = 6): string {
  return [
    `Lee el texto y crea ${count} preguntas de comprensión en español.`,
    'Responde SOLO con un arreglo JSON, sin explicaciones. Cada elemento puede ser:',
    '{"type":"tf","question":"afirmación","answer":true,"explanation":"por qué"}',
    '{"type":"cloze","question":"frase con ______","options":["a","b","c"],"answer":0,"explanation":"por qué"}',
    '{"type":"open","question":"pregunta abierta","keywords":["concepto1","concepto2","concepto3"],"explanation":"pista"}',
    '',
    'TEXTO:',
    text.slice(0, 6000),
  ].join('\n');
}

/** Acepta `[...]` o `{ "questions": [...] }`, con o sin texto alrededor; descarta lo inválido. */
export function parseAiQuestionsJson(raw: string): ComprehensionQuestion[] {
  const start = raw.search(/[[{]/);
  const end = Math.max(raw.lastIndexOf(']'), raw.lastIndexOf('}'));
  if (start < 0 || end <= start) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw.slice(start, end + 1));
  } catch {
    return [];
  }
  const list = Array.isArray(data) ? data : (data as { questions?: unknown })?.questions;
  if (!Array.isArray(list)) return [];

  const out: ComprehensionQuestion[] = [];
  for (const item of list.slice(0, 12) as Record<string, unknown>[]) {
    const prompt = typeof item?.question === 'string' ? item.question.trim() : '';
    if (!prompt) continue;
    const explanation = typeof item.explanation === 'string' ? item.explanation : '';
    const id = `ai:${hash(prompt)}`;
    if (item.type === 'tf' && typeof item.answer === 'boolean') {
      out.push({ id, kind: 'tf', prompt, options: ['Verdadero', 'Falso'], answer: [item.answer ? 0 : 1], keywords: [], explanation });
    } else if (item.type === 'cloze' && Array.isArray(item.options) && Number.isInteger(item.answer)) {
      const options = item.options.filter((o): o is string => typeof o === 'string');
      const at = item.answer as number;
      if (options.length >= 2 && at >= 0 && at < options.length) {
        out.push({ id, kind: 'cloze', prompt, options, answer: [at], keywords: [], explanation });
      }
    } else if (item.type === 'open' && Array.isArray(item.keywords)) {
      const keywords = item.keywords.filter((k): k is string => typeof k === 'string' && k.trim().length > 1);
      if (keywords.length >= 2) out.push({ id, kind: 'open_check', prompt, options: [], answer: [], keywords, explanation });
    }
  }
  return out;
}
