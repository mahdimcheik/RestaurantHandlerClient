/** Délai maximal d'attente d'un moment d'inactivité, en millisecondes. */
const IDLE_TIMEOUT_MS = 2000;

/**
 * Appelle `callback` une fois la page chargée (`load`) et le navigateur inactif, pour que le
 * travail secondaire ne retarde pas le premier affichage. Renvoie une fonction d'annulation.
 */
export function whenIdle(callback: () => void): () => void {
  let cancelled = false;
  let idleId: number | undefined;
  let timerId: ReturnType<typeof setTimeout> | undefined;

  const schedule = () => {
    if (cancelled) {
      return;
    }
    if (typeof requestIdleCallback === 'function') {
      idleId = requestIdleCallback(() => !cancelled && callback(), { timeout: IDLE_TIMEOUT_MS });
    } else {
      timerId = setTimeout(() => !cancelled && callback(), IDLE_TIMEOUT_MS);
    }
  };

  if (typeof document === 'undefined' || document.readyState === 'complete') {
    schedule();
  } else {
    globalThis.addEventListener('load', schedule, { once: true });
  }

  return () => {
    cancelled = true;
    globalThis.removeEventListener?.('load', schedule);
    if (idleId !== undefined && typeof cancelIdleCallback === 'function') {
      cancelIdleCallback(idleId);
    }
    clearTimeout(timerId);
  };
}
