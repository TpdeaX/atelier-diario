export interface PianoKeyDef {
  midi: number;
  noteEs: string;
  shortEs: string;
  sharp: boolean;
  keyCode: string;
  keyLabel: string;
  whiteIndex: number; // 0..14 for white keys, or preceding white key index for sharps
}

export interface SingingDrill {
  id: string;
  level: 1 | 2 | 3;
  title: string;
  notes: number[];
  tip: string;
  kind?: 'melody' | 'breath' | 'range' | 'vibrato';
}

export interface SongNote {
  midi: number;
  beats: number;
  lyric: string;
}

export interface SongChord {
  startBeat: number;
  midis: number[];
  label?: string;
}

export interface GuidedSong {
  id: string;
  title: string;
  bpm: number;
  description: string;
  notes: SongNote[];
  chords?: SongChord[];
}

export interface WarmupStep {
  id: string;
  title: string;
  durationSec: number;
  instruction: string;
  guideNotes: number[];
  cue: string;
}

export interface VowelDrill {
  vowel: 'A' | 'E' | 'I' | 'O' | 'U';
  title: string;
  targetMidi: number;
  cue: string;
}

export interface IntervalDef {
  id: string;
  semitones: number;
  label: string;
  example: string;
  explanation: string;
}

const RAW_PIANO_KEYS: Omit<PianoKeyDef, 'whiteIndex'>[] = [
  { midi: 48, noteEs: 'Do3', shortEs: 'Do', sharp: false, keyCode: 'KeyZ', keyLabel: 'Z' },
  { midi: 49, noteEs: 'Do#3', shortEs: 'Do#', sharp: true, keyCode: 'KeyS', keyLabel: 'S' },
  { midi: 50, noteEs: 'Re3', shortEs: 'Re', sharp: false, keyCode: 'KeyX', keyLabel: 'X' },
  { midi: 51, noteEs: 'Re#3', shortEs: 'Re#', sharp: true, keyCode: 'KeyD', keyLabel: 'D' },
  { midi: 52, noteEs: 'Mi3', shortEs: 'Mi', sharp: false, keyCode: 'KeyC', keyLabel: 'C' },
  { midi: 53, noteEs: 'Fa3', shortEs: 'Fa', sharp: false, keyCode: 'KeyV', keyLabel: 'V' },
  { midi: 54, noteEs: 'Fa#3', shortEs: 'Fa#', sharp: true, keyCode: 'KeyG', keyLabel: 'G' },
  { midi: 55, noteEs: 'Sol3', shortEs: 'Sol', sharp: false, keyCode: 'KeyB', keyLabel: 'B' },
  { midi: 56, noteEs: 'Sol#3', shortEs: 'Sol#', sharp: true, keyCode: 'KeyH', keyLabel: 'H' },
  { midi: 57, noteEs: 'La3', shortEs: 'La', sharp: false, keyCode: 'KeyN', keyLabel: 'N' },
  { midi: 58, noteEs: 'La#3', shortEs: 'La#', sharp: true, keyCode: 'KeyJ', keyLabel: 'J' },
  { midi: 59, noteEs: 'Si3', shortEs: 'Si', sharp: false, keyCode: 'KeyM', keyLabel: 'M' },
  { midi: 60, noteEs: 'Do4', shortEs: 'Do', sharp: false, keyCode: 'KeyQ', keyLabel: 'Q' },
  { midi: 61, noteEs: 'Do#4', shortEs: 'Do#', sharp: true, keyCode: 'Digit2', keyLabel: '2' },
  { midi: 62, noteEs: 'Re4', shortEs: 'Re', sharp: false, keyCode: 'KeyW', keyLabel: 'W' },
  { midi: 63, noteEs: 'Re#4', shortEs: 'Re#', sharp: true, keyCode: 'Digit3', keyLabel: '3' },
  { midi: 64, noteEs: 'Mi4', shortEs: 'Mi', sharp: false, keyCode: 'KeyE', keyLabel: 'E' },
  { midi: 65, noteEs: 'Fa4', shortEs: 'Fa', sharp: false, keyCode: 'KeyR', keyLabel: 'R' },
  { midi: 66, noteEs: 'Fa#4', shortEs: 'Fa#', sharp: true, keyCode: 'Digit5', keyLabel: '5' },
  { midi: 67, noteEs: 'Sol4', shortEs: 'Sol', sharp: false, keyCode: 'KeyT', keyLabel: 'T' },
  { midi: 68, noteEs: 'Sol#4', shortEs: 'Sol#', sharp: true, keyCode: 'Digit6', keyLabel: '6' },
  { midi: 69, noteEs: 'La4', shortEs: 'La', sharp: false, keyCode: 'KeyY', keyLabel: 'Y' },
  { midi: 70, noteEs: 'La#4', shortEs: 'La#', sharp: true, keyCode: 'Digit7', keyLabel: '7' },
  { midi: 71, noteEs: 'Si4', shortEs: 'Si', sharp: false, keyCode: 'KeyU', keyLabel: 'U' },
  { midi: 72, noteEs: 'Do5', shortEs: 'Do', sharp: false, keyCode: 'KeyI', keyLabel: 'I' },
];

let wIdx = -1;
export const PIANO_KEYS_2OCT: PianoKeyDef[] = RAW_PIANO_KEYS.map((k) => {
  if (!k.sharp) wIdx += 1;
  return { ...k, whiteIndex: wIdx };
});

export const PIANO_KEY_BY_CODE: Record<string, PianoKeyDef> = Object.fromEntries(
  PIANO_KEYS_2OCT.map((k) => [k.keyCode, k])
);

const NOTE_NAMES_ES = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'];

export function midiToNoteEs(midi: number): string {
  const m = Math.round(midi);
  const name = NOTE_NAMES_ES[((m % 12) + 12) % 12];
  const oct = Math.floor(m / 12) - 1;
  return `${name}${oct}`;
}

export function suggestTransposeFromRange(
  lowMidi: number | null,
  highMidi: number | null
): -12 | 0 | 12 {
  if (lowMidi === null && highMidi === null) return 0;
  const center =
    lowMidi !== null && highMidi !== null
      ? (lowMidi + highMidi) / 2
      : lowMidi !== null
        ? lowMidi + 7
        : (highMidi as number) - 7;
  // Melodies sit mainly between Do4 (60) and La4 (69), center ~64
  if (center < 57) return -12;
  if (center > 71) return 12;
  return 0;
}

export const WARMUP_CHAIN_STEPS: WarmupStep[] = [
  {
    id: 'wu-breath',
    title: '1. Respiración diafragmática 4-4-6',
    durationSec: 60,
    instruction:
      'Inhala 4 s expandiendo costillas y abdomen, sostén 4 s sin subir hombros y exhala parejo 6 s con «sss».',
    guideNotes: [48, 55, 60],
    cue: 'Afloja cuello y mandíbula; el aire sale constante.',
  },
  {
    id: 'wu-hum',
    title: '2. Zumbido suave «Mmmm»',
    durationSec: 60,
    instruction:
      'Labios cerrados sin apretar muelas. Canta «Mmmm» sobre las notas guía sintiendo cosquilleo en nariz y pómulos.',
    guideNotes: [60, 62, 64, 62, 60],
    cue: 'Volumen bajo y parejo: despierta la resonancia frontal.',
  },
  {
    id: 'wu-liptrill',
    title: '3. Trino de labios «Brrr»',
    durationSec: 60,
    instruction:
      'Deja los labios vibrar con «Brrr» en arpegio suave. Si se traba, apoya dos dedos en las mejillas.',
    guideNotes: [60, 64, 67, 64, 60],
    cue: 'Conecta el apoyo del aire sin empujar la garganta.',
  },
  {
    id: 'wu-siren',
    title: '4. Sirena suave de registro',
    durationSec: 60,
    instruction:
      'Desliza con «Uuuu» desde grave hacia agudo y regresa sin cortes bruscos, aligerando el peso al subir.',
    guideNotes: [60, 65, 69, 72, 67, 60],
    cue: 'Piensa en un arco liviano, nunca en gritar el agudo.',
  },
  {
    id: 'wu-scale5',
    title: '5. Escala de 5 notas (Do-Re-Mi-Fa-Sol)',
    durationSec: 60,
    instruction:
      'Canta «Ma-Me-Mi-Mo-Mu» subiendo y bajando por las 5 notas. Mantén la aguja estable en cada grado.',
    guideNotes: [60, 62, 64, 65, 67, 65, 64, 62, 60],
    cue: 'Voz lista para pasar al Karaoke o repertorio.',
  },
];

export const VOWEL_DRILLS: VowelDrill[] = [
  {
    vowel: 'A',
    title: 'Vocal A (apertura vertical)',
    targetMidi: 64,
    cue: 'Deja caer la mandíbula relajada; sostén «Aaaa» redonda y sin aplanar el sonido.',
  },
  {
    vowel: 'E',
    title: 'Vocal E (claridad frontal)',
    targetMidi: 65,
    cue: 'Lengua suave tocando dientes inferiores; evita tensar comisuras hacia atrás.',
  },
  {
    vowel: 'I',
    title: 'Vocal I (enfoque brillante)',
    targetMidi: 67,
    cue: 'Mantén espacio interno en el paladar para que «Iiii» resuene sin sonar nasal.',
  },
  {
    vowel: 'O',
    title: 'Vocal O (redondez cálida)',
    targetMidi: 62,
    cue: 'Labios ligeramente redondeados y garganta abierta como en un bostezo suave.',
  },
  {
    vowel: 'U',
    title: 'Vocal U (apoyo y cobertura)',
    targetMidi: 60,
    cue: 'Ideal para estabilizar el flujo de aire; mantén «Uuuu» liviana hacia adelante.',
  },
];

export const SINGING_DRILLS: SingingDrill[] = [
  {
    id: 'breath446',
    level: 1,
    kind: 'breath',
    title: 'Respiración diafragmática 4-4-6',
    notes: [60, 64, 67],
    tip: 'Inhala 4 s expandiendo el abdomen, sostén 4 s sin tensar hombros y exhala suave 6 s con «sss».',
  },
  {
    id: 'rangeFind',
    level: 1,
    kind: 'range',
    title: 'Descubrir tu rango vocal cómodo',
    notes: [55, 60, 67],
    tip: 'Canta tu nota más grave y tu nota más aguda sin forzar para adaptar el transporte de canciones.',
  },
  {
    id: 'holdA4',
    level: 1,
    title: 'Nota sostenida (La4 · 440 Hz)',
    notes: [69, 69, 69],
    tip: 'Sostén «Aaaa» o «Mmmm» manteniendo la aguja en el centro (±15 cents).',
  },
  {
    id: 'humSol',
    level: 1,
    title: 'Zumbido suave en Sol4',
    notes: [67, 67, 67],
    tip: 'Canta «Mmmm» con los labios cerrados y siente la vibración en la máscara facial.',
  },
  {
    id: 'major5',
    level: 1,
    title: 'Escala 5 notas (Do-Re-Mi-Fa-Sol)',
    notes: [60, 62, 64, 65, 67, 65, 64, 62, 60],
    tip: 'Respira desde el abdomen sin subir los hombros y mantén la garganta relajada.',
  },
  {
    id: 'descending',
    level: 1,
    title: 'Escala descendente (Sol-Fa-Mi-Re-Do)',
    notes: [67, 65, 64, 62, 60],
    tip: 'Al bajar, mantén el mismo brillo y apoyo de aire; no dejes caer la energía.',
  },
  {
    id: 'lipTrill',
    level: 2,
    title: 'Vibración de labios (Do-Mi-Sol-Mi-Do)',
    notes: [60, 64, 67, 64, 60],
    tip: 'Haz «brrr» con los labios sueltos; si se corta el aire, apoya suavemente los dedos en las mejillas.',
  },
  {
    id: 'arpeggio',
    level: 2,
    title: 'Arpegio Mayor (Do-Mi-Sol-Do5)',
    notes: [60, 64, 67, 72, 67, 64, 60],
    tip: 'Salta limpio entre notas sin arrastrar la voz como sirena.',
  },
  {
    id: 'thirds',
    level: 2,
    title: 'Terceras (Do-Mi-Re-Fa-Mi-Sol)',
    notes: [60, 64, 62, 65, 64, 67, 65, 62, 60],
    tip: 'Piensa cada salto antes de cantarlo; el oído guía a la voz.',
  },
  {
    id: 'minor5',
    level: 2,
    title: 'Escala menor 5 notas (Do-Re-Re#-Fa-Sol)',
    notes: [60, 62, 63, 65, 67, 65, 63, 62, 60],
    tip: 'Fíjate en el semitono entre Re y Re#: esa nota da el color melancólico de lo menor.',
  },
  {
    id: 'siren',
    level: 2,
    title: 'Quinta ida y vuelta (Do-Sol-Do)',
    notes: [60, 67, 60, 67, 60],
    tip: 'Practica el intervalo de quinta con «u» cerrada para afinar el salto con suavidad.',
  },
  {
    id: 'vibratoHold',
    level: 3,
    kind: 'vibrato',
    title: 'Control de vibrato estable (4.5–7 Hz)',
    notes: [65, 65, 67, 67],
    tip: 'Sostén una nota cómoda relajando mandíbula y flujo de aire hasta ver una oscilación pareja de ±20–60 cents.',
  },
  {
    id: 'staccato',
    level: 3,
    title: 'Picado de arpegio (Do-Mi-Sol)',
    notes: [60, 60, 64, 64, 67, 67, 64, 60],
    tip: 'Notas cortas con «ja-ja-ja»: el impulso viene del abdomen, no de la garganta.',
  },
  {
    id: 'octave',
    level: 3,
    title: 'Salto de octava (Do4-Do5)',
    notes: [60, 72, 60, 72, 60],
    tip: 'Sube sin empujar ni levantar el mentón; imagina que la nota aguda «cae» desde arriba.',
  },
  {
    id: 'fullScale',
    level: 3,
    title: 'Escala mayor completa (Do4-Do5)',
    notes: [60, 62, 64, 65, 67, 69, 71, 72, 71, 69, 67, 65, 64, 62, 60],
    tip: 'Respira antes de empezar y dosifica el aire para llegar al final sin apretar.',
  },
  {
    id: 'breathSustain',
    level: 1,
    kind: 'breath',
    title: 'Exhalación dosificada en «sss» y Do4',
    notes: [60, 60, 60, 60],
    tip: 'Suelta aire constante en «sss» 8 segundos y enlaza directo con una nota suave en Do4 sin golpe de glotis.',
  },
  {
    id: 'humSteps',
    level: 1,
    title: 'Zumbido en tres grados (Do-Re-Mi-Re-Do)',
    notes: [60, 62, 64, 62, 60],
    tip: 'Mantén labios relajados y muelas separadas; siente la vibración adelante en el puente de la nariz.',
  },
  {
    id: 'vowelFlow',
    level: 1,
    title: 'Enlace de vocales en Mi4 (A-E-I-O-U)',
    notes: [64, 64, 64, 64, 64],
    tip: 'Cambia de vocal sin mover la afinación ni cortar la columna de aire entre sílabas.',
  },
  {
    id: 'pentatonicUp',
    level: 1,
    title: 'Pentatónica amable (Do-Re-Mi-Sol-La)',
    notes: [60, 62, 64, 67, 69, 67, 64, 62, 60],
    tip: 'Sin semitonos difíciles; ideal para disfrutar afinación limpia y relajada.',
  },
  {
    id: 'fourthStep',
    level: 2,
    title: 'Saltos de cuarta justa (Do-Fa-Re-Sol-Mi-La)',
    notes: [60, 65, 62, 67, 64, 69, 67, 64, 60],
    tip: 'Escucha mentalmente la cuarta antes de atacar para evitar arrastrar desde abajo.',
  },
  {
    id: 'minorArpeggio',
    level: 2,
    title: 'Arpegio menor expresivo (La3-Do4-Mi4-La4)',
    notes: [57, 60, 64, 69, 64, 60, 57],
    tip: 'Redondea la boca en el agudo La4 para que suene cálido y sin empujar.',
  },
  {
    id: 'legatoArc',
    level: 2,
    title: 'Arco legato en 6 notas (Do-La-Do)',
    notes: [60, 62, 64, 65, 67, 69, 67, 65, 64, 62, 60],
    tip: 'Conecta cada nota como una sola línea de pincel con «Nu-nu-nu» o «La-la-la».',
  },
  {
    id: 'rangeBridge',
    level: 2,
    kind: 'range',
    title: 'Puente de registro suave (Sol3-Mi4-Sol4)',
    notes: [55, 60, 64, 67, 64, 60, 55],
    tip: 'Aligera el volumen al cruzar hacia Sol4 para unir voz de pecho y mezcla sin quiebre.',
  },
  {
    id: 'agilityRun',
    level: 3,
    title: 'Agilidad rápida en cinco grados (doble ida)',
    notes: [60, 62, 64, 65, 67, 65, 64, 62, 64, 65, 67, 65, 64, 62, 60],
    tip: 'Mantén mandíbula quieta y articula con ligereza; menos peso vocal te da más velocidad.',
  },
  {
    id: 'chromaticTune',
    level: 3,
    title: 'Precisión cromática (Do-Do#-Re-Re#-Mi)',
    notes: [60, 61, 62, 63, 64, 63, 62, 61, 60],
    tip: 'Cada semitono es un paso mínimo; vigila la aguja del afinador para no quedarte corto al bajar.',
  },
  {
    id: 'seventhArpeggio',
    level: 3,
    title: 'Arpegio de séptima dominante (Sol3-Si3-Re4-Fa4-Sol4)',
    notes: [55, 59, 62, 65, 67, 65, 62, 59, 55],
    tip: 'Siente la tensión brillante del Fa4 antes de resolver al Sol4 con apoyo abdominal.',
  },
  {
    id: 'messaDiVoce',
    level: 3,
    kind: 'vibrato',
    title: 'Messa di voce (piano → forte → piano en Fa4)',
    notes: [65, 65, 65, 65],
    tip: 'Crece el volumen gradualmente sin subir la afinación y regresa a suave sin caer de tono.',
  },
  {
    id: 'sixthIntervals',
    level: 3,
    title: 'Saltos de sexta mayor (Do-La-Re-Si-Mi-Do5)',
    notes: [60, 69, 62, 71, 64, 72, 67, 60],
    tip: 'Abre espacio interno en el paladar antes de cada salto amplio para mantener redondez.',
  },
];

// Acordes de acompañamiento habituales en registro grave/medio (Do3..Sol3)
const C_MAJ = [48, 52, 55];
const D_MIN = [50, 53, 57];
const D_MAJ = [50, 54, 57];
const E_MIN = [52, 55, 59];
const E_MAJ = [52, 56, 59];
const F_MAJ = [53, 57, 60];
const G_MAJ = [55, 59, 62];
const A_MIN = [57, 60, 64];

export const SINGING_SONGS: GuidedSong[] = [
  {
    id: 'ode',
    title: 'Himno de la Alegría',
    bpm: 92,
    description: 'Grados conjuntos en Do mayor; ideal para afinar paso a paso.',
    notes: [
      { midi: 64, beats: 1, lyric: 'Mi' },
      { midi: 64, beats: 1, lyric: 'Mi' },
      { midi: 65, beats: 1, lyric: 'Fa' },
      { midi: 67, beats: 1, lyric: 'Sol' },
      { midi: 67, beats: 1, lyric: 'Sol' },
      { midi: 65, beats: 1, lyric: 'Fa' },
      { midi: 64, beats: 1, lyric: 'Mi' },
      { midi: 62, beats: 1, lyric: 'Re' },
      { midi: 60, beats: 1, lyric: 'Do' },
      { midi: 60, beats: 1, lyric: 'Do' },
      { midi: 62, beats: 1, lyric: 'Re' },
      { midi: 64, beats: 1, lyric: 'Mi' },
      { midi: 64, beats: 1.5, lyric: 'Mi' },
      { midi: 62, beats: 0.5, lyric: 'Re' },
      { midi: 62, beats: 2, lyric: 'Re' },
    ],
    chords: [
      { startBeat: 0, midis: C_MAJ, label: 'Do' },
      { startBeat: 4, midis: G_MAJ, label: 'Sol' },
      { startBeat: 8, midis: C_MAJ, label: 'Do' },
      { startBeat: 12, midis: G_MAJ, label: 'Sol' },
    ],
  },
  {
    id: 'twinkle',
    title: 'Estrellita',
    bpm: 84,
    description: 'Salto limpio de quinta (Do→Sol) y descenso gradual.',
    notes: [
      { midi: 60, beats: 1, lyric: 'Do' },
      { midi: 60, beats: 1, lyric: 'Do' },
      { midi: 67, beats: 1, lyric: 'Sol' },
      { midi: 67, beats: 1, lyric: 'Sol' },
      { midi: 69, beats: 1, lyric: 'La' },
      { midi: 69, beats: 1, lyric: 'La' },
      { midi: 67, beats: 2, lyric: 'Sol' },
      { midi: 65, beats: 1, lyric: 'Fa' },
      { midi: 65, beats: 1, lyric: 'Fa' },
      { midi: 64, beats: 1, lyric: 'Mi' },
      { midi: 64, beats: 1, lyric: 'Mi' },
      { midi: 62, beats: 1, lyric: 'Re' },
      { midi: 62, beats: 1, lyric: 'Re' },
      { midi: 60, beats: 2, lyric: 'Do' },
    ],
    chords: [
      { startBeat: 0, midis: C_MAJ, label: 'Do' },
      { startBeat: 4, midis: F_MAJ, label: 'Fa' },
      { startBeat: 6, midis: C_MAJ, label: 'Do' },
      { startBeat: 8, midis: F_MAJ, label: 'Fa' },
      { startBeat: 10, midis: C_MAJ, label: 'Do' },
      { startBeat: 12, midis: G_MAJ, label: 'Sol' },
      { startBeat: 14, midis: C_MAJ, label: 'Do' },
    ],
  },
  {
    id: 'frere',
    title: 'Martinillo',
    bpm: 96,
    description: 'Frases cortas repetidas con salto de tercera y cuarta.',
    notes: [
      { midi: 60, beats: 1, lyric: 'Do' },
      { midi: 62, beats: 1, lyric: 'Re' },
      { midi: 64, beats: 1, lyric: 'Mi' },
      { midi: 60, beats: 1, lyric: 'Do' },
      { midi: 60, beats: 1, lyric: 'Do' },
      { midi: 62, beats: 1, lyric: 'Re' },
      { midi: 64, beats: 1, lyric: 'Mi' },
      { midi: 60, beats: 1, lyric: 'Do' },
      { midi: 64, beats: 1, lyric: 'Mi' },
      { midi: 65, beats: 1, lyric: 'Fa' },
      { midi: 67, beats: 2, lyric: 'Sol' },
      { midi: 64, beats: 1, lyric: 'Mi' },
      { midi: 65, beats: 1, lyric: 'Fa' },
      { midi: 67, beats: 2, lyric: 'Sol' },
    ],
    chords: [
      { startBeat: 0, midis: C_MAJ, label: 'Do' },
      { startBeat: 4, midis: C_MAJ, label: 'Do' },
      { startBeat: 8, midis: F_MAJ, label: 'Fa' },
      { startBeat: 10, midis: C_MAJ, label: 'Do' },
      { startBeat: 12, midis: G_MAJ, label: 'Sol' },
      { startBeat: 14, midis: C_MAJ, label: 'Do' },
    ],
  },
  {
    id: 'birthday',
    title: 'Cumpleaños Feliz',
    bpm: 88,
    description: 'Practica saltos de cuarta y sexta sin tensión en la garganta.',
    notes: [
      { midi: 60, beats: 0.75, lyric: 'Do' },
      { midi: 60, beats: 0.25, lyric: 'Do' },
      { midi: 62, beats: 1, lyric: 'Re' },
      { midi: 60, beats: 1, lyric: 'Do' },
      { midi: 65, beats: 1, lyric: 'Fa' },
      { midi: 64, beats: 2, lyric: 'Mi' },
      { midi: 60, beats: 0.75, lyric: 'Do' },
      { midi: 60, beats: 0.25, lyric: 'Do' },
      { midi: 62, beats: 1, lyric: 'Re' },
      { midi: 60, beats: 1, lyric: 'Do' },
      { midi: 67, beats: 1, lyric: 'Sol' },
      { midi: 65, beats: 2, lyric: 'Fa' },
    ],
    chords: [
      { startBeat: 0, midis: F_MAJ, label: 'Fa' },
      { startBeat: 4, midis: C_MAJ, label: 'Do' },
      { startBeat: 8, midis: C_MAJ, label: 'Do' },
      { startBeat: 10, midis: F_MAJ, label: 'Fa' },
    ],
  },
  {
    id: 'arroz',
    title: 'Arroz con Leche',
    bpm: 94,
    description: 'Melodía tradicional en Fa mayor con arpegio inicial.',
    notes: [
      { midi: 60, beats: 1, lyric: 'Do' },
      { midi: 65, beats: 1, lyric: 'Fa' },
      { midi: 69, beats: 1, lyric: 'La' },
      { midi: 67, beats: 1, lyric: 'Sol' },
      { midi: 65, beats: 1, lyric: 'Fa' },
      { midi: 65, beats: 1, lyric: 'Fa' },
      { midi: 67, beats: 1, lyric: 'Sol' },
      { midi: 69, beats: 1, lyric: 'La' },
      { midi: 67, beats: 1, lyric: 'Sol' },
      { midi: 65, beats: 1, lyric: 'Fa' },
      { midi: 64, beats: 1, lyric: 'Mi' },
      { midi: 62, beats: 1, lyric: 'Re' },
      { midi: 60, beats: 2, lyric: 'Do' },
    ],
    chords: [
      { startBeat: 0, midis: F_MAJ, label: 'Fa' },
      { startBeat: 4, midis: F_MAJ, label: 'Fa' },
      { startBeat: 8, midis: C_MAJ, label: 'Do' },
      { startBeat: 12, midis: F_MAJ, label: 'Fa' },
    ],
  },
  {
    id: 'cielito',
    title: 'Cielito Lindo',
    bpm: 106,
    description: 'Vals mexicano tradicional en 3/4 con fraseo cálido y legato.',
    notes: [
      { midi: 69, beats: 2, lyric: 'Ay' },
      { midi: 69, beats: 1, lyric: 'ay' },
      { midi: 65, beats: 1, lyric: 'ay' },
      { midi: 67, beats: 2, lyric: 'ay' },
      { midi: 64, beats: 2, lyric: 'Can-' },
      { midi: 62, beats: 1, lyric: 'ta' },
      { midi: 60, beats: 2, lyric: 'y no' },
      { midi: 62, beats: 1, lyric: 'llo-' },
      { midi: 64, beats: 3, lyric: 'res' },
      { midi: 67, beats: 2, lyric: 'por-' },
      { midi: 65, beats: 1, lyric: 'que' },
      { midi: 64, beats: 1, lyric: 'can-' },
      { midi: 62, beats: 2, lyric: 'tan-' },
      { midi: 60, beats: 3, lyric: 'do' },
    ],
    chords: [
      { startBeat: 0, midis: C_MAJ, label: 'Do' },
      { startBeat: 6, midis: G_MAJ, label: 'Sol' },
      { startBeat: 12, midis: C_MAJ, label: 'Do' },
      { startBeat: 18, midis: G_MAJ, label: 'Sol' },
      { startBeat: 21, midis: C_MAJ, label: 'Do' },
    ],
  },
  {
    id: 'bamba',
    title: 'La Bamba (melodía)',
    bpm: 112,
    description: 'Son jarocho tradicional sobre progresión I-IV-V con articulación ágil.',
    notes: [
      { midi: 60, beats: 0.75, lyric: 'Pa-' },
      { midi: 62, beats: 0.75, lyric: 'ra' },
      { midi: 64, beats: 1, lyric: 'bai-' },
      { midi: 65, beats: 1, lyric: 'lar' },
      { midi: 67, beats: 1, lyric: 'la' },
      { midi: 67, beats: 1, lyric: 'Bam-' },
      { midi: 65, beats: 1.5, lyric: 'ba' },
      { midi: 64, beats: 1, lyric: 'se' },
      { midi: 62, beats: 1, lyric: 'ne-' },
      { midi: 64, beats: 1, lyric: 'ce-' },
      { midi: 65, beats: 1, lyric: 'si-' },
      { midi: 67, beats: 1, lyric: 'ta' },
      { midi: 64, beats: 1, lyric: 'gra-' },
      { midi: 60, beats: 2, lyric: 'cia' },
    ],
    chords: [
      { startBeat: 0, midis: C_MAJ, label: 'Do' },
      { startBeat: 3, midis: F_MAJ, label: 'Fa' },
      { startBeat: 5, midis: G_MAJ, label: 'Sol' },
      { startBeat: 8, midis: C_MAJ, label: 'Do' },
      { startBeat: 10, midis: F_MAJ, label: 'Fa' },
      { startBeat: 12, midis: G_MAJ, label: 'Sol' },
      { startBeat: 13.5, midis: C_MAJ, label: 'Do' },
    ],
  },
  {
    id: 'nochepaz',
    title: 'Noche de Paz',
    bpm: 74,
    description: 'Tempo lento en 6/8; excelente para sostener vocales y vibrato controlado.',
    notes: [
      { midi: 67, beats: 1.5, lyric: 'No-' },
      { midi: 69, beats: 0.5, lyric: 'che' },
      { midi: 67, beats: 1, lyric: 'de' },
      { midi: 64, beats: 3, lyric: 'paz' },
      { midi: 67, beats: 1.5, lyric: 'No-' },
      { midi: 69, beats: 0.5, lyric: 'che' },
      { midi: 67, beats: 1, lyric: 'de' },
      { midi: 64, beats: 3, lyric: 'a-mor' },
      { midi: 74, beats: 2, lyric: 'To-' },
      { midi: 74, beats: 1, lyric: 'do' },
      { midi: 71, beats: 3, lyric: 'duer-me' },
      { midi: 72, beats: 2, lyric: 'en' },
      { midi: 72, beats: 1, lyric: 'de-' },
      { midi: 67, beats: 3, lyric: 'rre-dor' },
    ],
    chords: [
      { startBeat: 0, midis: C_MAJ, label: 'Do' },
      { startBeat: 6, midis: C_MAJ, label: 'Do' },
      { startBeat: 12, midis: G_MAJ, label: 'Sol' },
      { startBeat: 18, midis: C_MAJ, label: 'Do' },
    ],
  },
  {
    id: 'scarborough',
    title: 'Scarborough Fair',
    bpm: 88,
    description: 'Balada inglesa en modo dórico (La menor); entrena color modal y fraseo.',
    notes: [
      { midi: 57, beats: 2, lyric: 'La' },
      { midi: 57, beats: 1, lyric: 'la' },
      { midi: 64, beats: 2, lyric: 'mi' },
      { midi: 64, beats: 1, lyric: 'mi' },
      { midi: 59, beats: 1.5, lyric: 'si' },
      { midi: 60, beats: 0.5, lyric: 'do' },
      { midi: 59, beats: 1, lyric: 'si' },
      { midi: 57, beats: 3, lyric: 'la' },
      { midi: 64, beats: 1, lyric: 'mi' },
      { midi: 67, beats: 2, lyric: 'sol' },
      { midi: 69, beats: 2, lyric: 'la' },
      { midi: 67, beats: 1, lyric: 'sol' },
      { midi: 66, beats: 1, lyric: 'fa#' },
      { midi: 64, beats: 3, lyric: 'mi' },
    ],
    chords: [
      { startBeat: 0, midis: A_MIN, label: 'Lam' },
      { startBeat: 6, midis: G_MAJ, label: 'Sol' },
      { startBeat: 9, midis: A_MIN, label: 'Lam' },
      { startBeat: 13, midis: C_MAJ, label: 'Do' },
      { startBeat: 18, midis: D_MAJ, label: 'Re' },
      { startBeat: 19, midis: A_MIN, label: 'Lam' },
    ],
  },
  {
    id: 'greensleeves',
    title: 'Greensleeves',
    bpm: 86,
    description: 'Melodía renacentista en menor; trabaja saltos expresivos y apoyo en agudos.',
    notes: [
      { midi: 57, beats: 1, lyric: 'La' },
      { midi: 60, beats: 2, lyric: 'Do' },
      { midi: 62, beats: 1, lyric: 'Re' },
      { midi: 64, beats: 1.5, lyric: 'Mi' },
      { midi: 65, beats: 0.5, lyric: 'Fa' },
      { midi: 64, beats: 1, lyric: 'Mi' },
      { midi: 62, beats: 2, lyric: 'Re' },
      { midi: 59, beats: 1, lyric: 'Si' },
      { midi: 55, beats: 1.5, lyric: 'Sol' },
      { midi: 57, beats: 0.5, lyric: 'La' },
      { midi: 59, beats: 1, lyric: 'Si' },
      { midi: 60, beats: 2, lyric: 'Do' },
      { midi: 57, beats: 1, lyric: 'La' },
      { midi: 57, beats: 2, lyric: 'La' },
    ],
    chords: [
      { startBeat: 0, midis: A_MIN, label: 'Lam' },
      { startBeat: 4, midis: C_MAJ, label: 'Do' },
      { startBeat: 7, midis: G_MAJ, label: 'Sol' },
      { startBeat: 13, midis: A_MIN, label: 'Lam' },
    ],
  },
  {
    id: 'elisa',
    title: 'Para Elisa (adaptación vocal)',
    bpm: 96,
    description: 'Motivo clásico de Beethoven con alternancia cromática precisa (Mi-Re#).',
    notes: [
      { midi: 64, beats: 0.5, lyric: 'Mi' },
      { midi: 63, beats: 0.5, lyric: 'Re#' },
      { midi: 64, beats: 0.5, lyric: 'Mi' },
      { midi: 63, beats: 0.5, lyric: 'Re#' },
      { midi: 64, beats: 0.5, lyric: 'Mi' },
      { midi: 59, beats: 0.5, lyric: 'Si' },
      { midi: 62, beats: 0.5, lyric: 'Re' },
      { midi: 60, beats: 0.5, lyric: 'Do' },
      { midi: 57, beats: 1.5, lyric: 'La' },
      { midi: 60, beats: 0.5, lyric: 'Do' },
      { midi: 64, beats: 0.5, lyric: 'Mi' },
      { midi: 69, beats: 0.5, lyric: 'La' },
      { midi: 71, beats: 1.5, lyric: 'Si' },
      { midi: 64, beats: 0.5, lyric: 'Mi' },
      { midi: 68, beats: 0.5, lyric: 'Sol#' },
      { midi: 71, beats: 0.5, lyric: 'Si' },
      { midi: 72, beats: 2, lyric: 'Do' },
    ],
    chords: [
      { startBeat: 0, midis: A_MIN, label: 'Lam' },
      { startBeat: 4, midis: A_MIN, label: 'Lam' },
      { startBeat: 6, midis: E_MAJ, label: 'Mi' },
      { startBeat: 10, midis: A_MIN, label: 'Lam' },
    ],
  },
  {
    id: 'minueto',
    title: 'Minueto en Sol (Bach)',
    bpm: 102,
    description: 'Danza barroca en 3/4 ideal para limpieza de escalas y afinación clara.',
    notes: [
      { midi: 62, beats: 1, lyric: 'Re' },
      { midi: 55, beats: 0.5, lyric: 'Sol' },
      { midi: 57, beats: 0.5, lyric: 'La' },
      { midi: 59, beats: 0.5, lyric: 'Si' },
      { midi: 60, beats: 0.5, lyric: 'Do' },
      { midi: 62, beats: 1, lyric: 'Re' },
      { midi: 55, beats: 1, lyric: 'Sol' },
      { midi: 55, beats: 1, lyric: 'Sol' },
      { midi: 64, beats: 1, lyric: 'Mi' },
      { midi: 60, beats: 0.5, lyric: 'Do' },
      { midi: 62, beats: 0.5, lyric: 'Re' },
      { midi: 64, beats: 0.5, lyric: 'Mi' },
      { midi: 66, beats: 0.5, lyric: 'Fa#' },
      { midi: 67, beats: 1, lyric: 'Sol' },
      { midi: 55, beats: 2, lyric: 'Sol' },
    ],
    chords: [
      { startBeat: 0, midis: G_MAJ, label: 'Sol' },
      { startBeat: 3, midis: G_MAJ, label: 'Sol' },
      { startBeat: 6, midis: C_MAJ, label: 'Do' },
      { startBeat: 9, midis: D_MAJ, label: 'Re' },
      { startBeat: 10, midis: G_MAJ, label: 'Sol' },
    ],
  },
  {
    id: 'ojosazules',
    title: 'Ojos Azules (folk andino)',
    bpm: 104,
    description: 'Huayno tradicional en pentatónica menor; ritmo marcado y fraseo claro.',
    notes: [
      { midi: 64, beats: 1, lyric: 'O-' },
      { midi: 64, beats: 1, lyric: 'jos' },
      { midi: 67, beats: 1, lyric: 'a-' },
      { midi: 64, beats: 1, lyric: 'zu-' },
      { midi: 62, beats: 1, lyric: 'les' },
      { midi: 60, beats: 1, lyric: 'no' },
      { midi: 57, beats: 2, lyric: 'llo-res' },
      { midi: 60, beats: 1, lyric: 'no' },
      { midi: 62, beats: 1, lyric: 'llo-' },
      { midi: 64, beats: 1, lyric: 'res' },
      { midi: 62, beats: 1, lyric: 'ni' },
      { midi: 60, beats: 1, lyric: 'te' },
      { midi: 57, beats: 1, lyric: 'e-na-' },
      { midi: 57, beats: 2, lyric: 'mo-res' },
    ],
    chords: [
      { startBeat: 0, midis: A_MIN, label: 'Lam' },
      { startBeat: 2, midis: C_MAJ, label: 'Do' },
      { startBeat: 6, midis: A_MIN, label: 'Lam' },
      { startBeat: 8, midis: C_MAJ, label: 'Do' },
      { startBeat: 10, midis: G_MAJ, label: 'Sol' },
      { startBeat: 13, midis: A_MIN, label: 'Lam' },
    ],
  },
  {
    id: 'bellaciao',
    title: 'Bella Ciao (tradicional)',
    bpm: 110,
    description: 'Canto popular italiano en La menor con impulso rítmico y saltos definidos.',
    notes: [
      { midi: 57, beats: 0.5, lyric: 'U-' },
      { midi: 60, beats: 0.5, lyric: 'na' },
      { midi: 62, beats: 0.5, lyric: 'mat-' },
      { midi: 64, beats: 1, lyric: 'ti-' },
      { midi: 60, beats: 1.5, lyric: 'na' },
      { midi: 57, beats: 0.5, lyric: 'mi' },
      { midi: 60, beats: 0.5, lyric: 'son' },
      { midi: 62, beats: 0.5, lyric: 'sve-' },
      { midi: 64, beats: 1, lyric: 'glia-' },
      { midi: 60, beats: 1.5, lyric: 'to' },
      { midi: 64, beats: 0.5, lyric: 'o' },
      { midi: 62, beats: 0.5, lyric: 'bel-' },
      { midi: 60, beats: 0.5, lyric: 'la' },
      { midi: 64, beats: 1, lyric: 'ciao' },
      { midi: 62, beats: 1, lyric: 'ciao' },
      { midi: 60, beats: 2, lyric: 'ciao' },
    ],
    chords: [
      { startBeat: 0, midis: A_MIN, label: 'Lam' },
      { startBeat: 4, midis: A_MIN, label: 'Lam' },
      { startBeat: 8, midis: D_MIN, label: 'Rem' },
      { startBeat: 10.5, midis: E_MAJ, label: 'Mi' },
      { startBeat: 12, midis: A_MIN, label: 'Lam' },
    ],
  },
  {
    id: 'auldlangsyne',
    title: 'Auld Lang Syne',
    bpm: 84,
    description: 'Himno tradicional escocés pentatónico; entrena respiración larga y salto de sexta.',
    notes: [
      { midi: 55, beats: 1, lyric: 'Sol' },
      { midi: 60, beats: 1.5, lyric: 'Do' },
      { midi: 60, beats: 0.5, lyric: 'Do' },
      { midi: 60, beats: 1, lyric: 'Do' },
      { midi: 64, beats: 1, lyric: 'Mi' },
      { midi: 62, beats: 1.5, lyric: 'Re' },
      { midi: 60, beats: 0.5, lyric: 'Do' },
      { midi: 62, beats: 1, lyric: 'Re' },
      { midi: 64, beats: 1, lyric: 'Mi' },
      { midi: 60, beats: 1.5, lyric: 'Do' },
      { midi: 60, beats: 0.5, lyric: 'Do' },
      { midi: 64, beats: 1, lyric: 'Mi' },
      { midi: 67, beats: 1, lyric: 'Sol' },
      { midi: 69, beats: 3, lyric: 'La' },
    ],
    chords: [
      { startBeat: 0, midis: C_MAJ, label: 'Do' },
      { startBeat: 5, midis: G_MAJ, label: 'Sol' },
      { startBeat: 9, midis: C_MAJ, label: 'Do' },
      { startBeat: 12, midis: F_MAJ, label: 'Fa' },
    ],
  },
  {
    id: 'boleroLuna',
    title: 'Bolero de la Luna',
    bpm: 78,
    description: 'Fraseo cálido estilo bolero en Do mayor; entrena legato y respiración en frases largas.',
    notes: [
      { midi: 64, beats: 1.5, lyric: 'Ba-' },
      { midi: 67, beats: 0.5, lyric: 'jo' },
      { midi: 69, beats: 1, lyric: 'la' },
      { midi: 67, beats: 1, lyric: 'lu-' },
      { midi: 64, beats: 2, lyric: 'na' },
      { midi: 62, beats: 1, lyric: 'sua-' },
      { midi: 60, beats: 1, lyric: 've' },
      { midi: 62, beats: 1.5, lyric: 'can-' },
      { midi: 65, beats: 0.5, lyric: 'to' },
      { midi: 64, beats: 1, lyric: 'sin' },
      { midi: 62, beats: 1, lyric: 'pri-' },
      { midi: 60, beats: 2, lyric: 'sa' },
    ],
    chords: [
      { startBeat: 0, midis: C_MAJ, label: 'Do' },
      { startBeat: 4, midis: A_MIN, label: 'Lam' },
      { startBeat: 8, midis: D_MIN, label: 'Rem' },
      { startBeat: 10, midis: G_MAJ, label: 'Sol' },
      { startBeat: 12, midis: C_MAJ, label: 'Do' },
    ],
  },
  {
    id: 'serenataSur',
    title: 'Serenata del Sur (bolero menor)',
    bpm: 76,
    description: 'Bolero íntimo en La menor con semitono sensible (Sol#); ideal para matices suaves.',
    notes: [
      { midi: 64, beats: 1, lyric: 'Cuan-' },
      { midi: 65, beats: 1, lyric: 'do' },
      { midi: 64, beats: 1, lyric: 'ca-' },
      { midi: 62, beats: 1, lyric: 'e' },
      { midi: 60, beats: 2, lyric: 'la' },
      { midi: 59, beats: 2, lyric: 'tar-de' },
      { midi: 57, beats: 1, lyric: 'vuel-' },
      { midi: 60, beats: 1, lyric: 've' },
      { midi: 64, beats: 1.5, lyric: 'tu' },
      { midi: 62, beats: 0.5, lyric: 'voz' },
      { midi: 60, beats: 1, lyric: 'se-' },
      { midi: 59, beats: 1, lyric: 're-' },
      { midi: 57, beats: 2, lyric: 'na' },
    ],
    chords: [
      { startBeat: 0, midis: A_MIN, label: 'Lam' },
      { startBeat: 4, midis: D_MIN, label: 'Rem' },
      { startBeat: 6, midis: E_MAJ, label: 'Mi' },
      { startBeat: 10, midis: A_MIN, label: 'Lam' },
      { startBeat: 13, midis: E_MAJ, label: 'Mi' },
      { startBeat: 14, midis: A_MIN, label: 'Lam' },
    ],
  },
  {
    id: 'valsAlameda',
    title: 'Vals de la Alameda',
    bpm: 104,
    description: 'Vals criollo en 3/4 con cadencia tradicional; trabaja el balanceo rítmico y la dicción.',
    notes: [
      { midi: 64, beats: 1, lyric: 'Por' },
      { midi: 67, beats: 1, lyric: 'la' },
      { midi: 69, beats: 1, lyric: 'vie-' },
      { midi: 67, beats: 2, lyric: 'ja' },
      { midi: 64, beats: 1, lyric: 'a-la-' },
      { midi: 62, beats: 2, lyric: 'me-' },
      { midi: 60, beats: 1, lyric: 'da' },
      { midi: 62, beats: 1, lyric: 'sue-' },
      { midi: 64, beats: 1, lyric: 'na' },
      { midi: 65, beats: 1, lyric: 'el' },
      { midi: 64, beats: 2, lyric: 'vals' },
      { midi: 62, beats: 1, lyric: 'del' },
      { midi: 60, beats: 3, lyric: 'sol' },
    ],
    chords: [
      { startBeat: 0, midis: C_MAJ, label: 'Do' },
      { startBeat: 6, midis: G_MAJ, label: 'Sol' },
      { startBeat: 9, midis: F_MAJ, label: 'Fa' },
      { startBeat: 12, midis: G_MAJ, label: 'Sol' },
      { startBeat: 15, midis: C_MAJ, label: 'Do' },
    ],
  },
  {
    id: 'condorPasa',
    title: 'El Cóndor Pasa (tema andino)',
    bpm: 86,
    description: 'Melodía andina clásica en La menor; entrena sostén de aire y saltos expresivos de cuarta.',
    notes: [
      { midi: 59, beats: 0.5, lyric: 'Si' },
      { midi: 64, beats: 1, lyric: 'pu-' },
      { midi: 62, beats: 0.5, lyric: 'die-' },
      { midi: 64, beats: 1, lyric: 'ra' },
      { midi: 66, beats: 0.5, lyric: 'vo-' },
      { midi: 67, beats: 1.5, lyric: 'lar' },
      { midi: 66, beats: 0.5, lyric: 'co-' },
      { midi: 67, beats: 1, lyric: 'mo' },
      { midi: 69, beats: 1, lyric: 'el' },
      { midi: 71, beats: 2, lyric: 'cón-dor' },
      { midi: 67, beats: 1, lyric: 'so-' },
      { midi: 64, beats: 1, lyric: 'bre' },
      { midi: 62, beats: 1, lyric: 'el' },
      { midi: 64, beats: 2, lyric: 'mar' },
    ],
    chords: [
      { startBeat: 0, midis: E_MIN, label: 'Mim' },
      { startBeat: 4, midis: G_MAJ, label: 'Sol' },
      { startBeat: 8, midis: G_MAJ, label: 'Sol' },
      { startBeat: 11, midis: E_MIN, label: 'Mim' },
    ],
  },
  {
    id: 'huaynoValle',
    title: 'Huayno del Valle',
    bpm: 108,
    description: 'Melodía andina pentatónica de síncopa alegre; fortalece articulación limpia y afinación rítmica.',
    notes: [
      { midi: 69, beats: 1, lyric: 'Cuan-' },
      { midi: 67, beats: 0.5, lyric: 'do' },
      { midi: 64, beats: 0.5, lyric: 'sa-' },
      { midi: 67, beats: 1, lyric: 'le' },
      { midi: 64, beats: 1, lyric: 'el' },
      { midi: 60, beats: 2, lyric: 'al-ba' },
      { midi: 62, beats: 1, lyric: 'can-' },
      { midi: 64, beats: 0.5, lyric: 'ta' },
      { midi: 67, beats: 0.5, lyric: 'el' },
      { midi: 64, beats: 1, lyric: 'va-' },
      { midi: 62, beats: 1, lyric: 'lle' },
      { midi: 60, beats: 1, lyric: 'en' },
      { midi: 57, beats: 2, lyric: 'paz' },
    ],
    chords: [
      { startBeat: 0, midis: A_MIN, label: 'Lam' },
      { startBeat: 4, midis: C_MAJ, label: 'Do' },
      { startBeat: 6, midis: G_MAJ, label: 'Sol' },
      { startBeat: 10, midis: A_MIN, label: 'Lam' },
    ],
  },
  {
    id: 'carnavalito',
    title: 'Carnavalito de la Quebrada',
    bpm: 114,
    description: 'Aire festivo altiplánico sobre pentatónica; ideal para precisión en corcheas seguidas.',
    notes: [
      { midi: 64, beats: 0.5, lyric: 'Lle-' },
      { midi: 64, beats: 0.5, lyric: 'ga' },
      { midi: 67, beats: 1, lyric: 'ya' },
      { midi: 69, beats: 0.5, lyric: 'el' },
      { midi: 67, beats: 0.5, lyric: 'car-' },
      { midi: 64, beats: 1, lyric: 'na-val' },
      { midi: 62, beats: 0.5, lyric: 'con' },
      { midi: 64, beats: 0.5, lyric: 'tam-' },
      { midi: 60, beats: 1, lyric: 'bor' },
      { midi: 62, beats: 1, lyric: 'y' },
      { midi: 64, beats: 1, lyric: 'que-' },
      { midi: 60, beats: 1, lyric: 'na' },
      { midi: 57, beats: 2, lyric: 'al sol' },
    ],
    chords: [
      { startBeat: 0, midis: C_MAJ, label: 'Do' },
      { startBeat: 4, midis: G_MAJ, label: 'Sol' },
      { startBeat: 7, midis: F_MAJ, label: 'Fa' },
      { startBeat: 9, midis: A_MIN, label: 'Lam' },
    ],
  },
  {
    id: 'guantanamera',
    title: 'Guantanamera (guajira tradicional)',
    bpm: 98,
    description: 'Estribillo tradicional cubano sobre ciclo I-IV-V; entrena dicción frontal y compás estable.',
    notes: [
      { midi: 60, beats: 1, lyric: 'Guan-' },
      { midi: 64, beats: 1, lyric: 'ta-' },
      { midi: 64, beats: 1, lyric: 'na-' },
      { midi: 65, beats: 1, lyric: 'me-' },
      { midi: 67, beats: 2, lyric: 'ra' },
      { midi: 65, beats: 1, lyric: 'gua-' },
      { midi: 64, beats: 1, lyric: 'ji-' },
      { midi: 62, beats: 1, lyric: 'ra' },
      { midi: 62, beats: 1, lyric: 'Guan-' },
      { midi: 64, beats: 1, lyric: 'ta-' },
      { midi: 62, beats: 1, lyric: 'na-' },
      { midi: 60, beats: 2, lyric: 'me-ra' },
    ],
    chords: [
      { startBeat: 0, midis: C_MAJ, label: 'Do' },
      { startBeat: 3, midis: F_MAJ, label: 'Fa' },
      { startBeat: 4, midis: G_MAJ, label: 'Sol' },
      { startBeat: 8, midis: F_MAJ, label: 'Fa' },
      { startBeat: 10, midis: G_MAJ, label: 'Sol' },
      { startBeat: 12, midis: C_MAJ, label: 'Do' },
    ],
  },
  {
    id: 'llorona',
    title: 'La Llorona (tradicional)',
    bpm: 82,
    description: 'Vals tradicional mexicano en La menor con cadencia andaluza (Lam-Sol-Fa-Mi).',
    notes: [
      { midi: 64, beats: 2, lyric: 'Sa-' },
      { midi: 64, beats: 1, lyric: 'lí-' },
      { midi: 64, beats: 2, lyric: 'as' },
      { midi: 65, beats: 1, lyric: 'del' },
      { midi: 64, beats: 2, lyric: 'tem-' },
      { midi: 62, beats: 1, lyric: 'plo' },
      { midi: 62, beats: 2, lyric: 'un' },
      { midi: 60, beats: 1, lyric: 'dí-' },
      { midi: 60, beats: 2, lyric: 'a' },
      { midi: 59, beats: 1, lyric: 'Llo-' },
      { midi: 60, beats: 1.5, lyric: 'ro-' },
      { midi: 59, beats: 1.5, lyric: 'na' },
      { midi: 57, beats: 3, lyric: 'ay' },
    ],
    chords: [
      { startBeat: 0, midis: A_MIN, label: 'Lam' },
      { startBeat: 6, midis: G_MAJ, label: 'Sol' },
      { startBeat: 12, midis: F_MAJ, label: 'Fa' },
      { startBeat: 15, midis: E_MAJ, label: 'Mi' },
      { startBeat: 18, midis: A_MIN, label: 'Lam' },
    ],
  },
  {
    id: 'mananitas',
    title: 'Las Mañanitas (tradicional)',
    bpm: 96,
    description: 'Serenata tradicional en 3/4 con arranque en anacrusa y saltos limpios de tercera.',
    notes: [
      { midi: 55, beats: 1, lyric: 'Es-' },
      { midi: 60, beats: 1, lyric: 'tas' },
      { midi: 60, beats: 1, lyric: 'son' },
      { midi: 59, beats: 1, lyric: 'las' },
      { midi: 60, beats: 1, lyric: 'ma-' },
      { midi: 62, beats: 1, lyric: 'ña-' },
      { midi: 64, beats: 2, lyric: 'ni-' },
      { midi: 62, beats: 1, lyric: 'tas' },
      { midi: 60, beats: 1, lyric: 'que' },
      { midi: 62, beats: 1, lyric: 'can-' },
      { midi: 64, beats: 1, lyric: 'ta-' },
      { midi: 65, beats: 1, lyric: 'ba' },
      { midi: 64, beats: 1, lyric: 'el' },
      { midi: 62, beats: 1, lyric: 'rey' },
      { midi: 60, beats: 2, lyric: 'Da-vid' },
    ],
    chords: [
      { startBeat: 0, midis: C_MAJ, label: 'Do' },
      { startBeat: 5, midis: G_MAJ, label: 'Sol' },
      { startBeat: 9, midis: C_MAJ, label: 'Do' },
      { startBeat: 12, midis: F_MAJ, label: 'Fa' },
      { startBeat: 14, midis: G_MAJ, label: 'Sol' },
      { startBeat: 15, midis: C_MAJ, label: 'Do' },
    ],
  },
  {
    id: 'canonPachelbel',
    title: 'Canon en Do (adaptación vocal)',
    bpm: 74,
    description: 'Armonía barroca de Pachelbel con notas largas; perfecto para afinar contra acordes.',
    notes: [
      { midi: 64, beats: 2, lyric: 'Mi' },
      { midi: 62, beats: 2, lyric: 'Re' },
      { midi: 60, beats: 2, lyric: 'Do' },
      { midi: 59, beats: 2, lyric: 'Si' },
      { midi: 57, beats: 2, lyric: 'La' },
      { midi: 55, beats: 2, lyric: 'Sol' },
      { midi: 57, beats: 2, lyric: 'La' },
      { midi: 59, beats: 2, lyric: 'Si' },
      { midi: 60, beats: 1, lyric: 'Do' },
      { midi: 64, beats: 1, lyric: 'Mi' },
      { midi: 67, beats: 1, lyric: 'Sol' },
      { midi: 64, beats: 1, lyric: 'Mi' },
      { midi: 60, beats: 2, lyric: 'Do' },
    ],
    chords: [
      { startBeat: 0, midis: C_MAJ, label: 'Do' },
      { startBeat: 2, midis: G_MAJ, label: 'Sol' },
      { startBeat: 4, midis: A_MIN, label: 'Lam' },
      { startBeat: 6, midis: E_MIN, label: 'Mim' },
      { startBeat: 8, midis: F_MAJ, label: 'Fa' },
      { startBeat: 10, midis: C_MAJ, label: 'Do' },
      { startBeat: 12, midis: F_MAJ, label: 'Fa' },
      { startBeat: 14, midis: G_MAJ, label: 'Sol' },
      { startBeat: 16, midis: C_MAJ, label: 'Do' },
    ],
  },
  {
    id: 'barcarola',
    title: 'Barcarola (Offenbach · vocal)',
    bpm: 80,
    description: 'Balanceo lírico en 6/8 de Los cuentos de Hoffmann; trabaja control de aire continuo.',
    notes: [
      { midi: 64, beats: 1.5, lyric: 'Be-' },
      { midi: 65, beats: 0.5, lyric: 'lla' },
      { midi: 64, beats: 1, lyric: 'no-' },
      { midi: 62, beats: 1.5, lyric: 'che' },
      { midi: 64, beats: 1.5, lyric: 'de a-mor' },
      { midi: 67, beats: 1.5, lyric: 'son-' },
      { midi: 65, beats: 0.5, lyric: 'rí-' },
      { midi: 64, beats: 1, lyric: 'e' },
      { midi: 62, beats: 1.5, lyric: 'a' },
      { midi: 60, beats: 1.5, lyric: 'nues-tra' },
      { midi: 62, beats: 1.5, lyric: 'cal-' },
      { midi: 60, beats: 1.5, lyric: 'ma' },
    ],
    chords: [
      { startBeat: 0, midis: C_MAJ, label: 'Do' },
      { startBeat: 3, midis: G_MAJ, label: 'Sol' },
      { startBeat: 6, midis: C_MAJ, label: 'Do' },
      { startBeat: 9, midis: F_MAJ, label: 'Fa' },
      { startBeat: 12, midis: G_MAJ, label: 'Sol' },
      { startBeat: 13.5, midis: C_MAJ, label: 'Do' },
    ],
  },
  {
    id: 'largoNuevoMundo',
    title: 'Largo del Nuevo Mundo (Dvořák)',
    bpm: 68,
    description: 'Tema célebre de la Sinfonía n.º 9; ideal para entrenar vocales redondas y vibrato sereno.',
    notes: [
      { midi: 64, beats: 1.5, lyric: 'Mi' },
      { midi: 67, beats: 0.5, lyric: 'Sol' },
      { midi: 67, beats: 2, lyric: 'Sol' },
      { midi: 64, beats: 1.5, lyric: 'Mi' },
      { midi: 62, beats: 0.5, lyric: 'Re' },
      { midi: 60, beats: 2, lyric: 'Do' },
      { midi: 62, beats: 1, lyric: 'Re' },
      { midi: 64, beats: 1, lyric: 'Mi' },
      { midi: 67, beats: 1, lyric: 'Sol' },
      { midi: 64, beats: 1, lyric: 'Mi' },
      { midi: 62, beats: 4, lyric: 'Re' },
      { midi: 60, beats: 2, lyric: 'Do' },
    ],
    chords: [
      { startBeat: 0, midis: C_MAJ, label: 'Do' },
      { startBeat: 4, midis: F_MAJ, label: 'Fa' },
      { startBeat: 6, midis: C_MAJ, label: 'Do' },
      { startBeat: 12, midis: G_MAJ, label: 'Sol' },
      { startBeat: 16, midis: C_MAJ, label: 'Do' },
    ],
  },
  {
    id: 'ariaCuerda',
    title: 'Aria Coral en Do (fraseo clásico)',
    bpm: 72,
    description: 'Línea barroca serena de notas ligadas; entrena apoyo sostenido y afinación en saltos suaves.',
    notes: [
      { midi: 64, beats: 2, lyric: 'Aaa' },
      { midi: 67, beats: 1, lyric: 'Sol' },
      { midi: 65, beats: 1, lyric: 'Fa' },
      { midi: 64, beats: 2, lyric: 'Mi' },
      { midi: 62, beats: 1, lyric: 'Re' },
      { midi: 60, beats: 1, lyric: 'Do' },
      { midi: 59, beats: 2, lyric: 'Si' },
      { midi: 60, beats: 1, lyric: 'Do' },
      { midi: 62, beats: 1, lyric: 'Re' },
      { midi: 64, beats: 1, lyric: 'Mi' },
      { midi: 62, beats: 1, lyric: 'Re' },
      { midi: 60, beats: 2, lyric: 'Do' },
    ],
    chords: [
      { startBeat: 0, midis: C_MAJ, label: 'Do' },
      { startBeat: 4, midis: A_MIN, label: 'Lam' },
      { startBeat: 8, midis: G_MAJ, label: 'Sol' },
      { startBeat: 12, midis: F_MAJ, label: 'Fa' },
      { startBeat: 14, midis: C_MAJ, label: 'Do' },
    ],
  },
  {
    id: 'primavera',
    title: 'La Primavera (Vivaldi · tema vocal)',
    bpm: 112,
    description: 'Motivo brillante de Las cuatro estaciones; ejercita ataque ágil y alegría en el fraseo.',
    notes: [
      { midi: 60, beats: 1, lyric: 'Do' },
      { midi: 64, beats: 1, lyric: 'Mi' },
      { midi: 64, beats: 1, lyric: 'Mi' },
      { midi: 64, beats: 1, lyric: 'Mi' },
      { midi: 62, beats: 0.5, lyric: 'Re' },
      { midi: 60, beats: 0.5, lyric: 'Do' },
      { midi: 67, beats: 2, lyric: 'Sol' },
      { midi: 67, beats: 0.5, lyric: 'Sol' },
      { midi: 65, beats: 0.5, lyric: 'Fa' },
      { midi: 64, beats: 1, lyric: 'Mi' },
      { midi: 64, beats: 1, lyric: 'Mi' },
      { midi: 64, beats: 1, lyric: 'Mi' },
      { midi: 62, beats: 0.5, lyric: 'Re' },
      { midi: 60, beats: 0.5, lyric: 'Do' },
      { midi: 67, beats: 2, lyric: 'Sol' },
    ],
    chords: [
      { startBeat: 0, midis: C_MAJ, label: 'Do' },
      { startBeat: 5, midis: G_MAJ, label: 'Sol' },
      { startBeat: 8, midis: C_MAJ, label: 'Do' },
      { startBeat: 13, midis: G_MAJ, label: 'Sol' },
    ],
  },
  {
    id: 'amazingGrace',
    title: 'Amazing Grace (himno tradicional)',
    bpm: 78,
    description: 'Melodía pentatónica en 3/4 de gran amplitud; trabaja saltos de cuarta y respiración plena.',
    notes: [
      { midi: 55, beats: 1, lyric: 'Sol' },
      { midi: 60, beats: 2, lyric: 'Do' },
      { midi: 64, beats: 0.5, lyric: 'Mi' },
      { midi: 60, beats: 0.5, lyric: 'Do' },
      { midi: 64, beats: 2, lyric: 'Mi' },
      { midi: 62, beats: 1, lyric: 'Re' },
      { midi: 60, beats: 2, lyric: 'Do' },
      { midi: 57, beats: 1, lyric: 'La' },
      { midi: 55, beats: 2, lyric: 'Sol' },
      { midi: 55, beats: 1, lyric: 'Sol' },
      { midi: 60, beats: 2, lyric: 'Do' },
      { midi: 64, beats: 0.5, lyric: 'Mi' },
      { midi: 60, beats: 0.5, lyric: 'Do' },
      { midi: 64, beats: 2, lyric: 'Mi' },
      { midi: 62, beats: 1, lyric: 'Re' },
      { midi: 67, beats: 3, lyric: 'Sol' },
    ],
    chords: [
      { startBeat: 1, midis: C_MAJ, label: 'Do' },
      { startBeat: 7, midis: F_MAJ, label: 'Fa' },
      { startBeat: 10, midis: C_MAJ, label: 'Do' },
      { startBeat: 19, midis: G_MAJ, label: 'Sol' },
    ],
  },
  {
    id: 'dannyBoy',
    title: 'Danny Boy (Londonderry Air)',
    bpm: 72,
    description: 'Balada irlandesa tradicional; ideal para trabajar arcos melódicos amplios y expresividad.',
    notes: [
      { midi: 59, beats: 1, lyric: 'Si' },
      { midi: 60, beats: 1, lyric: 'Do' },
      { midi: 62, beats: 1, lyric: 'Re' },
      { midi: 64, beats: 1.5, lyric: 'Mi' },
      { midi: 62, beats: 0.5, lyric: 'Re' },
      { midi: 64, beats: 1, lyric: 'Mi' },
      { midi: 69, beats: 1, lyric: 'La' },
      { midi: 67, beats: 1, lyric: 'Sol' },
      { midi: 64, beats: 1, lyric: 'Mi' },
      { midi: 62, beats: 1, lyric: 'Re' },
      { midi: 60, beats: 2, lyric: 'Do' },
      { midi: 57, beats: 2, lyric: 'La' },
    ],
    chords: [
      { startBeat: 0, midis: G_MAJ, label: 'Sol' },
      { startBeat: 3, midis: C_MAJ, label: 'Do' },
      { startBeat: 6, midis: F_MAJ, label: 'Fa' },
      { startBeat: 10, midis: A_MIN, label: 'Lam' },
    ],
  },
  {
    id: 'sakura',
    title: 'Sakura Sakura (tradicional japonés)',
    bpm: 80,
    description: 'Escala pentatónica japonesa (La-Si-Do-Mi-Fa); entrena semitonos delicados y silencio limpio.',
    notes: [
      { midi: 69, beats: 1, lyric: 'Sa-' },
      { midi: 69, beats: 1, lyric: 'ku-' },
      { midi: 71, beats: 2, lyric: 'ra' },
      { midi: 69, beats: 1, lyric: 'Sa-' },
      { midi: 69, beats: 1, lyric: 'ku-' },
      { midi: 71, beats: 2, lyric: 'ra' },
      { midi: 69, beats: 1, lyric: 'Ya-' },
      { midi: 71, beats: 1, lyric: 'yo-' },
      { midi: 72, beats: 1, lyric: 'i' },
      { midi: 71, beats: 1, lyric: 'no' },
      { midi: 69, beats: 1, lyric: 'so-' },
      { midi: 71, beats: 0.5, lyric: 'ra' },
      { midi: 69, beats: 0.5, lyric: 'wa' },
      { midi: 65, beats: 2, lyric: 'haa' },
    ],
    chords: [
      { startBeat: 0, midis: A_MIN, label: 'Lam' },
      { startBeat: 4, midis: E_MIN, label: 'Mim' },
      { startBeat: 8, midis: A_MIN, label: 'Lam' },
      { startBeat: 12, midis: D_MIN, label: 'Rem' },
    ],
  },
  {
    id: 'baladaPentatonica',
    title: 'Balada Pentatónica del Alba',
    bpm: 84,
    description: 'Estudio cantable sobre progresión I-V-vi-IV; ideal para conectar voz de pecho y resonancia.',
    notes: [
      { midi: 60, beats: 1, lyric: 'Des-' },
      { midi: 62, beats: 1, lyric: 'pier-' },
      { midi: 64, beats: 1, lyric: 'ta' },
      { midi: 67, beats: 1, lyric: 'el' },
      { midi: 67, beats: 2, lyric: 'dí-a' },
      { midi: 64, beats: 1, lyric: 'con' },
      { midi: 62, beats: 1, lyric: 'cal-ma' },
      { midi: 64, beats: 1, lyric: 'y' },
      { midi: 67, beats: 1, lyric: 'luz' },
      { midi: 69, beats: 1.5, lyric: 'en' },
      { midi: 67, beats: 0.5, lyric: 'tu' },
      { midi: 64, beats: 1, lyric: 'ca-' },
      { midi: 62, beats: 1, lyric: 'mi-' },
      { midi: 60, beats: 2, lyric: 'no' },
    ],
    chords: [
      { startBeat: 0, midis: C_MAJ, label: 'Do' },
      { startBeat: 4, midis: G_MAJ, label: 'Sol' },
      { startBeat: 8, midis: A_MIN, label: 'Lam' },
      { startBeat: 12, midis: F_MAJ, label: 'Fa' },
      { startBeat: 14, midis: C_MAJ, label: 'Do' },
    ],
  },
  {
    id: 'solfeoSaltos',
    title: 'Estudio de Solfeo (terceras y quintas)',
    bpm: 90,
    description: 'Ejercicio musical cantado en Do mayor que combina escalas, terceras y saltos de quinta.',
    notes: [
      { midi: 60, beats: 1, lyric: 'Do' },
      { midi: 64, beats: 1, lyric: 'Mi' },
      { midi: 62, beats: 1, lyric: 'Re' },
      { midi: 65, beats: 1, lyric: 'Fa' },
      { midi: 64, beats: 1, lyric: 'Mi' },
      { midi: 67, beats: 1, lyric: 'Sol' },
      { midi: 65, beats: 1, lyric: 'Fa' },
      { midi: 69, beats: 1, lyric: 'La' },
      { midi: 67, beats: 1, lyric: 'Sol' },
      { midi: 72, beats: 1, lyric: 'Do5' },
      { midi: 71, beats: 1, lyric: 'Si' },
      { midi: 67, beats: 1, lyric: 'Sol' },
      { midi: 65, beats: 1, lyric: 'Fa' },
      { midi: 62, beats: 1, lyric: 'Re' },
      { midi: 60, beats: 2, lyric: 'Do' },
    ],
    chords: [
      { startBeat: 0, midis: C_MAJ, label: 'Do' },
      { startBeat: 2, midis: D_MIN, label: 'Rem' },
      { startBeat: 4, midis: C_MAJ, label: 'Do' },
      { startBeat: 6, midis: F_MAJ, label: 'Fa' },
      { startBeat: 8, midis: C_MAJ, label: 'Do' },
      { startBeat: 10, midis: G_MAJ, label: 'Sol' },
      { startBeat: 14, midis: C_MAJ, label: 'Do' },
    ],
  },
];

export const EAR_INTERVALS: IntervalDef[] = [
  {
    id: 'M3',
    semitones: 4,
    label: '3ª mayor',
    example: 'Do → Mi',
    explanation: 'La 3ª mayor tiene 4 semitonos (como Do→Mi) y suena luminosa y abierta.',
  },
  {
    id: 'P5',
    semitones: 7,
    label: '5ª justa',
    example: 'Do → Sol',
    explanation: 'La 5ª justa tiene 7 semitonos (como Do→Sol); es un salto estable y resonante.',
  },
  {
    id: 'P8',
    semitones: 12,
    label: '8ª justa',
    example: 'Do4 → Do5',
    explanation: 'La 8ª justa tiene 12 semitonos (como Do4→Do5): es la misma nota al doble de frecuencia.',
  },
];

export const EAR_INTERVALS_FULL: IntervalDef[] = [
  {
    id: 'm2',
    semitones: 1,
    label: '2ª menor',
    example: 'Do → Do#',
    explanation: '1 semitono: la distancia mínima, tensa y cercana (como el motivo de Tiburón).',
  },
  {
    id: 'M2',
    semitones: 2,
    label: '2ª mayor',
    example: 'Do → Re',
    explanation: '2 semitonos (un tono entero): el primer paso natural de una escala mayor.',
  },
  {
    id: 'm3',
    semitones: 3,
    label: '3ª menor',
    example: 'Do → Re#',
    explanation: '3 semitonos: aporta color melancólico e íntimo (inicio de Greensleeves).',
  },
  {
    id: 'M3',
    semitones: 4,
    label: '3ª mayor',
    example: 'Do → Mi',
    explanation: '4 semitonos: intervalo luminoso y abierto que define los acordes mayores.',
  },
  {
    id: 'P4',
    semitones: 5,
    label: '4ª justa',
    example: 'Do → Fa',
    explanation: '5 semitonos: salto firme y decidido (como el inicio de Auld Lang Syne).',
  },
  {
    id: 'TT',
    semitones: 6,
    label: 'Tritono (4ª aum.)',
    example: 'Do → Fa#',
    explanation: '6 semitonos: divide la octava en dos mitades exactas y genera tensión.',
  },
  {
    id: 'P5',
    semitones: 7,
    label: '5ª justa',
    example: 'Do → Sol',
    explanation: '7 semitonos: salto muy estable y resonante (como Estrellita).',
  },
  {
    id: 'm6',
    semitones: 8,
    label: '6ª menor',
    example: 'Do → Sol#',
    explanation: '8 semitonos: intervalo amplio de carácter expresivo y nostálgico.',
  },
  {
    id: 'M6',
    semitones: 9,
    label: '6ª mayor',
    example: 'Do → La',
    explanation: '9 semitonos: salto cálido y cantable, habitual en melodías clásicas.',
  },
  {
    id: 'm7',
    semitones: 10,
    label: '7ª menor',
    example: 'Do → La#',
    explanation: '10 semitonos: color azulado y ligeramente abierto, típico de acordes de 7ª.',
  },
  {
    id: 'M7',
    semitones: 11,
    label: '7ª mayor',
    example: 'Do → Si',
    explanation: '11 semitonos: roza la octava y pide resolver un semitono hacia arriba.',
  },
  {
    id: 'P8',
    semitones: 12,
    label: '8ª justa',
    example: 'Do4 → Do5',
    explanation: '12 semitonos: la misma nota al doble de frecuencia, fusión casi perfecta.',
  },
];

export const JUMP_VERIFIER_INTERVALS: IntervalDef[] = EAR_INTERVALS_FULL.filter((i) =>
  ['M3', 'P4', 'P5', 'M6', 'P8'].includes(i.id)
);

export const CHORD_PRESETS = {
  E_MIN,
};

export interface EarScaleDef {
  id: string;
  label: string;
  difficulty: 'basico' | 'intermedio' | 'avanzado';
  semitones: number[];
  character: string;
}

export const EAR_SCALES: EarScaleDef[] = [
  { id: 'major', label: 'Escala Mayor (Jónica)', difficulty: 'basico', semitones: [0, 2, 4, 5, 7, 9, 11, 12], character: 'Luminosa, estable y resuelta.' },
  { id: 'minor_nat', label: 'Menor Natural (Eólica)', difficulty: 'basico', semitones: [0, 2, 3, 5, 7, 8, 10, 12], character: 'Melancólica e introspectiva.' },
  { id: 'pent_maj', label: 'Pentatónica Mayor', difficulty: 'basico', semitones: [0, 2, 4, 7, 9, 12], character: 'Abierta, folclórica y sin tensiones.' },
  { id: 'pent_min', label: 'Pentatónica Menor', difficulty: 'intermedio', semitones: [0, 3, 5, 7, 10, 12], character: 'Expresiva, base del rock, blues y andino.' },
  { id: 'minor_harm', label: 'Menor Armónica', difficulty: 'intermedio', semitones: [0, 2, 3, 5, 7, 8, 11, 12], character: 'Salto exótico de 2ª aumentada antes de la tónica.' },
  { id: 'dorian', label: 'Modo Dórico', difficulty: 'avanzado', semitones: [0, 2, 3, 5, 7, 9, 10, 12], character: 'Menor con sexta mayor luminosa y moderna.' },
  { id: 'mixolydian', label: 'Modo Mixolidio', difficulty: 'avanzado', semitones: [0, 2, 4, 5, 7, 9, 10, 12], character: 'Mayor con séptima menor de carácter festivo.' },
  { id: 'blues', label: 'Escala de Blues', difficulty: 'avanzado', semitones: [0, 3, 5, 6, 7, 10, 12], character: 'Incluye la nota blue (quinta disminuida).' },
];

export interface EarMelodyDef {
  id: string;
  label: string;
  difficulty: 'basico' | 'intermedio' | 'avanzado';
  patternLabel: string;
  offsets: number[];
  hint: string;
}

export const EAR_MELODIES: EarMelodyDef[] = [
  { id: 'm-sube3', label: 'Grado conjunto ascendente', difficulty: 'basico', patternLabel: 'Do - Re - Mi', offsets: [0, 2, 4], hint: 'Tres pasos seguidos hacia arriba.' },
  { id: 'm-baja3', label: 'Grado conjunto descendente', difficulty: 'basico', patternLabel: 'Mi - Re - Do', offsets: [4, 2, 0], hint: 'Desciende paso a paso hasta reposar.' },
  { id: 'm-triada', label: 'Arpegio mayor ascendente', difficulty: 'basico', patternLabel: 'Do - Mi - Sol', offsets: [0, 4, 7], hint: 'Salto alegre en forma de acorde mayor.' },
  { id: 'm-vaiven', label: 'Vaivén sobre tónica', difficulty: 'basico', patternLabel: 'Do - Re - Do - Sol', offsets: [0, 2, 0, 7], hint: 'Regresa al inicio antes de saltar una quinta.' },
  { id: 'm-menor', label: 'Arpegio menor completo', difficulty: 'intermedio', patternLabel: 'Do - Mib - Sol - Mib', offsets: [0, 3, 7, 3], hint: 'Tercera menor nostálgica que sube y vuelve.' },
  { id: 'm-quinta', label: 'Salto de quinta y descenso', difficulty: 'intermedio', patternLabel: 'Do - Sol - Fa - Mi', offsets: [0, 7, 5, 4], hint: 'Salto amplio inicial seguido de descenso suave.' },
  { id: 'm-cuarta', label: 'Llamada de cuarta justa', difficulty: 'intermedio', patternLabel: 'Do - Fa - Mi - Re', offsets: [0, 5, 4, 2], hint: 'Abre como una marcha y baja gradualmente.' },
  { id: 'm-sexta', label: 'Arco con sexta mayor', difficulty: 'avanzado', patternLabel: 'Do - La - Sol - Mi', offsets: [0, 9, 7, 4], hint: 'Salto amplio luminoso seguido de reposo en tercera.' },
  { id: 'm-octava', label: 'Salto a octava y retorno', difficulty: 'avanzado', patternLabel: 'Do - Do5 - Sol - Do', offsets: [0, 12, 7, 0], hint: 'Llega al agudo máximo y cae por la quinta.' },
  { id: 'm-cromatico', label: 'Bordadura cromática', difficulty: 'avanzado', patternLabel: 'Do - Si - Do - Re', offsets: [0, -1, 0, 2], hint: 'Roza un semitono abajo antes de subir.' },
];

export interface KaraokeTrack {
  id: string;
  title: string;
  artist: string;
  /** ID insertable, verificado con oEmbed y playable_in_embed el 08/12/2026. */
  videoId: string;
  channel: string;
  kind: 'karaoke' | 'referencia';
  /** Karaoke que su autor no deja insertar: solo se abre en YouTube. */
  externalKaraokeId?: string;
  tip: string;
}

// Solo enlaces a YouTube: ni letras ni audio protegidos viven en el repositorio.
export const YOUTUBE_KARAOKE_TRACKS: KaraokeTrack[] = [
  {
    id: 'doctorado',
    title: 'El Doctorado',
    artist: 'Tony Dize',
    videoId: 'LSbeEi2ryeQ',
    channel: 'Party Tyme Karaoke en Español',
    kind: 'karaoke',
    tip: 'Frases habladas y rápidas: marca las consonantes y toma aire antes del coro.',
  },
  {
    id: 'snowman',
    title: 'Snowman',
    artist: 'Sia',
    videoId: 'chgUArPg0ZQ',
    channel: 'EdKara',
    kind: 'karaoke',
    tip: 'Si el coro queda alto, cántalo una octava abajo y mantén el aire parejo.',
  },
  {
    id: 'ninachay',
    title: 'Niñachay',
    artist: 'William Luna',
    videoId: 'zPLZ60KyrxU',
    channel: 'Party Tyme Karaoke en Español',
    kind: 'karaoke',
    tip: 'Balada andina: liga las vocales y no cortes la nota al final de la frase.',
  },
  {
    id: 'una-noche',
    title: 'Una Noche',
    artist: 'Tommy Portugal',
    videoId: 'cMCJdolePHI',
    channel: 'Tommy Portugal (concierto oficial)',
    kind: 'referencia',
    externalKaraokeId: 'RMbTptfKBBQ',
    tip: 'Aquí suena con voz: sigue el ritmo y luego abre el karaoke para cantarla sin guía.',
  },
  {
    id: 'contigo-peru',
    title: 'Contigo Perú',
    artist: 'Augusto Polo Campos',
    videoId: '3lVMsQU4roA',
    channel: 'Dabralke',
    kind: 'karaoke',
    tip: 'Vals criollo en tres tiempos: apoya el primer pulso de cada compás.',
  },
  {
    id: 'mi-peru',
    title: 'Mi Perú',
    artist: 'Manuel Raygada',
    videoId: 'SKbv5fnjZQI',
    channel: 'Éxitos Karaoke',
    kind: 'karaoke',
    tip: 'Prepara el aire antes de las notas largas del estribillo.',
  },
];

export function youtubeEmbedUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`;
}

export function youtubeWatchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

/** Acepta un enlace de YouTube (watch, youtu.be, shorts, embed) o un ID suelto; si no, null. */
export function parseYoutubeId(input: string): string | null {
  const raw = input.trim();
  if (/^[\w-]{11}$/.test(raw)) return raw;
  const m = raw.match(
    /^(?:https?:\/\/)?(?:www\.|m\.|music\.)?(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})(?![\w-])/
  );
  return m ? m[1] : null;
}

export function getSongDifficulty(song: GuidedSong): 'basico' | 'intermedio' | 'avanzado' {
  const midis = song.notes.map((n) => n.midi);
  const span = Math.max(...midis) - Math.min(...midis);
  if (song.notes.length <= 20 && span <= 9 && song.bpm <= 108) return 'basico';
  if (song.notes.length <= 36 && span <= 12) return 'intermedio';
  return 'avanzado';
}
