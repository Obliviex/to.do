import { useEffect, useRef } from 'react';
import { AlarmClock, Check } from 'lucide-react';
import { SNOOZE_MINUTES, describeTime, dismiss, finish, snooze, useRinging } from '../lib/reminders';

export function AlarmDialog() {
  const ringing = useRinging(state => state.tasks.length > 0);
  return ringing ? <Dialog /> : null;
}

function Dialog() {
  const tasks = useRinging(state => state.tasks);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    // Not on a button, so a key someone was already typing doesn't answer the alarm.
    dialog.current?.focus();
  }, []);

  const button = 'rounded-lg px-3 py-2 text-sm font-medium';

  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      aria-labelledby="alarm-title"
      onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); tasks.forEach(snooze); } }}
      onCancel={e => e.preventDefault()}
      className="update-dialog alarm-dialog glass rounded-card text-text p-6 w-[26rem]"
    >
      <div className="flex items-center gap-3 mb-5">
        <div className="alarm-bell w-10 h-10 bg-accent/10 text-accent rounded-lg flex items-center justify-center"><AlarmClock size={20} /></div>
        <h2 id="alarm-title" className="text-xl font-semibold">{tasks.length === 1 ? 'Time for this' : `Time for these ${tasks.length}`}</h2>
      </div>
      <div className="space-y-5">
        {tasks.map(task => (
          <div key={task.uid}>
            <p className="font-medium break-words">{task.title}</p>
            <p className="text-sm text-text-muted mb-3">{describeTime(task.remindAt!)}</p>
            <div className="flex flex-wrap gap-2">
              <button className={`${button} bg-accent text-on-accent flex items-center gap-1.5`} onClick={() => finish(task)}><Check size={16} /> Done</button>
              <button className={`${button} pane`} onClick={() => snooze(task)}>{SNOOZE_MINUTES} more minutes</button>
              <button className={`${button} pane`} onClick={() => dismiss(task)}>Dismiss</button>
            </div>
          </div>
        ))}
      </div>
    </dialog>
  );
}
