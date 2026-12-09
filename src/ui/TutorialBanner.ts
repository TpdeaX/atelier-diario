import { Icons } from '../icons';
import { lifeStore } from '../state/LifeStore';

export interface SectionTutorialSpec {
  id: string;
  moduleName: string;
  sectionName: string;
  summary: string;
  steps: string[];
  tip?: string;
}

function escHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripLeadingStepNumber(step: string): string {
  return step.replace(/^\s*\d+[\.)]\s+/, '').trim();
}

export function renderTutorialBanner(spec: SectionTutorialSpec): string {
  const isOpen = lifeStore.isTutorialOpen(spec.id);
  const isDone = lifeStore.isTutorialDone(spec.id);
  const steps = spec.steps
    .map((s) => stripLeadingStepNumber(s))
    .filter((s) => s.length > 0);

  const stepsHtml =
    steps.length > 0
      ? `<ol class="al-tutorial-steps">${steps.map((s) => `<li>${escHtml(s)}</li>`).join('')}</ol>`
      : '';

  const tipHtml = spec.tip
    ? `<p class="al-tutorial-tip"><strong>Consejo:</strong> ${escHtml(spec.tip)}</p>`
    : '';

  return `
    <section
      class="al-tutorial-box ${isOpen ? 'is-open' : ''} ${isDone ? 'is-done' : ''}"
      data-tut-id="${escHtml(spec.id)}"
      data-tut-open="${isOpen ? '1' : '0'}"
      aria-label="Tutorial de ${escHtml(spec.sectionName)}"
    >
      <div class="al-tutorial-head">
        <div class="al-tutorial-title-wrap">
          <span class="al-tutorial-badge">${isDone ? Icons.check(13) : Icons.helpCircle(13)}<span>${isDone ? 'Guía vista' : 'Cómo usar'}</span></span>
          <strong class="al-tutorial-title">${escHtml(spec.sectionName)}</strong>
          <span class="al-tutorial-summary">${escHtml(spec.summary)}</span>
        </div>
        <div class="al-tutorial-actions">
          <button
            type="button"
            class="al-btn al-btn-sm al-tutorial-done-btn"
            ${isDone ? 'hidden' : ''}
            title="Marcar como vista y plegar (+15 XP una vez)"
          >
            ${Icons.check(13)}<span>Entendido</span>
          </button>
          <button
            type="button"
            class="al-btn al-btn-sm al-tutorial-toggle"
            aria-expanded="${isOpen}"
          >
            ${Icons.chevronDown(14)}<span class="al-tutorial-toggle-label">${isOpen ? 'Ocultar pasos' : isDone ? 'Ver guía' : 'Ver pasos'}</span>
          </button>
        </div>
      </div>
      <div class="al-tutorial-body"${isOpen ? '' : ' hidden'}>
        ${stepsHtml}
        ${tipHtml}
      </div>
    </section>
  `;
}

export function bindTutorialBanners(root: HTMLElement): void {
  root.querySelectorAll<HTMLElement>('.al-tutorial-box[data-tut-id]').forEach((box) => {
    if (box.dataset.tutBound === '1') return;
    box.dataset.tutBound = '1';
    const id = box.dataset.tutId ?? '';
    const toggleBtn = box.querySelector<HTMLButtonElement>('.al-tutorial-toggle');
    const doneBtn = box.querySelector<HTMLButtonElement>('.al-tutorial-done-btn');
    const labelEl = box.querySelector<HTMLElement>('.al-tutorial-toggle-label');
    const bodyEl = box.querySelector<HTMLElement>('.al-tutorial-body');
    if (!toggleBtn || !bodyEl) return;

    const setOpen = (open: boolean) => {
      box.classList.toggle('is-open', open);
      box.dataset.tutOpen = open ? '1' : '0';
      toggleBtn.setAttribute('aria-expanded', String(open));
      if (labelEl) {
        labelEl.textContent = open ? 'Ocultar pasos' : box.classList.contains('is-done') ? 'Ver guía' : 'Ver pasos';
      }
      bodyEl.hidden = !open;
      if (id) lifeStore.setTutorialOpen(id, open);
    };

    toggleBtn.addEventListener('click', () => setOpen(!box.classList.contains('is-open')));

    doneBtn?.addEventListener('click', () => {
      if (!id) return;
      if (!lifeStore.isTutorialDone(id)) lifeStore.toggleTutorialDone(id);
      box.classList.add('is-done');
      doneBtn.hidden = true;
      const badgeSpan = box.querySelector('.al-tutorial-badge span');
      if (badgeSpan) badgeSpan.textContent = 'Guía vista';
      setOpen(false);
      toggleBtn.focus();
    });
  });
}
