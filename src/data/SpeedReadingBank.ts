export interface SpeedQuestion {
  prompt: string;
  options: [string, string, string];
  correctIdx: 0 | 1 | 2;
  explanation: string;
}

export interface SpeedPassage {
  id: string;
  title: string;
  topic: string;
  paragraphs: string[];
  questions: [SpeedQuestion, SpeedQuestion, SpeedQuestion];
}

export interface PeripheralPair {
  left: string;
  right: string;
  distractors: [string, string];
}

export interface MemoryDeck {
  id: string;
  title: string;
  domain: string;
  items: { concept: string; visualCue: string }[];
}

export const LOCI_STATIONS: { name: string; hint: string }[] = [
  { name: '1. Puerta de entrada', hint: 'Imagina el primer concepto bloqueando o decorando la puerta principal.' },
  { name: '2. Mesa del recibidor', hint: 'Visualiza el segundo concepto encima de la mesa con tamaño exagerado.' },
  { name: '3. Lámpara de la sala', hint: 'Cuélgalo o haz que brille y se mueva en la lámpara central.' },
  { name: '4. Ventana al jardín', hint: 'Proyecta una escena viva entrando por el cristal de la ventana.' },
  { name: '5. Escalera principal', hint: 'Sube cada peldaño interactuando con este concepto de forma sonora.' },
  { name: '6. Balcón panorámico', hint: 'Cierra la ruta mirando el sexto concepto gigante en el horizonte.' },
];

export const SPEED_PASSAGES: SpeedPassage[] = [
  {
    id: 'neuroplasticidad',
    title: 'Neuroplasticidad y fijaciones visuales',
    topic: 'Neurociencia aplicada',
    paragraphs: [
      'Durante mucho tiempo se creyó que leer más rápido obligaba a sacrificar la comprensión. Sin embargo, los registros de seguimiento ocular demuestran lo contrario: el lector lento suele detenerse en cada palabra y retroceder varias veces por línea, fragmentando el sentido de la oración.',
      'Cuando entrenas tu campo visual con un puntero guía, reduces las regresiones innecesarias y pasas de seis fijaciones por renglón a solo dos o tres golpes de vista. Al captar grupos de tres palabras con significado completo, la memoria de trabajo procesa ideas enteras en lugar de sílabas aisladas.',
      'Para sostener esa velocidad sin fatiga, el cerebro necesita oxígeno estable y baja tensión cervical. Bastan tres ciclos de respiración lenta antes de abrir un libro para disminuir el ruido mental y mejorar la retención de los conceptos clave hasta el final del capítulo.',
    ],
    questions: [
      {
        prompt: 'Según el texto, ¿qué suele provocar la lectura lenta?',
        options: [
          'Detenerse en cada palabra y hacer regresiones frecuentes por línea',
          'Captar grupos de tres o cuatro palabras en un solo golpe',
          'Respirar demasiado lento antes de abrir el libro',
        ],
        correctIdx: 0,
        explanation: 'Las detenciones palabra por palabra y las regresiones fragmentan el sentido de la oración.',
      },
      {
        prompt: '¿Qué logra el entrenamiento con puntero guía?',
        options: [
          'Aumentar el número de sílabas aisladas por minuto',
          'Reducir regresiones y pasar a dos o tres fijaciones por renglón',
          'Evitar que la memoria de trabajo procese ideas completas',
        ],
        correctIdx: 1,
        explanation: 'El puntero reduce regresiones y permite captar bloques de significado completo.',
      },
      {
        prompt: '¿Qué aporta la respiración lenta previa a la lectura?',
        options: [
          'Disminuye el ruido mental y mejora la retención',
          'Sustituye por completo las fijaciones oculares',
          'Aumenta la tensión cervical para leer alerta',
        ],
        correctIdx: 0,
        explanation: 'Tres ciclos de respiración reducen el ruido mental y estabilizan el enfoque.',
      },
    ],
  },
  {
    id: 'palacio-loci',
    title: 'El Palacio de la Memoria de Simónides',
    topic: 'Técnicas de memorización',
    paragraphs: [
      'El método Loci, nacido en la Grecia clásica, aprovecha una capacidad evolutiva muy superior a la memoria verbal abstracta: nuestra orientación espacial. Recordamos con extrema facilidad dónde están los muebles de nuestra casa, incluso años después.',
      'Para memorizar una lista compleja de diez o veinte conceptos, el truco consiste en convertir cada dato abstracto en una imagen absurda, exagerada y en movimiento, y ubicarla en una estación concreta de un recorrido familiar.',
      'Cuando necesitas recuperar la información en un examen o exposición, no buscas palabras sueltas en el vacío: simplemente caminas mentalmente desde la puerta de entrada hasta el balcón y recoges cada escena en orden exacto.',
    ],
    questions: [
      {
        prompt: '¿En qué capacidad humana se apoya el método Loci?',
        options: [
          'En repetir definiciones en voz alta veinte veces',
          'En nuestra orientación espacial y memoria visual de lugares',
          'En subrayar párrafos completos con tinta fosforescente',
        ],
        correctIdx: 1,
        explanation: 'El cerebro retiene ubicaciones y escenas espaciales mucho mejor que listas abstractas.',
      },
      {
        prompt: '¿Cómo conviene transformar un dato abstracto para recordarlo mejor?',
        options: [
          'En una imagen absurda, exagerada y en movimiento',
          'En un texto plano escrito en minúsculas',
          'En una tabla numérica sin asociación visual',
        ],
        correctIdx: 0,
        explanation: 'Las imágenes exageradas y dinámicas generan huellas mnémicas mucho más fuertes.',
      },
      {
        prompt: '¿Cómo recuperas la lista en el orden correcto?',
        options: [
          'Recorriendo mentalmente cada estación del lugar elegido',
          'Leyendo el índice al revés desde el final',
          'Adivinando al azar la primera letra de cada término',
        ],
        correctIdx: 0,
        explanation: 'Al caminar mentalmente por las estaciones, cada escena aparece en secuencia.',
      },
    ],
  },
  {
    id: 'subvocalizacion',
    title: 'Superar el techo de la voz interior',
    topic: 'Lectura veloz',
    paragraphs: [
      'Casi todos aprendimos a leer pronunciando cada sílaba en voz alta y luego trasladamos ese hábito al silencio mental. Esa voz interior, llamada subvocalización, limita nuestra velocidad lectora al ritmo del habla normal, alrededor de ciento ochenta palabras por minuto.',
      'Sin embargo, el ojo humano y la corteza visual reconocen formas completas muchísimo más rápido que la laringe. Al mirar una señal de tránsito o el rostro de un amigo, no necesitas pronunciar su descripción para entenderla al instante.',
      'Al acelerar el puntero guía por encima de trescientas cincuenta palabras por minuto, la mente abandona la lectura auditiva palabra a palabra y empieza a extraer conceptos visuales directos, manteniendo intacta la comprensión global.',
    ],
    questions: [
      {
        prompt: '¿Por qué la subvocalización limita la velocidad de lectura?',
        options: [
          'Porque ata la lectura al ritmo del habla (~180 PPM)',
          'Porque impide mover los ojos hacia la derecha',
          'Porque obliga a leer dos líneas al mismo tiempo',
        ],
        correctIdx: 0,
        explanation: 'Hablar mentalmente restringe el ritmo lector a la velocidad de pronunciación.',
      },
      {
        prompt: '¿Qué ejemplo usa el texto para mostrar la velocidad visual directa?',
        options: [
          'Dictar una carta larga en voz alta',
          'Reconocer una señal de tránsito o el rostro de un amigo',
          'Contar sílabas en un poema clásico',
        ],
        correctIdx: 1,
        explanation: 'El sistema visual capta significados completos sin necesidad de pronunciarlos.',
      },
      {
        prompt: '¿Qué ocurre al superar las 350 PPM con ayuda de un puntero guía?',
        options: [
          'Se bloquea por completo la comprensión',
          'La mente pasa de lectura auditiva a extracción visual de conceptos',
          'El ojo necesita hacer ocho fijaciones por línea',
        ],
        correctIdx: 1,
        explanation: 'Superar el ritmo del habla fuerza al cerebro a procesar bloques visuales directos.',
      },
    ],
  },
  {
    id: 'feynman-evocacion',
    title: 'Leer menos veces, evocar más veces',
    topic: 'Memorización activa',
    paragraphs: [
      'Releer un capítulo cuatro veces genera una ilusión peligrosa llamada fluidez perceptual: reconoces las frases y crees que las dominas, pero al cerrar el libro eres incapaz de explicarlas sin mirar.',
      'La ciencia cognitiva demuestra que un solo ciclo de lectura atenta seguido de una evocación activa multiplica la retención a largo plazo. El esfuerzo por reconstruir la idea desde cero obliga a la red neuronal a fortalecer sus conexiones.',
      'Combinar lectura rápida en la primera pasada para trazar el mapa general, y luego cerrar el texto para resumir tres puntos clave, produce mejores resultados en la mitad de tiempo.',
    ],
    questions: [
      {
        prompt: '¿Qué problema produce releer pasivamente muchas veces?',
        options: [
          'Una falsa sensación de dominio llamada fluidez perceptual',
          'Acelera demasiado la velocidad ocular',
          'Elimina la memoria de corto plazo',
        ],
        correctIdx: 0,
        explanation: 'Reconocer palabras conocidas en el papel no equivale a poder recordarlas sin ayuda.',
      },
      {
        prompt: '¿Qué estrategia fortalece más las conexiones neuronales?',
        options: [
          'Leer con música muy alta sin pausas',
          'Lectura atenta seguida de evocación activa sin mirar el texto',
          'Copiar literalmente cada párrafo sin resumir',
        ],
        correctIdx: 1,
        explanation: 'Intentar reconstruir las ideas desde cero consolida la huella de memoria.',
      },
      {
        prompt: '¿Para qué sirve la primera pasada rápida según el texto?',
        options: [
          'Para memorizar cada coma del texto',
          'Para trazar el mapa general antes de resumir puntos clave',
          'Para evitar tener que responder preguntas después',
        ],
        correctIdx: 1,
        explanation: 'Una pasada veloz da estructura global antes de fijar las ideas esenciales.',
      },
    ],
  },
];

export const PERIPHERAL_ROUNDS: PeripheralPair[] = [
  { left: 'SOL', right: 'MAR', distractors: ['LUZ', 'RIO'] },
  { left: 'MENTE', right: 'FOCO', distractors: ['IDEA', 'DATO'] },
  { left: 'RITMO', right: 'PULSO', distractors: ['CLAVE', 'NOTA'] },
  { left: 'LIBRO', right: 'MAPA', distractors: ['HOJA', 'TRAZO'] },
  { left: 'CAMINO', right: 'CUMBRE', distractors: ['PUENTE', 'VALLE'] },
  { left: 'MEMORIA', right: 'SINTESIS', distractors: ['LECTURA', 'ENFOQUE'] },
  { left: 'VELOCIDAD', right: 'PRECISION', distractors: ['ATENCION', 'CLARIDAD'] },
];

export const FLASH_PHRASES: string[] = [
  'visita el palacio mental',
  'capta tres palabras juntas',
  'reduce cada regresion visual',
  'respira hondo antes de leer',
  'asocia imagenes con movimiento',
  'cierra el libro y evoca',
  'amplia tu campo periferico',
  'sigue el puntero sin prisa',
  'ordena la idea principal',
  'recuerda diez veces mas',
];

export const MEMORY_DECKS: MemoryDeck[] = [
  {
    id: 'neuro',
    title: 'Pilares del Cerebro Lector',
    domain: 'Neurociencia',
    items: [
      { concept: 'Fijación', visualCue: 'Un alfiler gigante clavando tres palabras juntas' },
      { concept: 'Campo visual', visualCue: 'Un faro abriendo su haz de luz a izquierda y derecha' },
      { concept: 'Oxígeno', visualCue: 'Burbujas brillantes subiendo hacia una bombilla encendida' },
      { concept: 'Puntero', visualCue: 'Una batuta luminosa dirigiendo líneas como partitura' },
      { concept: 'Evocación', visualCue: 'Un imán sacando ideas doradas de un cofre cerrado' },
      { concept: 'Síntesis', visualCue: 'Un embudo que convierte diez libros en una gema' },
    ],
  },
  {
    id: 'planetas',
    title: 'Ruta del Sistema Solar',
    domain: 'Astronomía',
    items: [
      { concept: 'Mercurio', visualCue: 'Un termómetro plateado derritiéndose junto al fuego' },
      { concept: 'Venus', visualCue: 'Una nube espesa amarilla girando al revés' },
      { concept: 'Tierra', visualCue: 'Un globo azul flotando sobre agua cristalina' },
      { concept: 'Marte', visualCue: 'Un polvo rojo cubriendo un robot explorador' },
      { concept: 'Júpiter', visualCue: 'Un ojo naranja gigante girando en tormenta' },
      { concept: 'Saturno', visualCue: 'Un disco de vinilo con anillos de hielo' },
    ],
  },
  {
    id: 'arquitectura',
    title: 'Capas de Arquitectura Web',
    domain: 'Ingeniería',
    items: [
      { concept: 'Cliente', visualCue: 'Una pantalla táctil recibiendo pedidos en la puerta' },
      { concept: 'Caché', visualCue: 'Un cajón exprés con respuestas ya preparadas' },
      { concept: 'Balanceador', visualCue: 'Un director de tráfico repartiendo autos en tres carriles' },
      { concept: 'API', visualCue: 'Un mesero traduciendo órdenes hacia la cocina' },
      { concept: 'Base de datos', visualCue: 'Un archivo infinito de gavetas indexadas' },
      { concept: 'Cola asíncrona', visualCue: 'Una cinta transportadora procesando paquetes sin bloquear' },
    ],
  },
];

/**
 * Computes raw WPM and comprehension-adjusted effective WPM.
 */
export function computeSpeedMetrics(
  wordCount: number,
  elapsedSec: number,
  correctAnswers: number,
  totalQuestions: number
): { rawWpm: number; comprehensionPct: number; effectiveWpm: number } {
  const safeSec = Math.max(2, elapsedSec);
  const rawWpm = Math.round((Math.max(1, wordCount) / safeSec) * 60);
  const comprehensionPct =
    totalQuestions > 0 ? Math.round((correctAnswers / totalQuestions) * 100) : 100;
  const effectiveWpm = Math.round(rawWpm * (comprehensionPct / 100));
  return { rawWpm, comprehensionPct, effectiveWpm };
}

/**
 * Splits text into 2-4 word fixation chunks for the pointer pacer.
 */
export function buildPointerChunks(text: string, wordsPerFixation = 3): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const step = Math.max(1, Math.min(5, wordsPerFixation));
  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += step) {
    chunks.push(words.slice(i, i + step).join(' '));
  }
  return chunks;
}
