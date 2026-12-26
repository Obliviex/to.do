import { create } from 'zustand';
import { db, keepTimes, onLocalChange } from '../db/db';
import type { Task } from '../db/db';
import { useTodoStore } from '../store/store';
import './desktop';
import { changedEntries, mergeCopies, needsUpload, sameVault } from './merge';
import type { Copy, Entries, SyncedPrivateTask, SyncedTask, SyncedVault } from './merge';
import { fromBase64, lockFrom, lockUp, newCode, open, toBase64 } from './syncCode';
import type { Lock } from './syncCode';
import { VAULT_ID } from './vault';

const SERVER = window.desktop ? 'https://todo-phi-silk.vercel.app/api/sync' : '/api/sync';
const STORAGE_KEY = 'todo-sync-code';
const CHECK_EVERY_MS = 20_000;
// While another window is in use. Coming back checks right away.
const CHECK_AWAY_MS = 2 * 60_000;
const AFTER_CHANGE_MS = 1_000;
const TRIES = 5;
// The parent of a subtask whose own task was deleted: nothing, but it is still a subtask.
const NO_TASK = -1;

export const useSync = create<{
  code: string | null;
  busy: boolean;
  lastSynced: number | null;
  error: string;
  // Goes up when tasks from another device arrive, so open screens can refresh.
  arrived: number;
  otherVault: boolean;
}>(() => ({ code: localStorage.getItem(STORAGE_KEY), busy: false, lastSynced: null, error: '', arrived: 0, otherVault: false }));

class SyncError extends Error {
  reason: string;
  constructor(reason: string, message: string) {
    super(message);
    this.reason = reason;
  }
}

const MESSAGES: Record<string, string> = {
  missing: 'Nothing was found for this code. Check it for typos.',
  'too big': 'There are too many tasks to sync.',
  'too many': 'Too many new sync codes were made today. Try again tomorrow.',
};

async function ask(action: 'load' | 'save' | 'delete', body: { token: string; version?: string; data?: string }) {
  const response = await fetch(SERVER, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...body }),
  }).catch(() => { throw new SyncError('offline', "Couldn't connect. Your changes will sync when you're back online."); });
  const answer = await response.json().catch(() => ({})) as { version?: string; data?: string; error?: string };
  if (response.ok) return answer;
  const reason = answer.error ?? 'unavailable';
  throw new SyncError(reason, MESSAGES[reason] ?? "Sync isn't working right now. It will try again by itself.");
}

// This device's side

const toSynced = (task: Task, uids: Map<number, string>): SyncedTask => ({
  title: task.title,
  completed: task.completed,
  parent: task.parentTaskId === undefined ? undefined : uids.get(task.parentTaskId) ?? task.parentUid ?? '',
  isFun: task.isFun,
  isWantToBuy: task.isWantToBuy,
  priority: task.priority,
  isScheduled: task.isScheduled,
  scheduledTime: task.scheduledTime,
  completedAt: task.completedAt?.getTime(),
  // Has to stay right before createdAt: when a device with an older version hands back the
  // same change without it, merging then picks the copy that still has the reminder.
  remindAt: task.remindAt,
  createdAt: task.createdAt?.getTime() ?? 0,
});

async function readDevice(): Promise<Copy> {
  const [tasks, privateTasks, deleted, vault] = await Promise.all([
    db.tasks.toArray(), db.privateTasks.toArray(), db.deleted.toArray(), db.vault.get(VAULT_ID),
  ]);
  const uids = new Map(tasks.map(task => [task.id!, task.uid!]));
  const copy: Copy = { format: 1, tasks: {}, privateTasks: {} };
  for (const { uid, at, isPrivate } of deleted) (isPrivate ? copy.privateTasks : copy.tasks)[uid] = { at };
  for (const task of tasks) copy.tasks[task.uid!] = { at: task.changedAt!, value: toSynced(task, uids) };
  for (const task of privateTasks) copy.privateTasks[task.id] = { at: task.changedAt!, value: { iv: toBase64(task.iv), data: toBase64(task.data) } };
  if (vault) {
    const { salt, iterations, wrapped } = vault.password;
    copy.vault = { salt: toBase64(salt), iterations, iv: toBase64(wrapped.iv), data: toBase64(wrapped.data) };
  }
  // The same form it has after a trip, so the two can be compared.
  return JSON.parse(JSON.stringify(copy));
}

async function saveTasks(here: Entries<SyncedTask>, merged: Entries<SyncedTask>) {
  const changes = changedEntries(here, merged);
  if (!changes.length) return false;
  const ids = new Map((await db.tasks.toArray()).map(task => [task.uid!, task.id!]));
  const listId = (await db.lists.toCollection().first())?.id ?? 1;

  const waiting = new Map(changes);
  const save = async (uid: string) => {
    const entry = waiting.get(uid);
    if (!entry) return;
    waiting.delete(uid);
    const { at, value } = entry;
    if (!value) {
      if (ids.has(uid)) await db.tasks.delete(ids.get(uid)!);
      await db.deleted.put({ uid, at, isPrivate: false });
      return;
    }
    const { parent, completedAt, createdAt, ...rest } = value;
    const task: Task = { ...rest, createdAt: new Date(createdAt), listId, uid, changedAt: at };
    if (completedAt !== undefined) task.completedAt = new Date(completedAt);
    if (parent !== undefined) {
      // Subtasks point to their task by its number on this device, so that one goes first.
      await save(parent);
      task.parentTaskId = (merged[parent]?.value && ids.get(parent)) || NO_TASK;
      task.parentUid = parent;
    }
    if (ids.has(uid)) task.id = ids.get(uid);
    ids.set(uid, await db.tasks.put(task) as number);
    await db.deleted.delete(uid);
  };
  for (const [uid] of changes) await save(uid);
  return true;
}

async function savePrivate(here: Copy, merged: Copy) {
  if (!sameVault(here.vault, merged.vault)) return false;
  if (merged.vault && !here.vault) {
    const { salt, iterations, iv, data }: SyncedVault = merged.vault;
    await db.vault.add({ id: VAULT_ID, password: { salt: fromBase64(salt), iterations, wrapped: { iv: fromBase64(iv), data: fromBase64(data).buffer } } });
  }
  const changes: [string, { at: number; value?: SyncedPrivateTask }][] = changedEntries(here.privateTasks, merged.privateTasks);
  for (const [id, { at, value }] of changes) {
    if (value) {
      await db.privateTasks.put({ id, iv: fromBase64(value.iv), data: fromBase64(value.data).buffer, changedAt: at });
      await db.deleted.delete(id);
    } else {
      await db.privateTasks.delete(id);
      await db.deleted.put({ uid: id, at, isPrivate: true });
    }
  }
  return changes.length > 0 || !here.vault !== !merged.vault;
}

// Reads and writes in one go, so a change made while syncing can't be lost.
const mergeIn = (synced: Copy) => db.transaction('rw', [db.tasks, db.lists, db.deleted, db.vault, db.privateTasks], async tx => {
  keepTimes(tx);
  const here = await readDevice();
  const merged = mergeCopies(here, synced);
  const tasks = await saveTasks(here.tasks, merged.tasks);
  const hidden = await savePrivate(here, merged);
  return { merged, arrived: tasks || hidden, otherVault: !sameVault(here.vault, synced.vault) };
});

// Syncing

const EMPTY: Copy = { format: 1, tasks: {}, privateTasks: {} };
let lock: Lock | null = null;
let known: { version: string; copy: Copy } | null = null;
let running: Promise<void> | null = null;
let again = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let lastTry = 0;

async function exchange(lock: Lock, isNew: boolean) {
  for (let tries = 0; tries < TRIES; tries++) {
    if (!isNew || tries) {
      const { version, data } = await ask('load', { token: lock.token, version: known?.version });
      if (data) known = { version: version!, copy: await open<Copy>(data, lock) };
    }
    const synced = known?.copy ?? EMPTY;
    const { merged, arrived, otherVault } = await mergeIn(synced);
    useSync.setState({ otherVault });
    if (arrived) {
      await useTodoStore.getState().loadTasks();
      useSync.setState(state => ({ arrived: state.arrived + 1 }));
    }
    if (known && !needsUpload(synced, merged)) return;
    try {
      const { version } = await ask('save', { token: lock.token, version: known?.version ?? '', data: await lockUp(merged, lock) });
      known = { version: version!, copy: merged };
      return;
    } catch (error) {
      // Another device saved first: take in its changes, then try again.
      if (!(error instanceof SyncError && error.reason === 'changed')) throw error;
    }
  }
  throw new SyncError('busy', "Sync isn't working right now. It will try again by itself.");
}

export function syncNow() {
  if (!lock) return Promise.resolve();
  if (running) {
    again = true;
    return running;
  }
  clearTimeout(timer);
  lastTry = Date.now();
  const current = lock;
  useSync.setState({ busy: true });
  running = exchange(current, false).then(
    () => { if (lock === current) useSync.setState({ lastSynced: Date.now(), error: '' }); },
    (error: unknown) => {
      if (lock !== current) return;
      if (error instanceof SyncError && error.reason === 'missing') {
        forget();
        useSync.setState({ error: 'The synced copy was deleted, so sync is off. The tasks on this device are still here.' });
      } else {
        console.error(error);
        useSync.setState({ error: error instanceof SyncError ? error.message : "The synced tasks couldn't be read." });
      }
    },
  ).finally(() => {
    running = null;
    useSync.setState({ busy: false });
    if (again) {
      again = false;
      syncSoon();
    }
  });
  return running;
}

function syncSoon() {
  if (!lock) return;
  clearTimeout(timer);
  timer = setTimeout(syncNow, AFTER_CHANGE_MS);
}

function forget() {
  clearTimeout(timer);
  lock = null;
  known = null;
  again = false;
  localStorage.removeItem(STORAGE_KEY);
  useSync.setState({ code: null, lastSynced: null, error: '', otherVault: false });
}

async function begin(code: string, isNew: boolean) {
  const next = await lockFrom(code);
  known = null;
  await exchange(next, isNew);
  lock = next;
  localStorage.setItem(STORAGE_KEY, code);
  useSync.setState({ code, lastSynced: Date.now(), error: '' });
}

export const startSync = () => begin(newCode(), true);
export const joinSync = (code: string) => begin(code, false);

export async function stopSync() {
  const waiting = running;
  forget();
  await waiting;
  known = null;
}

export async function deleteSyncedCopy() {
  if (!lock) return;
  const { token } = lock;
  await running;
  await ask('delete', { token });
  forget();
}

onLocalChange(syncSoon);
const savedCode = useSync.getState().code;
if (savedCode) lockFrom(savedCode).then(made => { lock = made; return syncNow(); });
setInterval(() => {
  if (document.hidden) return;
  if (document.hasFocus() || Date.now() - lastTry >= CHECK_AWAY_MS) syncNow();
}, CHECK_EVERY_MS);
document.addEventListener('visibilitychange', () => { syncNow(); });
window.addEventListener('focus', () => { syncNow(); });
window.addEventListener('online', () => { syncNow(); });
