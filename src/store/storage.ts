import { PersistStorage, StateStorage, StorageValue } from 'zustand/middleware';
import { shallow } from 'zustand/shallow';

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
        setStoragePersistFailed(memoryStorage.size > 0);
        return;
      }
    } catch {
      // Keep the new value accessible when browser storage rejects it.
    }
    memoryStorage.set(name, value);
    if (typeof window !== 'undefined') setStoragePersistFailed(true);
  },
  removeItem: (name: string): void => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(name);
        memoryStorage.delete(name);
        setStoragePersistFailed(memoryStorage.size > 0);
        return;
      }
    } catch {
      // Fallback to in-memory storage
    }
    memoryStorage.set(name, null);
    if (typeof window !== 'undefined') setStoragePersistFailed(true);
  },
};

function parseStoredJSON<T>(text: string | null): StorageValue<T> | null {
  if (text === null) return null;
  try {
    return JSON.parse(text) as StorageValue<T>;
  } catch {
    return null;
  }
}

// Unlike createJSONStorage wrapped around a debounced StateStorage, this
// delays JSON.stringify itself until the write is actually flushed.
export function createDeferredJSONStorage<T>(
  base: StateStorage = safeStorage,
  delayMs = 250,
  equalState?: (a: T, b: T) => boolean,
  flushOnPageExit = false
): PersistStorage<T> & { flush: () => void } {
  const pending = new Map<string, StorageValue<T>>();
  const lastScheduled = new Map<string, StorageValue<T>>();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  function flush() {
    for (const name of pending.keys()) void flushKey(name);
  }
  function onVisibilityChange() {
    if (document.visibilityState === 'hidden') flush();
  }
  // Keep the page eligible for Firefox's back/forward cache while there are no edits to save.
  function watchPageExit(enabled: boolean) {
    if (!flushOnPageExit || typeof window === 'undefined') return;
    if (enabled) {
      document.addEventListener('visibilitychange', onVisibilityChange);
      window.addEventListener('beforeunload', flush);
      window.addEventListener('pagehide', flush);
    } else {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('beforeunload', flush);
      window.removeEventListener('pagehide', flush);
    }
  }
  function clearPending(name: string) {
    if (pending.delete(name) && !pending.size) watchPageExit(false);
  }
  const flushKey = (name: string) => {
    const timer = timers.get(name);
    if (timer !== undefined) clearTimeout(timer);
    timers.delete(name);
    const value = pending.get(name);
    if (value !== undefined) {
      clearPending(name);
      return base.setItem(name, JSON.stringify(value));
    }
  };
  return {
    getItem: (name) => {
      const value = pending.get(name);
      if (value !== undefined) return value;
      const stored = base.getItem(name);
      return stored instanceof Promise
        ? stored.then(parseStoredJSON<T>)
        : parseStoredJSON<T>(stored);
    },
    setItem: (name, value) => {
      if (equalState) {
        const previous = lastScheduled.get(name);
        if (
          previous &&
          previous.version === value.version &&
          equalState(previous.state, value.state)
        ) {
          return;
        }
        lastScheduled.set(name, value);
      }
      if (!pending.size) watchPageExit(true);
      pending.set(name, value);
      const timer = timers.get(name);
      if (timer !== undefined) clearTimeout(timer);
      timers.set(
        name,
        setTimeout(() => {
          void flushKey(name);
        }, delayMs)
      );
    },
    removeItem: (name) => {
      const timer = timers.get(name);
      if (timer !== undefined) clearTimeout(timer);
      timers.delete(name);
      clearPending(name);
      lastScheduled.delete(name);
      return base.removeItem(name);
    },
    flush,
  };
}

export const deferredProjectStorage = createDeferredJSONStorage<
  Partial<import('./types').TuringStoreState>
>(safeStorage, 250, shallow, true);
