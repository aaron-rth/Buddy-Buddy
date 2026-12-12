/**
 * Haptisches Feedback.
 * Android & Co.: navigator.vibrate.
 * iPhone (iOS 18+): Safari kennt kein vibrate – aber das Umschalten eines
 * versteckten <input type="checkbox" switch> löst ein kurzes Systemhaptik-Signal aus.
 */
let label: HTMLLabelElement | null = null;
let busy = false;

function iosTap(): void {
  if (!label) {
    label = document.createElement('label');
    label.setAttribute('aria-hidden', 'true');
    label.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.tabIndex = -1;
    label.appendChild(input);
    document.body.appendChild(label);
  }
  busy = true;
  try {
    label.click();
  } finally {
    busy = false;
  }
}

const canVibrate = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

/** Stärken: tap (kurz), heavy (deutlich), pattern (mehrere Stöße in ms). */
export function haptic(kind: 'tap' | 'heavy' | number[] = 'tap'): void {
  try {
    if (canVibrate) {
      navigator.vibrate(kind === 'tap' ? 12 : kind === 'heavy' ? 60 : kind);
      return;
    }
    // iOS: jeder Klick ist ein kurzer Stoß – Muster als Stoßfolge nachbilden
    const pulses = kind === 'tap' ? 1 : kind === 'heavy' ? 2 : Math.ceil(kind.length / 2);
    iosTap();
    for (let i = 1; i < pulses; i++) setTimeout(iosTap, i * 90);
  } catch {
    /* egal */
  }
}

/** Jeder Button-Tipp gibt ein leichtes Feedback. */
export function installTapHaptics(): void {
  document.addEventListener(
    'click',
    (e) => {
      if (busy) return;
      if ((e.target as Element | null)?.tagName === 'INPUT') return; // Folgeklick eines Labels
      const el = (e.target as Element | null)?.closest?.('button, [role="button"], a, label');
      // Halte-Buttons geben ihr Feedback selbst (beim Drücken und beim Auslösen)
      if (el && !(el as HTMLButtonElement).disabled && !el.classList.contains('hold')) haptic('tap');
    },
    true,
  );
}
