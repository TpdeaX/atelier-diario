// Geometría pura del Cuaderno (sin DOM): la usan StudioView, PdfTools y node:test.
import type { BoardElement, BoardTextElement } from '../types.ts';

export const BOARD_LOGICAL_W = 1000;
export const BOARD_LOGICAL_H = 1350;
const MARGIN = 30;
export const LINE_HEIGHT = 1.3;

export type Corner = 'nw' | 'ne' | 'sw' | 'se';
export type Measure = (text: string, fontSize: number) => number;
export interface Bounds {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

const approxMeasure: Measure = (text, fontSize) => text.length * fontSize * 0.56;

export function isTemplateElement(el: BoardElement): boolean {
  return Boolean(el.isTemplate) || el.id.startsWith('tpl-');
}

/** La plantilla nace bloqueada (incluidas las guardadas antes de existir el candado). */
export function isLockedElement(el: BoardElement): boolean {
  return el.locked ?? isTemplateElement(el);
}

export function wrapCanvasLines(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const test = line ? `${line} ${word}` : word;
      if (measure(test) <= maxWidth) {
        line = test;
        continue;
      }
      if (line) lines.push(line);
      line = word;
      // Una palabra más ancha que la caja se parte por caracteres.
      while (line.length > 1 && measure(line) > maxWidth) {
        let cut = line.length - 1;
        while (cut > 1 && measure(line.slice(0, cut)) > maxWidth) cut--;
        lines.push(line.slice(0, cut));
        line = line.slice(cut);
      }
    }
    lines.push(line);
  }
  return lines;
}

export function textWrapWidth(el: BoardTextElement): number {
  return Math.max(el.fontSize * 2, el.maxWidth ?? BOARD_LOGICAL_W - el.x - MARGIN);
}

/** Ancho libre desde (x, y) hasta el borde de la caja o línea vertical más cercana, o el margen de la hoja. */
export function blockWidthAt(x: number, y: number, elements: readonly BoardElement[]): number {
  let right = BOARD_LOGICAL_W - MARGIN;
  for (const el of elements) {
    let edge: number | null = null;
    if (el.type === 'rect') {
      const b = getElementBounds(el);
      if (x >= b.x1 && x < b.x2 && y >= b.y1 && y <= b.y2) edge = b.x2;
    } else if (el.type === 'stroke' && el.points.length === 2) {
      const [[ax, ay], [bx, by]] = el.points;
      if (Math.abs(ax - bx) <= 4 && ax > x && y >= Math.min(ay, by) - 40 && y <= Math.max(ay, by)) edge = ax;
    }
    if (edge !== null) right = Math.min(right, edge - 12);
  }
  return Math.max(120, right - x);
}

export function getElementBounds(el: BoardElement, measure: Measure = approxMeasure): Bounds {
  if (el.type === 'text') {
    const lines = wrapCanvasLines(el.text, textWrapWidth(el), (s) => measure(s, el.fontSize));
    const w = Math.max(...lines.map((l) => measure(l, el.fontSize)), el.fontSize);
    return { x1: el.x, y1: el.y, x2: el.x + w, y2: el.y + lines.length * el.fontSize * LINE_HEIGHT };
  }
  const pts: [number, number][] =
    el.type === 'stroke'
      ? el.points
      : [
          [el.x1, el.y1],
          [el.x2, el.y2],
        ];
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) };
}

function distToSegment(px: number, py: number, [ax, ay]: [number, number], [bx, by]: [number, number]): number {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

export function hitTestElement(
  el: BoardElement,
  x: number,
  y: number,
  allowLocked: boolean,
  measure: Measure = approxMeasure
): boolean {
  if (!allowLocked && isLockedElement(el)) return false;
  const pad = 18;
  if (el.type === 'stroke') {
    return el.points.some((p, i) => distToSegment(x, y, p, el.points[i + 1] ?? p) <= pad);
  }
  const b = getElementBounds(el, measure);
  return x >= b.x1 - pad && x <= b.x2 + pad && y >= b.y1 - pad && y <= b.y2 + pad;
}

/** El de más arriba bajo el puntero; los bloqueados solo si no hay ninguno libre. */
export function pickElement(
  elements: readonly BoardElement[],
  x: number,
  y: number,
  measure: Measure = approxMeasure
): BoardElement | null {
  const top = [...elements].reverse();
  return (
    top.find((el) => hitTestElement(el, x, y, false, measure)) ??
    top.find((el) => hitTestElement(el, x, y, true, measure)) ??
    null
  );
}

export function moveBoardElement(el: BoardElement, dx: number, dy: number): BoardElement {
  if (el.type === 'stroke') return { ...el, points: el.points.map(([x, y]) => [x + dx, y + dy] as [number, number]) };
  if (el.type === 'text') return { ...el, x: el.x + dx, y: el.y + dy };
  return { ...el, x1: el.x1 + dx, y1: el.y1 + dy, x2: el.x2 + dx, y2: el.y2 + dy };
}

/** Arrastrar una esquina a (nx, ny) deja fija la esquina opuesta. */
export function resizeBoardElement(
  el: BoardElement,
  handle: Corner,
  nx: number,
  ny: number,
  measure: Measure = approxMeasure
): BoardElement {
  const b = getElementBounds(el, measure);
  const west = handle === 'nw' || handle === 'sw';
  const north = handle === 'nw' || handle === 'ne';
  const ax = west ? b.x2 : b.x1;
  const ay = north ? b.y2 : b.y1;
  const oldW = b.x2 - b.x1;
  const oldH = b.y2 - b.y1;
  const newW = Math.max(24, west ? ax - nx : nx - ax);
  const newH = Math.max(24, north ? ay - ny : ny - ay);
  // Una línea recta no tiene alto (o ancho): en ese eje no se escala.
  const kx = oldW < 1 ? 1 : newW / oldW;
  const ky = oldH < 1 ? 1 : newH / oldH;
  const mx = (x: number) => Math.round(ax + (x - ax) * kx);
  const my = (y: number) => Math.round(ay + (y - ay) * ky);

  if (el.type === 'stroke') return { ...el, points: el.points.map(([x, y]) => [mx(x), my(y)] as [number, number]) };
  if (el.type === 'text') {
    const fontSize = Math.max(10, Math.min(96, Math.round(el.fontSize * kx)));
    const k = fontSize / el.fontSize;
    return {
      ...el,
      fontSize,
      maxWidth: Math.round(textWrapWidth(el) * k),
      x: Math.round(west ? ax - oldW * k : ax),
      y: Math.round(north ? ay - oldH * k : ay),
    };
  }
  return { ...el, x1: mx(el.x1), y1: my(el.y1), x2: mx(el.x2), y2: my(el.y2) };
}

/** Quita la plantilla y conserva los apuntes del usuario. */
export function removeTemplateElements(elements: readonly BoardElement[]): BoardElement[] {
  return elements.filter((el) => !isTemplateElement(el));
}

export interface PageHistory {
  push(key: string, current: readonly BoardElement[]): void;
  undo(key: string, current: readonly BoardElement[]): BoardElement[] | null;
  redo(key: string, current: readonly BoardElement[]): BoardElement[] | null;
  canRedo(key: string): boolean;
}

/** Instantáneas completas por página: así Deshacer también recupera Limpiar, borrador y plantillas. */
export function createPageHistory(limit = 60): PageHistory {
  const undo = new Map<string, BoardElement[][]>();
  const redo = new Map<string, BoardElement[][]>();
  const stack = (map: Map<string, BoardElement[][]>, key: string) => {
    if (!map.has(key)) map.set(key, []);
    return map.get(key)!;
  };
  const copy = (list: readonly BoardElement[]) => structuredClone(list) as BoardElement[];
  return {
    push(key, current) {
      const s = stack(undo, key);
      s.push(copy(current));
      if (s.length > limit) s.shift();
      redo.delete(key);
    },
    undo(key, current) {
      let prev = stack(undo, key).pop() ?? null;
      if (!prev) {
        // Sin historial (tras recargar): quita el último elemento no bloqueado.
        const last = current.map(isLockedElement).lastIndexOf(false);
        if (last < 0) return null;
        prev = copy(current.filter((_, i) => i !== last));
      }
      stack(redo, key).push(copy(current));
      return prev;
    },
    redo(key, current) {
      const next = stack(redo, key).pop() ?? null;
      if (next) stack(undo, key).push(copy(current));
      return next;
    },
    canRedo: (key) => Boolean(redo.get(key)?.length),
  };
}

export function nextRotation(current: number | undefined, delta: number): number {
  return ((((current ?? 0) + delta) % 360) + 360) % 360;
}

/**
 * Pasa un punto del tablero (origen arriba-izquierda) a coordenadas PDF de una página con giro.
 * `fit` replica el encaje centrado que se ve en pantalla (PDF importados); sin él se estira a la hoja.
 */
export function makeBoardToPage(pageW: number, pageH: number, rotation: number, fit: boolean) {
  const rot = nextRotation(rotation, 0);
  const sideways = rot === 90 || rot === 270;
  const viewW = sideways ? pageH : pageW;
  const viewH = sideways ? pageW : pageH;
  const fitScale = Math.min(BOARD_LOGICAL_W / viewW, BOARD_LOGICAL_H / viewH);
  const sx = fit ? 1 / fitScale : viewW / BOARD_LOGICAL_W;
  const sy = fit ? 1 / fitScale : viewH / BOARD_LOGICAL_H;
  const offX = fit ? (BOARD_LOGICAL_W - viewW * fitScale) / 2 : 0;
  const offY = fit ? (BOARD_LOGICAL_H - viewH * fitScale) / 2 : 0;
  return {
    scale: sx,
    point(bx: number, by: number): { x: number; y: number } {
      const u = (bx - offX) * sx;
      const v = (by - offY) * sy;
      if (rot === 90) return { x: v, y: u };
      if (rot === 180) return { x: pageW - u, y: v };
      if (rot === 270) return { x: pageW - v, y: pageH - u };
      return { x: u, y: pageH - v };
    },
  };
}
