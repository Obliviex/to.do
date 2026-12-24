import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Check, Download, RotateCcw, X } from 'lucide-react';
import { checkForUpdate, useUpdate } from '../lib/desktop';
import { isInstalled, useInstallPrompt } from '../lib/install';
import { ACCENTS, CORNERS, FONTS, SIZE, THEMES, WEIGHT, useSettings } from '../store/settings';

function Group({ title, value, children }: { title: string; value?: string; children: ReactNode }) {
  return (
    <section className="mb-7">
      <div className="flex justify-between mb-3 text-sm">
        <h3 className="font-medium">{title}</h3>
        {value && <span className="text-text-muted">{value}</span>}
      </div>
      {children}
    </section>
  );
}

function Slider({ title, value, unit = '', range, onChange }: {
  title: string; value: number; unit?: string; range: typeof SIZE; onChange: (value: number) => void;
}) {
  return (
    <Group title={title} value={`${value}${unit}`}>
      <input type="range" aria-label={title} {...range} value={value} onChange={e => onChange(Number(e.target.value))} className="slider" />
    </Group>
  );
}

function InstallApp() {
  const prompt = useInstallPrompt(state => state.prompt);
  if (window.desktop || isInstalled()) return null;
  return (
    <Group title="Install as an app">
      {prompt ? (
        <button onClick={() => prompt.prompt()} className={`${optionClass(false)} w-full flex items-center justify-center gap-2`}>
          <Download size={16} /> Install to.do
        </button>
      ) : (
        <p className="text-sm text-text-muted">
          On a Mac in Safari, choose File, then Add to Dock. On an iPhone or iPad, tap Share, then Add to Home Screen.
        </p>
      )}
    </Group>
  );
}

function Updates() {
  const current = useUpdate(state => state.current);
  const [message, setMessage] = useState('');
  const [checking, setChecking] = useState(false);
  if (!window.desktop) return null;

  const check = async () => {
    setMessage('');
    setChecking(true);
    const result = await checkForUpdate();
    setChecking(false);
    if (result?.version) useUpdate.setState({ open: 'offer' });
    else setMessage(result?.error ? "Couldn't check for updates. Are you online?" : 'You have the newest version.');
  };

  return (
    <Group title="Updates" value={current && `Version ${current}`}>
      <button onClick={check} disabled={checking} className={`${optionClass(false)} w-full`}>
        {checking ? 'Checking...' : 'Check for updates'}
      </button>
      <p role="status" className="text-sm text-text-muted mt-2">{message}</p>
    </Group>
  );
}

const optionClass = (selected: boolean) =>
  `rounded-lg px-3 py-2.5 text-sm transition-colors ${selected ? 'bg-accent text-on-accent' : 'pane hover:text-accent'}`;

export function SettingsPanel({ onClose }: { onClose: () => void }) {
  const settings = useSettings();
  const { update } = settings;
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const customAccent = !ACCENTS.includes(settings.accent);

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={e => { if (e.target === dialog.current) dialog.current.close(); }}
      className="settings-panel glass rounded-card text-text"
    >
      <div className="p-6 min-h-full">
        <div className="flex items-center justify-between mb-6">
          <h2 id={titleId} className="text-xl font-semibold">Settings</h2>
          <button aria-label="Close settings" onClick={() => dialog.current?.close()} className="p-2 rounded-lg text-text-muted hover:text-text hover:bg-text/5 transition-colors">
            <X size={18} />
          </button>
        </div>

        <Group title="Theme">
          <div className="grid grid-cols-3 gap-2">
            {THEMES.map(theme => (
              <button
                key={theme.id}
                aria-pressed={settings.theme === theme.id}
                onClick={() => update({ theme: theme.id })}
                className={`rounded-lg p-3 text-left text-xs border-2 transition-colors ${settings.theme === theme.id ? 'border-accent' : 'border-transparent'}`}
                style={{ background: `rgb(${theme.bg})`, color: `rgb(${theme.text})` }}
              >
                <span className="block h-7 mb-2 rounded" style={{ background: `rgb(${theme.card})`, boxShadow: `inset 0 0 0 1px rgb(${theme.border})` }} />
                {theme.name}
              </button>
            ))}
          </div>
        </Group>

        <Group title="Accent color">
          <div className="flex flex-wrap gap-2.5">
            {ACCENTS.map(color => (
              <button
                key={color}
                aria-label={`Accent ${color}`}
                aria-pressed={settings.accent === color}
                onClick={() => update({ accent: color })}
                className="w-8 h-8 rounded-full flex items-center justify-center text-white"
                style={{ background: color }}
              >
                {settings.accent === color && <Check size={15} />}
              </button>
            ))}
            <label
              title="Custom color"
              className={`relative w-8 h-8 rounded-full overflow-hidden cursor-pointer focus-within:ring-2 ring-accent ${customAccent ? 'ring-2' : ''}`}
              style={{ background: 'conic-gradient(#e5743f, #d9a027, #3fae6a, #4a90e2, #8b6fe0, #e0689a, #e5743f)' }}
            >
              <input type="color" aria-label="Custom accent color" value={settings.accent} onChange={e => update({ accent: e.target.value })} className="absolute inset-0 opacity-0 w-full h-full cursor-pointer" />
            </label>
          </div>
        </Group>

        <Group title="Font">
          <div className="grid grid-cols-2 gap-2">
            {FONTS.map(font => (
              <button key={font.id} aria-pressed={settings.font === font.id} onClick={() => update({ font: font.id })} className={optionClass(settings.font === font.id)} style={{ fontFamily: font.stack }}>
                {font.name}
              </button>
            ))}
          </div>
        </Group>

        <Slider title="Boldness" value={settings.weight} range={WEIGHT} onChange={weight => update({ weight })} />
        <Slider title="Text size" value={settings.size} unit="px" range={SIZE} onChange={size => update({ size })} />

        <Group title="Corners">
          <div className="grid grid-cols-3 gap-2">
            {CORNERS.map(corner => (
              <button key={corner.id} aria-pressed={settings.corners === corner.id} onClick={() => update({ corners: corner.id })} className={optionClass(settings.corners === corner.id)}>
                {corner.name}
              </button>
            ))}
          </div>
        </Group>

        <label className="flex items-center justify-between mb-7 text-sm cursor-pointer">
          <span className="font-medium">Glass effect</span>
          <input type="checkbox" role="switch" checked={settings.glass} onChange={e => update({ glass: e.target.checked })} className="switch" />
        </label>

        <label className="flex items-center justify-between mb-7 text-sm cursor-pointer">
          <span className="font-medium">Daily quote</span>
          <input type="checkbox" role="switch" checked={settings.quote} onChange={e => update({ quote: e.target.checked })} className="switch" />
        </label>

        {window.desktop && (
          <label className="flex items-center justify-between mb-7 text-sm cursor-pointer">
            <span className="font-medium">Running rabbit</span>
            <input type="checkbox" role="switch" checked={settings.rabbit} onChange={e => update({ rabbit: e.target.checked })} className="switch" />
          </label>
        )}

        <InstallApp />
        <Updates />

        <div className="flex items-center justify-between text-sm text-text-muted">
          <button onClick={settings.reset} className="flex items-center gap-2 hover:text-text transition-colors">
            <RotateCcw size={15} /> Reset to defaults
          </button>
          <a href={window.desktop ? 'https://obliviex.github.io/to.do/' : '/about/'} target={window.desktop && '_blank'} className="hover:text-text transition-colors">About to.do</a>
        </div>
      </div>
    </dialog>
  );
}
