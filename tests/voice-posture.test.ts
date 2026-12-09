import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { detectPitchYin, pushMedian } from '../src/audio/pitchYin.ts';
import {
  baselineFromSamples,
  createPostureState,
  evaluatePostureSample,
  POSTURE_TOLERANCE,
  type PostureState,
  type PostureTolerance,
} from '../src/services/postureCalibrator.ts';
import { renderPosturePoseSvg, POSTURE_PRO_ROUTINES } from '../src/data/PostureProBank.ts';

const SR = 44100;

/** Voz grave sintética: fundamental débil + segundo armónico fuerte (el caso que confunde a la autocorrelación). */
function voice(freq: number, n = 4096): Float32Array {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    out[i] = 0.35 * Math.sin(2 * Math.PI * freq * t) + 0.6 * Math.sin(2 * Math.PI * 2 * freq * t) + 0.15 * Math.sin(2 * Math.PI * 3 * freq * t);
  }
  return out;
}

describe('detectPitchYin: registro grave', () => {
  for (const freq of [82.41, 98, 110, 146.83, 164.81]) {
    it(`detecta ${freq} Hz sin saltar a la octava superior`, () => {
      const hit = detectPitchYin(voice(freq), SR);
      assert.ok(hit, 'debe detectar algo');
      assert.ok(Math.abs(hit.freq - freq) <= 2, `esperado ~${freq}, obtuvo ${hit.freq.toFixed(2)}`);
      assert.ok(hit.clarity > 0.8);
    });
  }

  it('devuelve null con silencio', () => {
    assert.equal(detectPitchYin(new Float32Array(4096), SR), null);
  });

  it('pushMedian ignora un salto de octava aislado', () => {
    const win: number[] = [];
    [43, 43.1, 43, 55, 43.05].forEach((m) => pushMedian(win, m));
    assert.ok(Math.abs(pushMedian([...win], 43) - 43) < 0.2);
  });
});

function frames(state: PostureState, mode: PostureTolerance, seq: { y: number; s: number }[], t0: number, stepMs = 450) {
  let st = state;
  let status = st.status;
  let reason = 'ok';
  seq.forEach((f, i) => {
    const r = evaluatePostureSample(st, { yNorm: 0.4 + f.y, sizeNorm: 0.3 * f.s }, mode, t0 + i * stepMs);
    st = r.state;
    status = r.status;
    reason = r.reason;
  });
  return { state: st, status, reason };
}

describe('evaluatePostureSample: filtro EMA ~2.5 s', () => {
  const base = { yNorm: 0.4, sizeNorm: 0.3 };
  const good = { y: 0, s: 1 };

  it('baselineFromSamples usa la mediana y exige al menos 3 muestras', () => {
    assert.equal(baselineFromSamples([base, base]), null);
    const b = baselineFromSamples([
      { yNorm: 0.4, sizeNorm: 0.3 },
      { yNorm: 0.41, sizeNorm: 0.3 },
      { yNorm: 0.9, sizeNorm: 0.3 }, // valor atípico
    ]);
    assert.ok(b && Math.abs(b.yNorm - 0.41) < 1e-9);
  });

  it('un solo fotograma fuera de umbral no dispara alerta', () => {
    for (const mode of Object.keys(POSTURE_TOLERANCE) as PostureTolerance[]) {
      const lead = frames(createPostureState(base), mode, Array(6).fill(good), 0);
      const spike = frames(lead.state, mode, [{ y: 0.4, s: 2 }], 3000);
      assert.notEqual(spike.status, 'bad', mode);
      const after = frames(spike.state, mode, Array(10).fill(good), 3450);
      assert.equal(after.status, 'good', mode);
    }
  });

  it('pequeños movimientos no avisan (modo laptop inclinada / alto)', () => {
    const wobble = Array.from({ length: 40 }, (_, i) => ({ y: i % 2 ? 0.03 : -0.02, s: i % 2 ? 1.05 : 0.97 }));
    const r = frames(createPostureState(base), 'inclined_tall', wobble, 0);
    assert.equal(r.status, 'good');
  });

  it('una caída sostenida se vuelve alerta tras ~2.5 s, no antes', () => {
    const slouch = { y: 0.2, s: 1 };
    let st = createPostureState(base);
    let alertAt = -1;
    for (let i = 0; i < 30; i++) {
      const r = evaluatePostureSample(st, { yNorm: 0.4 + slouch.y, sizeNorm: 0.3 }, 'inclined_tall', i * 450);
      st = r.state;
      if (r.status === 'bad' && alertAt < 0) alertAt = i * 450;
    }
    assert.ok(alertAt >= 2000, `alerta demasiado pronto: ${alertAt} ms`);
    assert.ok(alertAt <= 5000, `alerta demasiado tarde: ${alertAt} ms`);
  });

  it('acercarse a la pantalla se reporta como "close" y volver a la base apaga el aviso', () => {
    const near = Array(24).fill({ y: 0, s: 1.6 });
    const r = frames(createPostureState(base), 'normal', near, 0);
    assert.equal(r.status, 'bad');
    assert.equal(r.reason, 'close');
    const back = frames(r.state, 'normal', Array(30).fill(good), 24 * 450);
    assert.equal(back.status, 'good');
  });
});

describe('PostureProBank: palming con su propio dibujo', () => {
  it('el paso de palming ya no reutiliza la animación de chin tuck', () => {
    const palmingStep = POSTURE_PRO_ROUTINES.flatMap((r) => r.steps).find((s) => /palming/i.test(s.title));
    assert.ok(palmingStep);
    assert.equal(palmingStep.anim, 'palming');
    assert.notEqual(renderPosturePoseSvg('palming'), renderPosturePoseSvg('chin_tuck'));
  });
});
