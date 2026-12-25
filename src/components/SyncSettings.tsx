import { useState } from 'react';
import type { FormEvent } from 'react';
import { Check, Copy, RefreshCw } from 'lucide-react';
import { deleteSyncedCopy, joinSync, startSync, stopSync, syncNow, useSync } from '../lib/sync';
import { readCode, showCode } from '../lib/syncCode';
import { isEncryptionAvailable } from '../lib/vault';
import { Group, optionClass } from './settingsParts';

const NOTE = 'text-sm text-text-muted';

export function SyncSettings() {
  const { code, busy, lastSynced, error, otherVault } = useSync();
  const [step, setStep] = useState<'join' | 'stop' | null>(null);
  const [typed, setTyped] = useState('');
  const [problem, setProblem] = useState('');
  const [working, setWorking] = useState(false);
  const [copied, setCopied] = useState(false);
  if (!isEncryptionAvailable()) return null;

  const run = async (action: () => Promise<void>) => {
    setProblem('');
    setWorking(true);
    try {
      await action();
      setStep(null);
      setTyped('');
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    }
    setWorking(false);
  };

  const join = (event: FormEvent) => {
    event.preventDefault();
    const next = readCode(typed);
    if (next) run(() => joinSync(next));
    else setProblem('A sync code has 20 letters and numbers.');
  };

  const copy = async () => {
    await navigator.clipboard.writeText(showCode(code!));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const alert = (problem || error) && <p role="alert" className="text-sm text-red-500 mt-3">{problem || error}</p>;

  if (!code) return (
    <Group title="Sync between devices">
      {step === 'join' ? (
        <form onSubmit={join} className="flex flex-col gap-2">
          <input
            aria-label="Sync code" placeholder="Code from your other device" autoFocus required
            autoComplete="off" autoCapitalize="characters" spellCheck={false}
            value={typed} onChange={e => setTyped(e.target.value)} className="field px-3 py-2.5 text-sm"
          />
          <p className={NOTE}>The tasks on both devices are put together. Nothing is lost.</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => { setStep(null); setProblem(''); }} className={optionClass(false)}>Cancel</button>
            <button disabled={working} className={optionClass(true)}>{working ? 'Connecting...' : 'Connect'}</button>
          </div>
        </form>
      ) : (
        <>
          <p className={`${NOTE} mb-3`}>See the same tasks on your phone and computer. No account needed, just a code.</p>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => run(startSync)} disabled={working} className={optionClass(true)}>{working ? 'Starting...' : 'Turn on sync'}</button>
            <button onClick={() => { setStep('join'); setProblem(''); }} disabled={working} className={optionClass(false)}>I have a code</button>
          </div>
        </>
      )}
      {alert}
    </Group>
  );

  const status = busy ? 'Syncing...' : error ? '' : lastSynced ? 'Synced' : 'Connecting...';
  return (
    <Group title="Sync between devices" value={status}>
      <button onClick={copy} aria-label="Copy sync code" className="pane w-full rounded-lg px-3 py-3 flex items-center justify-between gap-2 hover:text-accent transition-colors">
        <span className="font-mono text-[13px] tracking-tight">{showCode(code)}</span>
        {copied ? <Check size={16} /> : <Copy size={16} />}
      </button>
      <p className={`${NOTE} mt-2 mb-3`}>
        {copied ? 'Copied.' : 'On your other device, open Settings in to.do, choose I have a code and enter this. Anyone with the code can see your tasks, so keep it to yourself.'}
      </p>
      {otherVault && <p className={`${NOTE} mb-3`}>Private tasks aren't syncing here, because this device already had a private tab with its own password.</p>}
      {step === 'stop' ? (
        <div className="grid gap-2">
          <button onClick={() => run(stopSync)} disabled={working} className={optionClass(false)}>Turn off on this device</button>
          <button onClick={() => run(deleteSyncedCopy)} disabled={working} className={optionClass(false)}>Turn off everywhere and delete the online copy</button>
          <button onClick={() => setStep(null)} disabled={working} className={`${NOTE} py-1 hover:text-text transition-colors`}>Cancel</button>
          <p className={NOTE}>Every device keeps the tasks it has.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => syncNow()} disabled={busy} className={`${optionClass(false)} flex items-center justify-center gap-2`}><RefreshCw size={15} /> Sync now</button>
          <button onClick={() => { setStep('stop'); setProblem(''); }} className={optionClass(false)}>Turn off</button>
        </div>
      )}
      {alert}
    </Group>
  );
}
