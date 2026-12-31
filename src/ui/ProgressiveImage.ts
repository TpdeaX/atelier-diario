// Enfoque progresivo reutilizable para imágenes (LIF-50):
// fondo cálido durante carga, blur-up suave al terminar, instantáneo si está en caché y respaldo si falla.

function esc(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface ProgressiveImageOptions {
  src: string;
  alt: string;
  id?: string;
  className?: string;
  wrapClassName?: string;
  style?: string;
  loading?: 'lazy' | 'eager';
  crossOrigin?: 'anonymous' | '';
  fallbackText?: string;
}

export function renderProgressiveImage(opts: ProgressiveImageOptions): string {
  const idAttr = opts.id ? ` id="${esc(opts.id)}"` : '';
  const imgClass = ['al-prog-img', opts.className ?? ''].filter(Boolean).join(' ');
  const wrapClass = ['al-prog-img-wrap', opts.wrapClassName ?? ''].filter(Boolean).join(' ');
  const styleAttr = opts.style ? ` style="${esc(opts.style)}"` : '';
  const corsAttr = opts.crossOrigin ? ` crossorigin="${esc(opts.crossOrigin)}"` : '';
  const loadingAttr = opts.loading ? ` loading="${opts.loading}"` : ' loading="lazy"';
  const fallback = opts.fallbackText ?? 'No se pudo cargar la imagen.';

  return `
    <span class="${esc(wrapClass)}" data-prog-img-wrap="1">
      <img${idAttr} class="${esc(imgClass)}" src="${esc(opts.src)}" alt="${esc(opts.alt)}"${styleAttr}${corsAttr}${loadingAttr} decoding="async" />
      <span class="al-prog-img-fallback" hidden>${esc(fallback)}</span>
    </span>
  `;
}

export function bindProgressiveImages(root: ParentNode): void {
  root.querySelectorAll<HTMLElement>('[data-prog-img-wrap]').forEach((wrap) => {
    if (wrap.dataset.progBound === '1') return;
    wrap.dataset.progBound = '1';
    const img = wrap.querySelector<HTMLImageElement>('img.al-prog-img');
    const fallback = wrap.querySelector<HTMLElement>('.al-prog-img-fallback');
    if (!img) return;

    const markLoaded = (instant: boolean) => {
      wrap.classList.remove('is-error');
      if (instant) wrap.classList.add('is-instant');
      wrap.classList.add('is-loaded');
      if (fallback) fallback.hidden = true;
    };

    const markError = () => {
      wrap.classList.remove('is-loaded');
      wrap.classList.add('is-error');
      if (fallback) fallback.hidden = false;
    };

    if (img.complete) {
      if (img.naturalWidth > 0) {
        markLoaded(true);
      } else {
        markError();
      }
      return;
    }

    img.addEventListener('load', () => markLoaded(false), { once: true });
    img.addEventListener('error', () => markError(), { once: true });
  });
}
