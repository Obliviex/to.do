import { useId, useRef, useState } from 'react';
import type { ToggleEvent } from 'react';
import { AlarmClock } from 'lucide-react';
import { askForNotifications, describeTime } from '../lib/reminders';

const MINUTE = 60_000;
const at = (days: number, hours: number, minutes = 0) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.setHours(hours, minutes, 0, 0);
};
// What a datetime-local field expects, in this device's time zone.
const toField = (time: number) => new Date(time - new Date(time).getTimezoneOffset() * MINUTE).toISOString().slice(0, 16);

export function ReminderPicker({ value, onChange, startsAt, compact }: {
  value?: number;
  onChange: (value: number | undefined) => void;
  // The time of a task on the schedule, like "09:30".
  startsAt?: string;
  compact?: boolean;
}) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [field, setField] = useState('');
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);

  const handleToggle = (event: ToggleEvent<HTMLDivElement>) => {
    const opened = event.newState === 'open';
    setOpen(opened);
    if (!opened || !button.current || !menu.current) return;
    setError('');
    setField(toField(value ?? Date.now() + 60 * MINUTE));
    const from = button.current.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = menu.current;
    const below = from.bottom + 8;
    menu.current.style.left = `${Math.max(12, Math.min(from.left, innerWidth - width - 12))}px`;
    menu.current.style.top = `${below + height + 12 <= innerHeight ? below : Math.max(12, from.top - height - 8)}px`;
  };

  const choose = (time: number | undefined) => {
    if (time !== undefined) askForNotifications();
    onChange(time);
    menu.current?.hidePopover();
  };

  const chooseField = () => {
    const time = new Date(field).getTime();
    if (!(time > Date.now())) return setError("Pick a time that hasn't passed yet.");
    choose(time);
  };

  const quick: [string, number][] = [];
  if (open) {
    const now = Date.now();
    if (startsAt) {
      const [hours, minutes] = startsAt.split(':').map(Number);
      if (at(0, hours, minutes) > now) quick.push(['When it starts', at(0, hours, minutes)]);
    }
    quick.push(['In 10 minutes', now + 10 * MINUTE], ['In 1 hour', now + 60 * MINUTE]);
    if (at(0, 18) > now + 60 * MINUTE) quick.push(['This evening', at(0, 18)]);
    quick.push(['Tomorrow morning', at(1, 9)]);
  }

  const label = value ? `Reminder: ${describeTime(value)}` : 'Remind me';

  return (
    <>
      <button
        ref={button}
        type="button"
        popoverTarget={id}
        aria-label={label}
        title={label}
        className={compact
          ? `p-2 rounded transition-colors hover:bg-text/5 ${value ? 'text-accent' : 'text-text-muted hover:text-text'}`
          : `flex items-center gap-2 px-3 py-2 pane rounded-lg text-sm transition-colors ${value ? 'text-accent' : 'text-text'}`}
      >
        <AlarmClock size={16} />
        {!compact && <span>{value ? describeTime(value) : 'Remind me'}</span>}
      </button>
      <div ref={menu} id={id} popover="auto" onToggle={handleToggle} className="reminder-menu glass rounded-card text-text p-3 w-[19rem] max-w-[calc(100vw-1.5rem)]">
        {quick.map(([name, time]) => (
          <button key={name} type="button" onClick={() => choose(time)} className="w-full flex justify-between gap-3 px-3 py-2 rounded-lg text-sm hover:bg-text/5">
            <span>{name}</span>
            <span className="text-text-muted">{describeTime(time).replace('Tomorrow, ', '')}</span>
          </button>
        ))}
        <div className="flex gap-2 mt-2">
          <input
            type="datetime-local"
            aria-label="Date and time"
            value={field}
            onChange={e => setField(e.target.value)}
            // Enter sets the reminder instead of sending the form around it.
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); chooseField(); } }}
            className="field flex-1 min-w-0 px-2 py-2"
          />
          <button type="button" onClick={chooseField} className="px-3 rounded-lg bg-accent text-on-accent text-sm font-medium">Set</button>
        </div>
        {error && <p role="alert" className="text-sm text-red-500 mt-2 px-1">{error}</p>}
        {value && <button type="button" onClick={() => choose(undefined)} className="w-full mt-2 px-3 py-2 rounded-lg text-sm text-red-500 hover:bg-text/5">Remove reminder</button>}
      </div>
    </>
  );
}
