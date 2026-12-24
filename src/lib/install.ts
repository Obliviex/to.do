import { create } from 'zustand';

// Chrome, Edge and Brave offer an install prompt that a button can open. Safari has none.
interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
}

export const isInstalled = () =>
  matchMedia('(display-mode: standalone)').matches || ('standalone' in navigator && navigator.standalone === true);

export const useInstallPrompt = create<{ prompt: InstallPrompt | null }>(() => ({ prompt: null }));

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  useInstallPrompt.setState({ prompt: event as InstallPrompt });
});
window.addEventListener('appinstalled', () => useInstallPrompt.setState({ prompt: null }));

if (import.meta.env.PROD && !window.desktop && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {
    // The app still works; it just won't open offline.
  });
}
