import { useCallback, useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Check, Fingerprint, Lock, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useTodoStore } from '../store/store';
import {
  MIN_PASSWORD_LENGTH, createVault, deletePrivateTask, enableTouchId, getVaultStatus,
  isEncryptionAvailable, isTouchIdAvailable, loadPrivateTasks, savePrivateTask,
  unlockWithPassword, unlockWithTouchId,
} from '../lib/vault';
import type { PrivateTask } from '../lib/vault';

type Priority = PrivateTask['priority'];

const IDLE_LOCK_MS = 5 * 60 * 1000;
const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };
const PRIORITY_COLOR = { high: 'bg-red-500', medium: 'bg-yellow-500', low: 'bg-green-500' };

function useStyles() {
  const darkMode = useTodoStore(state => state.darkMode);
  return {
    muted: darkMode ? 'text-dark-text-muted' : 'text-text-muted',
    card: darkMode ? 'bg-dark-card border-dark-border' : 'bg-card border-border',
    input: `${darkMode
      ? 'bg-dark-card border-dark-border text-dark-text placeholder:text-dark-text-muted'
      : 'bg-card border-border text-text placeholder:text-text-muted'} border rounded-lg px-4 py-3 text-sm focus:outline-none focus:border-accent`,
    iconButton: `p-2 rounded transition-colors ${darkMode
      ? 'text-dark-text-muted hover:text-dark-text hover:bg-dark-background-dark'
      : 'text-text-muted hover:text-text hover:bg-background'}`,
  };
}

function errorMessage(error: unknown) {
  if (error instanceof DOMException && error.name === 'NotAllowedError') return 'Touch ID was cancelled.';
  return error instanceof Error ? error.message : 'Something went wrong. Try again.';
}

// The key lives only in this component, so leaving the tab or reloading locks it.
export function PrivateView() {
  const [key, setKey] = useState<CryptoKey | null>(null);
  const lock = useCallback(() => setKey(null), []);

  return (
    <div className="flex-1 p-4 lg:p-6 pt-16 lg:pt-6">
      {!isEncryptionAvailable()
        ? <p className="text-sm">The private tab needs a secure (https) connection.</p>
        : key
          ? <PrivateTasks vaultKey={key} onLock={lock} />
          : <LockScreen onUnlock={setKey} />}
    </div>
  );
}

function LockScreen({ onUnlock }: { onUnlock: (key: CryptoKey) => void }) {
  const styles = useStyles();
  const [status, setStatus] = useState<{ exists: boolean; touchId: boolean } | null>(null);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getVaultStatus().then(setStatus, e => setError(errorMessage(e)));
  }, []);

  const unlock = async (getKey: () => Promise<CryptoKey>) => {
    setError('');
    setBusy(true);
    try {
      onUnlock(await getKey());
    } catch (e) {
      setError(errorMessage(e));
      setPassword('');
      setConfirmation('');
      setBusy(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (status?.exists) {
      unlock(() => unlockWithPassword(password));
    } else if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
    } else if (password !== confirmation) {
      setError("The passwords don't match.");
    } else {
      unlock(() => createVault(password));
    }
  };

  return (
    <div className={`${styles.card} border rounded-card max-w-sm mx-auto mt-16 p-8 text-center`}>
      <div className="w-12 h-12 mx-auto mb-4 bg-accent/10 text-accent rounded-lg flex items-center justify-center">
        <Lock size={22} />
      </div>
      <h1 className="text-2xl font-bold mb-2">Private</h1>
      {status && (
        <>
          <p className={`${styles.muted} text-sm mb-6`}>
            {status.exists
              ? 'Unlock to see your private tasks.'
              : "Choose a password. It can't be recovered, so keep it somewhere safe."}
          </p>
          {status.touchId && (
            <button
              onClick={() => unlock(unlockWithTouchId)}
              disabled={busy}
              className="w-full mb-4 px-6 py-3 bg-accent text-white rounded-lg hover:bg-accent-hover transition-colors flex items-center gap-2 justify-center font-medium disabled:opacity-60"
            >
              <Fingerprint size={18} /> Unlock with Touch ID
            </button>
          )}
          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <input
              type="password"
              aria-label="Password"
              placeholder="Password"
              autoComplete={status.exists ? 'current-password' : 'new-password'}
              value={password}
              onChange={e => setPassword(e.target.value)}
              className={styles.input}
              required
              autoFocus
            />
            {!status.exists && (
              <input
                type="password"
                aria-label="Confirm password"
                placeholder="Confirm password"
                autoComplete="new-password"
                value={confirmation}
                onChange={e => setConfirmation(e.target.value)}
                className={styles.input}
                required
              />
            )}
            <button
              type="submit"
              disabled={busy}
              className="px-6 py-3 border border-accent text-accent rounded-lg hover:bg-accent/10 transition-colors font-medium disabled:opacity-60"
            >
              {status.exists ? 'Unlock with password' : 'Set password'}
            </button>
          </form>
        </>
      )}
      {error && <p role="alert" className="text-sm text-red-500 mt-4">{error}</p>}
    </div>
  );
}

function PrioritySelect({ value, onChange }: { value: Priority; onChange: (value: Priority) => void }) {
  const styles = useStyles();
  return (
    <select aria-label="Priority" value={value} onChange={e => onChange(e.target.value as Priority)} className={`${styles.input} cursor-pointer`}>
      <option value="low">Low</option>
      <option value="medium">Medium</option>
      <option value="high">High</option>
    </select>
  );
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  const styles = useStyles();
  return <button type="button" aria-label={label} title={label} onClick={onClick} className={styles.iconButton}>{children}</button>;
}

function PrivateTasks({ vaultKey, onLock }: { vaultKey: CryptoKey; onLock: () => void }) {
  const styles = useStyles();
  const [tasks, setTasks] = useState<PrivateTask[]>([]);
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<Priority>('medium');
  const [editing, setEditing] = useState<PrivateTask | null>(null);
  const [canAddTouchId, setCanAddTouchId] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    loadPrivateTasks(vaultKey).then(setTasks, () => setError("Your private tasks couldn't be opened."));
    Promise.all([getVaultStatus(), isTouchIdAvailable()])
      .then(([status, available]) => setCanAddTouchId(available && !status.touchId), () => {});
  }, [vaultKey]);

  useEffect(() => {
    let lastActivity = Date.now();
    const lockIfIdle = () => {
      if (Date.now() - lastActivity >= IDLE_LOCK_MS) onLock();
    };
    // Checks before recording, so waking a sleeping Mac locks instead of resetting the clock.
    const onActivity = () => {
      lockIfIdle();
      lastActivity = Date.now();
    };
    const events = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'];
    events.forEach(name => window.addEventListener(name, onActivity, { passive: true }));
    document.addEventListener('visibilitychange', lockIfIdle);
    const timer = setInterval(lockIfIdle, 10_000);
    return () => {
      events.forEach(name => window.removeEventListener(name, onActivity));
      document.removeEventListener('visibilitychange', lockIfIdle);
      clearInterval(timer);
    };
  }, [onLock]);

  const run = async (action: () => Promise<void>) => {
    setError('');
    try {
      await action();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const save = (task: PrivateTask) => run(async () => {
    await savePrivateTask(vaultKey, task);
    setTasks(current => current.some(t => t.id === task.id)
      ? current.map(t => (t.id === task.id ? task : t))
      : [...current, task]);
  });

  const remove = (id: string) => run(async () => {
    await deletePrivateTask(id);
    setTasks(current => current.filter(t => t.id !== id));
  });

  const handleAdd = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    save({ id: crypto.randomUUID(), title: title.trim(), completed: false, priority, createdAt: Date.now() });
    setTitle('');
    setPriority('medium');
  };

  const handleEdit = (event: FormEvent) => {
    event.preventDefault();
    if (!editing?.title.trim()) return;
    save({ ...editing, title: editing.title.trim() });
    setEditing(null);
  };

  const sorted = [...tasks].sort((a, b) =>
    Number(a.completed) - Number(b.completed)
    || PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]
    || a.createdAt - b.createdAt);
  const remaining = tasks.filter(t => !t.completed).length;

  return (
    <>
      <div className="mb-6 flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl lg:text-3xl font-bold mb-2">Private</h1>
          <p className={`${styles.muted} text-sm`}>{remaining} {remaining === 1 ? 'task' : 'tasks'}</p>
        </div>
        <div className="flex gap-2">
          {canAddTouchId && (
            <button
              onClick={() => run(async () => {
                await enableTouchId(vaultKey);
                setCanAddTouchId(false);
              })}
              className={`${styles.card} border px-4 py-2.5 rounded-lg text-sm flex items-center gap-2 hover:border-accent transition-colors`}
            >
              <Fingerprint size={18} /> Use Touch ID
            </button>
          )}
          <button
            onClick={onLock}
            className={`${styles.card} border px-4 py-2.5 rounded-lg text-sm flex items-center gap-2 hover:border-accent transition-colors`}
          >
            <Lock size={18} /> Lock
          </button>
        </div>
      </div>

      {error && <p role="alert" className="text-sm text-red-500 mb-4">{error}</p>}

      <form onSubmit={handleAdd} className="mb-6 flex gap-3 flex-col sm:flex-row">
        <input
          type="text"
          aria-label="New private task"
          placeholder="Add a private task..."
          autoComplete="off"
          value={title}
          onChange={e => setTitle(e.target.value)}
          className={`${styles.input} flex-1`}
        />
        <div className="flex gap-2">
          <PrioritySelect value={priority} onChange={setPriority} />
          <button type="submit" className="px-6 py-3 bg-accent text-white rounded-lg hover:bg-accent-hover transition-colors flex items-center gap-2 font-medium">
            <Plus size={18} /> Add
          </button>
        </div>
      </form>

      <div className="space-y-2">
        {sorted.length === 0 && (
          <div className={`${styles.card} border rounded-card p-8 text-center`}>
            <p className={`${styles.muted} text-sm`}>No private tasks yet. Add one above!</p>
          </div>
        )}
        {sorted.map(task => (
          <div key={task.id} className={`${styles.card} border rounded-card p-4 flex items-center gap-4 ${task.completed ? 'opacity-60' : ''}`}>
            {editing?.id === task.id ? (
              <form onSubmit={handleEdit} className="flex-1 flex gap-2 items-center">
                <input
                  type="text"
                  aria-label="Task title"
                  autoComplete="off"
                  value={editing.title}
                  onChange={e => setEditing({ ...editing, title: e.target.value })}
                  className={`${styles.input} flex-1 min-w-0`}
                  autoFocus
                />
                <PrioritySelect value={editing.priority} onChange={value => setEditing({ ...editing, priority: value })} />
                <button type="submit" aria-label="Save" title="Save" className="p-2 text-accent hover:bg-accent/10 rounded transition-colors"><Check size={18} /></button>
                <IconButton label="Cancel" onClick={() => setEditing(null)}><X size={18} /></IconButton>
              </form>
            ) : (
              <>
                {!task.completed && <div className={`w-2 h-2 rounded-full ${PRIORITY_COLOR[task.priority]}`} />}
                <button
                  aria-label={task.completed ? 'Mark as not done' : 'Mark as done'}
                  onClick={() => save({ ...task, completed: !task.completed })}
                  className={`w-6 h-6 rounded border-2 flex items-center justify-center transition-colors ${task.completed ? 'bg-accent border-accent text-white' : 'hover:border-accent'}`}
                >
                  {task.completed && <Check size={14} />}
                </button>
                <span className={`flex-1 min-w-0 break-words text-sm ${task.completed ? 'line-through' : ''}`}>{task.title}</span>
                <IconButton label="Edit" onClick={() => setEditing(task)}><Pencil size={16} /></IconButton>
                <IconButton label="Delete" onClick={() => remove(task.id)}><Trash2 size={16} /></IconButton>
              </>
            )}
          </div>
        ))}
      </div>
    </>
  );
}
