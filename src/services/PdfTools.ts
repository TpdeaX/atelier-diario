import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { degrees, PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { BoardElement, NotebookDoc } from '../types';
import {
  BOARD_LOGICAL_H,
  BOARD_LOGICAL_W,
  LINE_HEIGHT,
  makeBoardToPage,
  nextRotation,
  textWrapWidth,
  wrapCanvasLines,
} from './BoardGeometry';

export { BOARD_LOGICAL_H, BOARD_LOGICAL_W };

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export type PdfJsDoc = pdfjsLib.PDFDocumentProxy;

export async function openPdfBytes(bytes: ArrayBuffer): Promise<PdfJsDoc> {
  const copy = bytes.slice(0);
  const task = pdfjsLib.getDocument({ data: copy });
  return task.promise;
}

const renderJobs = new WeakMap<HTMLCanvasElement, { token: number; task?: { cancel(): void } }>();

/**
 * Pinta en un lienzo aparte y copia al final. Dos render() simultáneos sobre el mismo lienzo
 * dejan la página invertida; con el token, el render viejo se cancela y devuelve false.
 */
export async function renderPdfPageToCanvas(
  pdfDoc: PdfJsDoc,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  displayW: number,
  displayH: number,
  rotation = 0
): Promise<boolean> {
  const job = renderJobs.get(canvas) ?? { token: 0 };
  renderJobs.set(canvas, job);
  const token = ++job.token;
  job.task?.cancel();

  const page = await pdfDoc.getPage(Math.max(1, Math.min(pdfDoc.numPages, pageNumber)));
  if (token !== job.token) return false;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const turn = nextRotation(page.rotate, rotation);
  const base = page.getViewport({ scale: 1, rotation: turn });
  const scale = Math.min((displayW * dpr) / base.width, (displayH * dpr) / base.height);
  const viewport = page.getViewport({ scale, rotation: turn });

  const off = document.createElement('canvas');
  off.width = Math.floor(viewport.width);
  off.height = Math.floor(viewport.height);
  const task = page.render({ canvas: off, viewport });
  job.task = task;
  try {
    await task.promise;
  } catch (err) {
    if (token !== job.token) return false;
    throw err;
  }
  if (token !== job.token) return false;

  canvas.width = Math.floor(displayW * dpr);
  canvas.height = Math.floor(displayH * dpr);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(off, Math.floor((canvas.width - off.width) / 2), Math.floor((canvas.height - off.height) / 2));
  return true;
}

export function hexToRgbComponents(hex: string): [number, number, number] {
  let clean = (hex || '').trim().replace(/^#/, '');
  if (clean.length === 3) {
    clean = clean
      .split('')
      .map((c) => c + c)
      .join('');
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [
    Number.isNaN(r) ? 16 : r,
    Number.isNaN(g) ? 33 : g,
    Number.isNaN(b) ? 27 : b,
  ];
}

function hexToRgb(hex: string) {
  const [r, g, b] = hexToRgbComponents(hex);
  return rgb(r / 255, g / 255, b / 255);
}

export async function exportAnnotatedPdf(
  baseBytes: ArrayBuffer | null,
  doc: NotebookDoc
): Promise<Uint8Array> {
  const pdf = baseBytes ? await PDFDocument.load(baseBytes.slice(0)) : await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);

  if (!baseBytes) {
    while (pdf.getPageCount() < doc.pageCount) {
      pdf.addPage([595, 842]);
    }
  }

  const totalPages = pdf.getPageCount();
  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    const page = pdf.getPage(pageNum - 1);
    const { width, height } = page.getSize();
    const elements: BoardElement[] = doc.pages[pageNum] ?? [];

    // Draw subtle paper ruling if it's a fresh notebook
    if (!baseBytes && doc.paper !== 'blank') {
      const guideCol = rgb(0.75, 0.82, 0.78);
      if (doc.paper === 'lined' || doc.paper === 'grid') {
        for (let y = 40; y < height - 20; y += 26) {
          page.drawLine({ start: { x: 24, y }, end: { x: width - 24, y }, thickness: 0.5, color: guideCol });
        }
      }
      if (doc.paper === 'grid') {
        for (let x = 24; x < width - 20; x += 26) {
          page.drawLine({ start: { x, y: 24 }, end: { x, y: height - 24 }, thickness: 0.5, color: guideCol });
        }
      }
      if (doc.paper === 'dotted') {
        for (let y = 32; y < height - 24; y += 24) {
          for (let x = 32; x < width - 24; x += 24) {
            page.drawCircle({ x, y, size: 0.9, color: guideCol });
          }
        }
      }
    }

    // El giro del usuario se suma al que ya traiga la página y se guarda en el PDF.
    const turn = nextRotation(page.getRotation().angle, doc.pageRotations?.[pageNum] ?? 0);
    if (baseBytes) page.setRotation(degrees(turn));
    const map = makeBoardToPage(width, height, turn, Boolean(baseBytes));
    const scale = map.scale;

    for (const el of elements) {
      const col = hexToRgb(el.color);
      const line = (a: { x: number; y: number }, b: { x: number; y: number }, thickness: number, opacity = 1) =>
        page.drawLine({ start: a, end: b, thickness, color: col, opacity });
      if (el.type === 'stroke') {
        const thick = Math.max(1, el.width * scale);
        for (let i = 1; i < el.points.length; i++) {
          line(map.point(...el.points[i - 1]), map.point(...el.points[i]), thick, el.alpha);
        }
      } else if (el.type === 'rect' || el.type === 'circle') {
        const a = map.point(el.x1, el.y1);
        const b = map.point(el.x2, el.y2);
        const w = Math.abs(b.x - a.x);
        const h = Math.abs(b.y - a.y);
        const borderWidth = Math.max(1, el.width * scale);
        if (el.type === 'rect') {
          page.drawRectangle({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: w, height: h, borderColor: col, borderWidth });
        } else {
          page.drawEllipse({
            x: (a.x + b.x) / 2,
            y: (a.y + b.y) / 2,
            xScale: Math.max(2, w / 2),
            yScale: Math.max(2, h / 2),
            borderColor: col,
            borderWidth,
          });
        }
      } else if (el.type === 'arrow') {
        const a = map.point(el.x1, el.y1);
        const b = map.point(el.x2, el.y2);
        const thick = Math.max(1, el.width * scale);
        const ang = Math.atan2(b.y - a.y, b.x - a.x);
        const head = 12;
        line(a, b, thick);
        line(b, { x: b.x - head * Math.cos(ang - 0.45), y: b.y - head * Math.sin(ang - 0.45) }, thick);
        line(b, { x: b.x - head * Math.cos(ang + 0.45), y: b.y - head * Math.sin(ang + 0.45) }, thick);
      } else if (el.type === 'text') {
        const size = el.fontSize * scale;
        const clean = el.text.split('\n').map(toWinAnsi).join('\n');
        const lines = wrapCanvasLines(clean, textWrapWidth(el) * scale, (t) => font.widthOfTextAtSize(t, size));
        lines.forEach((text, i) => {
          if (!text) return;
          const at = map.point(el.x, el.y + el.fontSize * (0.85 + i * LINE_HEIGHT));
          page.drawText(text, { ...at, size, font, color: col, rotate: degrees(turn) });
        });
      }
    }
  }

  return pdf.save();
}

export interface BookSection {
  heading: string;
  text: string;
}

const WIN_ANSI_EXTRA = new Set('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜\u2122š›œžŸ');

/** Standard PDF fonts only encode WinAnsi; map common typography and drop the rest. */
function toWinAnsi(raw: string): string {
  const mapped = raw
    .replace(/[\u2018\u2019\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201F]/g, '"')
    .replace(/[\u2013\u2014\u2015]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[\u00A0\u2000-\u200B\u202F]/g, ' ')
    .replace(/\t/g, '  ');
  let out = '';
  for (const ch of mapped) {
    const code = ch.codePointAt(0) ?? 0;
    if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa1 && code <= 0xff) || WIN_ANSI_EXTRA.has(ch)) out += ch;
    else if (code === 0x0a) out += '\n';
  }
  return out;
}

/**
 * Builds a readable PDF from online public-domain text (e.g. Wikisource), with the same
 * aspect ratio as the notebook board so annotations line up perfectly.
 */
export async function buildBookPdf(
  title: string,
  sections: BookSection[],
  sourceNote: string,
  maxPages = 400
): Promise<{ bytes: ArrayBuffer; pages: number; truncated: boolean }> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(title);
  const body = await pdf.embedFont(StandardFonts.TimesRoman);
  const bold = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const italic = await pdf.embedFont(StandardFonts.TimesRomanItalic);

  const W = 540;
  const H = (W * BOARD_LOGICAL_H) / BOARD_LOGICAL_W;
  const M = 54;
  const maxW = W - M * 2;
  const ink = rgb(0.06, 0.13, 0.1);
  let truncated = false;

  let page = pdf.addPage([W, H]);
  let y = H - M;

  const newPage = (): boolean => {
    if (pdf.getPageCount() >= maxPages) {
      truncated = true;
      return false;
    }
    page = pdf.addPage([W, H]);
    y = H - M;
    return true;
  };

  const wrap = (text: string, font: typeof body, size: number): string[] => {
    const lines: string[] = [];
    for (const para of text.split('\n')) {
      const words = para.split(/\s+/).filter(Boolean);
      let line = '';
      for (const w of words) {
        const test = line ? `${line} ${w}` : w;
        if (font.widthOfTextAtSize(test, size) <= maxW) line = test;
        else {
          if (line) lines.push(line);
          line = w;
        }
      }
      lines.push(line);
    }
    return lines;
  };

  const write = (text: string, font: typeof body, size: number, gapAfter: number): boolean => {
    const lh = size * 1.45;
    for (const line of wrap(toWinAnsi(text), font, size)) {
      if (y - lh < M) {
        if (!newPage()) return false;
      }
      y -= lh;
      if (line) page.drawText(line, { x: M, y, size, font, color: ink });
    }
    y -= gapAfter;
    return true;
  };

  // Cover
  y = H * 0.62;
  write(title, bold, 26, 14);
  write(sourceNote, italic, 11, 0);
  page.drawText('Atelier Diario', { x: M, y: M, size: 9, font: italic, color: rgb(0.4, 0.45, 0.42) });

  outer: for (const sec of sections) {
    if (!newPage()) break;
    if (sec.heading && !write(sec.heading, bold, 16, 10)) break;
    for (const para of sec.text.split(/\n{2,}/)) {
      const clean = para.replace(/\n/g, ' ').trim();
      if (!clean) continue;
      const isHeading = /^=+\s*.+\s*=+$/.test(clean);
      const ok = isHeading
        ? write(clean.replace(/=/g, '').trim(), bold, 13, 6)
        : write(clean, body, 12, 7);
      if (!ok) break outer;
    }
  }

  const saved = await pdf.save();
  const bytes = saved.buffer.slice(saved.byteOffset, saved.byteOffset + saved.byteLength) as ArrayBuffer;
  return { bytes, pages: pdf.getPageCount(), truncated };
}
