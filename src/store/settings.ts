import { create } from 'zustand';

// Colors are "r g b" so Tailwind can add opacity to them.
export const THEMES = [
  { id: 'beige', name: 'Beige', dark: false, bg: '245 240 230', card: '255 250 240', border: '228 219 201', text: '45 45 45', muted: '102 100 95' },
  { id: 'cloud', name: 'Cloud', dark: false, bg: '238 242 247', card: '255 255 255', border: '214 221 231', text: '32 38 46', muted: '91 99 111' },
  { id: 'blossom', name: 'Blossom', dark: false, bg: '249 238 240', card: '255 250 251', border: '238 216 221', text: '52 38 43', muted: '112 91 97' },
  { id: 'dark', name: 'Dark', dark: true, bg: '26 26 26', card: '46 46 46', border: '66 66 66', text: '229 229 229', muted: '166 166 166' },
  { id: 'midnight', name: 'Midnight', dark: true, bg: '14 19 33', card: '32 41 65', border: '52 63 92', text: '226 232 245', muted: '152 164 190' },
  { id: 'forest', name: 'Forest', dark: true, bg: '15 25 19', card: '32 48 38', border: '50 71 57', text: '226 238 230', muted: '152 174 160' },
] as const;

export const ACCENTS = ['#3FAE6A', '#4A90E2', '#8B6FE0', '#E0689A', '#E5743F', '#D9A027'];

export const FONTS = [
  { id: 'lexend', name: 'Lexend', stack: '"Lexend", sans-serif' },
  { id: 'system', name: 'System', stack: 'system-ui, -apple-system, sans-serif' },
  { id: 'rounded', name: 'Rounded', stack: '"Nunito", ui-rounded, sans-serif' },
  { id: 'serif', name: 'Serif', stack: '"Source Serif 4", Georgia, serif' },
  { id: 'grotesk', name: 'Grotesk', stack: '"Space Grotesk", sans-serif' },
  { id: 'mono', name: 'Mono', stack: '"JetBrains Mono", monospace' },
] as const;

export const CORNERS = [
  { id: 'sharp', name: 'Sharp', radius: 4 },
  { id: 'soft', name: 'Soft', radius: 12 },
  { id: 'round', name: 'Round', radius: 18 },
] as const;

export const WEIGHT = { min: 300, max: 600, step: 50 };
export const SIZE = { min: 13, max: 20, step: 1 };

type ThemeId = (typeof THEMES)[number]['id'];

export interface Settings {
  theme: ThemeId;
  // What the Dark Mode switch goes back to.
  lightTheme: ThemeId;
  darkTheme: ThemeId;
  accent: string;
  font: (typeof FONTS)[number]['id'];
  weight: number;
  size: number;
  corners: (typeof CORNERS)[number]['id'];
  glass: boolean;
}

const DEFAULTS: Settings = {
  theme: 'beige',
  lightTheme: 'beige',
  darkTheme: 'dark',
  accent: ACCENTS[0],
  font: 'lexend',
  weight: 400,
  size: 16,
  corners: 'soft',
  glass: true,
};

const STORAGE_KEY = 'todo-settings';
// index.html applies this before the first paint, so a dark theme doesn't flash beige.
const STYLE_KEY = 'todo-style';

const byId = <T extends { id: string }>(items: readonly T[], id: string) => items.find(item => item.id === id) ?? items[0];
export const isDark = (theme: ThemeId) => byId(THEMES, theme).dark;

function load(): Settings {
  try {
    const saved = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') };
    return /^#[0-9a-f]{6}$/i.test(saved.accent) ? saved : { ...saved, accent: DEFAULTS.accent };
  } catch {
    return DEFAULTS;
  }
}

function apply(settings: Settings) {
  const theme = byId(THEMES, settings.theme);
  const accent = [1, 3, 5].map(i => parseInt(settings.accent.slice(i, i + 2), 16));
  const [r, g, b] = accent.map(v => (v / 255) ** 2.2);
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;

  const root = document.documentElement;
  const variables = {
    '--bg': theme.bg,
    '--card': theme.card,
    '--border': theme.border,
    '--text': theme.text,
    '--muted': theme.muted,
    '--accent': accent.join(' '),
    '--on-accent': luminance > 0.45 ? '30 30 30' : '255 255 255',
    '--shine': theme.dark ? '0.1' : '0.75',
    '--shade': theme.dark ? '0.3' : '0.07',
    '--font': byId(FONTS, settings.font).stack,
    '--weight': String(settings.weight),
    '--radius': `${byId(CORNERS, settings.corners).radius}px`,
    'font-size': `${settings.size}px`,
    'color-scheme': theme.dark ? 'dark' : 'light',
  };
  for (const [name, value] of Object.entries(variables)) root.style.setProperty(name, value);
  root.classList.toggle('no-glass', !settings.glass);
}

function save(settings: Settings) {
  apply(settings);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    localStorage.setItem(STYLE_KEY, document.documentElement.style.cssText);
  } catch {
    // Storage is full or blocked: the settings still apply until the page closes.
  }
}

interface SettingsStore extends Settings {
  update: (changes: Partial<Settings>) => void;
  setTheme: (theme: ThemeId) => void;
  toggleDark: () => void;
  reset: () => void;
}

export const useSettings = create<SettingsStore>((set, get) => ({
  ...load(),
  update: changes => {
    set(changes);
    const { update: _update, setTheme: _setTheme, toggleDark: _toggleDark, reset: _reset, ...settings } = get();
    save(settings);
  },
  setTheme: theme => get().update(isDark(theme) ? { theme, darkTheme: theme } : { theme, lightTheme: theme }),
  toggleDark: () => {
    const { theme, lightTheme, darkTheme, update } = get();
    update({ theme: isDark(theme) ? lightTheme : darkTheme });
  },
  reset: () => get().update(DEFAULTS),
}));

apply(useSettings.getState());
