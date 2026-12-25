import { useEffect, useRef, useState } from 'react';
import { Download, RotateCw } from 'lucide-react';
import { useUpdate } from '../lib/desktop';
import type { UpdateInfo } from '../lib/desktop';

export function UpdateButton() {
  const { info, step } = useUpdate();
  if (!info || !step) return null;
  const ready = step === 'ready';
  return (
    <button
      onClick={() => useUpdate.setState({ open: ready ? 'now' : 'offer' })}
      title={`Version ${info.version} is ${ready ? 'ready' : 'available'}`}
      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg mb-1 bg-accent text-on-accent text-sm font-medium"
    >
      {ready ? <RotateCw size={18} /> : <Download size={18} />}
      {ready ? 'Restart to update' : 'Update'}
    </button>
  );
}

export function UpdateDialog() {
  const { info, step, open } = useUpdate();
  if (!info || !open) return null;
  return <Dialog info={info} ready={step === 'ready'} now={open === 'now'} />;
}

// offer -> loading -> installing, then the app reopens by itself.
// now: skip the offer, the click on "Restart to update" was the yes.
// failed can be retried; manual is for when the app can't replace itself.
function Dialog({ info, ready, now }: { info: UpdateInfo; ready: boolean; now: boolean }) {
  const [step, setStep] = useState<'offer' | 'loading' | 'installing' | 'failed' | 'manual'>(now ? 'installing' : 'offer');
  const [percent, setPercent] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const started = useRef(false);

  const install = async () => {
    setPercent(0);
    setStep(ready ? 'installing' : 'loading');
    if (!await window.desktop?.downloadUpdate()) return setStep('failed');
    // Closed meanwhile: keep the download, but don't quit on someone who chose Later.
    if (!dialog.current?.open) return;
    setStep('installing');
    if (!await window.desktop?.installUpdate()) setStep('manual');
  };

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    if (now && !started.current) {
      started.current = true;
      install();
    }
    return window.desktop?.onUpdateProgress(setPercent);
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- only when it opens
  }, []);

  const busy = step === 'loading' || step === 'installing';
  const button = 'rounded-lg px-4 py-2.5 text-sm font-medium disabled:opacity-50';

  return (
    <dialog
      ref={dialog}
      aria-labelledby="update-title"
      onCancel={e => { if (step === 'installing') e.preventDefault(); }}
      onClose={() => useUpdate.setState({ open: null })}
      className="update-dialog glass rounded-card text-text p-6 w-[26rem]"
    >
      <h2 id="update-title" className="text-xl font-semibold">Version {info.version} is here</h2>
      <p className="text-sm text-text-muted mt-1">You have {info.current}.</p>
      <div className="text-sm my-5 space-y-3">
        {step !== 'manual' && info.notes.length > 0 && (
          <ul className="list-disc pl-5 space-y-1">{info.notes.map(note => <li key={note}>{note}</li>)}</ul>
        )}
        {step === 'offer' && <p className="text-text-muted">The app closes and reopens by itself. Your tasks and settings stay as they are.</p>}
        {step === 'loading' && <label className="block">Downloading, {percent}%<progress className="update-progress" max={100} value={percent} /></label>}
        {step === 'installing' && <label className="block">Installing, the app will reopen in a moment<progress className="update-progress" /></label>}
        {step === 'failed' && <p role="alert">The update didn't download. Check your internet connection and try again.</p>}
        {step === 'manual' && (
          <>
            <p role="alert">The app couldn't replace itself, so this update needs one step from you:</p>
            <ol className="list-decimal pl-5 space-y-1">
              <li>The app closes and the update opens.</li>
              <li>{window.desktop?.windows ? 'If Windows asks, choose More info, then Run anyway.' : 'Drag to.do into Applications and choose Replace.'}</li>
              <li>Open the app again. Your tasks and settings stay as they are.</li>
            </ol>
          </>
        )}
      </div>
      <div className="flex justify-end gap-2">
        <button className={`${button} pane`} disabled={step === 'installing'} onClick={() => dialog.current?.close()}>Later</button>
        {step === 'manual' ? (
          <button className={`${button} bg-accent text-on-accent`} onClick={async () => { if (!await window.desktop?.openUpdate()) setStep('failed'); }}>
            Quit and open the update
          </button>
        ) : (
          <button className={`${button} bg-accent text-on-accent`} disabled={busy} onClick={install}>
            {step === 'failed' ? 'Try again' : ready ? 'Restart to update' : `Update now (${Math.round(info.size / 1e6)} MB)`}
          </button>
        )}
      </div>
    </dialog>
  );
}
