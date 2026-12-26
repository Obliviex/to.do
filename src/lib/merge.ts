// What travels between devices. Every task keeps the time it last changed, and the
// newest change to a task wins. A deleted task leaves its time behind, without content,
// so a device that was offline doesn't bring it back.
export interface Entry<T> { at: number; value?: T }
export type Entries<T> = Record<string, Entry<T>>;

export interface SyncedTask {
  title: string;
  completed: boolean;
  parent?: string;
  isFun?: boolean;
  isWantToBuy?: boolean;
  priority?: 'low' | 'medium' | 'high';
  isScheduled?: boolean;
  scheduledTime?: string;
  completedAt?: number;
  remindAt?: number;
  createdAt: number;
}
export interface SyncedPrivateTask { iv: string; data: string }
export interface SyncedVault { salt: string; iterations: number; iv: string; data: string }

export interface Copy {
  format: 1;
  tasks: Entries<SyncedTask>;
  // The private tab stays locked with its own password inside the copy.
  vault?: SyncedVault;
  privateTasks: Entries<SyncedPrivateTask>;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function newest<T>(a: Entry<T> | undefined, b: Entry<T> | undefined): Entry<T> {
  if (!a || !b) return (a ?? b)!;
  if (a.at !== b.at) return a.at > b.at ? a : b;
  // Changed in the same millisecond: any choice works, as long as every device makes the same one.
  return JSON.stringify(a) >= JSON.stringify(b) ? a : b;
}

export function mergeEntries<T>(here: Entries<T>, there: Entries<T>) {
  const merged: Entries<T> = {};
  for (const id of new Set([...Object.keys(here), ...Object.keys(there)])) merged[id] = newest(here[id], there[id]);
  return merged;
}

export const changedEntries = <T>(from: Entries<T>, to: Entries<T>) =>
  Object.entries(to).filter(([id, entry]) => !same(from[id], entry));

export const sameVault = (a?: SyncedVault, b?: SyncedVault) => !a || !b || same(a, b);

export function mergeCopies(here: Copy, there: Copy): Copy {
  // Two private tabs with different passwords can't be combined, so the synced one stays as it is.
  const mixable = sameVault(here.vault, there.vault);
  return {
    format: 1,
    tasks: mergeEntries(here.tasks, there.tasks),
    vault: there.vault ?? here.vault,
    privateTasks: mixable ? mergeEntries(here.privateTasks, there.privateTasks) : there.privateTasks,
  };
}

export const needsUpload = (synced: Copy, merged: Copy) =>
  !same(synced.vault, merged.vault)
  || changedEntries(synced.tasks, merged.tasks).length > 0
  || changedEntries(synced.privateTasks, merged.privateTasks).length > 0;
