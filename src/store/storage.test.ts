import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDeferredJSONStorage, deferredProjectStorage, safeStorage } from './storage';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('project storage failures', () => {
  beforeEach(() => {
    const data = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: vi.fn((key: string) => data.get(key) ?? null),
      setItem: vi.fn((key: string, value: string) => {
        data.set(key, value);
      }),
      removeItem: vi.fn((key: string) => {
        data.delete(key);
      }),
    });
  });

  it('reads the newest flushed project when browser writes fail but reads succeed', () => {
    const key = 'quota-test-project';
    const storage = createDeferredJSONStorage<{ revision: number }>();
    try {
      storage.setItem(key, { state: { revision: 1 } });
      storage.flush();
      const write = vi.spyOn(window.localStorage, 'setItem').mockImplementationOnce(() => {
        throw new DOMException('Storage full', 'QuotaExceededError');
      });
      storage.setItem(key, { state: { revision: 2 } });
      storage.flush();
      expect(storage.getItem(key)).toEqual({ state: { revision: 2 } });

      write.mockRestore();
      storage.setItem(key, { state: { revision: 3 } });
      storage.flush();
      expect(storage.getItem(key)).toEqual({ state: { revision: 3 } });
      expect(window.localStorage.getItem(key)).toBe('{"state":{"revision":3}}');
    } finally {
      vi.restoreAllMocks();
      storage.removeItem(key);
    }
  });

  it('does not resurrect an old value when browser removal fails', () => {
    const key = 'failed-remove-project';
    try {
      safeStorage.setItem(key, 'old');
      vi.spyOn(window.localStorage, 'removeItem').mockImplementationOnce(() => {
        throw new DOMException('Storage unavailable', 'SecurityError');
      });
      safeStorage.removeItem(key);
      expect(safeStorage.getItem(key)).toBeNull();
    } finally {
      vi.restoreAllMocks();
      safeStorage.removeItem(key);
    }
  });

  it('cancels deferred writes on removal', () => {
    vi.useFakeTimers();
    const base = { getItem: () => null, setItem: vi.fn(), removeItem: vi.fn() };
    const storage = createDeferredJSONStorage<number>(base);
    storage.setItem('project', { state: 1 });
    storage.removeItem('project');
    storage.flush();
    vi.runAllTimers();
    expect(storage.getItem('project')).toBeNull();
    expect(base.setItem).not.toHaveBeenCalled();
    expect(base.removeItem).toHaveBeenCalledWith('project');
  });

  it('does not reschedule an unchanged persisted state', () => {
    vi.useFakeTimers();
    const base = { getItem: () => null, setItem: vi.fn(), removeItem: vi.fn() };
    const storage = createDeferredJSONStorage<number>(base, 250, Object.is);
    storage.setItem('project', { state: 1 });
    vi.advanceTimersByTime(200);
    storage.setItem('project', { state: 1 });
    vi.advanceTimersByTime(50);
    expect(base.setItem).toHaveBeenCalledOnce();
    storage.setItem('project', { state: 1 });
    vi.advanceTimersByTime(250);
    expect(base.setItem).toHaveBeenCalledOnce();
    storage.setItem('project', { state: 2 });
    vi.advanceTimersByTime(250);
    expect(base.setItem).toHaveBeenLastCalledWith('project', '{"state":2}');
  });

  it('keeps unsaved changes readable while browser storage is unavailable', () => {
    const key = 'offline-storage-project';
    const browserStorage = window.localStorage;
    try {
      vi.stubGlobal('localStorage', undefined);
      safeStorage.setItem(key, 'local edit');
      expect(safeStorage.getItem(key)).toBe('local edit');
      vi.stubGlobal('localStorage', browserStorage);
      expect(safeStorage.getItem(key)).toBe('local edit');
    } finally {
      vi.stubGlobal('localStorage', browserStorage);
      safeStorage.removeItem(key);
    }
  });

  it('saves on backgrounding and does not repeat the write on pagehide', () => {
    const key = 'background-project';
    const writes = vi.spyOn(window.localStorage, 'setItem');
    const visibility = vi.spyOn(document, 'visibilityState', 'get');
    try {
      deferredProjectStorage.setItem(key, { state: { activeProjectId: 'edited' } });
      visibility.mockReturnValue('visible');
      document.dispatchEvent(new Event('visibilitychange'));
      expect(window.localStorage.getItem(key)).toBeNull();
      visibility.mockReturnValue('hidden');
      document.dispatchEvent(new Event('visibilitychange'));
      window.dispatchEvent(new Event('pagehide'));
      expect(window.localStorage.getItem(key)).toBe('{"state":{"activeProjectId":"edited"}}');
      expect(writes.mock.calls.filter(([name]) => name === key)).toHaveLength(1);
    } finally {
      deferredProjectStorage.removeItem(key);
    }
  });

  it.each(['beforeunload', 'pagehide'])(
    'flushes the latest pending project state on %s',
    (event) => {
      const key = 'unload-storage-project';
      try {
        deferredProjectStorage.setItem(key, { state: { activeProjectId: 'first' } });
        deferredProjectStorage.setItem(key, { state: { activeProjectId: 'last' } });
        expect(window.localStorage.getItem(key)).toBeNull();
        window.dispatchEvent(new Event(event));
        expect(window.localStorage.getItem(key)).toBe('{"state":{"activeProjectId":"last"}}');
      } finally {
        deferredProjectStorage.removeItem(key);
      }
    }
  );
});
