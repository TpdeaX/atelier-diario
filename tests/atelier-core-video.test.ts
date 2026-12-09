import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  blockWidthAt,
  createPageHistory,
  hitTestElement,
  isLockedElement,
  isTemplateElement,
  makeBoardToPage,
  moveBoardElement,
  nextRotation,
  pickElement,
  removeTemplateElements,
  resizeBoardElement,
  wrapCanvasLines,
} from '../src/services/BoardGeometry.ts';
import {
  buildAiPrompt,
  checkChoiceAnswer,
  evaluateOpenAnswer,
  generateComprehensionPack,
  parseAiQuestionsJson,
  splitSentences,
} from '../src/services/ComprehensionGenerator.ts';
import { classifyCloudError, CLOUD_OFFLINE_MESSAGE } from '../src/services/CloudSync.ts';
import { extractWikisourceFromHtml } from '../src/services/OnlineApi.ts';
import { mergeRecents } from '../src/services/SharedRecent.ts';
import { clampPage, paginationItems, renderPagination, totalPages } from '../src/ui/Pagination.ts';

const read = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');

const rect = (id: string, x1: number, y1: number, x2: number, y2: number, extra = {}) =>
  ({ id, type: 'rect', x1, y1, x2, y2, color: '#000', width: 3, ...extra }) as never;
const text = (id: string, x: number, y: number, t: string, fontSize = 20, extra = {}) =>
  ({ id, type: 'text', x, y, text: t, color: '#000', fontSize, ...extra }) as never;
const stroke = (id: string, points: [number, number][], extra = {}) =>
  ({ id, type: 'stroke', tool: 'pen', points, color: '#000', width: 3, alpha: 1, ...extra }) as never;

describe('Cuaderno: geometría del tablero (seleccionar, mover, redimensionar, bloquear)', () => {
  it('la plantilla nace bloqueada y no se detecta salvo que se pida (o se desbloquee)', () => {
    const line = stroke('tpl-l-1-0', [[40, 115], [960, 115]]);
    assert.equal(isTemplateElement(line), true);
    assert.equal(isLockedElement(line), true);
    assert.equal(hitTestElement(line, 500, 115, false), false);
    assert.equal(hitTestElement(line, 500, 115, true), true);

    const unlocked = stroke('tpl-l-1-0', [[40, 115], [960, 115]], { isTemplate: true, locked: false });
    assert.equal(isLockedElement(unlocked), false);
    assert.equal(hitTestElement(unlocked, 500, 115, false), true);
  });

  it('pickElement prefiere un apunte libre sobre la plantilla bloqueada que tiene debajo', () => {
    const line = stroke('tpl-l-1-0', [[40, 115], [960, 115]]);
    const note = text('tx-1', 400, 100, 'Idea central', 24);
    assert.equal(pickElement([line, note], 420, 110)?.id, 'tx-1');
    assert.equal(pickElement([line], 500, 115)?.id, 'tpl-l-1-0');
    assert.equal(pickElement([line], 500, 600), null);
  });

  it('moveBoardElement mueve cada tipo sin tocar el original', () => {
    const original = rect('r', 10, 20, 110, 220);
    assert.deepEqual(moveBoardElement(original, 5, -5), rect('r', 15, 15, 115, 215));
    assert.equal((original as { x1: number }).x1, 10);
    const moved = moveBoardElement(text('t', 100, 100, 'Hola'), 10, 20) as { x: number; y: number };
    assert.deepEqual([moved.x, moved.y], [110, 120]);
    const s = moveBoardElement(stroke('s', [[0, 0], [10, 10]]), 3, 4) as { points: number[][] };
    assert.deepEqual(s.points, [[3, 4], [13, 14]]);
    const a = moveBoardElement({ ...(rect('a', 0, 0, 50, 50) as object), type: 'arrow' } as never, 1, 1) as { x2: number };
    assert.equal(a.x2, 51);
  });

  it('resizeBoardElement deja fija la esquina opuesta', () => {
    const se = resizeBoardElement(rect('r', 100, 100, 200, 200), 'se', 300, 400) as { x1: number; y1: number; x2: number; y2: number };
    assert.deepEqual([se.x1, se.y1, se.x2, se.y2], [100, 100, 300, 400]);
    const nw = resizeBoardElement(rect('r', 100, 100, 200, 200), 'nw', 50, 50) as { x1: number; y1: number; x2: number; y2: number };
    assert.deepEqual([nw.x1, nw.y1, nw.x2, nw.y2], [50, 50, 200, 200]);
  });

  it('resizeBoardElement escala el tamaño del texto y los puntos del trazo', () => {
    const base = text('t', 100, 100, 'Hola', 20);
    const grown = resizeBoardElement(base, 'se', 100 + 4 * 20 * 0.56 * 2, 400) as { fontSize: number; x: number; y: number };
    assert.equal(grown.fontSize, 40);
    assert.deepEqual([grown.x, grown.y], [100, 100]);

    const s = resizeBoardElement(stroke('s', [[0, 0], [100, 100]]), 'se', 200, 300) as { points: number[][] };
    assert.deepEqual(s.points, [[0, 0], [200, 300]]);
  });

  it('una línea recta no se deforma en el eje que no tiene tamaño', () => {
    const flat = stroke('l', [[0, 50], [100, 50]]);
    const out = resizeBoardElement(flat, 'se', 200, 90) as { points: number[][] };
    assert.deepEqual(out.points, [[0, 50], [200, 50]]);
  });

  it('removeTemplateElements quita la plantilla y conserva los apuntes', () => {
    const list = [
      stroke('tpl-l-9-0', [[0, 0], [1, 1]]),
      text('tpl-t-9-0', 10, 10, 'CONCEPTO'),
      stroke('st-1', [[5, 5], [9, 9]]),
      text('tx-1', 50, 50, 'Mi nota'),
    ];
    assert.deepEqual(removeTemplateElements(list).map((e) => e.id), ['st-1', 'tx-1']);
  });

  it('Deshacer después de Limpiar restaura el 100% de la página', () => {
    const page = [stroke('st-1', [[1, 1], [2, 2]]), rect('r-1', 0, 0, 9, 9), text('tx-1', 5, 5, 'Nota')];
    const history = createPageHistory();
    history.push('doc:1', page); // snapshot antes de Limpiar
    const cleared: never[] = [];
    const restored = history.undo('doc:1', cleared);
    assert.deepEqual(restored, page);
    assert.equal(history.canRedo('doc:1'), true);
    assert.deepEqual(history.redo('doc:1', restored!), []);
  });

  it('Deshacer sin historial (tras recargar) quita el último apunte y nunca la plantilla bloqueada', () => {
    const history = createPageHistory();
    const page = [stroke('tpl-l-1-0', [[0, 0], [1, 1]]), text('tx-1', 5, 5, 'Nota')];
    assert.deepEqual(history.undo('k', page)?.map((e) => e.id), ['tpl-l-1-0']);
    assert.equal(createPageHistory().undo('k', [stroke('tpl-l-1-0', [[0, 0], [1, 1]])]), null);
  });

  it('wrapCanvasLines parte párrafos largos sin desbordar y respeta los saltos de línea', () => {
    const measure = (s: string) => s.length * 10;
    const lines = wrapCanvasLines('Explica el concepto como si se lo contaras a alguien de doce años', 120, measure);
    assert.ok(lines.length >= 4);
    assert.ok(lines.every((l) => measure(l) <= 120), JSON.stringify(lines));
    assert.deepEqual(wrapCanvasLines('uno\ndos', 500, measure), ['uno', 'dos']);
    const long = wrapCanvasLines('Electroencefalografista', 100, measure);
    assert.ok(long.length >= 3 && long.every((l) => l.length <= 10));
    assert.equal(long.join(''), 'Electroencefalografista');
  });

  it('blockWidthAt respeta la columna de la plantilla y el margen de la hoja', () => {
    const divider = stroke('tpl-l-1-1', [[285, 115], [285, 1090]]);
    assert.equal(blockWidthAt(60, 155, [divider]), 285 - 12 - 60);
    assert.equal(blockWidthAt(310, 155, [divider]), 1000 - 30 - 310);
    assert.equal(blockWidthAt(60, 155, []), 1000 - 30 - 60);
  });

  it('el giro se normaliza y 180° invierte el punto en el PDF exportado', () => {
    assert.equal(nextRotation(undefined, 90), 90);
    assert.equal(nextRotation(270, 180), 90);
    assert.equal(nextRotation(0, -90), 270);
    const upright = makeBoardToPage(600, 800, 0, false).point(0, 0);
    const flipped = makeBoardToPage(600, 800, 180, false).point(0, 0);
    assert.deepEqual(upright, { x: 0, y: 800 });
    assert.deepEqual(flipped, { x: 600, y: 0 });
  });
});

describe('Paginación universal', () => {
  it('muestra las 5 primeras, puntos y la última; ventana al centro; clamp del salto', () => {
    assert.deepEqual(paginationItems(1, 3), [1, 2, 3]);
    assert.deepEqual(paginationItems(1, 20), [1, 2, 3, 4, 5, '…', 20]);
    assert.deepEqual(paginationItems(10, 20), [1, '…', 9, 10, 11, '…', 20]);
    assert.deepEqual(paginationItems(19, 20), [1, '…', 16, 17, 18, 19, 20]);
    assert.equal(clampPage('99', 20), 20);
    assert.equal(clampPage('0', 20), 1);
    assert.equal(clampPage('abc', 20), 1);
    assert.equal(totalPages(0, 10), 1);
    assert.equal(totalPages(45, 10), 5);
  });

  it('renderiza etiqueta, controles « ‹ › » y el campo Ir a página prellenado', () => {
    const html = renderPagination({ id: 't', page: 2, totalItems: 45, pageSize: 10 });
    assert.match(html, /45 registros · Página 2 de 5/);
    for (const mark of ['«', '‹', '›', '»']) assert.ok(html.includes(mark), mark);
    assert.match(html, /Ir a página/);
    assert.match(html, /value="2"/);
    assert.match(html, /aria-current="page"/);
  });
});

describe('Recientes compartidos y errores de nube', () => {
  it('mergeRecents descarta enlaces no web, deduplica por app:id y ordena por fecha', () => {
    const merged = mergeRecents(
      [
        { app: 'atelier', id: 'studio', title: 'Cuaderno', subtitle: '', href: '#studio', updatedAt: 1 },
        { app: 'atelier', id: 'studio', title: 'Cuaderno', subtitle: '', href: '#studio', updatedAt: 5 },
        { app: 'atelier', id: 'evil', title: 'X', subtitle: '', href: 'javascript:alert(1)', updatedAt: 9 },
        { app: 'otra', id: 'y', title: 'Y', subtitle: '', href: '/y', updatedAt: 9 },
      ],
      [{ app: 'arena', id: 'a', title: 'Arena', subtitle: '', href: 'https://example.org/arena', updatedAt: 3 }]
    );
    assert.deepEqual(merged.map((m) => `${m.app}:${m.id}:${m.updatedAt}`), ['atelier:studio:5', 'arena:a:3']);
  });

  it('classifyCloudError nunca muestra el error crudo', () => {
    assert.equal(classifyCloudError(new TypeError('Failed to fetch')), CLOUD_OFFLINE_MESSAGE);
    assert.equal(classifyCloudError({ message: 'timeout' }), CLOUD_OFFLINE_MESSAGE);
    assert.match(classifyCloudError({ message: 'Invalid API key' }), /llave pública/);
    assert.match(classifyCloudError({ message: 'relation "atelier_documents" does not exist' }), /SQL/);
    assert.ok(!classifyCloudError(new TypeError('Failed to fetch')).includes('TypeError'));
  });
});

const BECQUER = `Gustavo Adolfo Bécquer nació en Sevilla en 1836 y murió en Madrid en 1870. Fue poeta y narrador del posromanticismo español, y su obra principal son las Rimas. Sus Leyendas, publicadas en la prensa de Madrid, combinan lo fantástico con la tradición popular.

Las Rimas fueron publicadas después de su muerte por sus amigos más cercanos. El poeta había perdido el manuscrito original durante la revolución de 1868 y debió reconstruirlo de memoria. Esa versión se conoce como el Libro de los gorriones, y hoy se conserva en la Biblioteca Nacional de España.

La poesía de Bécquer destaca por su brevedad y su tono íntimo. En lugar de la retórica grandilocuente del romanticismo anterior, busca una emoción sencilla y directa. Muchos críticos consideran que su influencia llegó hasta los poetas de la generación del 27, como Luis Cernuda.

Sus textos en prosa aparecieron primero en periódicos madrileños de la época. Con el tiempo, esas leyendas se reunieron en volúmenes y alcanzaron un público mucho más amplio en toda España.`;

describe('Generador local de comprensión (sin API key)', () => {
  it('separa oraciones informativas y descarta fragmentos cortos', () => {
    const sentences = splitSentences('Hola. Sí. ' + BECQUER);
    assert.ok(sentences.length >= 8);
    assert.ok(sentences.every((s) => s.text.split(/\s+/).length >= 7));
  });

  it('semillas distintas dan preguntas distintas, y la misma semilla es reproducible', () => {
    const a = generateComprehensionPack(BECQUER, 1, 4);
    const b = generateComprehensionPack(BECQUER, 2, 4);
    assert.equal(a.length, 4);
    assert.notDeepEqual(a.map((q) => q.id), b.map((q) => q.id));
    assert.deepEqual(generateComprehensionPack(BECQUER, 1, 4).map((q) => q.id), a.map((q) => q.id));
  });

  it('"Generar más" no repite las preguntas ya hechas hasta agotar el texto', () => {
    const seen = new Set<string>();
    let rounds = 0;
    for (let round = 1; round <= 60; round++) {
      const pack = generateComprehensionPack(BECQUER, round, 4, seen);
      if (pack.length === 0) break;
      rounds += 1;
      for (const q of pack) {
        assert.ok(!seen.has(q.id), `repetida: ${q.id}`);
        seen.add(q.id);
      }
    }
    assert.ok(rounds >= 3, `solo ${rounds} tandas`);
    assert.deepEqual(generateComprehensionPack(BECQUER, 99, 4, seen), []);
  });

  it('cada tipo es consistente y se puede corregir', () => {
    const all = Array.from({ length: 12 }, (_, i) => generateComprehensionPack(BECQUER, i + 1, 4)).flat();
    const kinds = new Set(all.map((q) => q.kind));
    for (const k of ['cloze', 'tf', 'open_check', 'order'] as const) assert.ok(kinds.has(k), `falta ${k}`);
    for (const q of all) {
      assert.ok(q.prompt.length > 10);
      if (q.kind === 'cloze') {
        assert.equal(q.options.length, 4);
        assert.match(q.prompt, /______/);
        assert.equal(new Set(q.options).size, 4);
        assert.ok(q.answer[0] >= 0 && q.answer[0] < 4);
        assert.equal(checkChoiceAnswer(q, [q.answer[0]]), true);
        assert.equal(checkChoiceAnswer(q, [(q.answer[0] + 1) % 4]), false);
      } else if (q.kind === 'tf') {
        assert.deepEqual(q.options, ['Verdadero', 'Falso']);
        assert.ok(q.answer[0] === 0 || q.answer[0] === 1);
      } else if (q.kind === 'order') {
        assert.equal(q.options.length, 3);
        assert.deepEqual([...q.answer].sort(), [0, 1, 2]);
        assert.notDeepEqual(q.answer, [0, 1, 2], 'el orden ya venía resuelto');
        assert.equal(checkChoiceAnswer(q, q.answer), true);
      } else {
        assert.ok(q.keywords.length >= 3);
      }
    }
  });

  it('un texto demasiado corto no inventa preguntas', () => {
    assert.deepEqual(generateComprehensionPack('Una frase corta. Otra más.', 1, 4), []);
  });

  it('evaluateOpenAnswer cuenta conceptos clave reales, con o sin tildes', () => {
    const keys = ['manuscrito', 'revolución', 'memoria'];
    assert.deepEqual(evaluateOpenAnswer('Perdió el manuscrito durante la REVOLUCION y lo rehizo de memoria', keys).score, 100);
    const partial = evaluateOpenAnswer('Habla del manuscrito', keys);
    assert.equal(partial.score, 33);
    assert.deepEqual(partial.missing, ['revolución', 'memoria']);
    assert.equal(evaluateOpenAnswer('no lo sé', keys).score, 0);
    assert.equal(evaluateOpenAnswer('algo', []).score, 0);
  });

  it('acepta preguntas de una IA externa en JSON y descarta lo inválido', () => {
    const raw = `Aquí tienes:
    \`\`\`json
    [
      {"type":"tf","question":"Bécquer nació en Sevilla.","answer":true,"explanation":"Nació en 1836."},
      {"type":"cloze","question":"Las ______ son su obra principal.","options":["Rimas","Odas","Églogas"],"answer":0},
      {"type":"open","question":"¿Qué perdió el poeta?","keywords":["manuscrito","revolución"]},
      {"type":"cloze","question":"Rota","options":["a"],"answer":5},
      {"type":"tf","question":"","answer":false},
      {"type":"otra","question":"x"}
    ]
    \`\`\``;
    const out = parseAiQuestionsJson(raw);
    assert.deepEqual(out.map((q) => q.kind), ['tf', 'cloze', 'open_check']);
    assert.deepEqual(parseAiQuestionsJson('{"questions":[{"type":"tf","question":"Cierto","answer":false}]}').map((q) => q.answer), [[1]]);
    assert.deepEqual(parseAiQuestionsJson('no es json'), []);
    assert.deepEqual(parseAiQuestionsJson('[{"type":'), []);
    assert.match(buildAiPrompt('Texto de prueba', 5), /5 preguntas[\s\S]*TEXTO:\nTexto de prueba/);
  });
});

describe('Wikisource: extracción limpia de poemas e índices', () => {
  // Estructura real de es.wikisource.org (Rimas de Bécquer): <span> de verso con <br> dentro.
  const RIMAS_REAL = `<div class="mw-parser-output"><style>.mw-parser-output .ws-poema{display:table}</style>
<h3 id="XXI" class="ws-h3"><div class="ws-div ws-h3-medio">
XXI</div></h3>
<div class="ws-poema ws-poema-hi"><div class="ws-poema-estrofa" role="paragraph"><span class="ws-poema-line"><span class="ws-poema-indent" style="width:1em">&#8195;</span>¿Qué es poesía? dices mientras clavas<span class="ws-poema-break"><br /></span></span><span class="ws-poema-line">En mi pupila tu pupila azul;<span class="ws-poema-break"><br /></span></span><span class="ws-poema-line">¿Qué es poesía? ¿Y tú me lo preguntas?<span class="ws-poema-break"><br /></span></span><span class="ws-poema-line"><span class="ws-poema-indent" style="width:2em">&#8195;&#8195;</span>Poesía... eres tú.<span class="ws-poema-break"><br /></span></span></div></div>
<p>&#32;
</p>
</div><!-- NewPP limit report -->`;

  it('Rimas (estructura real): conserva los versos en líneas separadas y no pega palabras', () => {
    const { paragraphs } = extractWikisourceFromHtml(RIMAS_REAL, 'Rimas (Bécquer, 1885)/Rima XXI');
    assert.deepEqual(paragraphs, [
      '¿Qué es poesía? dices mientras clavas\nEn mi pupila tu pupila azul;\n¿Qué es poesía? ¿Y tú me lo preguntas?\nPoesía... eres tú.',
    ]);
    assert.ok(!/clavasEn|azul;¿|preguntas\?Poesía/.test(paragraphs.join('\n')));
  });

  it('versos en <span> contiguos sin <br> ni espacio nunca producen "ojosLa"', () => {
    const html = `<div class="poem"><p><span>Con los ojos</span><span>La luz que quedó,</span><span>Como el sol</span><br />
<span>y otra vez</span></p></div>`;
    const { paragraphs } = extractWikisourceFromHtml(html, 'x');
    assert.deepEqual(paragraphs, ['Con los ojos\nLa luz que quedó,\nComo el sol\ny otra vez']);
    assert.ok(!paragraphs.join(' ').includes('ojosLa'));
  });

  it('separa estrofas en párrafos distintos', () => {
    const html = `<div class="ws-poema"><div class="ws-poema-estrofa"><span class="ws-poema-line">Uno de dos<br /></span><span class="ws-poema-line">Dos de dos<br /></span></div><div class="ws-poema-estrofa"><span class="ws-poema-line">Tres de cuatro<br /></span></div></div>`;
    assert.deepEqual(extractWikisourceFromHtml(html, 'x').paragraphs, ['Uno de dos\nDos de dos', 'Tres de cuatro']);
  });

  it('Don Quijote: filtra índices de capítulos, ediciones y todo lo que sigue a "Véase también"', () => {
    const html = `<div class="mw-parser-output">
<p>Don Quijote de la Mancha es una novela escrita por Miguel de Cervantes Saavedra y publicada en dos partes.</p>
<dl><dd><a href="/wiki/Don_Quijote_de_la_Mancha/Primera_parte" title="Don Quijote de la Mancha/Primera parte">Primera parte</a></dd>
<dd><a href="/wiki/Don_Quijote_de_la_Mancha/Segunda_parte" title="Don Quijote de la Mancha/Segunda parte">Segunda parte</a></dd></dl>
<dl><dd><a href="/wiki/Edici%C3%B3n_de_Clemenc%C3%ADn" title="Edición de Clemencín">Edición de Clemencín (1833)</a></dd></dl>
<p>En un lugar de la Mancha, de cuyo nombre no quiero acordarme, no ha mucho tiempo que vivía un hidalgo de los de lanza en astillero.</p>
<h2><span class="mw-headline">Véase también</span></h2>
<p>Otras obras de Cervantes publicadas en este mismo portal del proyecto Wikisource en español.</p>
<dl><dd><a href="/wiki/Otra" title="Otra">Otra obra</a></dd></dl>
</div>`;
    const { paragraphs, bodyLinks } = extractWikisourceFromHtml(html, 'Don Quijote de la Mancha');
    assert.equal(paragraphs.length, 2, JSON.stringify(paragraphs));
    assert.match(paragraphs[0], /^Don Quijote de la Mancha es una novela/);
    assert.match(paragraphs[1], /^En un lugar de la Mancha/);
    assert.ok(!paragraphs.some((p) => /Edición|Otras obras|Primera parte/.test(p)));
    assert.ok(bodyLinks.includes('Don Quijote de la Mancha/Primera parte'));
  });

  it('elimina cabeceras y notas sin llevarse el contenido anidado', () => {
    const html = `<div id="headertemplate"><div class="inner"><p>Navegación del proyecto Wikisource</p></div></div>
<p>Texto real del capítulo que sí debe aparecer completo en la lectura.</p>
<span class="mw-editsection"><span class="mw-editsection-bracket">[</span><a href="#">editar</a><span>]</span></span>`;
    const { paragraphs } = extractWikisourceFromHtml(html, 'x');
    assert.deepEqual(paragraphs, ['Texto real del capítulo que sí debe aparecer completo en la lectura.']);
  });
});

describe('Core: CSS, diálogos y carga sin bloqueo', () => {
  it('main.ts importa upgrades-core.css y define lo que usan los componentes nuevos', () => {
    assert.match(read('src/main.ts'), /import '\.\/styles\/upgrades-core\.css';/);
    const css = read('src/styles/upgrades-core.css');
    for (const sel of [
      '.al-pagination',
      '.al-page-btn',
      '.al-tour-hole',
      '.al-tour-card',
      '.al-ask-dialog',
      '.al-ask-body',
      '.al-toast',
      '.al-fixed-modal',
      '.al-modal-foot',
      '.al-sel-bar',
      '.al-board-loading',
      '.al-word-pop',
      '.al-quiz-item',
    ]) {
      assert.ok(css.includes(sel), `falta ${sel} en upgrades-core.css`);
    }
    assert.match(css, /prefers-reduced-motion/);
    assert.ok(!/animation:\s*none/.test(css), 'reduced-motion no puede apagar la animación por completo');
  });

  it('Cuaderno confirma acciones destructivas y no espera a la nube para pintar', () => {
    const studio = read('src/views/StudioView.ts');
    assert.ok(!/window\.(prompt|confirm)\(|[^.\w]confirm\(/.test(studio), 'usa askDialog, no prompt/confirm nativos');
    assert.match(studio, /askDialog\(/);
    const renderBody = studio.slice(studio.indexOf('public async render('), studio.indexOf('private saveStudioPrefs'));
    assert.ok(renderBody.length > 200);
    assert.ok(!/await[^;]*(?:pullAllNotebooks|pullRemote)/.test(renderBody), 'render() no debe esperar la nube');
    assert.match(renderBody, /void this\.pullRemote\(container\)/);
    assert.match(studio, /renderPdfPageToCanvas\([^)]*pageRotations/);
  });

  it('Lector pide confirmación antes de pasar a Cuaderno y usa popover de palabra', () => {
    const reader = read('src/views/ReaderView.ts');
    assert.match(reader, /Abrir en Cuaderno\/PDF/);
    assert.match(reader, /Guardar en segundo plano y seguir aquí/);
    assert.match(reader, /setAttribute\('popover', 'auto'\)/);
    assert.match(reader, /dle\.rae\.es/);
    assert.match(reader, /Generar más preguntas/);
  });
});
