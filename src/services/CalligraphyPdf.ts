// Hoja de práctica imprimible: pauta de 4 líneas, modelo que se va desvaneciendo y renglones libres al final.
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';

export interface CalligraphySheetOptions {
  title: string;
  sample: string;
  italic: boolean;
  showSlant: boolean;
}

const A4_W = 595.28;
const A4_H = 841.89;
const MARGIN = 46;
const ROW_H = 74;
const SLANT_DEG = 55;
// Intensidad del modelo en cada renglón: de trazable a libre.
const MODEL_FADE = [0.62, 0.62, 0.48, 0.48, 0.34, 0.34, 0.2, 0.2, 0, 0];

/** Las fuentes estándar de PDF solo codifican WinAnsi: se descarta lo que no cabe. */
export function toPdfSafe(raw: string): string {
  let out = '';
  for (const ch of raw) {
    const code = ch.codePointAt(0) ?? 0;
    if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa1 && code <= 0xff)) out += ch;
  }
  return out.replace(/\s+/g, ' ').trim();
}

export async function buildCalligraphyPracticePdf(opts: CalligraphySheetOptions): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Hoja de práctica: ${toPdfSafe(opts.title)}`);
  const page = pdf.addPage([A4_W, A4_H]);
  const head = await pdf.embedFont(StandardFonts.HelveticaBold);
  const small = await pdf.embedFont(StandardFonts.Helvetica);
  const model = await pdf.embedFont(opts.italic ? StandardFonts.TimesRomanItalic : StandardFonts.Helvetica);

  const sample = toPdfSafe(opts.sample) || '-';
  const width = A4_W - MARGIN * 2;
  page.drawText(toPdfSafe(opts.title) || 'Caligrafía', { x: MARGIN, y: A4_H - MARGIN - 6, size: 17, font: head, color: rgb(0.06, 0.13, 0.1) });
  page.drawText('Traza despacio sobre el modelo; en los últimos renglones escribe sin guía.', {
    x: MARGIN,
    y: A4_H - MARGIN - 24,
    size: 9.5,
    font: small,
    color: rgb(0.35, 0.4, 0.38),
  });

  const top = A4_H - MARGIN - 52;
  const rows = Math.min(MODEL_FADE.length, Math.floor((top - MARGIN - 14) / ROW_H));
  const fontSize = 30;
  const unit = sample + '   ';
  const unitW = model.widthOfTextAtSize(unit, fontSize);
  const reps = Math.max(1, Math.floor((width + model.widthOfTextAtSize('   ', fontSize)) / unitW));

  for (let i = 0; i < rows; i++) {
    const asc = top - i * ROW_H;
    const x = asc - 16; // línea de la altura x
    const base = asc - 38;
    const desc = asc - 58;
    const guide = rgb(0.62, 0.72, 0.67);
    const dash = { thickness: 0.6, color: guide, dashArray: [3, 3], dashPhase: 0 };

    if (opts.showSlant) {
      const run = (asc - desc) / Math.tan((SLANT_DEG * Math.PI) / 180);
      for (let sx = MARGIN; sx + run <= A4_W - MARGIN; sx += 34) {
        page.drawLine({ start: { x: sx, y: desc }, end: { x: sx + run, y: asc }, thickness: 0.35, color: rgb(0.82, 0.88, 0.85) });
      }
    }
    page.drawLine({ start: { x: MARGIN, y: asc }, end: { x: A4_W - MARGIN, y: asc }, ...dash });
    page.drawLine({ start: { x: MARGIN, y: x }, end: { x: A4_W - MARGIN, y: x }, ...dash });
    page.drawLine({ start: { x: MARGIN, y: base }, end: { x: A4_W - MARGIN, y: base }, thickness: 0.9, color: rgb(0.35, 0.55, 0.47) });
    page.drawLine({ start: { x: MARGIN, y: desc }, end: { x: A4_W - MARGIN, y: desc }, ...dash });

    const level = MODEL_FADE[i];
    if (level > 0) {
      const g = 1 - level * 0.55; // 1 = blanco; el modelo nunca baja de gris medio
      page.drawText((unit.repeat(reps)).trimEnd(), { x: MARGIN, y: base + 1, size: fontSize, font: model, color: rgb(g, g, g) });
    }
  }

  page.drawText('Atelier Diario · Caligrafía', { x: MARGIN, y: MARGIN - 18, size: 8.5, font: small, color: rgb(0.5, 0.55, 0.53) });
  return pdf.save();
}
