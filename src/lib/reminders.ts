import { liveQuery } from 'dexie';
import { create } from 'zustand';
import { db } from '../db/db';
import type { Task } from '../db/db';
import { useSettings } from '../store/settings';
import { useTodoStore } from '../store/store';
import './desktop';

export const SNOOZE_MINUTES = 10;
const SOUND_MS = 60_000;
const CHIME_EVERY_MS = 2_400;

// The tasks whose time has come and that nobody has answered yet.
export const useRinging = create<{ tasks: Task[] }>(() => ({ tasks: [] }));

export function describeTime(time: number) {
  const date = new Date(time);
  const day = new Date(date).setHours(0, 0, 0, 0);
  const days = Math.round((day - new Date().setHours(0, 0, 0, 0)) / 86_400_000);
  const clock = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (days === 0) return clock;
  if (days === 1) return `Tomorrow, ${clock}`;
  if (days === -1) return `Yesterday, ${clock}`;
  return `${date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}, ${clock}`;
}

// Sound

let audio: AudioContext | undefined;
let chimes: ReturnType<typeof setInterval> | undefined;
let quiet: ReturnType<typeof setTimeout> | undefined;

// Browsers only allow sound after a click or a key, so get it ready at the first one.
const prepareSound = () => {
  audio ??= new AudioContext();
  audio.resume().catch(() => {});
};
window.addEventListener('pointerdown', prepareSound, { once: true });
window.addEventListener('keydown', prepareSound, { once: true });

function chime() {
  if (audio?.state !== 'running') return;
  [659, 880, 1109].forEach((pitch, i) => {
    const start = audio!.currentTime + i * 0.18;
    const tone = audio!.createOscillator();
    const volume = audio!.createGain();
    tone.type = 'triangle';
    tone.frequency.value = pitch;
    volume.gain.setValueAtTime(0, start);
    volume.gain.linearRampToValueAtTime(0.3, start + 0.015);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 1.1);
    tone.connect(volume).connect(audio!.destination);
    tone.start(start);
    tone.stop(start + 1.1);
  });
}

function stopSound() {
  clearInterval(chimes);
  clearTimeout(quiet);
}

function startSound() {
  stopSound();
  if (!useSettings.getState().alarmSound) return;
  prepareSound();
  setTimeout(chime, 150);
  chimes = setInterval(chime, CHIME_EVERY_MS);
  quiet = setTimeout(stopSound, SOUND_MS);
}

// Notifications

export function askForNotifications() {
  if (!window.desktop && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission();
}

async function notify(task: Task) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const options = { body: 'Reminder from to.do', tag: task.uid, icon: '/icon-192.png', silent: !useSettings.getState().alarmSound };
  // Phones only show notifications that come from the service worker.
  const worker = window.desktop ? undefined : await navigator.serviceWorker?.getRegistration();
  if (worker) return worker.showNotification(task.title, options);
  new Notification(task.title, options).onclick = () => window.focus();
}

// Ringing

let waiting: Task[] = [];
const rung = (task: Task) => `${task.uid} ${task.remindAt}`;

function check() {
  const now = Date.now();
  const due = waiting.filter(task => task.remindAt! <= now);
  const before = useRinging.getState().tasks;
  if (due.map(rung).join() === before.map(rung).join() && due.every((task, i) => task.title === before[i].title)) return;
  const known = new Set(before.map(rung));
  const fresh = due.filter(task => !known.has(rung(task)));
  useRinging.setState({ tasks: due });
  if (!due.length) stopSound();
  if (!fresh.length) return;
  startSound();
  window.desktop?.ring();
  for (const task of fresh) notify(task).catch(() => {});
}

// Follows the database, so a change from sync or another tab counts too.
liveQuery(() => db.tasks.filter(task => task.remindAt !== undefined && !task.completed).toArray()).subscribe(tasks => {
  waiting = tasks.sort((a, b) => a.remindAt! - b.remindAt!);
  window.desktop?.setAlarms(waiting.length > 0);
  check();
});
// Looks at the clock instead of counting down, so it is right after the computer sleeps.
setInterval(check, 1_000);

export const snooze = (task: Task) => useTodoStore.getState().updateTask(task.id!, { remindAt: Date.now() + SNOOZE_MINUTES * 60_000 });
export const dismiss = (task: Task) => useTodoStore.getState().updateTask(task.id!, { remindAt: undefined });
export const finish = (task: Task) => useTodoStore.getState().toggleTaskComplete(task.id!);
