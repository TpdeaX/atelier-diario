// Paginación universal: « ‹ 1 2 3 4 5 … N › » + "N registros · Página X de Y" + "Ir a página".
export interface PaginationOptions {
  id: string;
  page: number;
  totalItems: number;
  pageSize: number;
}

export function totalPages(totalItems: number, pageSize: number): number {
  return Math.max(1, Math.ceil(totalItems / Math.max(1, pageSize)));
}

export function clampPage(raw: unknown, pages: number): number {
  const n = Math.trunc(Number(raw));
  return Number.isFinite(n) ? Math.max(1, Math.min(pages, n)) : 1;
}

export function paginationItems(page: number, pages: number): (number | '…')[] {
  const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  if (pages <= 7) return range(1, pages);
  if (page <= 4) return [...range(1, 5), '…', pages];
  if (page >= pages - 3) return [1, '…', ...range(pages - 4, pages)];
  return [1, '…', page - 1, page, page + 1, '…', pages];
}

/** Recorta la lista a la página pedida y devuelve los controles (vacíos si todo cabe en una). */
export function paginate<T>(id: string, list: readonly T[], page: number, pageSize: number): { items: T[]; nav: string } {
  const p = clampPage(page, totalPages(list.length, pageSize));
  return {
    items: list.slice((p - 1) * pageSize, p * pageSize),
    nav: list.length > pageSize ? renderPagination({ id, page: p, totalItems: list.length, pageSize }) : '',
  };
}

export function renderPagination(opts: PaginationOptions): string {
  const pages = totalPages(opts.totalItems, opts.pageSize);
  const page = clampPage(opts.page, pages);
  const btn = (target: number, label: string, aria: string, disabled: boolean, current = false) =>
    `<button type="button" class="al-page-btn ${current ? 'is-current' : ''}" data-page="${target}" aria-label="${aria}"${current ? ' aria-current="page"' : ''}${disabled ? ' disabled' : ''}>${label}</button>`;
  const numbers = paginationItems(page, pages)
    .map((n) => (n === '…' ? '<span class="al-page-gap">…</span>' : btn(n, String(n), `Página ${n}`, false, n === page)))
    .join('');
  return `
    <nav class="al-pagination" data-pagination="${opts.id}" data-pages="${pages}" aria-label="Paginación">
      <div class="al-page-btns">
        ${btn(1, '«', 'Primera página', page === 1)}
        ${btn(page - 1, '‹', 'Página anterior', page === 1)}
        ${numbers}
        ${btn(page + 1, '›', 'Página siguiente', page === pages)}
        ${btn(pages, '»', 'Última página', page === pages)}
      </div>
      <span class="al-page-info">${opts.totalItems} ${opts.totalItems === 1 ? 'registro' : 'registros'} · Página ${page} de ${pages}</span>
      <label class="al-page-jump">Ir a página
        <input type="number" min="1" max="${pages}" value="${page}" inputmode="numeric" />
      </label>
    </nav>
  `;
}

export function bindPagination(root: ParentNode, id: string, onChange: (page: number) => void): void {
  const nav = root.querySelector<HTMLElement>(`[data-pagination="${id}"]`);
  if (!nav) return;
  const pages = Number(nav.dataset.pages) || 1;
  nav.querySelectorAll<HTMLButtonElement>('[data-page]').forEach((b) => {
    b.addEventListener('click', () => onChange(clampPage(b.dataset.page, pages)));
  });
  nav.querySelector('input')?.addEventListener('change', (e) => {
    onChange(clampPage((e.target as HTMLInputElement).value, pages));
  });
}
