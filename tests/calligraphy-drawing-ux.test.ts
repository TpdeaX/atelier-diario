import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { computeLivePrecisionPct, computeVelocityWidth, pauteBand } from '../src/services/StrokeDynamics.ts';

describe('StrokeDynamics: ancho por velocidad', () => {
  it('el trazo lento es mas grueso que el rapido y respeta tope y minimo', () => {
    const slow = computeVelocityWidth(5, 0.05);
    const fast = computeVelocityWidth(5, 2);
    assert.ok(slow > fast, `${slow} > ${fast}`);
    assert.ok(slow <= 5 * 1.4 + 1e-9);
    assert.equal(computeVelocityWidth(5, 50), 1.8);
    assert.equal(computeVelocityWidth(1, 0), 1.8);
  });
});

describe('StrokeDynamics: precision en vivo', () => {
  it('es null sin trazos y cuenta solo los puntos dentro de la pauta', () => {
    const band = pauteBand('basico');
    assert.equal(computeLivePrecisionPct([], band), null);
    const dentro = { y: 150 };
    const fuera = { y: 10 };
    assert.equal(computeLivePrecisionPct([[dentro, dentro, dentro, fuera]], band), 75);
    assert.equal(computeLivePrecisionPct([[dentro], [fuera]], band), 50);
    assert.equal(computeLivePrecisionPct([[dentro, dentro]], band), 100);
  });

  it('la dificultad avanzada estrecha la pauta', () => {
    const b = pauteBand('basico');
    const a = pauteBand('avanzado');
    assert.ok(a.minY > b.minY && a.maxY < b.maxY);
    const borde = { y: 70 }; // dentro en basico, fuera en avanzado
    assert.equal(computeLivePrecisionPct([[borde]], b), 100);
    assert.equal(computeLivePrecisionPct([[borde]], a), 0);
  });
});

describe('CalligraphyPdf: hoja imprimible', () => {
  it('genera un PDF A4 de una pagina y descarta caracteres que la fuente estandar no codifica', async () => {
    const { buildCalligraphyPracticePdf, toPdfSafe } = await import('../src/services/CalligraphyPdf.ts');
    assert.equal(toPdfSafe('¿Qué? → ñandú · S/ 125'), '¿Qué?  ñandú · S/ 125'.replace('  ', ' '));
    const bytes = await buildCalligraphyPracticePdf({ title: 'Cursiva · 3', sample: 'serenidad  →  paz', italic: true, showSlant: true });
    assert.equal(new TextDecoder().decode(bytes.slice(0, 5)), '%PDF-');
    assert.ok(bytes.length > 1500);
    const { PDFDocument } = await import('pdf-lib');
    const doc = await PDFDocument.load(bytes);
    assert.equal(doc.getPageCount(), 1);
  });
});
