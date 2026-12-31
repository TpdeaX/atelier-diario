export interface WikiSummary {
  title: string;
  extract: string;
  description?: string;
  url?: string;
}

export interface WikisourceSearchItem {
  title: string;
  snippet: string;
}

export interface WikisourceArticle {
  title: string;
  paragraphs: string[];
  subpages: string[];
}

export interface OpenLibraryBook {
  title: string;
  author: string;
  year?: number;
  subject?: string;
  key: string;
  readUrl?: string;
}

export type DrawingRefSourceFilter = 'all' | 'wikimedia' | 'cleveland';

export interface DrawingReferenceItem {
  id: string;
  source: 'wikimedia' | 'cleveland';
  title: string;
  artist: string;
  license: string;
  thumbUrl: string;
  fullUrl: string;
  pageUrl: string;
}

export interface DrawingReferenceSearchResult {
  items: DrawingReferenceItem[];
  errors: Partial<Record<'wikimedia' | 'cleveland', string>>;
}

const NAMED_HTML_ENTITIES: Record<string, string> = {
  nbsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  ndash: '–',
  mdash: '—',
  laquo: '«',
  raquo: '»',
};

const WIKIMEDIA_ALLOWED_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/svg+xml',
  'image/tiff',
]);

/** Limpia etiquetas HTML y entidades sin tocar el DOM (seguro para XSS y Node tests). */
export function stripHtmlSafe(raw: string): string {
  if (typeof raw !== 'string' || !raw) return '';
  const withoutBlocks = raw
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/?(?:p|div|br|li|tr|td|th|h[1-6]|section|article)\b[^>]*>/gi, ' ')
    .replace(/<[^>]*>/g, '');
  return decodeHtmlEntities(withoutBlocks).replace(/\s+/g, ' ').trim();
}

/** Valida URLs de imagen provenientes de APIs externas: solo protocolo https:. */
export function sanitizeApiImageUrl(url: string): string {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || !parsed.hostname) return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

/** Valida URLs ingresadas manualmente o archivos locales: https:, http:, blob: y data:image/*. */
export function sanitizeManualImageUrl(url: string): string {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/^data:image\/(png|jpeg|jpg|webp|gif|bmp|avif|svg\+xml)(?:;charset=[^;,]+)?(?:;base64)?,/i.test(trimmed)) {
    return trimmed;
  }
  if (trimmed.toLowerCase().startsWith('data:')) return '';
  try {
    const parsed = new URL(trimmed);
    if ((parsed.protocol === 'https:' || parsed.protocol === 'http:') && parsed.hostname) {
      return parsed.toString();
    }
    if (parsed.protocol === 'blob:' && trimmed.length > 5) {
      return trimmed;
    }
    return '';
  } catch {
    return '';
  }
}

export function parseWikimediaSearchPayload(json: unknown): DrawingReferenceItem[] {
  const pagesObj = (json as { query?: { pages?: Record<string, unknown> } } | null)?.query?.pages;
  if (!pagesObj || typeof pagesObj !== 'object') return [];

  interface RawWikiPage {
    pageid?: number;
    index?: number;
    title?: string;
    imageinfo?: Array<{
      url?: string;
      thumburl?: string;
      descriptionurl?: string;
      mime?: string;
      extmetadata?: {
        ObjectName?: { value?: string };
        Artist?: { value?: string };
        LicenseShortName?: { value?: string };
      };
    }>;
  }

  const pages = (Object.values(pagesObj) as RawWikiPage[]).sort(
    (a, b) => (a.index ?? Number.MAX_SAFE_INTEGER) - (b.index ?? Number.MAX_SAFE_INTEGER)
  );

  const out: DrawingReferenceItem[] = [];
  for (const page of pages) {
    const info = Array.isArray(page.imageinfo) ? page.imageinfo[0] : undefined;
    if (!info) continue;
    const mime = String(info.mime ?? '').toLowerCase().trim();
    if (!WIKIMEDIA_ALLOWED_MIMES.has(mime)) continue;

    const safeThumb = sanitizeApiImageUrl(String(info.thumburl ?? ''));
    const safeFull = sanitizeApiImageUrl(String(info.url ?? ''));

    // Los navegadores no renderizan .tiff en <img>; exige thumburl rasterizado
    if (mime === 'image/tiff' && !safeThumb) continue;

    const thumbUrl = safeThumb || safeFull;
    const fullUrl = mime === 'image/tiff' ? safeThumb : safeFull || safeThumb;
    if (!thumbUrl || !fullUrl) continue;

    const ext = info.extmetadata ?? {};
    const fallbackTitle = String(page.title ?? '')
      .replace(/^File:/i, '')
      .replace(/\.[a-z0-9]{2,5}$/i, '')
      .replace(/_/g, ' ')
      .trim();

    out.push({
      id: `wm-${String(page.pageid ?? page.title ?? thumbUrl)}`,
      source: 'wikimedia',
      title: stripHtmlSafe(String(ext.ObjectName?.value ?? '')) || fallbackTitle || 'Referencia Wikimedia',
      artist: stripHtmlSafe(String(ext.Artist?.value ?? '')) || 'Wikimedia Commons',
      license: stripHtmlSafe(String(ext.LicenseShortName?.value ?? '')) || 'Wikimedia',
      thumbUrl,
      fullUrl,
      pageUrl: sanitizeApiImageUrl(String(info.descriptionurl ?? '')),
    });
  }
  return out;
}

export function parseClevelandSearchPayload(json: unknown): DrawingReferenceItem[] {
  const list = (json as { data?: unknown[] } | null)?.data;
  if (!Array.isArray(list)) return [];

  interface RawClevelandItem {
    id?: number | string;
    title?: string;
    url?: string;
    share_license_status?: string;
    creators?: Array<{ description?: string; name?: string }>;
    images?: {
      web?: { url?: string };
      print?: { url?: string };
    };
  }

  const out: DrawingReferenceItem[] = [];
  for (const raw of list as RawClevelandItem[]) {
    const webUrl = sanitizeApiImageUrl(String(raw?.images?.web?.url ?? ''));
    if (!webUrl) continue;
    const printUrl = sanitizeApiImageUrl(String(raw?.images?.print?.url ?? ''));
    const creators = Array.isArray(raw?.creators) ? raw.creators : [];
    const artistNames = creators
      .map((c) => stripHtmlSafe(String(c?.description ?? c?.name ?? '')))
      .filter(Boolean);

    out.push({
      id: `cma-${String(raw?.id ?? webUrl)}`,
      source: 'cleveland',
      title: stripHtmlSafe(String(raw?.title ?? '')) || 'Obra CC0',
      artist: artistNames.length > 0 ? artistNames.join(', ') : 'Artista anónimo',
      license: stripHtmlSafe(String(raw?.share_license_status ?? '')) || 'CC0',
      thumbUrl: webUrl,
      fullUrl: printUrl || webUrl,
      pageUrl: sanitizeApiImageUrl(String(raw?.url ?? '')),
    });
  }
  return out;
}

const DEFAULT_FETCH_TIMEOUT_MS = 12_000;

async function fetchWithTimeout(url: string, timeoutMs = DEFAULT_FETCH_TIMEOUT_MS): Promise<Response> {
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    return fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJsonWithTimeout(url: string, timeoutMs = DEFAULT_FETCH_TIMEOUT_MS): Promise<unknown> {
  const res = await fetchWithTimeout(url, timeoutMs);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return await res.json();
}

export async function searchDrawingReferences(
  query: string,
  source: DrawingRefSourceFilter = 'all'
): Promise<DrawingReferenceSearchResult> {
  const q = query.trim();
  if (!q) return { items: [], errors: {} };

  const errors: Partial<Record<'wikimedia' | 'cleveland', string>> = {};
  let wmItems: DrawingReferenceItem[] = [];
  let cmaItems: DrawingReferenceItem[] = [];

  const tasks: Array<Promise<void>> = [];

  if (source === 'all' || source === 'wikimedia') {
    const wmUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
      q
    )}&gsrlimit=12&prop=imageinfo&iiprop=url|mime|size|extmetadata&iiurlwidth=960&format=json&origin=*`;
    tasks.push(
      fetchJsonWithTimeout(wmUrl, 8000)
        .then((json) => {
          wmItems = parseWikimediaSearchPayload(json);
        })
        .catch((err) => {
          errors.wikimedia = err instanceof Error ? err.message : 'Error al consultar Wikimedia';
        })
    );
  }

  if (source === 'all' || source === 'cleveland') {
    const cmaUrl = `https://openaccess-api.clevelandart.org/api/artworks/?q=${encodeURIComponent(
      q
    )}&has_image=1&cc0=1&limit=12`;
    tasks.push(
      fetchJsonWithTimeout(cmaUrl, 8000)
        .then((json) => {
          cmaItems = parseClevelandSearchPayload(json);
        })
        .catch((err) => {
          errors.cleveland = err instanceof Error ? err.message : 'Error al consultar Cleveland CC0';
        })
    );
  }

  await Promise.allSettled(tasks);

  const combined: DrawingReferenceItem[] = [];
  const seen = new Set<string>();
  const maxLen = Math.max(cmaItems.length, wmItems.length);
  for (let i = 0; i < maxLen; i++) {
    for (const candidate of [cmaItems[i], wmItems[i]]) {
      if (candidate && !seen.has(candidate.thumbUrl)) {
        seen.add(candidate.thumbUrl);
        combined.push(candidate);
      }
    }
  }

  return { items: combined, errors };
}

function stripHtml(raw: string): string {
  return stripHtmlSafe(raw);
}

export function fetchRandomWikiSummary(): Promise<WikiSummary> {
  return fetchWikiSummaryPath('random/summary');
}

export function fetchWikiSummary(title: string): Promise<WikiSummary> {
  return fetchWikiSummaryPath(`summary/${encodeURIComponent(title)}`);
}

async function fetchWikiSummaryPath(path: string): Promise<WikiSummary> {
  const res = await fetchWithTimeout(`https://es.wikipedia.org/api/rest_v1/page/${path}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as {
    title: string;
    extract?: string;
    description?: string;
    content_urls?: { desktop?: { page?: string } };
  };
  return {
    title: data.title,
    extract: data.extract ?? 'Sin resumen disponible.',
    description: data.description,
    url: data.content_urls?.desktop?.page,
  };
}

export async function searchWikisource(query: string): Promise<WikisourceSearchItem[]> {
  const q = query.trim();
  if (!q) return [];
  const url = `https://es.wikisource.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
    q
  )}&srlimit=12&srnamespace=0&format=json&origin=*`;
  const res = await fetchWithTimeout(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as {
    query?: { search?: Array<{ title: string; snippet: string }> };
  };
  return (data.query?.search ?? []).map((item) => ({
    title: item.title,
    snippet: stripHtml(item.snippet),
  }));
}

/* ---------- Wikisource: extracción de texto legible ---------- */

// Todo lo que sigue a estos encabezados es ediciones, bibliografía o enlaces, no la obra.
const WIKISOURCE_STOP_HEADINGS = /^(?:véase también|referencias|enlaces externos|notas(?: al pie)?|bibliografía|ediciones|otras ediciones)$/i;

const WIKISOURCE_NOISE_SELECTORS = [
  'style',
  'script',
  'noscript',
  '.noprint',
  '.ws-noexport',
  '#headertemplate',
  '#footertemplate',
  '.wsbox-main',
  '.mw-editsection',
  '.toc',
  '#toc',
  'sup.reference',
  '.references',
  '.licenseContainer',
  '.plainlinks',
  '.sisterproject',
  'table.infobox',
  'table.metadata',
  '.pagenum',
  '.ws-pagenum',
  'figure',
].join(', ');

const WIKISOURCE_NOISE_CLASSES = new Set([
  'noprint',
  'ws-noexport',
  'wsbox-main',
  'mw-editsection',
  'toc',
  'references',
  'licenseContainer',
  'plainlinks',
  'sisterproject',
  'infobox',
  'metadata',
  'pagenum',
  'ws-pagenum',
]);

function decodeHtmlEntities(raw: string): string {
  return raw.replace(
    /&(nbsp|amp|lt|gt|quot|apos|ndash|mdash|laquo|raquo|#\d+|#x[0-9a-fA-F]+);/gi,
    (full, token: string) => {
      const low = token.toLowerCase();
      if (low in NAMED_HTML_ENTITIES) return NAMED_HTML_ENTITIES[low];
      const cp = low.startsWith('#x')
        ? Number.parseInt(low.slice(2), 16)
        : low.startsWith('#')
          ? Number.parseInt(low.slice(1), 10)
          : NaN;
      return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : full;
    }
  );
}

/** Reemplaza cada <tag ...> que cumpla `match` junto con su contenido (contando anidados). */
function replaceBlocks(
  html: string,
  tag: string,
  match: (openTag: string) => boolean,
  make: (inner: string) => string
): string {
  const open = new RegExp(`<${tag}\\b[^>]*>`, 'gi');
  const anyTag = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi');
  let out = '';
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = open.exec(html))) {
    if (!match(m[0])) continue;
    const innerStart = m.index + m[0].length;
    anyTag.lastIndex = innerStart;
    let depth = 1;
    let innerEnd = html.length;
    let end = html.length;
    for (let t = anyTag.exec(html); t; t = anyTag.exec(html)) {
      depth += t[1] ? -1 : 1;
      if (depth === 0) {
        innerEnd = t.index;
        end = t.index + t[0].length;
        break;
      }
    }
    out += html.slice(last, m.index) + make(html.slice(innerStart, innerEnd));
    last = end;
    open.lastIndex = end;
  }
  return out + html.slice(last);
}

const tagClasses = (openTag: string): string[] =>
  (/\bclass="([^"]*)"/i.exec(openTag)?.[1] ?? '').split(/\s+/).filter(Boolean);
const tagId = (openTag: string): string => /\bid="([^"]*)"/i.exec(openTag)?.[1] ?? '';

/** Versos de un bloque de poema -> estrofas (cada estrofa son sus versos separados por \n). */
function poemToStanzas(inner: string): string[] {
  const text = decodeHtmlEntities(
    inner
      .replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<span\b[^>]*ws-poema-indent[^>]*>[\s\S]*?<\/span>/gi, '')
      .replace(/<br\s*\/?>[ \t]*\n?/gi, '\n')
      .replace(/<div\b[^>]*ws-poema-estrofa[^>]*>/gi, '\n\n')
      .replace(/<\/(?:p|div|li|dd)>/gi, '\n')
      // Verso pegado a verso sin <br> ni espacio: se decide abajo si es salto o la misma palabra.
      .replace(/<\/span>(?=<span\b)/gi, '\u0001')
      .replace(/<[^>]+>/g, '')
  ).replace(/\u0001/g, (_m, at: number, whole: string) => {
    const prev = whole[at - 1] ?? '';
    const next = whole[at + 1] ?? '';
    if (!prev || !next || /\s/.test(prev) || /\s/.test(next)) return '';
    return /[,;:.!?…»)]/.test(prev) || /[A-ZÁÉÍÓÚÑ¿¡«"—]/.test(next) ? '\n' : '';
  });

  const stanzas: string[] = [];
  let current: string[] = [];
  for (const rawLine of text.split('\n')) {
    const line = rawLine.replace(/[\s  -​]+/g, ' ').trim();
    if (line) current.push(line);
    else if (current.length) {
      stanzas.push(current.join('\n'));
      current = [];
    }
  }
  if (current.length) stanzas.push(current.join('\n'));
  return stanzas;
}

/** Saca los poemas del HTML y deja `<p>@@POEMn@@</p>`: ningún parser posterior los pega ni los parte. */
function extractPoems(html: string): { html: string; poems: string[][] } {
  const poems: string[][] = [];
  const out = replaceBlocks(
    html,
    'div',
    (open) => tagClasses(open).some((c) => c === 'poem' || c === 'ws-poema'),
    (inner) => {
      poems.push(poemToStanzas(inner));
      return `<p>@@POEM${poems.length - 1}@@</p>`;
    }
  );
  return { html: out, poems };
}

/** Entradas de índice o de ediciones: casi todo el texto es un enlace de navegación. */
function isIndexBlock(tag: string, inner: string, text: string): boolean {
  if (tag === 'h2' || tag === 'h3') return false;
  const links = [...inner.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)];
  if (links.length === 0) return false;
  const linked = links.reduce((n, m) => n + stripHtmlSafe(m[1]).length, 0);
  const cover = linked / Math.max(1, text.length);
  if (tag === 'dd' || tag === 'li') return cover >= 0.5 && text.length < 200;
  return (links.length >= 3 && text.length < 180) || (cover >= 0.8 && text.length < 200);
}

function blocksFromDom(html: string, normSelf: string): { raw: string[]; bodyLinks: string[] } {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const root = doc.querySelector('.mw-parser-output') ?? doc.body;
  root.querySelectorAll(WIKISOURCE_NOISE_SELECTORS).forEach((el) => el.remove());

  const bodyLinks: string[] = [];
  const seenLinks = new Set<string>();
  root.querySelectorAll<HTMLAnchorElement>('a[href^="/wiki/"]').forEach((a) => {
    const titleAttr = (a.getAttribute('title') || '').trim();
    if (!titleAttr || titleAttr.includes(':') || titleAttr.includes('(la página no existe)')) return;
    if (titleAttr.toLowerCase() === normSelf) return;
    if (!seenLinks.has(titleAttr)) {
      seenLinks.add(titleAttr);
      bodyLinks.push(titleAttr);
    }
  });

  const raw: string[] = [];
  for (const el of Array.from(root.querySelectorAll('p, dd, blockquote, h2, h3'))) {
    const tag = el.tagName.toLowerCase();
    const text = (el.textContent ?? '').trim();
    if ((tag === 'h2' || tag === 'h3') && WIKISOURCE_STOP_HEADINGS.test(text.replace(/\[[^\]]*\]/g, '').trim())) break;
    if (el.closest('blockquote') && tag !== 'blockquote') continue;
    if (tag === 'p' && el.closest('dd')) continue;
    if (isIndexBlock(tag, el.innerHTML, text)) continue;
    raw.push(text);
  }
  if (raw.length === 0) {
    (root.textContent ?? '')
      .split(/\n{2,}/)
      .map((chunk) => chunk.trim())
      .filter((chunk) => chunk.length >= 25)
      .forEach((chunk) => raw.push(chunk));
  }
  return { raw, bodyLinks };
}

/** Misma extracción sin DOM (Node y pruebas): el resultado debe coincidir con blocksFromDom. */
function blocksFromString(html: string, normSelf: string): { raw: string[]; bodyLinks: string[] } {
  let clean = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  for (const tag of ['div', 'span', 'sup', 'table', 'ul', 'figure']) {
    clean = replaceBlocks(
      clean,
      tag,
      (open) => {
        const id = tagId(open);
        if (id === 'headertemplate' || id === 'footertemplate' || id === 'ws-data' || id === 'toc') return true;
        const classes = tagClasses(open);
        if (tag === 'sup') return classes.includes('reference');
        if (tag === 'figure') return true;
        return classes.some((c) => WIKISOURCE_NOISE_CLASSES.has(c));
      },
      () => ''
    );
  }

  const bodyLinks: string[] = [];
  const seenLinks = new Set<string>();
  for (const lm of clean.matchAll(/<a\b[^>]*href="\/wiki\/[^"]+"[^>]*title="([^"]+)"/gi)) {
    const t = stripHtmlSafe(lm[1]);
    if (!t || t.includes(':') || t.includes('(la página no existe)') || t.toLowerCase() === normSelf) continue;
    if (!seenLinks.has(t)) {
      seenLinks.add(t);
      bodyLinks.push(t);
    }
  }

  const raw: string[] = [];
  for (const pm of clean.matchAll(/<(p|dd|blockquote|h2|h3)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const tag = pm[1].toLowerCase();
    const text = stripHtmlSafe(pm[2]);
    if ((tag === 'h2' || tag === 'h3') && WIKISOURCE_STOP_HEADINGS.test(text.replace(/\[[^\]]*\]/g, '').trim())) break;
    if (isIndexBlock(tag, pm[2], text)) continue;
    raw.push(text);
  }
  return { raw, bodyLinks };
}

/** Extrae párrafos legibles y enlaces de capítulos desde el HTML devuelto por `action=parse` de Wikisource. */
export function extractWikisourceFromHtml(
  html: string,
  pageTitle: string
): { paragraphs: string[]; bodyLinks: string[] } {
  if (!html || typeof html !== 'string') return { paragraphs: [], bodyLinks: [] };

  const normSelf = pageTitle.trim().toLowerCase();
  const { html: prepared, poems } = extractPoems(html);
  const { raw, bodyLinks } =
    typeof DOMParser !== 'undefined' ? blocksFromDom(prepared, normSelf) : blocksFromString(prepared, normSelf);

  const paragraphs: string[] = [];
  const seen = new Set<string>();
  const push = (value: string) => {
    const cleaned = value
      .replace(/ /g, ' ')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n[ \t]+/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .replace(/[ \t]{2,}/g, ' ')
      .trim();
    if (cleaned.length < 4 || seen.has(cleaned)) return;
    seen.add(cleaned);
    paragraphs.push(cleaned);
  };
  for (const value of raw) {
    const poem = /^@@POEM(\d+)@@$/.exec(value.trim());
    if (poem) poems[Number(poem[1])]?.forEach(push);
    else push(value);
  }
  return { paragraphs, bodyLinks };
}

export async function fetchWikisourcePage(title: string): Promise<WikisourceArticle> {
  const parseUrl = `https://es.wikisource.org/w/api.php?action=parse&page=${encodeURIComponent(
    title
  )}&prop=text|links&redirects=1&format=json&origin=*`;
  const subUrl = `https://es.wikisource.org/w/api.php?action=query&list=prefixsearch&pssearch=${encodeURIComponent(
    title + '/'
  )}&pslimit=30&format=json&origin=*`;

  const [parseRes, subRes] = await Promise.all([fetchWithTimeout(parseUrl), fetchWithTimeout(subUrl)]);
  if (!parseRes.ok) throw new Error(`HTTP ${parseRes.status}`);

  const parseData = (await parseRes.json()) as {
    parse?: {
      title?: string;
      text?: { '*'?: string };
      links?: Array<{ ns?: number; exists?: string; '*'?: string }>;
    };
  };

  const resolvedTitle = parseData.parse?.title ?? title;
  const html = parseData.parse?.text?.['*'] ?? '';
  const { paragraphs, bodyLinks } = extractWikisourceFromHtml(html, resolvedTitle);

  const subSet = new Set<string>();
  const normResolved = resolvedTitle.trim().toLowerCase();
  const addSub = (t: string) => {
    const clean = t.trim();
    if (!clean || clean.toLowerCase() === normResolved) return;
    if (clean.includes(':')) return;
    subSet.add(clean);
  };

  if (subRes.ok) {
    const subData = (await subRes.json()) as {
      query?: { prefixsearch?: Array<{ title: string }> };
    };
    for (const s of subData.query?.prefixsearch ?? []) {
      if (s.title.toLowerCase().startsWith(normResolved + '/')) {
        addSub(s.title);
      }
    }
  }

  // Si no hay subpáginas con "/" (ej. Fábulas de Samaniego), usar los capítulos enlazados del índice
  for (const bl of bodyLinks) {
    if (subSet.size >= 36) break;
    addSub(bl);
  }

  if (subSet.size === 0 && Array.isArray(parseData.parse?.links)) {
    for (const l of parseData.parse.links) {
      if (subSet.size >= 36) break;
      if (l.ns === 0 && l.exists !== undefined && l['*']) {
        addSub(l['*']);
      }
    }
  }

  return {
    title: resolvedTitle,
    paragraphs,
    subpages: Array.from(subSet),
  };
}

export async function lookupWiktionary(word: string): Promise<{
  word: string;
  found: boolean;
  lines: string[];
}> {
  const clean = word
    .trim()
    .toLowerCase()
    .replace(/[.,;:¡!¿?"'()«»—]/g, '');
  if (!clean) return { word: clean, found: false, lines: [] };

  const url = `https://es.wiktionary.org/w/api.php?action=query&prop=extracts&explaintext=true&titles=${encodeURIComponent(
    clean
  )}&format=json&origin=*`;
  const res = await fetchWithTimeout(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as {
    query?: { pages?: Record<string, { extract?: string; missing?: string }> };
  };
  const page = Object.values(data.query?.pages ?? {})[0];
  if (!page || 'missing' in page || !page.extract) {
    return { word: clean, found: false, lines: [] };
  }

  const lines = page.extract
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 3 && !l.startsWith('=='))
    .slice(0, 8);

  return { word: clean, found: lines.length > 0, lines };
}

export async function searchOpenLibrary(query: string): Promise<OpenLibraryBook[]> {
  const q = query.trim() || 'filosofia';
  const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&language=spa&limit=10&fields=key,title,author_name,first_publish_year,subject,ebook_access,public_scan_b,ia`;
  const res = await fetchWithTimeout(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as {
    docs?: Array<{
      title?: string;
      author_name?: string[];
      first_publish_year?: number;
      subject?: string[];
      key?: string;
      ebook_access?: string;
      public_scan_b?: boolean;
      ia?: string[];
    }>;
  };
  return (data.docs ?? []).map((d) => ({
    title: d.title ?? 'Sin título',
    author: d.author_name?.[0] ?? 'Autor desconocido',
    year: d.first_publish_year,
    subject: d.subject?.slice(0, 3).join(' · '),
    key: d.key ?? '',
    readUrl:
      (d.ebook_access === 'public' || d.public_scan_b) && d.ia?.[0]
        ? `https://archive.org/details/${d.ia[0]}`
        : undefined,
  }));
}

/* ------------------------------------------------------------------ */
/* Libros en línea para el Cuaderno/PDF                                 */
/* ------------------------------------------------------------------ */

export interface OnlineBookResult {
  source: 'wikisource' | 'archive';
  id: string;
  title: string;
  author: string;
  detail: string;
  url: string;
}

export interface WikisourceFullText {
  title: string;
  sections: Array<{ heading: string; text: string }>;
  chaptersTotal: number;
  chaptersLoaded: number;
}

async function wikisourceExtract(title: string): Promise<{ title: string; text: string; subpages: string[] }> {
  const page = await fetchWikisourcePage(title);
  return {
    title: page.title,
    text: page.paragraphs.join('\n\n').trim(),
    subpages: page.subpages,
  };
}

/** Downloads a Wikisource work: the main page plus its chapters (subpages), up to `maxChapters`. */
export async function fetchWikisourceFullText(
  title: string,
  maxChapters = 40,
  onProgress?: (done: number, total: number) => void
): Promise<WikisourceFullText> {
  const main = await wikisourceExtract(title);
  const subs = main.subpages;
  const sections: Array<{ heading: string; text: string }> = [];
  if (main.text.length > 200 || subs.length === 0) {
    sections.push({ heading: '', text: main.text });
  }
  const toLoad = subs.slice(0, maxChapters);
  for (let i = 0; i < toLoad.length; i++) {
    onProgress?.(i, toLoad.length);
    try {
      const ch = await wikisourceExtract(toLoad[i]);
      if (ch.text) {
        const cleanHead = ch.title.startsWith(main.title + '/')
          ? ch.title.slice(main.title.length + 1).replace(/\//g, ' · ')
          : ch.title;
        sections.push({ heading: cleanHead, text: ch.text });
      }
    } catch {
      // skip chapter
    }
  }
  return { title: main.title, sections, chaptersTotal: subs.length, chaptersLoaded: toLoad.length };
}

export async function searchOnlineBooks(query: string): Promise<OnlineBookResult[]> {
  const q = query.trim();
  if (!q) return [];
  const iaQuery = `(${q}) AND mediatype:texts AND format:PDF AND -access-restricted-item:true AND -collection:inlibrary AND -collection:printdisabled`;
  const iaUrl = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(
    iaQuery
  )}&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=year&fl[]=language&sort[]=downloads+desc&rows=12&output=json`;

  const [ws, ia] = await Promise.all([
    searchWikisource(q).catch(() => [] as WikisourceSearchItem[]),
    fetchWithTimeout(iaUrl)
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null) as Promise<{
      response?: {
        docs?: Array<{
          identifier: string;
          title?: string;
          creator?: string | string[];
          year?: string | number;
          language?: string | string[];
        }>;
      };
    } | null>,
  ]);

  const wsResults: OnlineBookResult[] = ws.slice(0, 8).map((w) => ({
    source: 'wikisource',
    id: w.title,
    title: w.title,
    author: 'Wikisource',
    detail: w.snippet.slice(0, 120),
    url: `https://es.wikisource.org/wiki/${encodeURIComponent(w.title.replace(/ /g, '_'))}`,
  }));

  const iaResults: OnlineBookResult[] = (ia?.response?.docs ?? []).map((d) => {
    const creator = Array.isArray(d.creator) ? d.creator[0] : d.creator;
    const lang = Array.isArray(d.language) ? d.language[0] : d.language;
    return {
      source: 'archive',
      id: d.identifier,
      title: d.title ?? d.identifier,
      author: creator ?? 'Autor desconocido',
      detail: [d.year, lang].filter(Boolean).join(' · '),
      url: `https://archive.org/details/${d.identifier}`,
    };
  });

  return [...wsResults, ...iaResults];
}

/** Finds the main PDF file of an Internet Archive item and returns its download URL. */
export async function resolveArchivePdfUrl(identifier: string): Promise<string | null> {
  const res = await fetchWithTimeout(`https://archive.org/metadata/${encodeURIComponent(identifier)}`);
  if (!res.ok) return null;
  const data = (await res.json()) as { files?: Array<{ name: string; format?: string; size?: string }> };
  const pdfs = (data.files ?? []).filter((f) => /\.pdf$/i.test(f.name) && !/_text\.pdf$/i.test(f.name));
  if (pdfs.length === 0) return null;
  pdfs.sort((a, b) => Number(a.size ?? 0) - Number(b.size ?? 0));
  const pick = pdfs.find((f) => f.format === 'Text PDF') ?? pdfs[0];
  return `https://archive.org/download/${encodeURIComponent(identifier)}/${encodeURIComponent(pick.name)}`;
}

/** Tries to download a PDF directly (works only if the server allows CORS). */
export async function tryFetchPdf(url: string): Promise<ArrayBuffer | null> {
  try {
    const res = await fetchWithTimeout(url, 30_000);
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    const head = new Uint8Array(buf.slice(0, 5));
    return String.fromCharCode(...head) === '%PDF-' ? buf : null;
  } catch {
    return null;
  }
}
