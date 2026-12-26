/** Whether this is the Android app, not a browser. The app puts its bridge in before the page runs. */
export const onPhone: boolean =
  (globalThis as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.() ?? false;

const base64 = (blob: Blob) =>
  new Promise<string>((done, no) => {
    const r = new FileReader();
    r.onload = () => done(String(r.result).split(',')[1] ?? '');
    r.onerror = () => no(r.error);
    r.readAsDataURL(blob);
  });

type Hand = (o: { name: string; type: string; data: string }) => Promise<{ done: boolean }>;
/** The Android side: FilesPlugin.java. Wrapped, because a plugin handed out of a promise is taken for a promise itself. */
let files: Promise<{ Files: Record<'save' | 'open', Hand> }> | undefined;

/** Downloads do nothing inside an app: Android asks where to save the file, or opens it in the app that reads it. */
export async function handToPhone(how: 'save' | 'open', blob: Blob, name: string): Promise<boolean> {
  files ??= import('@capacitor/core').then(({ registerPlugin }) => ({ Files: registerPlugin('Files') }));
  const { Files } = await files;
  return (await Files[how]({ name, type: blob.type.split(';')[0], data: await base64(blob) })).done;
}

/** Google's window cannot open inside an app; the phone's own account picker does its job. */
export async function pickGoogle(): Promise<string | undefined> {
  const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');
  return (await FirebaseAuthentication.signInWithGoogle()).credential?.idToken;
}

/** So the next sign-in asks which account again. */
export async function forgetGoogle() {
  await (await import('@capacitor-firebase/authentication')).FirebaseAuthentication.signOut();
}

/** The phone's own signs, at the top and at the foot: dark over a light colour, light over a dark one. */
export function barsOver(top: string, foot: string) {
  if (!onPhone) return;
  void import('@capacitor/core').then(({ SystemBars, SystemBarsStyle, SystemBarType }) => {
    const style = (colour: string) => (isLight(colour) ? SystemBarsStyle.Light : SystemBarsStyle.Dark);
    return Promise.all([
      SystemBars.setStyle({ bar: SystemBarType.StatusBar, style: style(top) }),
      SystemBars.setStyle({ bar: SystemBarType.NavigationBar, style: style(foot) }),
    ]);
  }).catch(() => {});
}

/** Painted once and read back, so any way of writing a colour will do. */
function isLight(colour: string) {
  const c = document.createElement('canvas').getContext('2d')!;
  c.fillStyle = colour;
  c.fillRect(0, 0, 1, 1);
  const [r, g, b] = c.getImageData(0, 0, 1, 1).data;
  return r * 0.299 + g * 0.587 + b * 0.114 > 150;
}
