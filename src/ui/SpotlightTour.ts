// Guía paso a paso. Solo se abre a pedido; Omitir, Esc o clic fuera la cierran siempre.
export interface TourStep {
  selector: string;
  title: string;
  body: string;
}

export function atelierTourSteps(moduleId: string): TourStep[] {
  const cloud: TourStep = {
    selector: '#al-open-cloud',
    title: 'Respaldo y nube',
    body: 'Todo se guarda en este dispositivo. Aquí exportas un archivo o conectas tu Supabase.',
  };
  if (moduleId === 'home') {
    return [
      { selector: '.al-cockpit-grid', title: 'Empieza aquí', body: 'Continúa donde lo dejaste o elige un pendiente.' },
      { selector: '.al-dir-toolbar', title: 'Tus talleres', body: 'Filtra por categoría o busca el taller por nombre.' },
      cloud,
    ];
  }
  const perModule: Record<string, TourStep[]> = {
    studio: [
      { selector: '.al-board-toolbar', title: 'Herramientas', body: 'Seleccionar mueve y redimensiona. Texto escribe sin plantilla.' },
      { selector: '#al-tpl-controls', title: 'Plantilla', body: 'Bloquéala para escribir encima, desbloquéala para editarla o quítala.' },
      { selector: '#al-board-stage', title: 'Tu hoja', body: 'Dibuja o escribe aquí. Deshacer también recupera lo que limpiaste.' },
    ],
    reader: [
      { selector: '.al-search-bar-row', title: 'Busca qué leer', body: 'Elige la fuente y escribe un título, autor o tema.' },
      { selector: '#al-book-paper', title: 'Lee y consulta', body: 'Selecciona una palabra para ver su definición.' },
      { selector: '[data-rmode="comprension"]', title: 'Comprueba', body: 'Genera preguntas sobre el texto abierto.' },
    ],
  };
  return [
    { selector: '#al-subnav-picker-btn', title: 'Cambia de taller', body: 'Los 17 talleres, agrupados por categoría.' },
    ...(perModule[moduleId] ?? [
      { selector: '.al-tutorial-box', title: 'Cómo se usa', body: 'Los pasos de este taller. Ábrelos cuando los necesites.' },
      { selector: '#al-main', title: 'Tu práctica', body: 'La actividad del taller está aquí.' },
    ]),
    cloud,
  ];
}

let closeActive: (() => void) | null = null;

export function closeSpotlightTour(): void {
  closeActive?.();
}

export function openSpotlightTour(steps: TourStep[]): void {
  closeSpotlightTour();
  // Los pasos cuyo elemento está oculto o no existe (p. ej. la plantilla sin aplicar) se saltan.
  const found = steps.filter((s) => (document.querySelector(s.selector)?.getClientRects().length ?? 0) > 0);
  if (found.length === 0) return;

  const opener = document.activeElement as HTMLElement | null;
  const blocked = Array.from(document.querySelectorAll<HTMLElement>('#al-main, .al-topbar, .eco-switch'));
  const layer = document.createElement('div');
  layer.className = 'al-tour';
  layer.setAttribute('popover', 'manual');
  layer.innerHTML = `
    <div class="al-tour-hole" aria-hidden="true"></div>
    <div class="al-tour-card" role="dialog" aria-modal="true" aria-labelledby="al-tour-title">
      <span class="al-tour-count"></span>
      <h2 id="al-tour-title"></h2>
      <p></p>
      <div class="al-tour-actions">
        <button type="button" class="al-btn" data-tour="skip">Omitir</button>
        <button type="button" class="al-btn" data-tour="prev">Anterior</button>
        <button type="button" class="al-btn al-btn-primary" data-tour="next"></button>
      </div>
    </div>
  `;
  document.body.appendChild(layer);
  blocked.forEach((el) => (el.inert = true));
  if (typeof layer.showPopover === 'function') layer.showPopover();

  const hole = layer.querySelector<HTMLElement>('.al-tour-hole')!;
  const card = layer.querySelector<HTMLElement>('.al-tour-card')!;
  const next = layer.querySelector<HTMLButtonElement>('[data-tour="next"]')!;
  const prev = layer.querySelector<HTMLButtonElement>('[data-tour="prev"]')!;
  let idx = 0;

  const place = () => {
    const target = document.querySelector<HTMLElement>(found[idx].selector);
    if (!target) return;
    const r = target.getBoundingClientRect();
    const top = Math.max(8, r.top - 6);
    const bottom = Math.min(window.innerHeight - 8, r.bottom + 6);
    hole.style.top = `${top}px`;
    hole.style.left = `${Math.max(4, r.left - 6)}px`;
    hole.style.width = `${Math.min(window.innerWidth - 8, r.width + 12)}px`;
    hole.style.height = `${Math.max(0, bottom - top)}px`;
    const h = card.offsetHeight;
    const below = window.innerHeight - bottom - 12;
    const cardTop = below >= h ? bottom + 10 : top - h - 10 >= 8 ? top - h - 10 : window.innerHeight - h - 12;
    card.style.top = `${cardTop}px`;
    card.style.left = `${Math.max(12, Math.min(window.innerWidth - card.offsetWidth - 12, r.left))}px`;
  };

  const show = () => {
    const step = found[idx];
    layer.querySelector('.al-tour-count')!.textContent = `Paso ${idx + 1} de ${found.length}`;
    layer.querySelector('h2')!.textContent = step.title;
    layer.querySelector('p')!.textContent = step.body;
    next.textContent = idx === found.length - 1 ? 'Finalizar' : 'Siguiente →';
    prev.hidden = idx === 0;
    document.querySelector(step.selector)?.scrollIntoView({ block: 'center' });
    place();
    next.focus({ preventScroll: true });
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close();
  };
  const close = () => {
    closeActive = null;
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('resize', place);
    window.removeEventListener('scroll', place);
    blocked.forEach((el) => (el.inert = false));
    layer.remove();
    opener?.focus();
  };
  closeActive = close;

  layer.addEventListener('click', (e) => {
    const action = (e.target as HTMLElement).closest<HTMLElement>('[data-tour]')?.dataset.tour;
    if (action === 'skip' || (!action && !card.contains(e.target as Node))) return close();
    if (action === 'prev') idx = Math.max(0, idx - 1);
    else if (action === 'next') {
      if (idx === found.length - 1) return close();
      idx += 1;
    } else return;
    show();
  });
  document.addEventListener('keydown', onKey);
  window.addEventListener('resize', place);
  window.addEventListener('scroll', place, { passive: true });
  show();
}
