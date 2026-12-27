/** What the game can do when it is an app of its own and not a page in a browser. */

/** Put there by desktop/preload.cjs. */
interface Desktop {
  read(name: string): string | null;
  write(name: string, raw: string): boolean;
  filled(): boolean;
  fill(on: boolean): void;
  onFill(run: () => void): void;
  quit(): void;
}
const w = window as { maddlerDesktop?: Desktop; Capacitor?: { isNativePlatform?(): boolean } };

export const desktop = w.maddlerDesktop;
/** The app for phones always fills the screen. */
export const phoneApp = !!w.Capacitor?.isNativePlatform?.();

/** The back gesture of Android asks here first. False: nothing left to close, the app goes to the background. */
export const onBackGesture = (run: () => boolean) => { (window as { maddlerBack?: () => boolean }).maddlerBack = run; };
