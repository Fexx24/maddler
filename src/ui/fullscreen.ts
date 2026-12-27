import { desktop, phoneApp } from './app';

/** The whole screen for the game. Not every browser allows it: iPhones only do so for a page on the home screen. */
type Old = { webkitFullscreenEnabled?: boolean; webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void };
const doc = document as Document & Old, root = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };

/** Opened from the home screen, where it already fills the screen. */
const installed = () => matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || !!(navigator as { standalone?: boolean }).standalone;

export const canFill = () => !!desktop || !phoneApp && !!(doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled);
export const filled = () => desktop ? desktop.filled() : !!(doc.fullscreenElement ?? doc.webkitFullscreenElement);
/** iPhones have to take the way over the home screen. Inside another page that would add the wrong one. */
export const viaHome = () => !phoneApp && !canFill() && !installed() && /iPhone|iPod/.test(navigator.userAgent) && window === window.top;

export async function toggleFill() {
  if (desktop) return desktop.fill(!desktop.filled());
  if (phoneApp) return;
  try {
    if (filled()) await (doc.exitFullscreen ? doc.exitFullscreen() : doc.webkitExitFullscreen?.());
    else {
      await (root.requestFullscreen ? root.requestFullscreen({ navigationUI: 'hide' }) : root.webkitRequestFullscreen?.());
      await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> })?.lock?.('landscape'); // phones only, others refuse
    }
  } catch { /* the browser said no: everything stays as it was */ }
}

export const onFill = (run: () => void) => { desktop?.onFill(run); for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, run); };
