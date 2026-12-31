// Agrupa guardados seguidos (teclas, sliders). `flush()` escribe lo pendiente al salir del taller.
export interface Debounced<A extends unknown[]> {
  (...args: A): void;
  flush(): void;
  cancel(): void;
}

export function debounce<A extends unknown[]>(fn: (...args: A) => void, ms = 350): Debounced<A> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: A | null = null;
  const cancel = () => {
    clearTimeout(timer);
    pending = null;
  };
  const flush = () => {
    const args = pending;
    cancel();
    if (args) fn(...args);
  };
  const run = ((...args: A) => {
    clearTimeout(timer);
    pending = args;
    timer = setTimeout(flush, ms);
  }) as Debounced<A>;
  run.flush = flush;
  run.cancel = cancel;
  return run;
}
