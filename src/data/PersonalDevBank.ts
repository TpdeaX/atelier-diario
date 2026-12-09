import type { DifficultyLevel } from '../types.ts';

/* ==================== 1. PENSAMIENTO CRITICO Y DECISIONES ==================== */

export interface CriticalCase {
  id: string;
  difficulty: DifficultyLevel;
  kind: 'sesgo' | 'falacia' | 'decision';
  title: string;
  scenario: string;
  options: string[];
  correctIndex: number;
  concept: string;
  explanation: string;
  antidote: string;
}

export const CRITICAL_CASES: CriticalCase[] = [
  {
    id: 'cc-1',
    difficulty: 'basico',
    kind: 'sesgo',
    title: 'La suscripción que ya pagaste',
    scenario: 'Pagaste un curso anual que ya no te aporta valor, pero sigues forzándote a verlo cada noche solo porque ya gastaste el dinero.',
    options: ['Sesgo de costo hundido', 'Sesgo de confirmación', 'Efecto halo', 'Falacia ad hominem'],
    correctIndex: 0,
    concept: 'Sesgo de costo hundido (Sunk Cost)',
    explanation: 'El dinero o tiempo pasado no se recupera siguiendo en un mal camino; la decisión debe mirar solo el valor futuro.',
    antidote: 'Pregúntate: si empezara hoy desde cero sin haber pagado nada, ¿elegiría dedicar estas horas a esto?',
  },
  {
    id: 'cc-2',
    difficulty: 'basico',
    kind: 'sesgo',
    title: 'Solo buscar reseñas que te den la razón',
    scenario: 'Quieres comprar una laptop específica y únicamente lees reseñas positivas mientras ignoras los reportes de sobrecalentamiento.',
    options: ['Sesgo de supervivencia', 'Sesgo de confirmación', 'Anclaje numérico', 'Falsa dicotomía'],
    correctIndex: 1,
    concept: 'Sesgo de confirmación',
    explanation: 'Buscamos e interpretamos información que confirma lo que ya deseamos creer, filtrando evidencia contraria.',
    antidote: 'Busca explícitamente las 3 críticas más sólidas antes de cerrar cualquier decisión importante.',
  },
  {
    id: 'cc-3',
    difficulty: 'basico',
    kind: 'falacia',
    title: 'Atacar a la persona en vez del argumento',
    scenario: 'En una revisión de proyecto, alguien descarta una mejora de rendimiento diciendo: «Qué vas a saber tú si recién entraste este ciclo».',
    options: ['Hombre de paja', 'Ad hominem', 'Pendiente resbaladiza', 'Apelación a la mayoría'],
    correctIndex: 1,
    concept: 'Falacia Ad Hominem',
    explanation: 'Se invalida una idea atacando características personales de quien la expone en lugar de evaluar sus pruebas o lógica.',
    antidote: 'Separa el mensaje del mensajero: evalúa los datos, métricas o pruebas independientemente de quién habla.',
  },
  {
    id: 'cc-4',
    difficulty: 'basico',
    kind: 'falacia',
    title: 'O todo perfecto o no sirve',
    scenario: '«Si no lanzamos la app con las 20 funciones el lunes, entonces el proyecto habrá fracasado por completo».',
    options: ['Falsa dicotomía', 'Causa falsa', 'Ad verecundiam', 'Sesgo de disponibilidad'],
    correctIndex: 0,
    concept: 'Falsa dicotomía (Blanco o negro)',
    explanation: 'Reduce una situación con múltiples alternativas intermedias (como lanzar una versión mínima sólida) a solo dos extremos.',
    antidote: 'Fuerza una tercera opción intermedia cada vez que escuches «o esto o lo otro».',
  },
  {
    id: 'cc-5',
    difficulty: 'basico',
    kind: 'sesgo',
    title: 'El precio tachado gigante',
    scenario: 'Ves un reloj que marca «Antes S/ 600, hoy S/ 240» y te parece una ganga sin verificar si su valor real de mercado es S/ 180.',
    options: ['Efecto anclaje', 'Efecto Dunning-Kruger', 'Sesgo de retrospectiva', 'Falacia del francotirador'],
    correctIndex: 0,
    concept: 'Efecto anclaje (Anchoring)',
    explanation: 'La primera cifra que vemos (S/ 600) distorsiona nuestra referencia y hace que la segunda parezca barata aunque no lo sea.',
    antidote: 'Compara contra alternativas independientes del mercado y borra mentalmente el «precio anterior».',
  },
  {
    id: 'cc-6',
    difficulty: 'basico',
    kind: 'falacia',
    title: 'Todo el mundo lo usa, así que es mejor',
    scenario: '«El 90% de mis amigos usa esa herramienta para notas, por lo tanto tiene que ser la mejor opción para mi flujo técnico».',
    options: ['Apelación a la popularidad (Ad populum)', 'Hombre de paja', 'Falsa equivalencia', 'Sesgo de omisión'],
    correctIndex: 0,
    concept: 'Falacia Ad Populum',
    explanation: 'La popularidad de una opción indica adopción social, no necesariamente adecuación a tus requisitos reales.',
    antidote: 'Define tus 3 criterios propios antes de mirar qué está de moda.',
  },
  {
    id: 'cc-7',
    difficulty: 'intermedio',
    kind: 'sesgo',
    title: 'Solo miramos a quienes tuvieron éxito',
    scenario: 'Lees biografías de 5 fundadores que dejaron la universidad y se volvieron millonarios, concluyendo que dejar los estudios garantiza éxito.',
    options: ['Sesgo de supervivencia', 'Efecto encuadre', 'Sesgo de estatus quo', 'Pendiente resbaladiza'],
    correctIndex: 0,
    concept: 'Sesgo de supervivencia',
    explanation: 'Observamos solo los casos visibles que sobrevivieron al filtro e ignoramos a los miles que siguieron el mismo camino y fallaron.',
    antidote: 'Pregunta siempre: ¿dónde están los datos de quienes hicieron lo mismo y no salieron en las noticias?',
  },
  {
    id: 'cc-8',
    difficulty: 'intermedio',
    kind: 'falacia',
    title: 'Distorsionar la postura ajena',
    scenario: 'Dices «conviene dedicar 20 minutos a pruebas automatizadas» y responden: «O sea que quieres retrasar la entrega una semana sin escribir funciones nuevas».',
    options: ['Hombre de paja', 'Ad hominem', 'Post hoc', 'Petición de principio'],
    correctIndex: 0,
    concept: 'Falacia del hombre de paja',
    explanation: 'Se exagera o tergiversa el argumento original para convertirlo en una caricatura fácil de atacar.',
    antidote: 'Restaura la precisión con calma: «Mi propuesta puntual es dedicar 20 minutos, no una semana».',
  },
  {
    id: 'cc-9',
    difficulty: 'intermedio',
    kind: 'sesgo',
    title: 'Confianza excesiva al empezar un tema',
    scenario: 'Tras ver un tutorial de 30 minutos sobre redes neuronales, sientes que ya dominas el área y prometes diseñar un sistema productivo en dos días.',
    options: ['Efecto Dunning-Kruger', 'Sesgo de costo hundido', 'Efecto Halo', 'Sesgo de autoridad'],
    correctIndex: 0,
    concept: 'Efecto Dunning-Kruger',
    explanation: 'Al inicio de un aprendizaje desconocemos la amplitud real del tema, lo que infla temporalmente la sensación de dominio.',
    antidote: 'Estima tiempos añadiendo un margen de pruebas y pide revisión a alguien que ya construyó algo similar.',
  },
  {
    id: 'cc-10',
    difficulty: 'intermedio',
    kind: 'falacia',
    title: 'Pasó después, así que fue la causa',
    scenario: 'Cambiaste el color de un botón el martes y las visitas subieron el miércoles (día de quincena); concluyes que el color duplicó las ventas.',
    options: ['Post hoc ergo propter hoc (Falsa causa)', 'Falsa dicotomía', 'Pendiente resbaladiza', 'Ad populum'],
    correctIndex: 0,
    concept: 'Falacia Post Hoc (Correlación no es causalidad)',
    explanation: 'Que un evento ocurra después de otro no prueba que el primero haya causado el segundo; pueden existir variables ocultas.',
    antidote: 'Controla variables externas (estacionalidad, quincena, campañas) o usa pruebas A/B.',
  },
  {
    id: 'cc-11',
    difficulty: 'intermedio',
    kind: 'sesgo',
    title: 'Juzgar por la apariencia general',
    scenario: 'Un ponente viste impecable y usa diapositivas espectaculares, así que aceptas sus cifras financieras sin revisar la metodología.',
    options: ['Efecto Halo', 'Sesgo de disponibilidad', 'Aversión a la pérdida', 'Sesgo de omisión'],
    correctIndex: 0,
    concept: 'Efecto Halo',
    explanation: 'Una cualidad positiva visible (presencia, carisma, estética) nos hace asumir competencia en áreas no verificadas.',
    antidote: 'Evalúa el contenido por escrito o en números desnudos, separado de la puesta en escena.',
  },
  {
    id: 'cc-12',
    difficulty: 'intermedio',
    kind: 'decision',
    title: 'Planear como si nada fuera a fallar',
    scenario: 'Calculas que terminarás tu trabajo final en 6 horas exactas porque ese es el mejor caso posible si no hay bugs ni interrupciones.',
    options: ['Falacia de planificación', 'Sesgo de estatus quo', 'Efecto encuadre', 'Falsa equivalencia'],
    correctIndex: 0,
    concept: 'Falacia de planificación',
    explanation: 'Subestimamos tiempos y costos porque proyectamos el escenario ideal ignorando nuestro historial real de imprevistos.',
    antidote: 'Toma tu estimado optimista y multiplícalo por 1.5x o compáralo con tus últimos tres proyectos reales.',
  },
  {
    id: 'cc-13',
    difficulty: 'avanzado',
    kind: 'sesgo',
    title: 'Mismo dato, distinto marco emocional',
    scenario: 'Rechazas una cirugía con «10% de riesgo de complicación», pero aceptas la misma cirugía cuando te dicen «90% de tasa de éxito».',
    options: ['Efecto encuadre (Framing)', 'Sesgo de disponibilidad', 'Efecto anclaje', 'Costo hundido'],
    correctIndex: 0,
    concept: 'Efecto encuadre (Framing)',
    explanation: 'La forma en que se presenta la misma probabilidad (como pérdida o ganancia) altera drásticamente la decisión emocional.',
    antidote: 'Reescribe siempre los porcentajes en ambos sentidos (tasa de éxito y tasa de fallo) antes de elegir.',
  },
  {
    id: 'cc-14',
    difficulty: 'avanzado',
    kind: 'falacia',
    title: 'Cadena catastrófica sin evidencia',
    scenario: '«Si hoy aceptamos retrasar una reunión 15 minutos, la próxima semana nadie cumplirá fechas y perderemos todos los clientes».',
    options: ['Pendiente resbaladiza', 'Petición de principio', 'Hombre de paja', 'Falsa analogía'],
    correctIndex: 0,
    concept: 'Falacia de la pendiente resbaladiza',
    explanation: 'Asume que un primer paso pequeño desencadenará inevitablemente una cadena extrema de consecuencias sin probar cada eslabón.',
    antidote: 'Exige evidencia del vínculo real entre el paso A y el paso B, y define límites claros.',
  },
  {
    id: 'cc-15',
    difficulty: 'avanzado',
    kind: 'decision',
    title: 'Aversión asimétrica a perder',
    scenario: 'Mantienes una inversión que pierde valor mes a mes para «no materializar la pérdida», dejando pasar una alternativa mucho más rentable.',
    options: ['Aversión a la pérdida + estatus quo', 'Efecto Halo', 'Ad populum', 'Sesgo de disponibilidad'],
    correctIndex: 0,
    concept: 'Aversión a la pérdida y Sesgo de estatus quo',
    explanation: 'El dolor psicológico de asumir una pérdida pesa roughly el doble que una ganancia equivalente, paralizando decisiones racionales.',
    antidote: 'Evalúa el costo de oportunidad: qué dejas de ganar cada mes por quedarte inmóvil.',
  },
  {
    id: 'cc-16',
    difficulty: 'avanzado',
    kind: 'falacia',
    title: 'Razonamiento circular encubierto',
    scenario: '«Esta arquitectura es la más confiable porque fue diseñada por nuestro equipo, y nuestro equipo solo diseña sistemas confiables».',
    options: ['Petición de principio (Circularidad)', 'Ad hominem', 'Falsa dicotomía', 'Post hoc'],
    correctIndex: 0,
    concept: 'Petición de principio (Petitio principii)',
    explanation: 'La conclusión ya está asumida dentro de la premisa sin aportar evidencia externa verificable.',
    antidote: 'Pide pruebas independientes de la afirmación: métricas, auditorías o ensayos reproducibles.',
  },
  {
    id: 'cc-17',
    difficulty: 'avanzado',
    kind: 'sesgo',
    title: 'Sobrestimar lo más reciente o llamativo',
    scenario: 'Ves una noticia viral sobre un fallo de nube y decides migrar todo a servidores propios, ignorando que la tasa de caída propia es 5 veces mayor.',
    options: ['Heurística de disponibilidad', 'Sesgo de confirmación', 'Efecto anclaje', 'Costo hundido'],
    correctIndex: 0,
    concept: 'Heurística de disponibilidad',
    explanation: 'Estimamos la probabilidad de un riesgo por lo fácil que nos resulta recordar un ejemplo vívido, no por su tasa base real.',
    antidote: 'Consulta tasas base y estadísticas anuales antes de reaccionar a noticias recientes.',
  },
  {
    id: 'cc-18',
    difficulty: 'avanzado',
    kind: 'decision',
    title: 'Comparar probabilidades sin tasa base',
    scenario: 'Un test tiene 95% de precisión para una falla rarísima (1 en 1,000 equipos). Al dar positivo, asumes 95% de probabilidad de que el equipo esté dañado.',
    options: ['Falacia de la tasa base', 'Pendiente resbaladiza', 'Efecto encuadre', 'Ad verecundiam'],
    correctIndex: 0,
    concept: 'Falacia de la tasa base (Razonamiento Bayesiano)',
    explanation: 'En eventos muy raros, los falsos positivos (5% de 999 = ~50) superan ampliamente al único caso real positivo.',
    antidote: 'Multiplica siempre la sensibilidad del indicador por la frecuencia real del evento (tasa base).',
  },
  {
    id: 'cc-19',
    difficulty: 'basico',
    kind: 'sesgo',
    title: 'Yo ya sabía que iba a pasar',
    scenario: 'Tras el partido, tu amigo dice que era clarísimo que su equipo perdería, aunque antes del juego aseguraba que iban a ganar.',
    options: ['Falacia del jugador', 'Efecto Barnum', 'Sesgo de retrospectiva', 'Apelación a la autoridad'],
    correctIndex: 2,
    concept: 'Sesgo de retrospectiva (hindsight bias)',
    explanation: 'Cuando ya conocemos el resultado, nuestra memoria lo reescribe y creemos que era obvio desde el principio. Eso nos hace sobrestimar nuestra capacidad de predecir.',
    antidote: 'Anota tu predicción y tus motivos antes de que ocurra el hecho; después compárala con lo que realmente pasó.',
  },
  {
    id: 'cc-20',
    difficulty: 'basico',
    kind: 'sesgo',
    title: 'El perfil que parece escrito para ti',
    scenario: 'Una app te muestra un perfil que dice «a veces eres sociable y a veces prefieres estar solo». Te parece exacto y lo compartes como prueba de que la app te conoce.',
    options: ['Efecto Barnum', 'Sesgo de supervivencia', 'Efecto marco', 'Pendiente resbaladiza'],
    correctIndex: 0,
    concept: 'Efecto Barnum (o Forer)',
    explanation: 'Las descripciones vagas y generales nos parecen personales porque casi cualquiera se reconoce en ellas. No demuestran que alguien nos conozca.',
    antidote: 'Pregunta si la descripción también serviría para cualquier otra persona; si es así, no aporta información sobre ti.',
  },
  {
    id: 'cc-21',
    difficulty: 'basico',
    kind: 'falacia',
    title: 'Más helados, más insolaciones',
    scenario: 'Un compañero nota que en los meses en que se venden más helados también aumentan las insolaciones, y concluye que los helados las provocan.',
    options: ['Falsa dicotomía', 'Petición de principio', 'Efecto halo', 'Confundir correlación con causalidad'],
    correctIndex: 3,
    concept: 'Correlación no implica causalidad',
    explanation: 'Dos hechos que suben juntos pueden tener una causa común oculta. Aquí el calor explica tanto las ventas de helados como las insolaciones.',
    antidote: 'Antes de afirmar que A causa B, busca una tercera variable que explique ambos y pregunta si podría ser al revés.',
  },
  {
    id: 'cc-22',
    difficulty: 'basico',
    kind: 'falacia',
    title: 'Ya toca que salga cara',
    scenario: 'Lanzaste una moneda y salió sello cinco veces seguidas. Apuestas fuerte a que la próxima será cara porque «ya le toca».',
    options: ['Efecto de dotación', 'Falacia del jugador', 'Efecto anclaje', 'Sesgo de autoridad'],
    correctIndex: 1,
    concept: 'Falacia del jugador',
    explanation: 'En eventos independientes, los resultados anteriores no cambian la probabilidad del siguiente. La moneda no tiene memoria: sigue siendo 50% y 50%.',
    antidote: 'Pregúntate si el evento anterior influye físicamente en el siguiente; si no, la probabilidad no cambia.',
  },
  {
    id: 'cc-23',
    difficulty: 'basico',
    kind: 'sesgo',
    title: 'El famoso que opina de inversiones',
    scenario: 'Un cantante muy conocido recomienda en redes un fondo de inversión y piensas comprarlo solo porque es famoso y habla con seguridad.',
    options: ['Aversión a la pérdida', 'Efecto marco', 'Sesgo de autoridad', 'Falacia de la tasa base'],
    correctIndex: 2,
    concept: 'Sesgo de autoridad',
    explanation: 'Tendemos a creer a quien tiene fama o prestigio incluso cuando habla fuera de su especialidad. La fama en un campo no da experiencia en otro.',
    antidote: 'Pregunta si esa persona tiene formación comprobable en el tema y busca la opinión de una fuente independiente.',
  },
  {
    id: 'cc-24',
    difficulty: 'basico',
    kind: 'sesgo',
    title: 'Siempre lo hemos hecho así',
    scenario: 'En tu grupo de estudio proponen cambiar el horario a uno con mejor asistencia, pero rechazas el cambio sin analizarlo porque «siempre nos hemos reunido a esa hora».',
    options: ['Sesgo de statu quo', 'Sesgo de retrospectiva', 'Falsa dicotomía', 'Efecto Barnum'],
    correctIndex: 0,
    concept: 'Sesgo de statu quo',
    explanation: 'Preferimos que las cosas sigan como están, aunque haya una alternativa mejor, porque cambiar nos parece un riesgo mayor del que realmente es.',
    antidote: 'Evalúa la opción actual como si fuera una propuesta nueva: ¿la elegirías hoy si empezaras de cero?',
  },
  {
    id: 'cc-25',
    difficulty: 'basico',
    kind: 'falacia',
    title: 'Tú tampoco eres perfecto',
    scenario: 'Tu hermano te dice que gastas demasiado en comida a domicilio. Respondes: «Tú pides más que yo, así que no tienes derecho a opinar».',
    options: ['Hombre de paja', 'Ad populum', 'Sesgo de confirmación', 'Tu quoque (apelación a la hipocresía)'],
    correctIndex: 3,
    concept: 'Tu quoque («tú también»)',
    explanation: 'Señalar que el otro hace lo mismo no responde a su argumento. Que tu hermano también gaste mucho no vuelve falso que tú gastas demasiado.',
    antidote: 'Separa quién habla de qué dice: evalúa el argumento por sus datos y no por la coherencia de quien lo plantea.',
  },
  {
    id: 'cc-26',
    difficulty: 'basico',
    kind: 'falacia',
    title: 'Es natural, entonces es mejor',
    scenario: 'En una tienda lees «100% natural» en un suplemento y asumes que es más seguro y saludable que un medicamento probado en estudios clínicos.',
    options: ['Efecto halo', 'Apelación a la naturaleza', 'Falacia de la composición', 'Sesgo de retrospectiva'],
    correctIndex: 1,
    concept: 'Apelación a la naturaleza',
    explanation: 'Que algo sea natural no lo hace bueno ni seguro: muchas sustancias naturales son tóxicas y muchas sintéticas salvan vidas. Lo que importa es la evidencia.',
    antidote: 'Cambia la pregunta «¿es natural?» por «¿qué estudios muestran que funciona y que es seguro?».',
  },
  {
    id: 'cc-27',
    difficulty: 'basico',
    kind: 'decision',
    title: 'Dos planes para el mismo sábado',
    scenario: 'Dedicarás el sábado entero a ordenar tus archivos del año. Olvidas que ese día también podrías prepararte para el examen del lunes, que vale 30% de la nota.',
    options: ['Costo hundido', 'Sesgo de statu quo', 'Costo de oportunidad', 'Tasa base'],
    correctIndex: 2,
    concept: 'Costo de oportunidad',
    explanation: 'Elegir una opción significa renunciar a la mejor alternativa. El costo real de ordenar archivos es lo que dejas de ganar al no estudiar.',
    antidote: 'Antes de comprometer tiempo o dinero, escribe cuál sería tu mejor segunda opción y qué perderías al descartarla.',
  },
  {
    id: 'cc-28',
    difficulty: 'intermedio',
    kind: 'sesgo',
    title: 'Todos se suman a la moda',
    scenario: 'En el trabajo todos empiezan a usar una nueva herramienta de notas y tú la adoptas sin comprobar si resuelve algo que necesitas, solo para no quedarte atrás.',
    options: ['Efecto bandwagon (efecto arrastre)', 'Efecto de dotación', 'Falsa dicotomía', 'Sesgo de retrospectiva'],
    correctIndex: 0,
    concept: 'Efecto bandwagon',
    explanation: 'La creencia o conducta se vuelve más atractiva solo porque más gente la adopta. La popularidad mide la moda, no la utilidad para ti.',
    antidote: 'Define primero qué problema necesitas resolver y prueba si la herramienta lo resuelve, sin importar cuánta gente la use.',
  },
  {
    id: 'cc-29',
    difficulty: 'intermedio',
    kind: 'sesgo',
    title: 'Tras el regaño, mejoró',
    scenario: 'Un entrenador regaña a un jugador después de su peor partido y en el siguiente el jugador rinde mejor. Concluye que gritar funciona.',
    options: ['Efecto halo', 'Sesgo de autoridad', 'Falacia del jugador', 'Ignorar la regresión a la media'],
    correctIndex: 3,
    concept: 'Regresión a la media',
    explanation: 'Tras un resultado extremo, lo normal es que el siguiente se parezca más al promedio, con o sin intervención. Un mal partido suele ser seguido de uno mejor por azar.',
    antidote: 'Antes de atribuir una mejora a tu intervención, compara con un grupo o periodo donde no hiciste nada.',
  },
  {
    id: 'cc-30',
    difficulty: 'intermedio',
    kind: 'sesgo',
    title: 'Mi bicicleta vale más que la tuya',
    scenario: 'Quieres vender tu bicicleta usada y le pones un precio muy superior al del mercado solo porque es tuya; sin embargo, jamás pagarías ese precio por una igual.',
    options: ['Efecto anclaje', 'Efecto de dotación', 'Sesgo de supervivencia', 'Falacia de planificación'],
    correctIndex: 1,
    concept: 'Efecto de dotación',
    explanation: 'Valoramos más lo que ya poseemos que lo mismo cuando no es nuestro. El apego eleva el precio en tu cabeza, pero no el que el comprador está dispuesto a pagar.',
    antidote: 'Busca el precio de tres artículos iguales en venta y pregúntate cuánto pagarías tú por el tuyo si no fuera tuyo.',
  },
  {
    id: 'cc-31',
    difficulty: 'intermedio',
    kind: 'sesgo',
    title: 'Llegó tarde porque es irresponsable',
    scenario: 'Un compañero llega tarde a la reunión y piensas que es descuidado. Cuando tú llegas tarde, la explicación es que había mucho tráfico.',
    options: ['Sesgo de confirmación', 'Efecto Barnum', 'Error fundamental de atribución', 'Efecto bandwagon'],
    correctIndex: 2,
    concept: 'Error fundamental de atribución',
    explanation: 'Explicamos la conducta ajena por su carácter y la propia por las circunstancias. Así juzgamos a los demás con una vara más dura que a nosotros.',
    antidote: 'Antes de juzgar a alguien, piensa qué circunstancias podrían explicar su conducta, como las que usarías para ti.',
  },
  {
    id: 'cc-32',
    difficulty: 'intermedio',
    kind: 'sesgo',
    title: 'Nadie quiso llevar la contraria',
    scenario: 'En el equipo todos notan un fallo en el plan del líder, pero nadie lo dice para no romper la armonía, y el proyecto sale con ese error.',
    options: ['Pensamiento de grupo (groupthink)', 'Efecto Dunning-Kruger', 'Sesgo de retrospectiva', 'Heurística de disponibilidad'],
    correctIndex: 0,
    concept: 'Pensamiento de grupo',
    explanation: 'La presión por mantener el consenso hace que los miembros callen sus dudas y el grupo decida peor de lo que lo haría cada uno por separado.',
    antidote: 'Asigna a alguien el rol de abogado del diablo y pide opiniones por escrito antes de discutir en voz alta.',
  },
  {
    id: 'cc-33',
    difficulty: 'intermedio',
    kind: 'falacia',
    title: 'Piensa en los cachorros tristes',
    scenario: 'Una campaña pide donaciones mostrando solo fotos de animales tristes, sin decir cuánto dinero llega al refugio ni en qué se gasta.',
    options: ['Ad hominem', 'Pendiente resbaladiza', 'Falsa dicotomía', 'Apelación a la emoción'],
    correctIndex: 3,
    concept: 'Apelación a la emoción',
    explanation: 'Se intenta que decidas por lo que sientes y no por los datos. La emoción es legítima, pero no reemplaza la información sobre el uso de tu dinero.',
    antidote: 'Cuando algo te conmueve, pide los datos concretos y decide recién cuando los tengas.',
  },
  {
    id: 'cc-34',
    difficulty: 'intermedio',
    kind: 'falacia',
    title: 'Solo los casos que convienen',
    scenario: 'Para defender su método de estudio, un tutor muestra los tres casos de alumnos que subieron sus notas y omite los doce que no mejoraron.',
    options: ['Falacia de la composición', 'Selección sesgada de datos (cherry picking)', 'Hombre de paja', 'Efecto marco'],
    correctIndex: 1,
    concept: 'Cherry picking (selección sesgada de datos)',
    explanation: 'Se presentan solo los datos que respaldan la conclusión y se ocultan los que la contradicen. Con una muestra elegida a medida, casi cualquier método parece funcionar.',
    antidote: 'Pregunta cuántos casos hay en total y cuántos no cumplieron, antes de aceptar un ejemplo como prueba.',
  },
  {
    id: 'cc-35',
    difficulty: 'intermedio',
    kind: 'falacia',
    title: 'Buenos jugadores, mal equipo',
    scenario: 'Cada integrante del equipo es un programador excelente, así que concluyes que el equipo trabajará de maravilla aunque no definan cómo coordinarse.',
    options: ['Efecto halo', 'Ad verecundiam', 'Falacia de la composición', 'Falsa dicotomía'],
    correctIndex: 2,
    concept: 'Falacia de la composición',
    explanation: 'Lo que es cierto de cada parte no siempre lo es del conjunto. Un grupo de personas brillantes puede funcionar mal si no hay coordinación.',
    antidote: 'Evalúa el conjunto con sus propias pruebas: cómo se comunican, deciden y reparten el trabajo.',
  },
  {
    id: 'cc-36',
    difficulty: 'intermedio',
    kind: 'decision',
    title: 'Dos ofertas de prácticas',
    scenario: 'Tienes dos ofertas: una paga mejor pero queda lejos; la otra enseña más y está cerca. Te sientes bloqueado. ¿Qué método te ayuda más a decidir?',
    options: [
      'Dar un peso a cada criterio y puntuar cada oferta',
      'Elegir la que elegiría la mayoría de tus amigos',
      'Esperar a que una de las dos se cancele sola',
      'Decidir por la primera que te contestó',
    ],
    correctIndex: 0,
    concept: 'Matriz de decisión con pros y contras ponderados',
    explanation: 'Asignar un peso a cada criterio (sueldo, aprendizaje, distancia) y puntuar cada opción vuelve visible lo que realmente te importa y reduce el bloqueo.',
    antidote: 'Lista 3 a 5 criterios, ordénalos por importancia, puntúa cada opción del 1 al 5 y suma; luego revisa si el resultado te sorprende.',
  },
  {
    id: 'cc-37',
    difficulty: 'avanzado',
    kind: 'decision',
    title: 'Imagina que el proyecto ya fracasó',
    scenario: 'Van a lanzar una app en tres semanas y el equipo está entusiasmado, sin dudas. Quieres detectar riesgos que nadie menciona. ¿Qué técnica conviene?',
    options: [
      'Votar si el plan es bueno y seguir con la mayoría',
      'Pre-mortem: imaginar que fracasó y listar las causas',
      'Repetir el plan en voz alta para ganar confianza',
      'Esperar a que surjan fallos tras el lanzamiento',
    ],
    correctIndex: 1,
    concept: 'Pre-mortem',
    explanation: 'Al suponer que el proyecto ya fracasó, a los miembros les resulta más fácil nombrar riesgos reales sin parecer pesimistas. Se descubren fallas antes de que cuesten dinero.',
    antidote: 'Reserva 20 minutos: cada persona escribe en silencio por qué fracasó el proyecto, y luego el equipo prioriza y mitiga los riesgos.',
  },
  {
    id: 'cc-38',
    difficulty: 'avanzado',
    kind: 'decision',
    title: 'Responder en caliente',
    scenario: 'Un mensaje de un compañero te molestó y quieres responder con dureza ahora mismo. Para decidir con perspectiva, ¿qué regla aplicas?',
    options: [
      'La regla de los dos minutos',
      'La regla 80/20',
      'La regla del primer impulso',
      'La regla 10-10-10: cómo te sentirás en 10 minutos, 10 meses y 10 años',
    ],
    correctIndex: 3,
    concept: 'Regla 10-10-10',
    explanation: 'Imaginar el efecto de la decisión a tres horizontes de tiempo baja la intensidad de la emoción inmediata y deja ver consecuencias que el enojo oculta.',
    antidote: 'Antes de enviar, escribe una línea para cada horizonte; si en 10 meses te arrepentirías, reescribe el mensaje o espera a mañana.',
  },
  {
    id: 'cc-39',
    difficulty: 'avanzado',
    kind: 'falacia',
    title: 'Solo quedan diez minutos',
    scenario: 'Una tienda en línea muestra «la oferta termina en 10 minutos: o compras ahora o te quedas sin nada», pero ese producto se rebaja cada mes.',
    options: [
      'Falso dilema de urgencia (escasez artificial)',
      'Efecto Barnum',
      'Sesgo de retrospectiva',
      'Falacia de la división',
    ],
    correctIndex: 0,
    concept: 'Falso dilema de urgencia',
    explanation: 'Se presenta una elección falsa entre actuar ya o perderlo todo para impedir que pienses. La urgencia es fabricada, y comprar apurado casi siempre sale más caro.',
    antidote: 'Aplica una pausa de 24 horas a las compras no urgentes y revisa el historial de precios antes de decidir.',
  },
  {
    id: 'cc-40',
    difficulty: 'avanzado',
    kind: 'sesgo',
    title: 'A mí no me va a pasar',
    scenario: 'Sabes que la mayoría de los emprendimientos de tu rubro cierran en dos años, pero inviertes todos tus ahorros porque estás convencido de que serás la excepción.',
    options: ['Sesgo de supervivencia', 'Efecto de dotación', 'Sesgo de optimismo', 'Falsa dicotomía'],
    correctIndex: 2,
    concept: 'Sesgo de optimismo',
    explanation: 'Creemos que los resultados malos les ocurren a otros y los buenos a nosotros, aunque las estadísticas digan lo contrario. Eso lleva a asumir más riesgo del que podemos pagar.',
    antidote: 'Parte de la tasa base del rubro y pregúntate qué harías si estuvieras entre los que fracasan; invierte solo lo que puedas perder.',
  },
  {
    id: 'cc-41',
    difficulty: 'avanzado',
    kind: 'falacia',
    title: 'La mejor universidad, el mejor egresado',
    scenario: 'Tu universidad es la mejor del país en ingeniería, así que asumes que cada egresado que conoces es un ingeniero brillante.',
    options: ['Falacia de la composición', 'Falacia de la división', 'Efecto halo', 'Apelación a la autoridad'],
    correctIndex: 1,
    concept: 'Falacia de la división',
    explanation: 'Se atribuye a cada miembro lo que se cumple del conjunto. Que la institución tenga buen promedio no garantiza que cada persona sea sobresaliente.',
    antidote: 'Evalúa a cada persona por su propio trabajo y no por el prestigio del grupo al que pertenece.',
  },
  {
    id: 'cc-42',
    difficulty: 'avanzado',
    kind: 'sesgo',
    title: 'Salió bien, luego fue buena decisión',
    scenario: 'Apostaste tus ahorros a una sola acción sin analizarla y ganaste. Concluyes que tu decisión fue excelente y planeas repetirla.',
    options: ['Sesgo de statu quo', 'Efecto de dotación', 'Error fundamental de atribución', 'Sesgo de resultado'],
    correctIndex: 3,
    concept: 'Sesgo de resultado (outcome bias)',
    explanation: 'Juzgamos la calidad de una decisión por su resultado y no por la información y el riesgo que tenía al decidir. Una mala decisión puede salir bien por suerte.',
    antidote: 'Evalúa tus decisiones por su proceso: qué información tenías, qué alternativas viste y qué riesgo aceptaste, y no solo por el desenlace.',
  },
  {
    id: 'cc-43',
    difficulty: 'avanzado',
    kind: 'falacia',
    title: 'Más detalles, más creíble',
    scenario: 'Te dicen que Laura estudió filosofía y le preocupan las causas sociales. Para saber qué es más probable, comparas «cajera de banco» con «cajera de banco y activista» y eliges la segunda porque «encaja mejor».',
    options: ['Falacia de la conjunción', 'Efecto Barnum', 'Falsa dicotomía', 'Regresión a la media'],
    correctIndex: 0,
    concept: 'Falacia de la conjunción',
    explanation: 'Dos condiciones juntas nunca pueden ser más probables que una sola de ellas. Cada detalle añadido hace la historia más creíble, pero menos probable.',
    antidote: 'Cuando un escenario suma detalles, recuerda que cada uno reduce su probabilidad; compara siempre con la versión más simple.',
  },
  {
    id: 'cc-44',
    difficulty: 'avanzado',
    kind: 'decision',
    title: 'Cuando la métrica reemplaza la meta',
    scenario: 'Para mejorar la atención al cliente, tu empresa premia a quien cierre más tickets por hora. Los agentes empiezan a cerrar tickets sin resolver el problema. ¿Qué principio lo explica?',
    options: [
      'Efecto bandwagon',
      'Pensamiento de grupo',
      'Ley de Goodhart: cuando una medida se vuelve objetivo, deja de ser una buena medida',
      'Costo de oportunidad',
    ],
    correctIndex: 2,
    concept: 'Ley de Goodhart',
    explanation: 'Al premiar un indicador, la gente optimiza el indicador y no el propósito que debía medir. Los tickets cerrados dejan de reflejar clientes satisfechos.',
    antidote: 'Combina varios indicadores y suma uno de resultado final, como la satisfacción del cliente; revisa si siguen midiendo lo que importa.',
  },
  {
    id: 'cc-45',
    difficulty: 'avanzado',
    kind: 'sesgo',
    title: 'Todos piensan como yo',
    scenario: 'Te gusta que las reuniones empiecen puntuales a las 8:00 y asumes que todo el equipo piensa igual; al preguntar, la mitad prefiere empezar más tarde.',
    options: ['Efecto de dotación', 'Efecto de falso consenso', 'Sesgo de retrospectiva', 'Falacia de la composición'],
    correctIndex: 1,
    concept: 'Efecto de falso consenso',
    explanation: 'Sobrestimamos cuánta gente comparte nuestras opiniones y hábitos, porque nuestro entorno cercano nos confirma lo que ya pensamos.',
    antidote: 'Antes de decidir por el grupo, pregúntale con una encuesta breve o una ronda de opiniones en lugar de suponer.',
  },
];

export interface DecisionTemplate {
  id: string;
  title: string;
  options: [string, string];
  criteria: { name: string; weight: number; scoreA: number; scoreB: number }[];
}

export const DECISION_TEMPLATES: DecisionTemplate[] = [
  {
    id: 'dt-stack',
    title: 'Elegir tecnología para proyecto',
    options: ['Opción simple conocida', 'Framework nuevo moderno'],
    criteria: [
      { name: 'Velocidad de entrega', weight: 5, scoreA: 9, scoreB: 6 },
      { name: 'Facilidad de mantenimiento', weight: 4, scoreA: 8, scoreB: 7 },
      { name: 'Aprendizaje / CV', weight: 3, scoreA: 5, scoreB: 9 },
      { name: 'Riesgo técnico bajo', weight: 4, scoreA: 9, scoreB: 5 },
    ],
  },
  {
    id: 'dt-career',
    title: 'Práctica profesional vs proyecto propio',
    options: ['Empresa establecida', 'Proyecto propio / Freelance'],
    criteria: [
      { name: 'Ingreso estable', weight: 5, scoreA: 8, scoreB: 5 },
      { name: 'Mentoría y procesos', weight: 4, scoreA: 8, scoreB: 4 },
      { name: 'Flexibilidad de horario', weight: 4, scoreA: 5, scoreB: 9 },
      { name: 'Crecimiento a 12 meses', weight: 5, scoreA: 7, scoreB: 8 },
    ],
  },
  {
    id: 'dt-purchase',
    title: 'Compra importante (equipo / herramienta)',
    options: ['Modelo equilibrado', 'Modelo tope de gama'],
    criteria: [
      { name: 'Relación valor / precio', weight: 5, scoreA: 9, scoreB: 6 },
      { name: 'Impacto en mi presupuesto', weight: 5, scoreA: 8, scoreB: 4 },
      { name: 'Durabilidad (3+ años)', weight: 4, scoreA: 7, scoreB: 9 },
      { name: 'Rendimiento real que necesito', weight: 4, scoreA: 8, scoreB: 9 },
    ],
  },
];

/* ==================== 2. ESCRITURA CLARA Y SINTESIS ==================== */

export interface WritingChallenge {
  id: string;
  difficulty: DifficultyLevel;
  category: 'correo' | 'resumen' | 'argumento' | 'tecnico';
  title: string;
  flawedText: string;
  goal: string;
  maxWords: number;
  hints: string[];
  modelAnswer: string;
}

export const WRITING_CHALLENGES: WritingChallenge[] = [
  {
    id: 'wc-1',
    difficulty: 'basico',
    category: 'correo',
    title: 'Correo sin rodeos para pedir confirmación',
    flawedText: 'Estimado, el motivo del presente correo es principalmente para saludarlo cordialmente y a la vez hacerle llegar la consulta con respecto a si eventualmente sería posible que pudiéramos confirmar la hora de la reunión del día jueves.',
    goal: 'Reescribe el correo en tono respetuoso pero directo en máximo 22 palabras.',
    maxWords: 22,
    hints: ['Elimina «el motivo del presente correo es».', 'Pide la confirmación y la hora en la primera oración.'],
    modelAnswer: 'Hola, ¿podemos confirmar a qué hora será nuestra reunión del jueves? Quedo atento para agendarla.',
  },
  {
    id: 'wc-2',
    difficulty: 'basico',
    category: 'resumen',
    title: 'Cortar redundancias en informe',
    flawedText: 'Actualmente en el día de hoy procedimos a realizar una revisión exhaustiva completa de todos y cada uno de los archivos con la finalidad de poder encontrar errores repetidos.',
    goal: 'Conserva la idea exacta eliminando pleonasmos y relleno en máximo 16 palabras.',
    maxWords: 16,
    hints: ['«Actualmente en el día de hoy» = «Hoy».', '«Procedimos a realizar una revisión» = «Revisamos».'],
    modelAnswer: 'Hoy revisamos a fondo todos los archivos para detectar errores repetidos.',
  },
  {
    id: 'wc-3',
    difficulty: 'basico',
    category: 'tecnico',
    title: 'Reportar un error con datos útiles',
    flawedText: 'Hola, la página no funciona bien cuando entro a ver mis cosas, como que se queda cargando raro y a veces no sale nada, por favor ayúdenme rápido.',
    goal: 'Redacta un reporte claro indicando dónde pasa, qué ocurre y el resultado esperado (máx. 30 palabras).',
    maxWords: 30,
    hints: ['Especifica módulo/pantalla y acción exacta.', 'Indica qué ocurrió vs. qué esperabas.'],
    modelAnswer: 'Al abrir Biblioteca y seleccionar Fábulas de Samaniego, el lector muestra 0 palabras en lugar del texto del capítulo. Reproducido en móvil y PC.',
  },
  {
    id: 'wc-4',
    difficulty: 'intermedio',
    category: 'argumento',
    title: 'Pirámide invertida: conclusión primero',
    flawedText: 'Estuvimos revisando varias opciones durante tres días, comparando precios, viendo documentación y hablando con otros compañeros que tuvieron experiencias mixtas, y al final llegamos a la conclusión de que conviene usar caché local con sincronización en Supabase.',
    goal: 'Abre con la decisión en la primera frase y luego da el respaldo en máximo 28 palabras.',
    maxWords: 28,
    hints: ['Empieza por «Recomendamos usar...».', 'Resume la justificación en una sola cláusula concreta.'],
    modelAnswer: 'Recomendamos usar caché local sincronizada con Supabase: tras evaluar tres alternativas, ofrece respuesta inmediata sin conexión y menor costo operativo.',
  },
  {
    id: 'wc-5',
    difficulty: 'intermedio',
    category: 'correo',
    title: 'Pedir feedback accionable',
    flawedText: 'Te mando el documento que estuve haciendo toda la semana para que lo mires cuando puedas y me digas qué opinas en general de todo lo que puse ahí.',
    goal: 'Pide revisión enfocada indicando qué sección mirar y para cuándo (máx. 26 palabras).',
    maxWords: 26,
    hints: ['Señala el punto exacto a revisar.', 'Propón una fecha límite amable.'],
    modelAnswer: 'Te comparto el borrador. ¿Podrías revisar el alcance y el cronograma antes del viernes al mediodía para confirmar si falta algún hito?',
  },
  {
    id: 'wc-6',
    difficulty: 'intermedio',
    category: 'tecnico',
    title: 'Explicar un trade-off sin jerga innecesaria',
    flawedText: 'La implementación de una capa de abstracción polimórfica desacoplada nos otorgaría extensibilidad teórica futura, sin embargo incrementa significativamente la latencia cognitiva de mantenimiento.',
    goal: 'Traduce esa idea a español claro y preciso en máximo 24 palabras.',
    maxWords: 24,
    hints: ['Reemplaza sustantivos abstractos por verbos directos.', 'Muestra el costo y el beneficio concretos.'],
    modelAnswer: 'Añadir otra capa facilita cambios futuros, pero hoy hace el código más difícil de leer y mantener; conviene mantenerlo simple.',
  },
  {
    id: 'wc-7',
    difficulty: 'avanzado',
    category: 'resumen',
    title: 'Síntesis ejecutiva de incidente',
    flawedText: 'El despliegue automático de páginas falló dos veces seguidas porque el paso de subir el archivo comprimido y el paso de publicar corrían pegados en el mismo trabajo y la plataforma no terminaba de registrar el archivo a tiempo, así que se separaron en dos trabajos distintos y ya quedó resuelto.',
    goal: 'Resume causa, solución y estado actual en máximo 28 palabras usando oraciones cortas.',
    maxWords: 28,
    hints: ['Divide en 2 oraciones claras.', 'Usa estructura: Causa -> Solución -> Estado.'],
    modelAnswer: 'El despliegue fallaba porque publicación y carga corrían en el mismo job antes de indexar el artefacto. Separamos ambos pasos en jobs independientes y quedó operativo.',
  },
  {
    id: 'wc-8',
    difficulty: 'avanzado',
    category: 'argumento',
    title: 'Decir «no» con criterio y alternativa',
    flawedText: 'La verdad es que no creo que podamos meter esa función extra ahora porque estamos muy apretados y ya tenemos demasiadas cosas encima y todo se va a romper si apuramos.',
    goal: 'Rechaza el cambio con profesionalismo, muestra el impacto y ofrece una alternativa viable (máx. 32 palabras).',
    maxWords: 32,
    hints: ['Evita tono defensivo («la verdad es que»).', 'Ofrece plan B con fecha o fase siguiente.'],
    modelAnswer: 'Incluir esa función esta semana pondría en riesgo las pruebas del módulo principal. Propongo cerrar la entrega actual el viernes y priorizarla al inicio del siguiente sprint.',
  },
  {
    id: 'wc-9',
    difficulty: 'avanzado',
    category: 'resumen',
    title: 'Densidad sin perder claridad',
    flawedText: 'El aprendizaje efectivo realmente no se logra simplemente releyendo pasivamente los mismos apuntes una y otra vez, sino que fundamentalmente requiere que el estudiante practique activamente recordar la información desde cero.',
    goal: 'Elimina todos los adverbios en «-mente» y deja una frase memorable de máximo 20 palabras.',
    maxWords: 20,
    hints: ['Quita realmente, simplemente, pasivamente, fundamentalmente, activamente.', 'Contrasta «releer» con «recordar».'],
    modelAnswer: 'Releer apuntes crea ilusión de dominio; el aprendizaje real ocurre cuando te exiges recordar y aplicar sin mirar.',
  },
  {
    id: 'wc-10',
    difficulty: 'basico',
    category: 'correo',
    title: 'Pedir un archivo sin vueltas',
    flawedText: 'Buenas tardes, espero que se encuentre muy bien, le escribo porque quisiera ver si por casualidad usted tendría la posibilidad de enviarme el archivo con las notas del curso cuando le sea posible.',
    goal: 'Reescribe el pedido con cortesía y claridad en máximo 20 palabras.',
    maxWords: 20,
    hints: ['Quita la introducción larga y pide el archivo desde la primera frase.', 'Di para qué lo necesitas.'],
    modelAnswer: 'Hola, ¿podrías enviarme el archivo con las notas del curso? Lo necesito para estudiar el lunes.',
  },
  {
    id: 'wc-11',
    difficulty: 'basico',
    category: 'correo',
    title: 'Avisar una ausencia en pocas líneas',
    flawedText: 'Querido profesor, lamentablemente me veo en la penosa situación de tener que comunicarle que el día de mañana no me será posible asistir a clase debido a que me encuentro bastante enfermo de la garganta.',
    goal: 'Avisa la ausencia indicando el motivo y qué harás después, en máximo 22 palabras.',
    maxWords: 22,
    hints: ['Cambia «me veo en la penosa situación de» por una frase directa.', 'Cierra con una acción concreta.'],
    modelAnswer: 'Profesor, mañana no podré asistir a clase porque estoy enfermo de la garganta. Le enviaré el certificado médico el viernes.',
  },
  {
    id: 'wc-12',
    difficulty: 'basico',
    category: 'correo',
    title: 'Agradecer sin florituras',
    flawedText: 'Quisiera expresarle mis más profundos y sinceros agradecimientos por haberse tomado el tiempo de poder atenderme el día de ayer en la entrevista que tuvimos, fue algo realmente muy muy valioso.',
    goal: 'Escribe un agradecimiento breve y concreto en máximo 20 palabras.',
    maxWords: 20,
    hints: ['Elimina los adjetivos repetidos («más profundos y sinceros», «muy muy»).', 'Menciona algo específico que valoraste.'],
    modelAnswer: 'Gracias por recibirme ayer en la entrevista. Fue muy valioso conocer el equipo y el puesto.',
  },
  {
    id: 'wc-13',
    difficulty: 'basico',
    category: 'resumen',
    title: 'Resumir una lectura en una idea',
    flawedText: 'En el capítulo que leímos para la clase, el autor explica de manera bastante extensa que el sueño es importante porque cuando dormimos poco el cerebro no logra consolidar los recuerdos y por eso al día siguiente cuesta más concentrarse y aprender cosas nuevas.',
    goal: 'Resume la idea central con causa y consecuencia en máximo 20 palabras.',
    maxWords: 20,
    hints: ['Empieza por la causa: dormir poco.', 'Quita «el autor explica de manera bastante extensa».'],
    modelAnswer: 'Dormir poco impide que el cerebro consolide recuerdos, y al día siguiente cuesta más concentrarse y aprender.',
  },
  {
    id: 'wc-14',
    difficulty: 'basico',
    category: 'resumen',
    title: 'Un titular que dice todo',
    flawedText: 'Ayer por la tarde, alrededor de las cinco, la municipalidad de la ciudad anunció a través de un comunicado oficial que debido a las obras de reparación la avenida principal permanecerá cerrada durante todo el próximo fin de semana.',
    goal: 'Convierte la noticia en un titular de máximo 12 palabras.',
    maxWords: 12,
    hints: ['Conserva qué cierra, por qué y cuándo.', 'Quita la hora del anuncio y el medio por el que se dio.'],
    modelAnswer: 'Avenida principal cerrada por obras todo el próximo fin de semana',
  },
  {
    id: 'wc-15',
    difficulty: 'basico',
    category: 'resumen',
    title: 'Nota de reunión con responsables',
    flawedText: 'Estuvimos reunidos casi una hora y se habló de muchos temas, entre ellos que Marta se encargará de preparar las diapositivas, que Luis revisará los datos y que todos nos volveremos a ver el martes a las diez para repasar lo avanzado.',
    goal: 'Deja solo tareas, responsables y la próxima fecha en máximo 24 palabras.',
    maxWords: 24,
    hints: ['Quita la duración de la reunión y los temas generales.', 'Usa un verbo en futuro para cada responsable.'],
    modelAnswer: 'Marta preparará las diapositivas y Luis revisará los datos. Nos reuniremos de nuevo el martes a las 10:00 para repasar el avance.',
  },
  {
    id: 'wc-16',
    difficulty: 'basico',
    category: 'argumento',
    title: 'Opinión con una sola razón fuerte',
    flawedText: 'Yo pienso que deberíamos tener menos tareas para la casa porque la verdad es que a mí me parece que es como mucho y uno se cansa y no tiene tiempo para nada, en fin, eso es lo que yo opino.',
    goal: 'Expresa tu postura y una razón concreta en máximo 24 palabras.',
    maxWords: 24,
    hints: ['Empieza directamente con tu postura.', 'Cambia «es como mucho» por una consecuencia concreta.'],
    modelAnswer: 'Deberíamos tener menos tareas para la casa: el exceso agota a los estudiantes y les quita tiempo para descansar y practicar deporte.',
  },
  {
    id: 'wc-17',
    difficulty: 'basico',
    category: 'argumento',
    title: 'Recomendar sin titubear',
    flawedText: 'Creo que tal vez podríamos quizás considerar la posibilidad de usar una agenda de papel en lugar del celular, ya que como que el celular distrae un poco y eso podría ser un problema en algunos casos.',
    goal: 'Haz una recomendación firme con su motivo en máximo 22 palabras.',
    maxWords: 22,
    hints: ['Quita «creo que tal vez», «quizás» y «como que».', 'Di qué distrae y qué ganas con la agenda.'],
    modelAnswer: 'Recomiendo usar una agenda de papel: el celular distrae con notificaciones y la agenda te mantiene enfocado en tus tareas.',
  },
  {
    id: 'wc-18',
    difficulty: 'basico',
    category: 'tecnico',
    title: 'Instrucciones en pasos numerados',
    flawedText: 'Para hacer la copia de seguridad lo que tienes que hacer es como primero entrar a la parte de ajustes y después más o menos buscar donde dice respaldo y ahí le das al botón que se ve.',
    goal: 'Escribe las instrucciones como pasos numerados en máximo 26 palabras.',
    maxWords: 26,
    hints: ['Un verbo en imperativo por paso.', 'Usa los nombres exactos de los menús.'],
    modelAnswer: 'Para respaldar tus datos: 1) abre Ajustes, 2) entra en Respaldo, 3) pulsa Crear copia ahora. Espera el aviso de confirmación.',
  },
  {
    id: 'wc-19',
    difficulty: 'basico',
    category: 'tecnico',
    title: 'Mensaje de commit claro',
    flawedText: 'arreglé unas cosas que estaban mal en el formulario y también cambié otras cositas que vi por ahí mientras tanto, creo que ya anda mejor ahora',
    goal: 'Redacta un mensaje de commit que diga qué cambió y dónde, en máximo 16 palabras.',
    maxWords: 16,
    hints: ['Empieza con un verbo en presente: Corrige, Agrega, Unifica.', 'Nombra el formulario y el problema exacto.'],
    modelAnswer: 'Corrige validación del correo en el formulario de registro y unifica mensajes de error',
  },
  {
    id: 'wc-20',
    difficulty: 'intermedio',
    category: 'correo',
    title: 'Seguimiento a un mensaje sin respuesta',
    flawedText: 'Hola, te escribo nuevamente porque ya te mandé un mensaje hace unos días y todavía no he recibido ninguna respuesta de tu parte, y la verdad es que me urge bastante saber algo porque estoy esperando.',
    goal: 'Haz seguimiento con tono amable, indica qué esperas y para cuándo en máximo 28 palabras.',
    maxWords: 28,
    hints: ['Menciona el tema y la fecha del primer mensaje.', 'Da un plazo concreto en lugar de «me urge».'],
    modelAnswer: 'Te escribo para dar seguimiento a mi consulta del lunes sobre la cotización. ¿Podrías responderme antes del jueves? Necesito cerrar la compra ese día.',
  },
  {
    id: 'wc-21',
    difficulty: 'intermedio',
    category: 'correo',
    title: 'Rechazar una invitación con amabilidad',
    flawedText: 'Muchas gracias por pensar en mí para el evento, la verdad me encantaría pero no creo que pueda, tengo muchas cosas pendientes y además no sé bien si me alcanza el tiempo, de repente otra vez será.',
    goal: 'Declina con claridad, da un motivo breve y deja la puerta abierta en máximo 26 palabras.',
    maxWords: 26,
    hints: ['Di «no podré» en lugar de «no creo que pueda».', 'Cierra con una propuesta para la próxima vez.'],
    modelAnswer: 'Gracias por invitarme al evento. Esta vez no podré asistir por una entrega pendiente; me encantaría participar en la próxima edición.',
  },
  {
    id: 'wc-22',
    difficulty: 'intermedio',
    category: 'correo',
    title: 'Pedir más plazo con un avance concreto',
    flawedText: 'Disculpe las molestias, sé que usted está muy ocupada pero quería ver si habría algún modo de que me diera unos días más para entregar el trabajo porque se me juntó todo y no he podido avanzar como quisiera.',
    goal: 'Solicita la prórroga con fecha y avance real en máximo 30 palabras.',
    maxWords: 30,
    hints: ['Propón una nueva fecha exacta.', 'Muestra cuánto ya tienes hecho para dar confianza.'],
    modelAnswer: 'Profesora, solicito ampliar el plazo del trabajo hasta el viernes. Ya terminé dos de las tres secciones y necesito tiempo para revisar la última.',
  },
  {
    id: 'wc-23',
    difficulty: 'intermedio',
    category: 'resumen',
    title: 'Resumir un estudio con su hallazgo',
    flawedText: 'Un grupo de investigadores realizó durante un periodo de seis meses un estudio con doscientos estudiantes universitarios a los que se les pidió que tomaran notas a mano o en computadora, y encontraron que quienes escribían a mano recordaban mejor los conceptos en el examen final.',
    goal: 'Resume muestra, método y hallazgo en una sola oración de máximo 26 palabras.',
    maxWords: 26,
    hints: ['Usa cifras en lugar de palabras largas («200», «seis meses»).', 'Termina con el hallazgo principal.'],
    modelAnswer: 'Un estudio de seis meses con 200 universitarios halló que quienes tomaron notas a mano recordaron mejor los conceptos en el examen final.',
  },
  {
    id: 'wc-24',
    difficulty: 'intermedio',
    category: 'resumen',
    title: 'Acta breve de una decisión',
    flawedText: 'Después de discutir bastante sobre los pros y los contras de cambiar de proveedor de hosting, que fue largo porque cada uno tenía su opinión, se decidió que nos quedamos con el actual hasta diciembre y que Ana pedirá una rebaja del precio.',
    goal: 'Registra la decisión y el responsable en máximo 24 palabras.',
    maxWords: 24,
    hints: ['Omite la discusión y deja solo el resultado.', 'Usa las etiquetas «Decisión» y «Responsable».'],
    modelAnswer: 'Decisión: mantener el proveedor de hosting actual hasta diciembre. Responsable: Ana, quien negociará una rebaja del precio.',
  },
  {
    id: 'wc-25',
    difficulty: 'intermedio',
    category: 'argumento',
    title: 'Proponer con una medida concreta',
    flawedText: 'Pienso que sería buena idea hacer las reuniones más cortas porque normalmente duran demasiado y mucha gente se aburre y no presta atención, así que sería mejor acortarlas aunque no sé exactamente cuánto.',
    goal: 'Propón un límite exacto de tiempo con su razón en máximo 28 palabras.',
    maxWords: 28,
    hints: ['Define el límite en minutos.', 'Explica la consecuencia de no cambiar.'],
    modelAnswer: 'Propongo limitar las reuniones a 30 minutos: pasada esa duración la atención cae, los temas se repiten y el equipo pierde horas de trabajo.',
  },
  {
    id: 'wc-26',
    difficulty: 'intermedio',
    category: 'argumento',
    title: 'Responder a una objeción de costo',
    flawedText: 'Entiendo lo que dices pero no estoy de acuerdo, o sea, no es tan así, porque la verdad es que también hay otros motivos y no solo lo que tú dices del costo, hay otras cosas importantes.',
    goal: 'Reconoce el punto del costo y responde con un argumento concreto en máximo 30 palabras.',
    maxWords: 30,
    hints: ['Concede primero lo cierto: el costo importa.', 'Cambia «otras cosas importantes» por un ejemplo específico.'],
    modelAnswer: 'El costo importa, pero no es el único criterio: una herramienta barata que no se integra con nuestro sistema nos costará más en tiempo de corrección.',
  },
  {
    id: 'wc-27',
    difficulty: 'intermedio',
    category: 'argumento',
    title: 'Defender una postura con contraargumento',
    flawedText: 'Algunos dicen que trabajar desde casa es malo porque la gente no rinde, pero yo creo que sí rinde y además se ahorra tiempo en el transporte y hay más comodidad en general.',
    goal: 'Defiende la postura y anticipa la objeción principal en máximo 30 palabras.',
    maxWords: 30,
    hints: ['Afirma tu postura sin «yo creo que».', 'Responde la objeción con una medida concreta.'],
    modelAnswer: 'El trabajo remoto sí rinde: elimina horas de transporte y reduce interrupciones. Para evitar la dispersión, basta acordar metas semanales medibles.',
  },
  {
    id: 'wc-28',
    difficulty: 'intermedio',
    category: 'tecnico',
    title: 'Documentar una función en una línea',
    flawedText: 'Esta función lo que hace básicamente es que agarra una lista de números y después los va recorriendo uno por uno para ir sumándolos y al final te devuelve el resultado total de todo eso.',
    goal: 'Escribe la descripción de la función, incluyendo el caso límite de lista vacía, en máximo 22 palabras.',
    maxWords: 22,
    hints: ['Describe qué recibe y qué devuelve, no cómo lo recorre.', 'Incluye qué pasa si la lista está vacía.'],
    modelAnswer: 'Suma todos los números de una lista y devuelve el total; devuelve 0 si la lista está vacía.',
  },
  {
    id: 'wc-29',
    difficulty: 'intermedio',
    category: 'tecnico',
    title: 'Descripción de pull request precisa',
    flawedText: 'En este PR hice varios cambios en la parte de usuarios, toqué algunos archivos, agregué cosas nuevas y también arreglé un par de errores que había, ojalá esté todo bien, avísenme.',
    goal: 'Describe qué agrega, qué corrige y cómo se probó en máximo 30 palabras.',
    maxWords: 30,
    hints: ['Cambia «cosas nuevas» y «un par de errores» por nombres concretos.', 'Menciona las pruebas incluidas.'],
    modelAnswer: 'Agrega paginación a la lista de usuarios (20 por página) y corrige el error que duplicaba filas al filtrar. Incluye pruebas para ambos casos.',
  },
  {
    id: 'wc-30',
    difficulty: 'avanzado',
    category: 'correo',
    title: 'Escalar un problema pidiendo una decisión',
    flawedText: 'Estimado gerente, lamento tener que molestarlo pero la situación con el proveedor se ha vuelto bastante complicada, ya intentamos de todo, hemos hablado varias veces con ellos y siempre prometen cosas pero no cumplen y la verdad es que ya no sabemos qué hacer, necesitamos su ayuda.',
    goal: 'Escala el problema con hechos, una propuesta y la decisión que necesitas en máximo 30 palabras.',
    maxWords: 30,
    hints: ['Cambia «complicada» por un dato medible (entregas incumplidas).', 'Termina con una pregunta que se pueda responder con sí o no.'],
    modelAnswer: 'Necesito su decisión sobre el proveedor: incumplió tres entregas desde marzo y retrasa el lanzamiento. Propongo activar la cláusula de penalidad; ¿puede aprobarlo mañana?',
  },
  {
    id: 'wc-31',
    difficulty: 'avanzado',
    category: 'correo',
    title: 'Corregir un error propio con precisión',
    flawedText: 'Hola a todos, quería comentarles que me di cuenta de que en el informe que mandé ayer hubo un pequeño error en unas cifras, no sé bien cómo pasó pero es posible que algunos números no estén del todo bien, perdón por cualquier inconveniente.',
    goal: 'Corrige el error indicando la cifra equivocada, la correcta y el adjunto en máximo 32 palabras.',
    maxWords: 32,
    hints: ['Di exactamente qué cifra cambia y de cuánto a cuánto.', 'Una sola disculpa breve, al final.'],
    modelAnswer: 'Corrección: en el informe de ayer, las ventas de octubre figuran como 48 mil y son 38 mil. Adjunto la versión corregida; disculpen la confusión.',
  },
  {
    id: 'wc-32',
    difficulty: 'avanzado',
    category: 'correo',
    title: 'Dar una crítica difícil con salida',
    flawedText: 'Oye, quería hablar contigo de lo de la presentación, no es que haya estado mal pero la verdad es que como que fue un poco desordenada y se notó que no la preparaste mucho, bueno, no sé, a lo mejor fue un mal día.',
    goal: 'Da una crítica específica, reconoce algo positivo y propone una acción en máximo 30 palabras.',
    maxWords: 30,
    hints: ['Critica la estructura, no a la persona.', 'Propón un paso siguiente con fecha.'],
    modelAnswer: 'Tu presentación tuvo buenos datos, pero la estructura fue difícil de seguir. Para la próxima, empieza con la conclusión y ensayemos juntos el miércoles.',
  },
  {
    id: 'wc-33',
    difficulty: 'avanzado',
    category: 'resumen',
    title: 'Resumen ejecutivo de un informe largo',
    flawedText: 'El informe de casi cuarenta páginas analiza detalladamente la evolución de las ventas en línea de la empresa durante los últimos tres años y llega a la conclusión de que aunque las ventas crecieron un veinte por ciento anual, los márgenes cayeron porque aumentaron los costos de envío, por lo que recomienda renegociar con las empresas de transporte.',
    goal: 'Resume hallazgo, causa y recomendación en máximo 30 palabras.',
    maxWords: 30,
    hints: ['Elimina cuántas páginas tiene y cómo analiza.', 'Orden: hallazgo, causa, recomendación.'],
    modelAnswer: 'Las ventas en línea crecieron 20% anual en tres años, pero los márgenes cayeron por los costos de envío. El informe recomienda renegociar con los transportistas.',
  },
  {
    id: 'wc-34',
    difficulty: 'avanzado',
    category: 'resumen',
    title: 'Sintetizar dos posturas enfrentadas',
    flawedText: 'Por un lado, Carla piensa que deberíamos lanzar el producto ya mismo porque la competencia podría adelantarse, y por otro lado Diego opina que primero hay que terminar las pruebas de seguridad porque un fallo al inicio dañaría la reputación, y ambos tienen buenos argumentos.',
    goal: 'Resume ambas posturas con su razón, sin tomar partido, en máximo 28 palabras.',
    maxWords: 28,
    hints: ['Una cláusula por persona: postura y razón.', 'Quita «ambos tienen buenos argumentos»: el lector lo deduce.'],
    modelAnswer: 'Carla propone lanzar ya para no perder ventaja frente a la competencia; Diego exige terminar antes las pruebas de seguridad para proteger la reputación.',
  },
  {
    id: 'wc-35',
    difficulty: 'avanzado',
    category: 'resumen',
    title: 'Abstract de una sola frase',
    flawedText: 'En esta investigación se pretende llevar a cabo un análisis de tipo exploratorio con el objetivo de intentar comprender de qué manera el uso del teléfono móvil durante las horas de estudio podría llegar a afectar de alguna forma el rendimiento académico de los estudiantes de secundaria.',
    goal: 'Condensa el objetivo del estudio en una frase de máximo 20 palabras.',
    maxWords: 20,
    hints: ['Cambia «se pretende llevar a cabo un análisis» por un verbo directo.', 'Conserva variable, población y relación estudiada.'],
    modelAnswer: 'Exploramos cómo el uso del móvil durante el estudio afecta el rendimiento académico de estudiantes de secundaria.',
  },
  {
    id: 'wc-36',
    difficulty: 'avanzado',
    category: 'argumento',
    title: 'Justificar una contratación con datos',
    flawedText: 'Yo creo que deberíamos contratar a una persona más porque estamos muy cargados y la verdad es que si no lo hacemos las cosas se van a seguir atrasando y eso no es bueno para nadie, además seguro que a la larga conviene.',
    goal: 'Propón la contratación con un dato de impacto y un argumento de costo en máximo 32 palabras.',
    maxWords: 32,
    hints: ['Cuantifica el atraso en días o tareas.', 'Compara el costo de contratar con el costo de no hacerlo.'],
    modelAnswer: 'Propongo contratar un analista más: hoy el equipo acumula 15 días de retraso en reportes, y el sueldo se compensa con las horas extra que dejaríamos de pagar.',
  },
  {
    id: 'wc-37',
    difficulty: 'avanzado',
    category: 'argumento',
    title: 'Refutar la idea y no a la persona',
    flawedText: 'Tú siempre dices lo mismo, y claro, como nunca has trabajado en un proyecto grande no tienes idea de lo que hablas, así que tu propuesta de usar una sola base de datos no tiene sentido.',
    goal: 'Cuestiona la propuesta con un argumento técnico y una sugerencia, sin atacar a la persona, en máximo 30 palabras.',
    maxWords: 30,
    hints: ['Elimina cualquier mención a lo que la persona sabe o hace.', 'Nombra un riesgo concreto de la idea.'],
    modelAnswer: 'Una sola base de datos simplifica el mantenimiento, pero crea un punto único de falla. Sugiero evaluar réplicas antes de decidir.',
  },
  {
    id: 'wc-38',
    difficulty: 'avanzado',
    category: 'argumento',
    title: 'Pedir presupuesto con alternativa',
    flawedText: 'Necesitamos más presupuesto para el área porque este año hay muchas cosas nuevas y todo está más caro, y si no nos dan más dinero será imposible hacer el trabajo como se debe, así que por favor consideren aumentarlo.',
    goal: 'Solicita un monto o porcentaje, justifica con dos datos y ofrece un plan B en máximo 32 palabras.',
    maxWords: 32,
    hints: ['Reemplaza «todo está más caro» por una cifra.', 'El plan B debe decir qué se sacrifica y cuándo.'],
    modelAnswer: 'Solicito 12% más de presupuesto: las licencias subieron 18% y sumamos dos proyectos. Sin el ajuste, deberíamos posponer el proyecto de menor impacto hasta enero.',
  },
  {
    id: 'wc-39',
    difficulty: 'avanzado',
    category: 'tecnico',
    title: 'Explicar una arquitectura a no técnicos',
    flawedText: 'El sistema utiliza una arquitectura de microservicios con colas de mensajes asíncronas y un balanceador de carga que distribuye las peticiones HTTP entre múltiples instancias contenedorizadas para garantizar alta disponibilidad.',
    goal: 'Explica la idea a alguien sin formación técnica, sin jerga, en máximo 30 palabras.',
    maxWords: 30,
    hints: ['Sustituye cada término técnico por una imagen cotidiana.', 'Termina con el beneficio para el usuario.'],
    modelAnswer: 'Dividimos la aplicación en piezas pequeñas e independientes y repartimos las visitas entre varias copias, así el servicio sigue funcionando aunque una pieza falle.',
  },
  {
    id: 'wc-40',
    difficulty: 'avanzado',
    category: 'tecnico',
    title: 'Reporte de incidente con impacto y causa',
    flawedText: 'Hubo un problema en el servidor ayer por la noche que hizo que varias cosas no funcionaran bien durante un tiempo, el equipo estuvo trabajando en ello y al final parece que se solucionó aunque no estamos seguros de qué lo causó.',
    goal: 'Reporta horario, impacto, acción tomada y estado de la causa en máximo 34 palabras.',
    maxWords: 34,
    hints: ['Da la hora de inicio y fin en lugar de «durante un tiempo».', 'Distingue entre «restablecido» y «causa identificada».'],
    modelAnswer: 'Ayer entre 22:10 y 23:40 el inicio de sesión estuvo caído para todos los usuarios. Reiniciamos la base de datos y se restableció; la causa raíz sigue en análisis.',
  },
];

export interface WritingAnalysis {
  wordCount: number;
  sentenceCount: number;
  avgWordsPerSentence: number;
  longSentences: number;
  fillerMatches: string[];
  menteCount: number;
  clarityScore: number;
  suggestions: string[];
}

const FILLER_PHRASES = [
  'el motivo del presente',
  'a nivel de',
  'en el día de hoy',
  'con la finalidad de',
  'procedimos a',
  'es importante mencionar que',
  'básicamente',
  'literalmente',
  'la verdad es que',
  'como que',
  'en realidad',
  'o sea',
];

export function analyzeWritingClarity(text: string, difficulty: DifficultyLevel = 'intermedio'): WritingAnalysis {
  const clean = text.trim();
  if (!clean) {
    return {
      wordCount: 0,
      sentenceCount: 0,
      avgWordsPerSentence: 0,
      longSentences: 0,
      fillerMatches: [],
      menteCount: 0,
      clarityScore: 0,
      suggestions: ['Escribe o pega un párrafo para analizar su claridad, concisión y ritmo.'],
    };
  }

  const words = clean.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const sentences = clean
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  const sentenceCount = Math.max(1, sentences.length);
  const avgWordsPerSentence = Math.round((wordCount / sentenceCount) * 10) / 10;
  const longLimit = difficulty === 'avanzado' ? 20 : difficulty === 'intermedio' ? 24 : 28;
  const longSentences = sentences.filter((s) => s.split(/\s+/).filter(Boolean).length > longLimit).length;

  const lower = clean.toLowerCase();
  const fillerMatches = FILLER_PHRASES.filter((ph) => lower.includes(ph));
  const menteMatches = lower.match(/\b[a-záéíóúñ]{4,}mente\b/gi) ?? [];
  const menteCount = menteMatches.length;

  let score = 100;
  if (avgWordsPerSentence > longLimit) score -= Math.min(28, Math.round((avgWordsPerSentence - longLimit) * 2.5));
  score -= longSentences * 9;
  score -= fillerMatches.length * 11;
  if (menteCount > 1) score -= (menteCount - 1) * 7;
  if (wordCount < 6) score -= 15;
  const clarityScore = Math.max(15, Math.min(100, Math.round(score)));

  const suggestions: string[] = [];
  if (longSentences > 0) {
    suggestions.push(`Detectamos ${longSentences} ${longSentences === 1 ? 'oración larga' : 'oraciones largas'} (>${longLimit} palabras). Divide con punto seguido.`);
  }
  if (fillerMatches.length > 0) {
    suggestions.push(`Recorta frases de relleno: «${fillerMatches.slice(0, 3).join('», «')}».`);
  }
  if (menteCount > 1) {
    suggestions.push(`Usaste ${menteCount} adverbios en «-mente»; reemplaza algunos por verbos precisos.`);
  }
  if (suggestions.length === 0) {
    suggestions.push('Excelente claridad: oraciones directas, sin relleno evidente y buen ritmo de lectura.');
  }

  return {
    wordCount,
    sentenceCount,
    avgWordsPerSentence,
    longSentences,
    fillerMatches,
    menteCount,
    clarityScore,
    suggestions,
  };
}

/* ==================== 3. FINANZAS PERSONALES Y AHORRO ==================== */

export interface FinanceQuizItem {
  id: string;
  difficulty: DifficultyLevel;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const FINANCE_QUIZ_CASES: FinanceQuizItem[] = [
  {
    id: 'fq-1',
    difficulty: 'basico',
    question: 'Según la regla práctica 50/30/20, ¿qué porcentaje mínimo se destina a ahorro o pago acelerado de deudas?',
    options: ['10%', '20%', '30%', '50%'],
    correctIndex: 1,
    explanation: '50% necesidades esenciales, 30% estilo de vida/deseos y al menos 20% a ahorro, fondo de emergencia o inversión.',
  },
  {
    id: 'fq-2',
    difficulty: 'basico',
    question: '¿Cuál es el primer objetivo financiero antes de asumir inversiones volátiles?',
    options: ['Comprar acciones de moda', 'Construir un fondo de emergencia líquido de 3 a 6 meses de gastos', 'Sacar una tarjeta con mayor línea', 'Invertir con dinero prestado'],
    correctIndex: 1,
    explanation: 'Un fondo de emergencia evita que un imprevisto te obligue a endeudarte a tasas altas o vender inversiones en pérdida.',
  },
  {
    id: 'fq-3',
    difficulty: 'basico',
    question: 'Un gasto hormiga de S/ 12 al día en snacks o comisiones equivale aproximadamente en un año a:',
    options: ['S/ 360', 'S/ 1,440', 'S/ 4,380', 'S/ 900'],
    correctIndex: 2,
    explanation: '12 × 365 = S/ 4,380 al año. Medir gastos pequeños frecuentes revela fugas invisibles de ahorro.',
  },
  {
    id: 'fq-4',
    difficulty: 'basico',
    question: '¿Qué significa «pagarte a ti mismo primero» al recibir un ingreso?',
    options: ['Gastar primero en gustos y ahorrar lo que sobre', 'Separar tu porcentaje de ahorro apenas recibes el ingreso', 'Dejar todo en efectivo en casa', 'Pagar solo el mínimo de la tarjeta'],
    correctIndex: 1,
    explanation: 'Automatizar o separar el ahorro al inicio del mes evita que los gastos variables consuman todo el ingreso.',
  },
  {
    id: 'fq-5',
    difficulty: 'intermedio',
    question: 'Si tienes una tarjeta de crédito al 60% TEA y una cuenta de ahorros que paga 6% TEA, ¿qué conviene priorizar con tu excedente?',
    options: ['Seguir ahorrando al 6% y pagar solo el mínimo', 'Liquidar primero la deuda del 60% TEA', 'Dividir 50/50 entre ambas', 'Esperar a fin de año'],
    correctIndex: 1,
    explanation: 'Pagar una deuda de 60% equivale a obtener un retorno garantizado de 60% libre de riesgo, muy superior al 6%.',
  },
  {
    id: 'fq-6',
    difficulty: 'intermedio',
    question: '¿Por qué el interés compuesto crece mucho más rápido a partir del año 10 que en el año 2?',
    options: ['Porque el banco sube la tasa por ley', 'Porque los rendimientos acumulados empiezan a generar sus propios rendimientos', 'Porque desaparece la inflación', 'Porque se duplica tu aporte automáticamente'],
    correctIndex: 1,
    explanation: 'El interés compuesto es exponencial: el tiempo es su mayor palanca porque cada periodo calcula retorno sobre capital más intereses previos.',
  },
  {
    id: 'fq-7',
    difficulty: 'intermedio',
    question: '¿Cuál es la diferencia clave entre el método «Avalancha» y «Bola de nieve» para salir de deudas?',
    options: ['Avalancha paga primero la tasa de interés más alta; Bola de nieve la deuda más pequeña', 'Son exactamente iguales', 'Bola de nieve solo sirve para hipotecas', 'Avalancha ignora los pagos mínimos'],
    correctIndex: 0,
    explanation: 'Avalancha ahorra más intereses matemáticamente; Bola de nieve da victorias psicológicas rápidas cerrando cuentas pequeñas.',
  },
  {
    id: 'fq-8',
    difficulty: 'avanzado',
    question: 'Si tu dinero rinde 4% anual en el banco pero la inflación anual es 6%, ¿qué pasa con tu poder adquisitivo real?',
    options: ['Crece un 4%', 'Se mantiene exactamente igual', 'Pierde aproximadamente 2% de poder de compra al año', 'Crece un 10%'],
    correctIndex: 2,
    explanation: 'La tasa real aproxima rendimiento nominal menos inflación (4% - 6% = -2%): tu saldo sube en número pero compra menos cosas.',
  },
  {
    id: 'fq-9',
    difficulty: 'avanzado',
    question: 'Al evaluar un gasto recurrente (ej. S/ 50/mes en suscripciones poco usadas), ¿qué indicador muestra mejor su costo real?',
    options: ['El costo anualizado y su costo de oportunidad invertido a 5-10 años', 'Solo el pago de este mes', 'El descuento promocional del primer mes', 'Compararlo con el sueldo de otra persona'],
    correctIndex: 0,
    explanation: 'S/ 50/mes son S/ 600/año y más de S/ 8,500 en 10 años invertidos al 7% anual. Auditar suscripciones trimestralmente protege tu flujo.',
  },
  {
    id: 'fq-10',
    difficulty: 'avanzado',
    question: '¿Qué principio reduce el riesgo específico sin eliminar el crecimiento a largo plazo al invertir?',
    options: ['Concentrar todo en una sola empresa conocida', 'Diversificar entre activos/sectores con horizonte claro y costos bajos', 'Entrar y salir cada semana según noticias', 'Usar apalancamiento máximo'],
    correctIndex: 1,
    explanation: 'La diversificación disciplinada con bajas comisiones reduce el riesgo de pérdida permanente por un fallo aislado.',
  },
];

export interface CompoundYearPoint {
  year: number;
  contributed: number;
  balance: number;
  interest: number;
}

export function computeCompoundInterest(
  initial: number,
  monthlyContribution: number,
  annualRatePct: number,
  years: number
): {
  totalBalance: number;
  totalContributed: number;
  totalInterest: number;
  timeline: CompoundYearPoint[];
} {
  const init = Math.max(0, Number.isFinite(initial) ? initial : 0);
  const monthly = Math.max(0, Number.isFinite(monthlyContribution) ? monthlyContribution : 0);
  const rate = Math.max(0, Math.min(50, Number.isFinite(annualRatePct) ? annualRatePct : 0)) / 100;
  const yrs = Math.max(1, Math.min(40, Math.round(Number.isFinite(years) ? years : 10)));
  const monthlyRate = rate / 12;

  let balance = init;
  let contributed = init;
  const timeline: CompoundYearPoint[] = [];

  for (let y = 1; y <= yrs; y++) {
    for (let m = 0; m < 12; m++) {
      balance = balance * (1 + monthlyRate) + monthly;
      contributed += monthly;
    }
    timeline.push({
      year: y,
      contributed: Math.round(contributed),
      balance: Math.round(balance),
      interest: Math.round(Math.max(0, balance - contributed)),
    });
  }

  return {
    totalBalance: Math.round(balance),
    totalContributed: Math.round(contributed),
    totalInterest: Math.round(Math.max(0, balance - contributed)),
    timeline,
  };
}

/* ==================== 4. ENERGIA, POSTURA Y PAUSAS ACTIVAS ==================== */

export interface VitalityStep {
  title: string;
  instruction: string;
  durationSec: number;
}

export interface VitalityRoutine {
  id: string;
  title: string;
  category: 'vista' | 'cuello' | 'espalda' | 'manos' | 'energia';
  difficulty: DifficultyLevel;
  summary: string;
  steps: VitalityStep[];
}

export const VITALITY_ROUTINES: VitalityRoutine[] = [
  {
    id: 'vr-202020',
    title: 'Descanso visual 20-20-20',
    category: 'vista',
    difficulty: 'basico',
    summary: 'Relaja los músculos ciliares tras 20 minutos frente a pantalla y previene fatiga ocular.',
    steps: [
      { title: 'Mirada lejana (6 metros)', instruction: 'Aparta la vista del monitor y enfoca un punto lejano por una ventana o pared opuesta.', durationSec: 20 },
      { title: 'Parpadeo consciente lento', instruction: 'Parpadea suave 10 veces seguidas para lubricar los ojos sin apretar párpados.', durationSec: 15 },
      { title: 'Palming cálido', instruction: 'Frota tus palmas y colócalas ahuecadas sobre los ojos cerrados sin presionar.', durationSec: 20 },
    ],
  },
  {
    id: 'vr-cuello',
    title: 'Descompresión cervical y hombros',
    category: 'cuello',
    difficulty: 'basico',
    summary: 'Libera tensión acumulada en trapecio, cuello y mandíbula por estudiar inclinado.',
    steps: [
      { title: 'Retracción de mentón', instruction: 'Siéntate erguido y desliza el mentón suavemente hacia atrás alineando orejas con hombros.', durationSec: 20 },
      { title: 'Inclinación lateral derecha', instruction: 'Lleva la oreja derecha hacia el hombro derecho manteniendo el hombro izquierdo bajo.', durationSec: 25 },
      { title: 'Inclinación lateral izquierda', instruction: 'Cambia de lado con suavidad y exhala largo mientras sueltas la mandíbula.', durationSec: 25 },
      { title: 'Círculos lentos de hombros', instruction: 'Rota ambos hombros hacia atrás en círculos amplios abriendo el pecho.', durationSec: 20 },
    ],
  },
  {
    id: 'vr-manos',
    title: 'Muñecas y dedos (teclado / dibujo)',
    category: 'manos',
    difficulty: 'basico',
    summary: 'Previene rigidez de antebrazos y túnel carpiano en sesiones largas de código o escritura.',
    steps: [
      { title: 'Extensión de flexores', instruction: 'Extiende un brazo al frente con palma arriba y jala suave los dedos hacia abajo (alterna ambos lados).', durationSec: 30 },
      { title: 'Flexión dorsal suave', instruction: 'Palma mirando hacia ti, presiona suavemente el dorso de la mano 15s por lado.', durationSec: 30 },
      { title: 'Abanico de dedos y sacudida', instruction: 'Abre los dedos al máximo, cierra suave y sacude las manos relajadas.', durationSec: 20 },
    ],
  },
  {
    id: 'vr-espalda',
    title: 'Reset postural de espalda y pecho',
    category: 'espalda',
    difficulty: 'intermedio',
    summary: 'Contrarresta la postura encorvada abriendo caja torácica y activando escápulas.',
    steps: [
      { title: 'Apertura de pecho en marco o silla', instruction: 'Entrelaza dedos atrás de la espalda y junta suavemente los omóplatos respirando hondo.', durationSec: 30 },
      { title: 'Torsión torácica sentada', instruction: 'Con espalda larga, gira el torso hacia la derecha apoyando la mano en el respaldo (15s por lado).', durationSec: 30 },
      { title: 'Extensión de pie hacia el techo', instruction: 'Ponte de pie, estira ambos brazos arriba y alarga la columna sin arquear la lumbar.', durationSec: 25 },
      { title: 'Balanceo suave de cadera', instruction: 'Camina 15 pasos en el sitio soltando brazos para reactivar circulación.', durationSec: 25 },
    ],
  },
  {
    id: 'vr-energia',
    title: 'Recarga rápida anti-somnolencia (3 min)',
    category: 'energia',
    difficulty: 'intermedio',
    summary: 'Reactiva circulación y alerta mental en la tarde sin depender de cafeína extra.',
    steps: [
      { title: 'Marcha activa con rodillas medias', instruction: 'Ponte de pie y marcha con ritmo ágil moviendo los brazos coordinados.', durationSec: 40 },
      { title: 'Sentadillas suaves controladas', instruction: 'Haz 10 a 12 sentadillas cómodas con espalda neutra y peso en los talones.', durationSec: 40 },
      { title: 'Respiración nasal energizante', instruction: 'Inhala profundo expandiendo costillas y exhala limpio por la boca 6 veces.', durationSec: 30 },
      { title: 'Hidratación inmediata', instruction: 'Toma un vaso completo de agua antes de volver a tu bloque de estudio.', durationSec: 20 },
    ],
  },
  {
    id: 'vr-full',
    title: 'Pausa integral completa (5 min)',
    category: 'espalda',
    difficulty: 'avanzado',
    summary: 'Secuencia completa de cabeza a pies para mitad de jornada académica o laboral.',
    steps: [
      { title: 'Movilidad cervical y hombros', instruction: 'Retracción de mentón y 10 círculos amplios de hombros hacia atrás.', durationSec: 45 },
      { title: 'Estiramiento de muñecas y brazos', instruction: 'Alterna estiramiento de flexores, extensores y rotación suave de muñecas.', durationSec: 45 },
      { title: 'Gato-Vaca de pie (manos en muslos)', instruction: 'Flexiona suavemente rodillas, arquea y redondea la espalda al ritmo de tu respiración.', durationSec: 50 },
      { title: 'Estiramiento de cadera y pantorrillas', instruction: 'Da un paso largo atrás alternando pierna para abrir flexores de cadera.', durationSec: 60 },
      { title: 'Enfoque visual 20-20-20 y postura base', instruction: 'Mira lejos, alinea pantalla a altura de ojos y apoya ambos pies planos en el suelo.', durationSec: 40 },
    ],
  },
];

export const POSTURE_CHECKLIST = [
  { id: 'eyes', label: 'Borde superior de la pantalla a la altura de los ojos' },
  { id: 'feet', label: 'Ambos pies apoyados planos en el suelo (sin cruzar piernas largo rato)' },
  { id: 'shoulders', label: 'Hombros sueltos abajo y codos cerca de 90 grados' },
  { id: 'neck', label: 'Cuello alineado sobre los hombros sin adelantar la cabeza' },
  { id: 'water', label: 'Vaso o botella de agua visible en el escritorio' },
];
