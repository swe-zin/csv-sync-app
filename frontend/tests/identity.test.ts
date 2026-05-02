import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  generateSessionId,
  getOrCreateSessionId,
  SESSION_FORMAT,
  SESSION_SPACE_SIZE,
} from '../src/identity';

describe('generateSessionId', () => {
  it('produces an "adjective-animal" format', () => {
    const id = generateSessionId();
    expect(id).toMatch(SESSION_FORMAT);
  });

  it('uses the injected RNG deterministically', () => {
    const id = generateSessionId(() => 0);
    const [adj, animal] = id.split('-');
    expect(adj).toMatch(/^[a-z]+$/);
    expect(animal).toMatch(/^[a-z]+$/);

    const idHigh = generateSessionId(() => 0.999);
    expect(idHigh).not.toBe(id);
    expect(idHigh).toMatch(SESSION_FORMAT);
  });

  it('has a reasonable name space size', () => {
    expect(SESSION_SPACE_SIZE).toBeGreaterThanOrEqual(100);
  });
});

// In-memory Storage stub — avoids jsdom's flaky Storage prototype
// (hit a `localStorage.clear is not a function` once and never again).
function makeMemoryStorage(overrides: Partial<Storage> = {}): Storage {
  let store: Record<string, string> = {};
  return {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => {
      store[k] = String(v);
    },
    removeItem: (k) => {
      delete store[k];
    },
    clear: () => {
      store = {};
    },
    key: (i) => Object.keys(store)[i] ?? null,
    get length() {
      return Object.keys(store).length;
    },
    ...overrides,
  } as Storage;
}

describe('getOrCreateSessionId', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', makeMemoryStorage());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('creates and persists a fresh id on first call', () => {
    const id = getOrCreateSessionId();
    expect(id).toMatch(SESSION_FORMAT);
    expect(localStorage.getItem('csv-sync-session')).toBe(id);
  });

  it('returns the same id on repeat calls within a browser', () => {
    const a = getOrCreateSessionId();
    const b = getOrCreateSessionId();
    expect(a).toBe(b);
  });

  it("replaces values that don't match the current format", () => {
    localStorage.setItem('csv-sync-session', 'Tiger-203');
    const id = getOrCreateSessionId();
    expect(id).not.toBe('Tiger-203');
    expect(id).toMatch(SESSION_FORMAT);
  });

  it('falls back to a transient id if localStorage throws', () => {
    vi.stubGlobal(
      'localStorage',
      makeMemoryStorage({
        getItem: () => {
          throw new Error('quota exceeded');
        },
      })
    );
    const id = getOrCreateSessionId();
    expect(id).toMatch(SESSION_FORMAT);
  });
});
