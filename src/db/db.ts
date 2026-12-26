import Dexie from 'dexie';
import type { Table, Transaction } from 'dexie';

export interface Task {
  id?: number;
  title: string;
  completed: boolean;
  listId: number;
  isFun?: boolean;
  isWantToBuy?: boolean;
  parentTaskId?: number;
  priority?: 'low' | 'medium' | 'high';
  isScheduled?: boolean;
  scheduledTime?: string;
  // When the alarm rings. Gone once it has been answered.
  remindAt?: number;
  completedAt?: Date;
  createdAt: Date;
  // Filled in by the database: the same id on every synced device, and the last change.
  uid?: string;
  changedAt?: number;
  // For a subtask that came from another device after its main task was deleted.
  parentUid?: string;
}

export interface TaskList {
  id?: number;
  name: string;
  color: string;
  createdAt: Date;
}

export interface WrappedKey {
  iv: BufferSource;
  data: ArrayBuffer;
}

export interface Vault {
  id: string;
  password: { salt: BufferSource; iterations: number; wrapped: WrappedKey };
  touchId?: { credentialId: ArrayBuffer; salt: BufferSource; wrapped: WrappedKey };
}

export interface EncryptedTask {
  id: string;
  iv: BufferSource;
  data: ArrayBuffer;
  changedAt?: number;
}

// Remembers that a task is gone, so another device doesn't bring it back.
export interface DeletedTask {
  uid: string;
  at: number;
  isPrivate: boolean;
}

// Marks a transaction whose tasks bring their own time of change.
const kept = new WeakSet<Transaction>();
export const keepTimes = (tx: Transaction) => { kept.add(tx); };

export class TodoDatabase extends Dexie {
  tasks!: Table<Task>;
  lists!: Table<TaskList>;
  vault!: Table<Vault, string>;
  privateTasks!: Table<EncryptedTask, string>;
  deleted!: Table<DeletedTask, string>;

  constructor() {
    super('TodoDatabase');
    this.version(8).stores({
      tasks: '++id, listId, completed, createdAt, completedAt, isFun, isWantToBuy, parentTaskId, priority, isScheduled, scheduledTime',
      lists: '++id, name, createdAt'
    });
    this.version(9).stores({
      vault: 'id',
      privateTasks: 'id'
    });
    this.version(10).stores({ deleted: 'uid' }).upgrade(async tx => {
      keepTimes(tx);
      await tx.table('tasks').toCollection().modify((task: Task) => {
        task.uid = crypto.randomUUID();
        task.changedAt = task.createdAt?.getTime() ?? 1;
      });
      await tx.table('privateTasks').toCollection().modify({ changedAt: 1 });
    });
  }
}

export const db = new TodoDatabase();

let changed = () => {};
export const onLocalChange = (callback: () => void) => { changed = callback; };

// Notes when something changed.
const stamp = (previous = 0) => Math.max(Date.now(), previous + 1);
db.tasks.hook('creating', (_id, task, tx) => {
  if (kept.has(tx)) return;
  task.uid = crypto.randomUUID();
  task.changedAt = stamp();
  changed();
});
db.privateTasks.hook('creating', (_id, task, tx) => {
  if (kept.has(tx)) return;
  task.changedAt = stamp();
  changed();
});
const onUpdating = (_changes: object, _id: unknown, before: Task | EncryptedTask, tx: Transaction) => {
  if (kept.has(tx)) return;
  changed();
  return { changedAt: stamp(before.changedAt) };
};
db.tasks.hook('updating', onUpdating);
db.privateTasks.hook('updating', onUpdating);

export const deleteTask = (id: number) => db.transaction('rw', db.tasks, db.deleted, async () => {
  const task = await db.tasks.get(id);
  if (!task) return;
  await db.deleted.put({ uid: task.uid!, at: stamp(task.changedAt), isPrivate: false });
  await db.tasks.delete(id);
  changed();
});

export const deletePrivateTask = (id: string) => db.transaction('rw', db.privateTasks, db.deleted, async () => {
  const task = await db.privateTasks.get(id);
  if (!task) return;
  await db.deleted.put({ uid: id, at: stamp(task.changedAt), isPrivate: true });
  await db.privateTasks.delete(id);
  changed();
});
