import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildPointerChunks,
  computeSpeedMetrics,
  FLASH_PHRASES,
  LOCI_STATIONS,
  MEMORY_DECKS,
  PERIPHERAL_ROUNDS,
  SPEED_PASSAGES,
} from '../src/data/SpeedReadingBank.ts';

test('SpeedReadingBank: pasajes, ejercicios oculares y palacio Loci sin emojis', () => {
  const emojiRe = /\p{Extended_Pictographic}/u;
  assert.ok(SPEED_PASSAGES.length >= 4);
  assert.ok(PERIPHERAL_ROUNDS.length >= 5);
  assert.ok(FLASH_PHRASES.length >= 8);
  assert.equal(LOCI_STATIONS.length, 6);
  assert.ok(MEMORY_DECKS.length >= 3);

  for (const p of SPEED_PASSAGES) {
    assert.equal(p.questions.length, 3);
    assert.equal(emojiRe.test(`${p.title} ${p.paragraphs.join(' ')}`), false);
  }
  for (const d of MEMORY_DECKS) {
    assert.equal(d.items.length, 6);
    assert.equal(emojiRe.test(`${d.title} ${d.items.map((x) => x.concept + x.visualCue).join(' ')}`), false);
  }
});

test('SpeedReadingBank: buildPointerChunks y computeSpeedMetrics calculan PPM efectivos reales', () => {
  const chunks = buildPointerChunks('uno dos tres cuatro cinco seis siete', 3);
  assert.deepEqual(chunks, ['uno dos tres', 'cuatro cinco seis', 'siete']);

  const m = computeSpeedMetrics(200, 30, 2, 3);
  assert.equal(m.rawWpm, 400);
  assert.equal(m.comprehensionPct, 67);
  assert.equal(m.effectiveWpm, 268);
});
