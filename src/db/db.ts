import Dexie from 'dexie';
import type { Table } from 'dexie';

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
  completedAt?: Date;
  createdAt: Date;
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
}

export class TodoDatabase extends Dexie {
  tasks!: Table<Task>;
  lists!: Table<TaskList>;
  vault!: Table<Vault, string>;
  privateTasks!: Table<EncryptedTask, string>;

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
  }
}

export const db = new TodoDatabase();
