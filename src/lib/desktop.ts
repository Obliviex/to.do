import { create } from 'zustand';

// Only there in the Mac and Windows apps; see desktop/preload.cjs.
interface Desktop {
  windows: boolean;
  setWindowButtons: (light: boolean) => void;
  setAlarms: (waiting: boolean) => void;
  ring: () => void;
  checkUpdate: () => Promise<UpdateCheck>;
  downloadUpdate: () => Promise<boolean>;
  installUpdate: () => Promise<boolean>;
  openUpdate: () => Promise<boolean>;
  onUpdateProgress: (callback: (percent: number) => void) => () => void;
  touchIdAvailable: () => Promise<boolean>;
  createTouchIdSecret: () => Promise<Uint8Array<ArrayBuffer> | null>;
  getTouchIdSecret: () => Promise<Uint8Array<ArrayBuffer> | null>;
}

declare global {
  interface Window { desktop?: Desktop }
}

export interface UpdateInfo { current: string; version: string; notes: string[]; size: number; auto: boolean; error?: undefined }
type UpdateCheck = UpdateInfo | { current: string; version?: null; error?: boolean };

const CHECK_EVERY_MS = 60 * 60 * 1000;
// Coming back to the window checks too, but not on every switch between apps.
const CHECK_AGAIN_MS = 10 * 60 * 1000;

export const useUpdate = create<{
  current: string;
  info: UpdateInfo | null;
  // 'ready': downloaded, a restart installs it. 'ask': needs a click to download.
  // Until either is known the download is under way, and nothing is shown.
  step: 'ready' | 'ask' | null;
  open: 'offer' | 'now' | null;
}>(() => ({ current: '', info: null, step: null, open: null }));

export async function checkForUpdate() {
  const result = await window.desktop?.checkUpdate();
  if (!result) return;
  useUpdate.setState({ current: result.current });
  if (!result.version) return result;

  const { version } = result;
  if (useUpdate.getState().info?.version !== version) useUpdate.setState({ step: null });
  useUpdate.setState({ info: result });
  const show = (step: 'ready' | 'ask') => {
    if (useUpdate.getState().info?.version === version) useUpdate.setState({ step });
  };
  if (result.auto) window.desktop?.downloadUpdate().then(done => show(done ? 'ready' : 'ask'));
  else show('ask');
  return result;
}

if (window.desktop) {
  document.documentElement.classList.add('desktop');
  document.documentElement.classList.toggle('windows', window.desktop.windows);
  let last = 0;
  const check = () => { last = Date.now(); checkForUpdate(); };
  check();
  setInterval(check, CHECK_EVERY_MS);
  window.addEventListener('online', check);
  window.addEventListener('focus', () => { if (Date.now() - last >= CHECK_AGAIN_MS) check(); });
}
