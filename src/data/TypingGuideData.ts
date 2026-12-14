export type FingerZoneId =
  | 'l-pinky'
  | 'l-ring'
  | 'l-middle'
  | 'l-index'
  | 'thumb'
  | 'r-index'
  | 'r-middle'
  | 'r-ring'
  | 'r-pinky';

export type TypingTechnique = 'ten' | 'large-hands' | 'free';

export type KeyDirection = 'home' | 'up' | 'down' | 'in' | 'out' | 'up-in' | 'down-in' | 'space';

export interface FingerZoneMeta {
  id: FingerZoneId;
  hand: 'left' | 'right' | 'both';
  shortLabel: string;
  label: string;
  homeKey: string;
  homeLabel: string;
}

export interface VkbdKeySpec {
  id: string;
  label: string;
  subLabel?: string;
  finger: FingerZoneId;
  width?: 'std' | 'md' | 'lg' | 'xl' | 'space';
  isHome?: boolean;
  hasBump?: boolean;
}

export interface KeystrokeGuide {
  char: string;
  primaryKeyId: string | null;
  fingerId: FingerZoneId | null;
  homeKey: string | null;
  direction: KeyDirection;
  needsShift: 'left' | 'right' | null;
  deadKey: 'acute' | 'diaeresis' | null;
  pathLabel: string;
  instruction: string;
  largeHandsTip: string | null;
}

export interface TypingCourseLesson {
  id: string;
  order: number;
  title: string;
  subtitle: string;
  newKeys: string[];
  allowedChars: string;
  anchorRule: string;
  targetAcc: number;
  drills: string[];
}

export const HOME_ROW_KEYS: readonly string[] = ['a', 's', 'd', 'f', 'j', 'k', 'l', 'ñ'];

export const FINGER_ZONES: Record<FingerZoneId, FingerZoneMeta> = {
  'l-pinky': {
    id: 'l-pinky',
    hand: 'left',
    shortLabel: 'Meñique',
    label: 'Meñique izq.',
    homeKey: 'a',
    homeLabel: 'A',
  },
  'l-ring': {
    id: 'l-ring',
    hand: 'left',
    shortLabel: 'Anular',
    label: 'Anular izq.',
    homeKey: 's',
    homeLabel: 'S',
  },
  'l-middle': {
    id: 'l-middle',
    hand: 'left',
    shortLabel: 'Medio',
    label: 'Medio izq.',
    homeKey: 'd',
    homeLabel: 'D',
  },
  'l-index': {
    id: 'l-index',
    hand: 'left',
    shortLabel: 'Índice',
    label: 'Índice izq.',
    homeKey: 'f',
    homeLabel: 'F',
  },
  thumb: {
    id: 'thumb',
    hand: 'both',
    shortLabel: 'Pulgares',
    label: 'Pulgar (Espacio)',
    homeKey: ' ',
    homeLabel: 'ESPACIO',
  },
  'r-index': {
    id: 'r-index',
    hand: 'right',
    shortLabel: 'Índice',
    label: 'Índice der.',
    homeKey: 'j',
    homeLabel: 'J',
  },
  'r-middle': {
    id: 'r-middle',
    hand: 'right',
    shortLabel: 'Medio',
    label: 'Medio der.',
    homeKey: 'k',
    homeLabel: 'K',
  },
  'r-ring': {
    id: 'r-ring',
    hand: 'right',
    shortLabel: 'Anular',
    label: 'Anular der.',
    homeKey: 'l',
    homeLabel: 'L',
  },
  'r-pinky': {
    id: 'r-pinky',
    hand: 'right',
    shortLabel: 'Meñique',
    label: 'Meñique der.',
    homeKey: 'ñ',
    homeLabel: 'Ñ',
  },
};

export const ESP_LAA_ROWS: readonly (readonly VkbdKeySpec[])[] = [
  [
    { id: '|', label: '|', subLabel: '°', finger: 'l-pinky' },
    { id: '1', label: '1', subLabel: '!', finger: 'l-pinky' },
    { id: '2', label: '2', subLabel: '"', finger: 'l-ring' },
    { id: '3', label: '3', subLabel: '#', finger: 'l-middle' },
    { id: '4', label: '4', subLabel: '$', finger: 'l-index' },
    { id: '5', label: '5', subLabel: '%', finger: 'l-index' },
    { id: '6', label: '6', subLabel: '&', finger: 'r-index' },
    { id: '7', label: '7', subLabel: '/', finger: 'r-index' },
    { id: '8', label: '8', subLabel: '(', finger: 'r-middle' },
    { id: '9', label: '9', subLabel: ')', finger: 'r-ring' },
    { id: '0', label: '0', subLabel: '=', finger: 'r-pinky' },
    { id: "'", label: "'", subLabel: '?', finger: 'r-pinky' },
    { id: '¿', label: '¿', subLabel: '¡', finger: 'r-pinky' },
    { id: 'backspace', label: 'Borrar', finger: 'r-pinky', width: 'lg' },
  ],
  [
    { id: 'tab', label: 'Tab', finger: 'l-pinky', width: 'md' },
    { id: 'q', label: 'Q', finger: 'l-pinky' },
    { id: 'w', label: 'W', finger: 'l-ring' },
    { id: 'e', label: 'E', finger: 'l-middle' },
    { id: 'r', label: 'R', finger: 'l-index' },
    { id: 't', label: 'T', finger: 'l-index' },
    { id: 'y', label: 'Y', finger: 'r-index' },
    { id: 'u', label: 'U', finger: 'r-index' },
    { id: 'i', label: 'I', finger: 'r-middle' },
    { id: 'o', label: 'O', finger: 'r-ring' },
    { id: 'p', label: 'P', finger: 'r-pinky' },
    { id: '´', label: '´', subLabel: '¨', finger: 'r-pinky' },
    { id: '+', label: '+', subLabel: '*', finger: 'r-pinky' },
  ],
  [
    { id: 'caps', label: 'Bloq', finger: 'l-pinky', width: 'md' },
    { id: 'a', label: 'A', finger: 'l-pinky', isHome: true },
    { id: 's', label: 'S', finger: 'l-ring', isHome: true },
    { id: 'd', label: 'D', finger: 'l-middle', isHome: true },
    { id: 'f', label: 'F', finger: 'l-index', isHome: true, hasBump: true },
    { id: 'g', label: 'G', finger: 'l-index' },
    { id: 'h', label: 'H', finger: 'r-index' },
    { id: 'j', label: 'J', finger: 'r-index', isHome: true, hasBump: true },
    { id: 'k', label: 'K', finger: 'r-middle', isHome: true },
    { id: 'l', label: 'L', finger: 'r-ring', isHome: true },
    { id: 'ñ', label: 'Ñ', finger: 'r-pinky', isHome: true },
    { id: '{', label: '{', subLabel: '[', finger: 'r-pinky' },
    { id: '}', label: '}', subLabel: ']', finger: 'r-pinky' },
    { id: 'enter', label: 'Entrar', finger: 'r-pinky', width: 'lg' },
  ],
  [
    { id: 'shift-l', label: 'Shift', finger: 'l-pinky', width: 'md' },
    { id: '<', label: '<', subLabel: '>', finger: 'l-pinky' },
    { id: 'z', label: 'Z', finger: 'l-pinky' },
    { id: 'x', label: 'X', finger: 'l-ring' },
    { id: 'c', label: 'C', finger: 'l-middle' },
    { id: 'v', label: 'V', finger: 'l-index' },
    { id: 'b', label: 'B', finger: 'l-index' },
    { id: 'n', label: 'N', finger: 'r-index' },
    { id: 'm', label: 'M', finger: 'r-index' },
    { id: ',', label: ',', subLabel: ';', finger: 'r-middle' },
    { id: '.', label: '.', subLabel: ':', finger: 'r-ring' },
    { id: '-', label: '-', subLabel: '_', finger: 'r-pinky' },
    { id: 'shift-r', label: 'Shift', finger: 'r-pinky', width: 'xl' },
  ],
  [{ id: ' ', label: 'ESPACIO', finger: 'thumb', width: 'space', isHome: true }],
];

export const LARGE_HANDS_TIPS: readonly { title: string; detail: string }[] = [
  {
    title: 'Curva suave en las yemas',
    detail: 'Pisa con la punta del dedo y no con el dedo plano: así evitas rozar dos teclas vecinas en teclados compactos.',
  },
  {
    title: 'Abre un poco el ángulo de muñecas',
    detail: 'No pegues los codos al torso; dejar espacio natural alinea los dedos grandes sin amontonar F y J.',
  },
  {
    title: 'Adapta teclas extremas sin perder el regreso',
    detail: 'Si el meñique se tensa en tilde, guion o P, puedes apoyarte con el anular y volver enseguida a las marcas de F y J.',
  },
];

interface KeyBehavior {
  keyId: string;
  finger: FingerZoneId;
  direction: KeyDirection;
  needsShift?: boolean;
}

const KEY_INFO_BY_ID: Record<string, { finger: FingerZoneId; direction: KeyDirection }> = {
  '|': { finger: 'l-pinky', direction: 'up' },
  '1': { finger: 'l-pinky', direction: 'up' },
  '2': { finger: 'l-ring', direction: 'up' },
  '3': { finger: 'l-middle', direction: 'up' },
  '4': { finger: 'l-index', direction: 'up' },
  '5': { finger: 'l-index', direction: 'up-in' },
  '6': { finger: 'r-index', direction: 'up-in' },
  '7': { finger: 'r-index', direction: 'up' },
  '8': { finger: 'r-middle', direction: 'up' },
  '9': { finger: 'r-ring', direction: 'up' },
  '0': { finger: 'r-pinky', direction: 'up' },
  "'": { finger: 'r-pinky', direction: 'up' },
  '¿': { finger: 'r-pinky', direction: 'up' },
  q: { finger: 'l-pinky', direction: 'up' },
  w: { finger: 'l-ring', direction: 'up' },
  e: { finger: 'l-middle', direction: 'up' },
  r: { finger: 'l-index', direction: 'up' },
  t: { finger: 'l-index', direction: 'up-in' },
  y: { finger: 'r-index', direction: 'up-in' },
  u: { finger: 'r-index', direction: 'up' },
  i: { finger: 'r-middle', direction: 'up' },
  o: { finger: 'r-ring', direction: 'up' },
  p: { finger: 'r-pinky', direction: 'up' },
  '´': { finger: 'r-pinky', direction: 'up' },
  '+': { finger: 'r-pinky', direction: 'up' },
  a: { finger: 'l-pinky', direction: 'home' },
  s: { finger: 'l-ring', direction: 'home' },
  d: { finger: 'l-middle', direction: 'home' },
  f: { finger: 'l-index', direction: 'home' },
  g: { finger: 'l-index', direction: 'in' },
  h: { finger: 'r-index', direction: 'in' },
  j: { finger: 'r-index', direction: 'home' },
  k: { finger: 'r-middle', direction: 'home' },
  l: { finger: 'r-ring', direction: 'home' },
  ñ: { finger: 'r-pinky', direction: 'home' },
  '{': { finger: 'r-pinky', direction: 'out' },
  '}': { finger: 'r-pinky', direction: 'out' },
  '<': { finger: 'l-pinky', direction: 'down' },
  z: { finger: 'l-pinky', direction: 'down' },
  x: { finger: 'l-ring', direction: 'down' },
  c: { finger: 'l-middle', direction: 'down' },
  v: { finger: 'l-index', direction: 'down' },
  b: { finger: 'l-index', direction: 'down-in' },
  n: { finger: 'r-index', direction: 'down-in' },
  m: { finger: 'r-index', direction: 'down' },
  ',': { finger: 'r-middle', direction: 'down' },
  '.': { finger: 'r-ring', direction: 'down' },
  '-': { finger: 'r-pinky', direction: 'down' },
  ' ': { finger: 'thumb', direction: 'space' },
};

const SHIFTED_SYMBOLS_LAA: Record<string, string> = {
  '°': '|',
  '!': '1',
  '"': '2',
  '#': '3',
  $: '4',
  '%': '5',
  '&': '6',
  '/': '7',
  '(': '8',
  ')': '9',
  '=': '0',
  '?': "'",
  '¡': '¿',
  '*': '+',
  '[': '{',
  ']': '}',
  '>': '<',
  ';': ',',
  ':': '.',
  _: '-',
};

const ALT_SYMBOLS_LAA: Record<string, string> = {
  '@': 'q',
  '\\': "'",
  '~': '+',
  '^': '{',
  '¬': '|',
};

const DEAD_KEY_VOWELS: Record<string, { base: string; deadKey: 'acute' | 'diaeresis'; upper: boolean }> = {
  á: { base: 'a', deadKey: 'acute', upper: false },
  é: { base: 'e', deadKey: 'acute', upper: false },
  í: { base: 'i', deadKey: 'acute', upper: false },
  ó: { base: 'o', deadKey: 'acute', upper: false },
  ú: { base: 'u', deadKey: 'acute', upper: false },
  Á: { base: 'a', deadKey: 'acute', upper: true },
  É: { base: 'e', deadKey: 'acute', upper: true },
  Í: { base: 'i', deadKey: 'acute', upper: true },
  Ó: { base: 'o', deadKey: 'acute', upper: true },
  Ú: { base: 'u', deadKey: 'acute', upper: true },
  ü: { base: 'u', deadKey: 'diaeresis', upper: false },
  Ü: { base: 'u', deadKey: 'diaeresis', upper: true },
};

const LARGE_HANDS_OUTER_KEYS = new Set(['´', '+', '{', '}', '-', '0', "'", '¿', 'q', 'p', 'z', '<', '|', '1']);

const IGNORED_PHYSICAL_KEYS = new Set([
  'Dead',
  'Shift',
  'Control',
  'Alt',
  'AltGraph',
  'Meta',
  'CapsLock',
  'Tab',
  'Escape',
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Home',
  'End',
  'PageUp',
  'PageDown',
  'Insert',
  'Delete',
  'Process',
  'Unidentified',
]);

function oppositeShiftFor(finger: FingerZoneId): 'left' | 'right' | null {
  const hand = FINGER_ZONES[finger].hand;
  if (hand === 'left') return 'right';
  if (hand === 'right') return 'left';
  return null;
}

function directionArrow(dir: KeyDirection, hand: 'left' | 'right' | 'both'): string {
  switch (dir) {
    case 'up':
      return '↑';
    case 'down':
      return '↓';
    case 'in':
      return hand === 'right' ? '←' : '→';
    case 'out':
      return hand === 'left' ? '←' : '→';
    case 'up-in':
      return hand === 'right' ? '↑←' : '↑→';
    case 'down-in':
      return hand === 'right' ? '↓←' : '↓→';
    default:
      return '';
  }
}

function directionVerb(dir: KeyDirection): string {
  switch (dir) {
    case 'up':
      return 'sube';
    case 'down':
      return 'baja';
    case 'in':
      return 'estira al centro';
    case 'out':
      return 'alcanza afuera';
    case 'up-in':
      return 'sube en diagonal';
    case 'down-in':
      return 'baja en diagonal';
    default:
      return 'pulsa';
  }
}

function resolveBaseBehavior(char: string): {
  behavior: KeyBehavior | null;
  deadKey: 'acute' | 'diaeresis' | null;
  altGrHint: boolean;
} {
  if (!char) return { behavior: null, deadKey: null, altGrHint: false };

  const deadInfo = DEAD_KEY_VOWELS[char];
  if (deadInfo) {
    const info = KEY_INFO_BY_ID[deadInfo.base];
    return {
      behavior: { keyId: deadInfo.base, finger: info.finger, direction: info.direction, needsShift: deadInfo.upper },
      deadKey: deadInfo.deadKey,
      altGrHint: false,
    };
  }

  if (KEY_INFO_BY_ID[char]) {
    const info = KEY_INFO_BY_ID[char];
    return {
      behavior: { keyId: char, finger: info.finger, direction: info.direction, needsShift: false },
      deadKey: null,
      altGrHint: false,
    };
  }

  const low = char.toLowerCase();
  if (low !== char && KEY_INFO_BY_ID[low]) {
    const info = KEY_INFO_BY_ID[low];
    return {
      behavior: { keyId: low, finger: info.finger, direction: info.direction, needsShift: true },
      deadKey: null,
      altGrHint: false,
    };
  }

  if (SHIFTED_SYMBOLS_LAA[char]) {
    const baseId = SHIFTED_SYMBOLS_LAA[char];
    const info = KEY_INFO_BY_ID[baseId];
    return {
      behavior: { keyId: baseId, finger: info.finger, direction: info.direction, needsShift: true },
      deadKey: null,
      altGrHint: false,
    };
  }

  if (ALT_SYMBOLS_LAA[char]) {
    const baseId = ALT_SYMBOLS_LAA[char];
    const info = KEY_INFO_BY_ID[baseId];
    return {
      behavior: { keyId: baseId, finger: info.finger, direction: info.direction, needsShift: false },
      deadKey: null,
      altGrHint: true,
    };
  }

  return { behavior: null, deadKey: null, altGrHint: false };
}

export function resolveKeystrokeGuide(char: string, technique: TypingTechnique): KeystrokeGuide {
  if (!char) {
    return {
      char: '',
      primaryKeyId: null,
      fingerId: null,
      homeKey: null,
      direction: 'home',
      needsShift: null,
      deadKey: null,
      pathLabel: 'Ronda completada',
      instruction: 'Ronda completada. Descansa las manos sobre A S D F y J K L Ñ.',
      largeHandsTip: null,
    };
  }

  const { behavior, deadKey, altGrHint } = resolveBaseBehavior(char);
  if (!behavior) {
    return {
      char,
      primaryKeyId: null,
      fingerId: null,
      homeKey: null,
      direction: 'out',
      needsShift: null,
      deadKey: null,
      pathLabel: `«${char}»`,
      instruction: `Ubica «${char}» en tu teclado y regresa enseguida a F y J.`,
      largeHandsTip: null,
    };
  }

  const zone = FINGER_ZONES[behavior.finger];
  const keyDisplay = behavior.keyId === ' ' ? 'ESPACIO' : behavior.keyId.toUpperCase();
  const needsShift = behavior.needsShift ? oppositeShiftFor(behavior.finger) : null;

  if (technique === 'free') {
    const freeSteps = deadKey
      ? `1) ${deadKey === 'diaeresis' ? 'Shift + ´' : '´'}  2) ${needsShift ? 'Shift + ' : ''}${keyDisplay}`
      : needsShift
        ? `Shift + ${keyDisplay}`
        : altGrHint
          ? `AltGr + ${keyDisplay}`
          : keyDisplay;
    return {
      char,
      primaryKeyId: behavior.keyId,
      fingerId: null,
      homeKey: null,
      direction: behavior.direction,
      needsShift,
      deadKey,
      pathLabel: freeSteps,
      instruction: `Sin guía de dedos: pulsa ${freeSteps} con el dedo que prefieras.`,
      largeHandsTip: null,
    };
  }

  let pathLabel = '';
  let instruction = '';

  if (behavior.direction === 'space') {
    pathLabel = 'Pulgar → ESPACIO';
    instruction = 'Pulgar: da un toque suave en ESPACIO sin despegar los demás dedos de la fila base.';
  } else if (deadKey) {
    const deadText = deadKey === 'diaeresis' ? 'Shift izq. + ´' : '´';
    const secondPart = needsShift
      ? `${needsShift === 'left' ? 'Shift izq.' : 'Shift der.'} + ${keyDisplay}`
      : keyDisplay;
    pathLabel = `1) ${deadText}  2) ${secondPart}`;
    instruction = `2 pasos: primero ${deadText} (meñique der., sube desde Ñ y vuelve), luego ${secondPart} (${zone.label}).`;
  } else if (altGrHint) {
    pathLabel = `AltGr + ${keyDisplay}`;
    instruction = `Mantén AltGr con pulgar derecho y pulsa ${keyDisplay} con ${zone.label}; vuelve a ${zone.homeLabel}.`;
  } else if (needsShift) {
    const shiftLabel = needsShift === 'left' ? 'Shift izq.' : 'Shift der.';
    const shiftHome = needsShift === 'left' ? 'A' : 'Ñ';
    pathLabel = `${shiftLabel} + ${keyDisplay}`;
    if (behavior.direction === 'home') {
      instruction = `Mantén ${shiftLabel} (mano opuesta) y pulsa ${keyDisplay} con ${zone.label}; vuelve a ${shiftHome} y ${zone.homeLabel}.`;
    } else {
      instruction = `Mantén ${shiftLabel} y ${directionVerb(behavior.direction)} con ${zone.label} de ${zone.homeLabel} a ${keyDisplay}; vuelve a ${zone.homeLabel}.`;
    }
  } else if (behavior.direction === 'home') {
    pathLabel = `${zone.homeLabel} (reposo)`;
    instruction = `${zone.label} ya descansa sobre ${zone.homeLabel}: pulsa sin mover el resto de la mano.`;
  } else {
    const arrow = directionArrow(behavior.direction, zone.hand);
    pathLabel = `${zone.homeLabel} → ${arrow} ${keyDisplay} → ${zone.homeLabel}`;
    instruction = `${zone.label}: ${directionVerb(behavior.direction)} de ${zone.homeLabel} a ${keyDisplay} y vuelve enseguida a ${zone.homeLabel}.`;
  }

  let largeHandsTip: string | null = null;
  if (technique === 'large-hands') {
    if (deadKey) {
      largeHandsTip =
        'Manos grandes: para la tecla ´ puedes apoyarte con el anular der. si el meñique se tensa, y volver a L/Ñ.';
    } else if (LARGE_HANDS_OUTER_KEYS.has(behavior.keyId)) {
      const side = zone.hand === 'left' ? 'anular izq.' : 'anular der.';
      const returnKey = zone.hand === 'left' ? 'S/A' : 'L/Ñ';
      largeHandsTip = `Manos grandes: mantén la yema curvada o apóyate con el ${side} en ${keyDisplay} y regresa a ${returnKey}.`;
    }
  }

  return {
    char,
    primaryKeyId: behavior.keyId,
    fingerId: behavior.finger,
    homeKey: zone.homeKey,
    direction: behavior.direction,
    needsShift,
    deadKey,
    pathLabel,
    instruction,
    largeHandsTip,
  };
}

export function normalizePhysicalKey(key: string): string | null {
  if (!key || IGNORED_PHYSICAL_KEYS.has(key)) return null;
  if (key === 'Backspace') return 'backspace';
  if (key === 'Enter') return 'enter';
  if (key === ' ') return ' ';

  const low = key.toLowerCase();
  if (KEY_INFO_BY_ID[low]) return low;
  if (SHIFTED_SYMBOLS_LAA[key]) return SHIFTED_SYMBOLS_LAA[key];
  if (ALT_SYMBOLS_LAA[key]) return ALT_SYMBOLS_LAA[key];
  const dead = DEAD_KEY_VOWELS[key];
  if (dead) return dead.base;
  return null;
}

export const TYPING_COURSE_LESSONS: readonly TypingCourseLesson[] = [
  {
    id: 'L1',
    order: 1,
    title: 'Anclas F y J',
    subtitle: 'Encuentra los relieves táctiles sin mirar',
    newKeys: ['F', 'J', 'Espacio'],
    allowedChars: 'fj ',
    anchorRule: 'Apoya ambos índices en los bultitos de F y J y los pulgares sobre Espacio; pulsa sin despegar las manos.',
    targetAcc: 92,
    drills: [
      'fff jjj fff jjj fjf jfj ffjj jjff',
      'fj jf ff jj fjf jfj fjj jff fj fj',
      'fjjf jffj fjfj jfjf fff jjj fj jf',
    ],
  },
  {
    id: 'L2',
    order: 2,
    title: 'Dedos medios D y K',
    subtitle: 'Activa los dedos centrales manteniendo F y J fijos',
    newKeys: ['D', 'K'],
    allowedChars: 'dfjk ',
    anchorRule: 'Deja los índices descansando sobre F y J mientras los dedos medios pulsan D y K en su sitio.',
    targetAcc: 92,
    drills: [
      'ddd kkk dfd jkj ddd kkk fdkj jkfd',
      'df jk fd kj dkf jfd fdk kdf df jk',
      'fdkj djkf kfjd jdfk dfjk kjfd fdkj',
    ],
  },
  {
    id: 'L3',
    order: 3,
    title: 'Dedos anulares S y L',
    subtitle: 'Control independiente de anulares',
    newKeys: ['S', 'L'],
    allowedChars: 'sdfjkl ',
    anchorRule: 'Los anulares descansan en S y L; evita levantar los índices de F y J cuando pulses S o L.',
    targetAcc: 92,
    drills: [
      'sss lll sds lkl sfj ljk sdlf jklf',
      'sl ls sd lk df jl fk ks lf ds sl',
      'sdf jkl fds lkj sfl djk slfd kjls',
    ],
  },
  {
    id: 'L4',
    order: 4,
    title: 'Fila base completa A y Ñ',
    subtitle: 'Los 8 dedos en su hogar',
    newKeys: ['A', 'Ñ'],
    allowedChars: 'asdfjklñ ',
    anchorRule: 'Meñiques en A y Ñ: con esto completas el hogar A S D F y J K L Ñ. Toda palabra nace y termina aquí.',
    targetAcc: 92,
    drills: [
      'aaa ñññ asdf jklñ asdf jklñ aña faja',
      'sala faja lada jala daña falla falsa',
      'la sala daña la faja la falsa falla',
    ],
  },
  {
    id: 'L5',
    order: 5,
    title: 'Estiramiento central G y H',
    subtitle: 'Salir al centro y regresar a F y J',
    newKeys: ['G', 'H'],
    allowedChars: 'asdfghjklñ ',
    anchorRule: 'Solo el índice sale: F estira a G y vuelve a F; J estira a H y vuelve a J. Los demás dedos no se mueven.',
    targetAcc: 92,
    drills: [
      'fgf jhj fgf jhj gfg hjh fghj jhgf',
      'gala hada gasa haga hallas faja gafa',
      'la hada halla la gala daña la faja',
    ],
  },
  {
    id: 'L6',
    order: 6,
    title: 'Fila superior I: R, U, E, I',
    subtitle: 'Subir una fila y volver abajo',
    newKeys: ['R', 'U', 'E', 'I'],
    allowedChars: 'asdfghjklñruei ',
    anchorRule: 'Índice izq. sube F→R y vuelve; índice der. sube J→U; medio izq. D→E; medio der. K→I. Siempre regresa a la fila base.',
    targetAcc: 92,
    drills: [
      'frf juj ded kik fre jui red fue ire',
      'fiel riel aire dura guia risa seda',
      'el aire del sur guia la rueda fiel',
    ],
  },
  {
    id: 'L7',
    order: 7,
    title: 'Fila superior II: W, O, Q, P, T, Y',
    subtitle: 'Dominar toda la fila QWERTYUIOP',
    newKeys: ['W', 'O', 'Q', 'P', 'T', 'Y'],
    allowedChars: 'asdfghjklñqwertyuiop ',
    anchorRule: 'Sube solo el dedo de cada columna (A→Q, S→W, F→T, J→Y, L→O, Ñ→P) y regresa de inmediato a su tecla base.',
    targetAcc: 92,
    drills: [
      'sws lol aqa ñpñ ftf jyj qwer tyui op',
      'quiero puerto quieto poeta tuyo poder',
      'el poeta quieto apoya su paso fuerte',
    ],
  },
  {
    id: 'L8',
    order: 8,
    title: 'Fila inferior y signos base',
    subtitle: 'Bajar sin mover la palma',
    newKeys: ['V', 'M', 'C', ',', 'X', '.', 'Z', '-', 'B', 'N'],
    allowedChars: 'asdfghjklñqwertyuiopzxcvbnm,.- ',
    anchorRule: 'Baja el dedo en línea corta (F→V/B, J→M/N, D→C, K→,, S→X, L→., A→Z, Ñ→-) y regresa arriba sin deslizar la muñeca.',
    targetAcc: 92,
    drills: [
      'fvf jmj dcd k,k sxs l.l aza fbf jnj',
      'calma, vaca, nave, zona, cambio, nube.',
      'con calma y buen ritmo, cada mano avanza bien.',
    ],
  },
  {
    id: 'L9',
    order: 9,
    title: 'Mayúsculas con Shift alterno',
    subtitle: 'Siempre con el Shift de la mano contraria',
    newKeys: ['Shift', 'A–Z'],
    allowedChars: 'asdfghjklñqwertyuiopzxcvbnm,.- ABCDEFGHIJKLMNÑOPQRSTUVWXYZ',
    anchorRule: 'Si la letra es de mano izquierda, sostén Shift derecho con meñique der.; si es de mano derecha, sostén Shift izquierdo.',
    targetAcc: 92,
    drills: [
      'Ana Lima Peru Solo Nada Mano Casa Faro',
      'Cada Dia Practico Con Calma Sin Mirar.',
      'Mano Izquierda En ASDF, Mano Derecha En JKLÑ.',
    ],
  },
  {
    id: 'L10',
    order: 10,
    title: 'Tildes y fluidez real',
    subtitle: 'Tecla muerta ´ + vocal en español',
    newKeys: ['´', 'á', 'é', 'í', 'ó', 'ú'],
    allowedChars: 'asdfghjklñqwertyuiopzxcvbnm,.- ABCDEFGHIJKLMNÑOPQRSTUVWXYZáéíóúÁÉÍÓÚüÜ¿?¡!:',
    anchorRule: 'En ESP LAA, pulsa primero ´ (sube desde Ñ y vuelve) y enseguida la vocal con su dedo habitual. La tilde aparece al segundo toque.',
    targetAcc: 92,
    drills: [
      'más día té café sofá lápiz árbol música rápido',
      'La práctica diaria convierte el ritmo lento en fluidez.',
      '¿Ves qué cómodo es escribir con tildes y regresar a F y J?',
    ],
  },
];
