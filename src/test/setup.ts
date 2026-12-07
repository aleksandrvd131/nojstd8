/// <reference types="vitest/jsdom" />

import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Node's built-in localStorage can shadow the browser implementation in Vitest.
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  writable: true,
  value: jsdom.window.localStorage,
});

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

afterEach(() => {
  cleanup();
});
