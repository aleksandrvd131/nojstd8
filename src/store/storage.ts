import { PersistStorage, StateStorage, StorageValue } from 'zustand/middleware';

// Entries represent mutations that browser storage did not accept.
// A null entry masks a stale browser value after an unsuccessful removal.
const memoryStorage = new Map<string, string | null>();
let storagePersistFailed = false;
const storagePersistListeners = new Set<(failed: boolean) => void>();

function setStoragePersistFailed(failed: boolean) {
  if (storagePersistFailed === failed) return;
  storagePersistFailed = failed;
  for (const listener of storagePersistListeners) listener(failed);
}

export function hasStoragePersistError(): boolean {
  return storagePersistFailed;
}

export function subscribeStoragePersistError(listener: (failed: boolean) => void): () => void {
  storagePersistListeners.add(listener);
  return () => {
    storagePersistListeners.delete(listener);
  };
}

export const safeStorage: StateStorage = {
  getItem: (name: string): string | null => {
    if (memoryStorage.has(name)) return memoryStorage.get(name) ?? null;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(name);
      }
    } catch {
      // Fallback to in-memory storage when localStorage is unavailable
    }
    return null;
  },
  setItem: (name: string, value: string): void => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(name, value);
        memoryStorage.delete(name);
        setStoragePersistFailed(false);
        return;
      }
    } catch {
      // Fallback to in-memory storage when localStorage is unavailable or full
      setStoragePersistFailed(true);
    }
    memoryStorage.set(name, value);
  },
  removeItem: (name: string): void => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(name);
        memoryStorage.delete(name);
        return;
      }
    } catch {
      // Fallback to in-memory storage
    }
    memoryStorage.set(name, null);
  },
};

export interface DebouncedStateStorage extends StateStorage {
  flush: () => void;
}

/**
 * Wraps a StateStorage with debounced writes to avoid blocking UI frames
 * (e.g., during 60fps React Flow node dragging) while always returning
 * the freshest pending value synchronously on getItem.
 */
export function createDebouncedStorage(
  baseStorage: StateStorage = safeStorage,
  delayMs = 250
): DebouncedStateStorage {
  const pendingWrites = new Map<string, string>();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();

  const flushKey = (name: string) => {
    const timer = timers.get(name);
    if (timer !== undefined) {
      clearTimeout(timer);
      timers.delete(name);
    }
    const pending = pendingWrites.get(name);
    if (pending !== undefined) {
      pendingWrites.delete(name);
      baseStorage.setItem(name, pending);
    }
  };

  return {
    getItem: (name: string) => {
      if (pendingWrites.has(name)) {
        return pendingWrites.get(name) ?? null;
      }
      return baseStorage.getItem(name);
    },
    setItem: (name: string, value: string) => {
      pendingWrites.set(name, value);
      const existingTimer = timers.get(name);
      if (existingTimer !== undefined) {
        clearTimeout(existingTimer);
      }
      const timer = setTimeout(() => {
        flushKey(name);
      }, delayMs);
      timers.set(name, timer);
    },
    removeItem: (name: string) => {
      const timer = timers.get(name);
      if (timer !== undefined) {
        clearTimeout(timer);
        timers.delete(name);
      }
      pendingWrites.delete(name);
      baseStorage.removeItem(name);
    },
    flush: () => {
      for (const key of Array.from(pendingWrites.keys())) {
        flushKey(key);
      }
    },
  };
}

export const debouncedPersistStorage = createDebouncedStorage(safeStorage, 250);

// Unlike createJSONStorage wrapped around a debounced StateStorage, this
// delays JSON.stringify itself until the write is actually flushed.
export function createDeferredJSONStorage<T>(base: StateStorage = safeStorage, delayMs = 250): PersistStorage<T> & { flush: () => void } {
  const pending = new Map<string, StorageValue<T>>();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const flushKey = (name: string) => {
    const timer = timers.get(name);
    if (timer !== undefined) clearTimeout(timer);
    timers.delete(name);
    const value = pending.get(name);
    if (value !== undefined) {
      pending.delete(name);
      return base.setItem(name, JSON.stringify(value));
    }
  };
  return {
    getItem: (name) => {
      const value = pending.get(name);
      if (value !== undefined) return value;
      const stored = base.getItem(name);
      const parse = (text: string | null) => text === null ? null : JSON.parse(text) as StorageValue<T>;
      return stored instanceof Promise ? stored.then(parse) : parse(stored);
    },
    setItem: (name, value) => {
      pending.set(name, value);
      const timer = timers.get(name);
      if (timer !== undefined) clearTimeout(timer);
      timers.set(name, setTimeout(() => { void flushKey(name); }, delayMs));
    },
    removeItem: (name) => {
      const timer = timers.get(name);
      if (timer !== undefined) clearTimeout(timer);
      timers.delete(name);
      pending.delete(name);
      return base.removeItem(name);
    },
    flush: () => { for (const name of pending.keys()) void flushKey(name); },
  };
}

export const deferredProjectStorage = createDeferredJSONStorage<Partial<import('./types').TuringStoreState>>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => {
    debouncedPersistStorage.flush();
    deferredProjectStorage.flush();
  });
}
