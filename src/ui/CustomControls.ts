import { Icons } from '../icons';

export interface CustomSelectOption {
  value: string;
  label: string;
  hint?: string;
}

export interface CustomSelectOptions {
  id: string;
  value: string;
  options: CustomSelectOption[];
  ariaLabel?: string;
  title?: string;
  className?: string;
  searchable?: boolean;
}

export interface CustomDateOptions {
  id: string;
  value: string; // YYYY-MM-DD
  ariaLabel?: string;
  title?: string;
  className?: string;
}

const MONTHS_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const WEEKDAYS_ES = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

function esc(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatIsoToEs(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((iso || '').trim());
  if (!m) return 'dd/mm/aaaa';
  return `${m[3]}/${m[2]}/${m[1]}`;
}

function parseIsoDate(iso: string): { year: number; month: number; day: number } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((iso || '').trim());
  if (m) {
    return { year: Number(m[1]), month: Number(m[2]) - 1, day: Number(m[3]) };
  }
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth(), day: now.getDate() };
}

function toIso(year: number, month: number, day: number): string {
  const mm = String(month + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export function renderCustomSelect(opts: CustomSelectOptions): string {
  const active = opts.options.find((o) => o.value === opts.value) ?? opts.options[0];
  const serialized = esc(JSON.stringify(opts.options));
  const searchable = opts.searchable ?? opts.options.length >= 9 ? '1' : '0';
  return `
    <div class="al-cselect ${opts.className ?? ''}" data-cselect-wrap="${esc(opts.id)}" data-cselect-options="${serialized}" data-cselect-search="${searchable}">
      <input type="hidden" id="${esc(opts.id)}" value="${esc(active?.value ?? opts.value)}" />
      <button
        type="button"
        class="al-cselect-trigger"
        data-cselect-trigger="${esc(opts.id)}"
        aria-haspopup="listbox"
        aria-expanded="false"
        aria-label="${esc(opts.ariaLabel ?? opts.title ?? 'Seleccionar opción')}"
        ${opts.title ? `title="${esc(opts.title)}"` : ''}
      >
        <span class="al-cselect-label">${esc(active?.label ?? 'Seleccionar...')}</span>
        <span class="al-cselect-chevron" aria-hidden="true">${Icons.chevronDown(14)}</span>
      </button>
    </div>
  `;
}

export function renderCustomDate(opts: CustomDateOptions): string {
  const display = formatIsoToEs(opts.value);
  return `
    <div class="al-cdate ${opts.className ?? ''}" data-cdate-wrap="${esc(opts.id)}">
      <input type="hidden" id="${esc(opts.id)}" value="${esc(opts.value)}" />
      <button
        type="button"
        class="al-cdate-trigger"
        data-cdate-trigger="${esc(opts.id)}"
        aria-haspopup="dialog"
        aria-expanded="false"
        aria-label="${esc(opts.ariaLabel ?? 'Elegir fecha (dd/mm/aaaa)')}"
        ${opts.title ? `title="${esc(opts.title)}"` : ''}
      >
        <span class="al-cdate-ico" aria-hidden="true">${Icons.calendar(15)}</span>
        <span class="al-cdate-label">${esc(display)}</span>
      </button>
    </div>
  `;
}

function getOrCreateDialog(): HTMLDialogElement {
  let dlg = document.getElementById('al-universal-picker-dialog') as HTMLDialogElement | null;
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.id = 'al-universal-picker-dialog';
    dlg.className = 'al-picker-dialog';
    document.body.appendChild(dlg);
  }
  return dlg;
}

export function closeUniversalPickers(): void {
  const picker = document.getElementById('al-universal-picker-dialog') as HTMLDialogElement | null;
  if (picker?.open) picker.close();
  if (picker) picker.className = 'al-picker-dialog';
  const drawer = document.getElementById('al-workshop-drawer-dialog') as HTMLDialogElement | null;
  if (drawer?.open) drawer.close();
  if (drawer) drawer.className = 'al-picker-dialog';
}

function positionDialogSheet(dlg: HTMLDialogElement, trigger: HTMLElement, minWidth = 240, maxWidth = 380): void {
  const sheet = dlg.querySelector<HTMLElement>('.al-picker-sheet');
  if (!sheet) return;
  const isMobile = window.innerWidth < 640;
  dlg.classList.toggle('is-mobile', isMobile);
  dlg.classList.toggle('is-desktop', !isMobile);

  if (isMobile) {
    sheet.style.position = '';
    sheet.style.top = '';
    sheet.style.bottom = '';
    sheet.style.left = '';
    sheet.style.width = '';
    sheet.style.maxHeight = '';
    return;
  }

  const rect = trigger.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.min(maxWidth, Math.max(minWidth, rect.width));
  const left = Math.max(12, Math.min(vw - width - 12, rect.left));
  const spaceBelow = vh - rect.bottom - 14;
  const spaceAbove = rect.top - 14;
  const openAbove = spaceBelow < 260 && spaceAbove > spaceBelow;
  const maxH = Math.max(200, Math.min(460, openAbove ? spaceAbove : spaceBelow));

  sheet.style.position = 'fixed';
  sheet.style.width = `${width}px`;
  sheet.style.left = `${left}px`;
  sheet.style.maxHeight = `${maxH}px`;
  if (openAbove) {
    sheet.style.top = 'auto';
    sheet.style.bottom = `${vh - rect.top + 6}px`;
  } else {
    sheet.style.bottom = 'auto';
    sheet.style.top = `${rect.bottom + 6}px`;
  }
}

function openSelectPicker(wrap: HTMLElement, trigger: HTMLElement): void {
  const id = wrap.dataset.cselectWrap ?? '';
  const hidden = wrap.querySelector<HTMLInputElement>(`#${CSS.escape(id)}`);
  const labelEl = wrap.querySelector<HTMLElement>('.al-cselect-label');
  if (!hidden) return;

  let options: CustomSelectOption[] = [];
  try {
    options = JSON.parse(wrap.dataset.cselectOptions ?? '[]') as CustomSelectOption[];
  } catch {
    options = [];
  }
  const searchable = wrap.dataset.cselectSearch === '1';
  const title = trigger.getAttribute('aria-label') || 'Seleccionar opción';
  const dlg = getOrCreateDialog();
  let query = '';

  const closeDlg = () => {
    trigger.setAttribute('aria-expanded', 'false');
    if (dlg.open) dlg.close();
    dlg.className = 'al-picker-dialog';
  };

  const renderOptions = () => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? options.filter((o) => `${o.label} ${o.hint ?? ''}`.toLowerCase().includes(q))
      : options;

    dlg.innerHTML = `
      <div class="al-picker-sheet" role="listbox" aria-label="${esc(title)}">
        <div class="al-picker-head">
          <strong>${esc(title)}</strong>
          <button type="button" class="al-icon-btn al-picker-close" aria-label="Cerrar">×</button>
        </div>
        ${
          searchable
            ? `<div class="al-picker-search-wrap">
                <input type="search" class="al-picker-search" placeholder="Filtrar opciones..." value="${esc(query)}" aria-label="Filtrar opciones" />
              </div>`
            : ''
        }
        <div class="al-picker-list">
          ${
            filtered.length === 0
              ? `<p class="al-muted al-picker-empty">Sin coincidencias.</p>`
              : filtered
                  .map(
                    (o) => `
                  <button
                    type="button"
                    role="option"
                    aria-selected="${o.value === hidden.value}"
                    class="al-picker-opt ${o.value === hidden.value ? 'is-selected' : ''}"
                    data-pick-val="${esc(o.value)}"
                  >
                    <span class="al-picker-opt-text">${esc(o.label)}</span>
                    ${o.value === hidden.value ? Icons.check(15) : ''}
                  </button>`
                  )
                  .join('')
          }
        </div>
      </div>
    `;

    positionDialogSheet(dlg, trigger);

    dlg.querySelector('.al-picker-close')?.addEventListener('click', closeDlg);
    const searchInput = dlg.querySelector<HTMLInputElement>('.al-picker-search');
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        const pos = searchInput.selectionStart ?? searchInput.value.length;
        query = searchInput.value;
        renderOptions();
        const nextSearch = dlg.querySelector<HTMLInputElement>('.al-picker-search');
        if (nextSearch) {
          nextSearch.focus();
          nextSearch.setSelectionRange(pos, pos);
        }
      });
    }

    dlg.querySelectorAll<HTMLButtonElement>('[data-pick-val]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.pickVal ?? '';
        const chosen = options.find((o) => o.value === val);
        hidden.value = val;
        if (labelEl && chosen) labelEl.textContent = chosen.label;
        closeDlg();
        hidden.dispatchEvent(new Event('change', { bubbles: true }));
      });
    });
  };

  dlg.onclick = (e) => {
    if (e.target === dlg) closeDlg();
  };
  dlg.oncancel = () => {
    trigger.setAttribute('aria-expanded', 'false');
  };

  renderOptions();
  trigger.setAttribute('aria-expanded', 'true');
  if (dlg.open) dlg.close();
  document.body.appendChild(dlg);
  dlg.showModal();
  positionDialogSheet(dlg, trigger);
  const searchEl = dlg.querySelector<HTMLInputElement>('.al-picker-search');
  if (searchEl && window.innerWidth >= 640) searchEl.focus();
}

function openDatePicker(wrap: HTMLElement, trigger: HTMLElement): void {
  const id = wrap.dataset.cdateWrap ?? '';
  const hidden = wrap.querySelector<HTMLInputElement>(`#${CSS.escape(id)}`);
  const labelEl = wrap.querySelector<HTMLElement>('.al-cdate-label');
  if (!hidden) return;

  const initial = parseIsoDate(hidden.value);
  let viewYear = initial.year;
  let viewMonth = initial.month;
  const dlg = getOrCreateDialog();
  const title = trigger.getAttribute('aria-label') || 'Elegir fecha';

  const closeDlg = () => {
    trigger.setAttribute('aria-expanded', 'false');
    if (dlg.open) dlg.close();
    dlg.className = 'al-picker-dialog';
  };

  const renderCalendar = () => {
    const firstDow = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const today = new Date();
    const todayIso = toIso(today.getFullYear(), today.getMonth(), today.getDate());
    const cells: string[] = [];

    for (let i = 0; i < firstDow; i += 1) {
      cells.push('<span class="al-cal-empty" aria-hidden="true"></span>');
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const iso = toIso(viewYear, viewMonth, d);
      const isSelected = iso === hidden.value;
      const isToday = iso === todayIso;
      cells.push(`
        <button
          type="button"
          class="al-cal-day ${isSelected ? 'is-selected' : ''} ${isToday ? 'is-today' : ''}"
          data-cal-iso="${iso}"
          aria-pressed="${isSelected}"
        >${d}</button>
      `);
    }

    dlg.innerHTML = `
      <div class="al-picker-sheet al-picker-calendar" role="dialog" aria-label="${esc(title)}">
        <div class="al-picker-head">
          <strong>${esc(title)}</strong>
          <button type="button" class="al-icon-btn al-picker-close" aria-label="Cerrar">×</button>
        </div>
        <div class="al-cal-nav">
          <button type="button" class="al-icon-btn" id="al-cal-prev-m" aria-label="Mes anterior">${Icons.chevronLeft(16)}</button>
          <strong>${MONTHS_ES[viewMonth]} ${viewYear}</strong>
          <button type="button" class="al-icon-btn" id="al-cal-next-m" aria-label="Mes siguiente">${Icons.chevronRight(16)}</button>
        </div>
        <div class="al-cal-weekdays" aria-hidden="true">
          ${WEEKDAYS_ES.map((w) => `<span>${w}</span>`).join('')}
        </div>
        <div class="al-cal-grid">
          ${cells.join('')}
        </div>
        <div class="al-cal-foot">
          <button type="button" class="al-btn al-btn-sm" id="al-cal-today">Hoy (${formatIsoToEs(todayIso)})</button>
          <button type="button" class="al-btn al-btn-sm" id="al-cal-done">Cerrar</button>
        </div>
      </div>
    `;

    positionDialogSheet(dlg, trigger, 290, 340);

    dlg.querySelector('.al-picker-close')?.addEventListener('click', closeDlg);
    dlg.querySelector('#al-cal-done')?.addEventListener('click', closeDlg);
    dlg.querySelector('#al-cal-prev-m')?.addEventListener('click', () => {
      viewMonth -= 1;
      if (viewMonth < 0) {
        viewMonth = 11;
        viewYear -= 1;
      }
      renderCalendar();
    });
    dlg.querySelector('#al-cal-next-m')?.addEventListener('click', () => {
      viewMonth += 1;
      if (viewMonth > 11) {
        viewMonth = 0;
        viewYear += 1;
      }
      renderCalendar();
    });
    dlg.querySelector('#al-cal-today')?.addEventListener('click', () => {
      hidden.value = todayIso;
      if (labelEl) labelEl.textContent = formatIsoToEs(todayIso);
      closeDlg();
      hidden.dispatchEvent(new Event('change', { bubbles: true }));
    });
    dlg.querySelectorAll<HTMLButtonElement>('[data-cal-iso]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const iso = btn.dataset.calIso ?? '';
        hidden.value = iso;
        if (labelEl) labelEl.textContent = formatIsoToEs(iso);
        closeDlg();
        hidden.dispatchEvent(new Event('change', { bubbles: true }));
      });
    });
  };

  dlg.onclick = (e) => {
    if (e.target === dlg) closeDlg();
  };
  dlg.oncancel = () => {
    trigger.setAttribute('aria-expanded', 'false');
  };

  renderCalendar();
  trigger.setAttribute('aria-expanded', 'true');
  if (dlg.open) dlg.close();
  document.body.appendChild(dlg);
  dlg.showModal();
  positionDialogSheet(dlg, trigger, 290, 340);
}

export interface AskDialogOptions {
  title: string;
  message: string;
  actions: { value: string; label: string; primary?: boolean; danger?: boolean }[];
  input?: { value: string; placeholder: string };
}

/** Reemplazo de confirm()/prompt(): resuelve null si se cancela (botón, Esc o fondo). */
export function askDialog(opts: AskDialogOptions): Promise<{ value: string; text: string } | null> {
  const dlg = document.createElement('dialog');
  dlg.className = 'al-ask-dialog';
  dlg.setAttribute('aria-label', opts.title);
  dlg.innerHTML = `
    <div class="al-ask-body">
      <h2>${esc(opts.title)}</h2>
      <p>${esc(opts.message)}</p>
      ${opts.input ? `<input type="text" value="${esc(opts.input.value)}" placeholder="${esc(opts.input.placeholder)}" maxlength="80" />` : ''}
      <div class="al-ask-actions">
        <button type="button" class="al-btn" data-ask="">Cancelar</button>
        ${opts.actions
          .map(
            (a) =>
              `<button type="button" class="al-btn ${a.primary ? 'al-btn-primary' : ''} ${a.danger ? 'al-btn-danger' : ''}" data-ask="${esc(a.value)}">${esc(a.label)}</button>`
          )
          .join('')}
      </div>
    </div>
  `;
  document.body.appendChild(dlg);

  return new Promise((resolve) => {
    let result: { value: string; text: string } | null = null;
    const input = dlg.querySelector('input');
    dlg.addEventListener('close', () => {
      dlg.remove();
      resolve(result);
    });
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) return dlg.close();
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-ask]');
      if (!btn) return;
      if (btn.dataset.ask) result = { value: btn.dataset.ask, text: input?.value ?? '' };
      dlg.close();
    });
    input?.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      result = { value: opts.actions[0].value, text: input.value };
      dlg.close();
    });
    dlg.showModal();
    input?.select();
  });
}

let liveRegion: HTMLElement | null = null;

/** Anuncia un resultado a lectores de pantalla. La región persiste aunque la vista se repinte (TRA-05). */
export function announce(message: string): void {
  if (!liveRegion?.isConnected) {
    liveRegion = document.createElement('div');
    liveRegion.className = 'al-sr-only';
    liveRegion.setAttribute('aria-live', 'polite');
    document.body.appendChild(liveRegion);
  }
  const region = liveRegion;
  region.textContent = '';
  window.setTimeout(() => (region.textContent = message), 30);
}

/** Confirmación única para borrados y limpiezas (LIF-33). */
export async function confirmDanger(title: string, message: string, label = 'Eliminar'): Promise<boolean> {
  return Boolean(await askDialog({ title, message, actions: [{ value: 'ok', label, danger: true }] }));
}

export function showToast(message: string, ms = 2800): void {
  document.getElementById('al-toast')?.remove();
  const el = document.createElement('div');
  el.id = 'al-toast';
  el.className = 'al-toast';
  el.setAttribute('role', 'status');
  el.textContent = message;
  document.body.appendChild(el);
  window.setTimeout(() => el.remove(), ms);
}

export function bindCustomControls(root: HTMLElement): void {
  root.querySelectorAll<HTMLElement>('[data-cselect-wrap]').forEach((wrap) => {
    if (wrap.dataset.cBound === '1') return;
    wrap.dataset.cBound = '1';
    const trigger = wrap.querySelector<HTMLButtonElement>('[data-cselect-trigger]');
    trigger?.addEventListener('click', () => openSelectPicker(wrap, trigger));
  });

  root.querySelectorAll<HTMLElement>('[data-cdate-wrap]').forEach((wrap) => {
    if (wrap.dataset.cBound === '1') return;
    wrap.dataset.cBound = '1';
    const trigger = wrap.querySelector<HTMLButtonElement>('[data-cdate-trigger]');
    trigger?.addEventListener('click', () => openDatePicker(wrap, trigger));
  });
}
