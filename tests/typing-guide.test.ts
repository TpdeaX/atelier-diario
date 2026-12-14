import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map<string, string>();
const g = globalThis as unknown as Record<string, unknown>;
if (!g.localStorage) {
  g.localStorage = {
    getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
    setItem: (k: string, v: string) => void mem.set(k, String(v)),
    removeItem: (k: string) => void mem.delete(k),
    clear: () => mem.clear(),
  };
}
if (!g.window) {
  g.window = globalThis;
}

import {
  ESP_LAA_ROWS,
  FINGER_ZONES,
  HOME_ROW_KEYS,
  LARGE_HANDS_TIPS,
  TYPING_COURSE_LESSONS,
  normalizePhysicalKey,
  resolveKeystrokeGuide,
} from '../src/data/TypingGuideData.ts';

let store: typeof import('../src/state/LifeStore.ts');

before(async () => {
  store = await import('../src/state/LifeStore.ts');
});

const EMOJI_RE = /\p{Extended_Pictographic}/u;

describe('TypingGuideData: teclado ESP LAA y resolvedor de pulsaciones', () => {
  it('define las 5 filas ESP LAA con teclas base y relieves tactiles en F y J', () => {
    assert.equal(ESP_LAA_ROWS.length, 5);
    assert.deepEqual([...HOME_ROW_KEYS], ['a', 's', 'd', 'f', 'j', 'k', 'l', 'ñ']);

    const allKeys = ESP_LAA_ROWS.flat();
    const byId = new Map(allKeys.map((k) => [k.id, k]));

    assert.ok(byId.has('´'), 'Debe incluir la tecla muerta de tilde ESP LAA');
    assert.ok(byId.has('ñ'), 'Debe incluir la tecla ñ');
    assert.ok(byId.has('¿'), 'Debe incluir el signo ¿ en fila numerica');
    assert.ok(byId.has('shift-l') && byId.has('shift-r'), 'Debe incluir ambos Shift');
    assert.ok(byId.has('backspace') && byId.has('enter') && byId.has(' '), 'Debe incluir Borrar, Entrar y Espacio');

    assert.equal(byId.get('f')?.hasBump, true);
    assert.equal(byId.get('j')?.hasBump, true);
    assert.equal(byId.get('d')?.hasBump ?? false, false);

    for (const hk of HOME_ROW_KEYS) {
      assert.equal(byId.get(hk)?.isHome, true, `La tecla ${hk} debe marcarse como fila base`);
    }
    assert.equal(Object.keys(FINGER_ZONES).length, 9);
  });

  it('resuelve teclas en reposo y desplazamientos con ruta de ida y regreso', () => {
    const fGuide = resolveKeystrokeGuide('f', 'ten');
    assert.equal(fGuide.primaryKeyId, 'f');
    assert.equal(fGuide.fingerId, 'l-index');
    assert.equal(fGuide.homeKey, 'f');
    assert.equal(fGuide.direction, 'home');
    assert.equal(fGuide.needsShift, null);
    assert.equal(fGuide.deadKey, null);
    assert.ok(fGuide.instruction.length > 0);

    const rGuide = resolveKeystrokeGuide('r', 'ten');
    assert.equal(rGuide.primaryKeyId, 'r');
    assert.equal(rGuide.fingerId, 'l-index');
    assert.equal(rGuide.homeKey, 'f');
    assert.equal(rGuide.direction, 'up');
    assert.ok(rGuide.pathLabel.includes('F') && rGuide.pathLabel.includes('R'));

    const gGuide = resolveKeystrokeGuide('g', 'ten');
    assert.equal(gGuide.primaryKeyId, 'g');
    assert.equal(gGuide.fingerId, 'l-index');
    assert.equal(gGuide.direction, 'in');
    assert.ok(gGuide.pathLabel.includes('→'), `G (mano izq.) debe señalar hacia la derecha: ${gGuide.pathLabel}`);

    const hGuide = resolveKeystrokeGuide('h', 'ten');
    assert.equal(hGuide.primaryKeyId, 'h');
    assert.equal(hGuide.fingerId, 'r-index');
    assert.equal(hGuide.direction, 'in');
    assert.ok(hGuide.pathLabel.includes('←'), `H (mano der.) debe señalar hacia la izquierda: ${hGuide.pathLabel}`);

    for (const ch of ['t', 'y', '5', '6', 'b', 'n', 'r', 'u', 'g', 'h']) {
      const dg = resolveKeystrokeGuide(ch, 'ten');
      assert.equal(EMOJI_RE.test(`${dg.pathLabel} ${dg.instruction}`), false, `Sin pictogramas emoji en "${ch}": ${dg.pathLabel}`);
    }

    const spaceGuide = resolveKeystrokeGuide(' ', 'ten');
    assert.equal(spaceGuide.primaryKeyId, ' ');
    assert.equal(spaceGuide.fingerId, 'thumb');
    assert.equal(spaceGuide.direction, 'space');
  });

  it('indica Shift de mano opuesta para mayusculas', () => {
    const upperA = resolveKeystrokeGuide('A', 'ten');
    assert.equal(upperA.primaryKeyId, 'a');
    assert.equal(upperA.fingerId, 'l-pinky');
    assert.equal(upperA.needsShift, 'right');

    const upperJ = resolveKeystrokeGuide('J', 'ten');
    assert.equal(upperJ.primaryKeyId, 'j');
    assert.equal(upperJ.fingerId, 'r-index');
    assert.equal(upperJ.needsShift, 'left');

    const upperNtilde = resolveKeystrokeGuide('Ñ', 'ten');
    assert.equal(upperNtilde.primaryKeyId, 'ñ');
    assert.equal(upperNtilde.fingerId, 'r-pinky');
    assert.equal(upperNtilde.needsShift, 'left');
  });

  it('guia en 2 pasos las vocales con tilde y dieresis en ESP LAA', () => {
    const aAcute = resolveKeystrokeGuide('á', 'ten');
    assert.equal(aAcute.primaryKeyId, 'a');
    assert.equal(aAcute.fingerId, 'l-pinky');
    assert.equal(aAcute.deadKey, 'acute');
    assert.equal(aAcute.needsShift, null);
    assert.ok(aAcute.pathLabel.includes('´'));

    const upperEAcute = resolveKeystrokeGuide('É', 'ten');
    assert.equal(upperEAcute.primaryKeyId, 'e');
    assert.equal(upperEAcute.fingerId, 'l-middle');
    assert.equal(upperEAcute.deadKey, 'acute');
    assert.equal(upperEAcute.needsShift, 'right');

    const uDia = resolveKeystrokeGuide('ü', 'ten');
    assert.equal(uDia.primaryKeyId, 'u');
    assert.equal(uDia.fingerId, 'r-index');
    assert.equal(uDia.deadKey, 'diaeresis');
  });

  it('maneja simbolos de codigo, regex y caracteres fuera de mapa sin romper', () => {
    for (const ch of ['?', '¿', '¡', '(', ')', ';', ':', '{', '}', '\\', '^', '$', '@', '|', '~', '']) {
      const g = resolveKeystrokeGuide(ch, 'ten');
      assert.equal(typeof g.instruction, 'string');
      assert.ok(g.instruction.length > 0, `Debe devolver instruccion para "${ch}"`);
      assert.equal(EMOJI_RE.test(g.instruction), false);
    }
  });

  it('mantiene guia de dedos activa en modo manos grandes y agrega consejos en teclas extremas', () => {
    const pLarge = resolveKeystrokeGuide('p', 'large-hands');
    assert.equal(pLarge.fingerId, 'r-pinky');
    assert.ok(pLarge.largeHandsTip && pLarge.largeHandsTip.length > 10);

    const aAcuteLarge = resolveKeystrokeGuide('á', 'large-hands');
    assert.equal(aAcuteLarge.fingerId, 'l-pinky');
    assert.ok(aAcuteLarge.largeHandsTip && aAcuteLarge.largeHandsTip.length > 10);

    const fLarge = resolveKeystrokeGuide('f', 'large-hands');
    assert.equal(fLarge.fingerId, 'l-index');
    assert.equal(fLarge.largeHandsTip, null);

    const freeMode = resolveKeystrokeGuide('r', 'free');
    assert.equal(freeMode.primaryKeyId, 'r');
    assert.equal(freeMode.fingerId, null);
    assert.equal(freeMode.largeHandsTip, null);

    assert.equal(LARGE_HANDS_TIPS.length, 3);
    for (const tip of LARGE_HANDS_TIPS) {
      assert.equal(EMOJI_RE.test(`${tip.title} ${tip.detail}`), false);
    }
  });

  it('normaliza teclas fisicas e ignora Dead y modificadores para evitar falsos errores', () => {
    assert.equal(normalizePhysicalKey('A'), 'a');
    assert.equal(normalizePhysicalKey('Ñ'), 'ñ');
    assert.equal(normalizePhysicalKey(' '), ' ');
    assert.equal(normalizePhysicalKey('Backspace'), 'backspace');
    assert.equal(normalizePhysicalKey('Enter'), 'enter');
    assert.equal(normalizePhysicalKey('Dead'), null);
    assert.equal(normalizePhysicalKey('Shift'), null);
    assert.equal(normalizePhysicalKey('Control'), null);
    assert.equal(normalizePhysicalKey('AltGraph'), null);
    assert.equal(normalizePhysicalKey('CapsLock'), null);
  });
});

describe('TypingGuideData: curso progresivo de 10 lecciones', () => {
  it('contiene 10 lecciones validas, sin emojis y con progresion estricta de letras en L1-L9', () => {
    assert.equal(TYPING_COURSE_LESSONS.length, 10);

    TYPING_COURSE_LESSONS.forEach((lesson, idx) => {
      assert.equal(lesson.order, idx + 1);
      assert.equal(lesson.id, `L${idx + 1}`);
      assert.equal(lesson.targetAcc, 92);
      assert.equal(lesson.drills.length, 3);
      assert.ok(lesson.anchorRule.length >= 15);
      assert.equal(
        EMOJI_RE.test(`${lesson.title} ${lesson.subtitle} ${lesson.anchorRule} ${lesson.drills.join(' ')}`),
        false,
        `Leccion ${lesson.id} no debe tener emojis`
      );

      const allowed = new Set(Array.from(lesson.allowedChars));
      for (const drill of lesson.drills) {
        assert.ok(drill.trim().length >= 12, `Bloque muy corto en ${lesson.id}`);
        if (lesson.order <= 9) {
          for (const ch of Array.from(drill)) {
            assert.ok(
              allowed.has(ch),
              `Caracter inesperado "${ch}" en leccion ${lesson.id} ("${drill}")`
            );
          }
        }
      }
    });
  });
});

describe('LifeStore: persistencia de curso y guia de mecanografia', () => {
  it('hidrata valores por defecto y normaliza perfiles antiguos o corruptos', () => {
    const clean = store.normalizeLearningProgress(null);
    assert.deepEqual(clean.typing.completedCourseLessons, []);

    const validCourse = store.normalizeLearningProgress({
      typing: {
        pcExtraMode: 'curso',
        completedCourseLessons: ['L1', 'L2', 'INVALIDA', 'L99'],
      },
    } as never);
    assert.equal(validCourse.typing.pcExtraMode, 'curso');
    assert.deepEqual(validCourse.typing.completedCourseLessons, ['L1', 'L2']);

    const bad = store.normalizeLearningProgress({
      typing: { pcExtraMode: 'invalido' as never },
    } as never);
    assert.equal(bad.typing.pcExtraMode, 'accents');

    const hydrated = store.normalizeProfile({
      modulePrefs: {
        typing: {
          technique: 'desconocida' as never,
          courseLessonIdx: 99,
          courseDrillIdx: -4,
          focusMode: 'false' as never,
        },
      },
    } as never);
    assert.equal(hydrated.modulePrefs.typing.technique, 'ten');
    assert.equal(hydrated.modulePrefs.typing.courseLessonIdx, 9);
    assert.equal(hydrated.modulePrefs.typing.courseDrillIdx, 0);
    assert.equal(hydrated.modulePrefs.typing.focusMode, false);
  });

  it('persiste preferencias de guia y aprueba lecciones del curso solo con >= 92% de precision', () => {
    const ls = store.lifeStore;
    ls.updateModulePrefs('typing', {
      technique: 'large-hands',
      courseLessonIdx: 3,
      courseDrillIdx: 1,
      focusMode: true,
    });
    assert.equal(ls.get().modulePrefs.typing.technique, 'large-hands');
    assert.equal(ls.get().modulePrefs.typing.courseLessonIdx, 3);
    assert.equal(ls.get().modulePrefs.typing.courseDrillIdx, 1);
    assert.equal(ls.get().modulePrefs.typing.focusMode, true);

    assert.equal(ls.recordCourseLessonPass('L1', 90), false);
    assert.equal(ls.get().progress.typing.completedCourseLessons.includes('L1'), false);

    assert.equal(ls.recordCourseLessonPass('L1', 95), true);
    assert.equal(ls.get().progress.typing.completedCourseLessons.includes('L1'), true);

    // Repetir la misma leccion no la duplica
    ls.recordCourseLessonPass('L1', 98);
    const countL1 = ls.get().progress.typing.completedCourseLessons.filter((id) => id === 'L1').length;
    assert.equal(countL1, 1);

    // ID invalido no se registra
    assert.equal(ls.recordCourseLessonPass('L99', 100), false);
  });
});

