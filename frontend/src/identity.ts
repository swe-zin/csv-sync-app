// Per-browser session id, kept in localStorage. Not auth — see README.

const ADJECTIVES = [
  'brisk', 'quiet', 'bold', 'eager', 'witty', 'sunny',
  'sharp', 'merry', 'plucky', 'spry', 'tidy', 'jolly',
  'keen', 'lucky', 'nimble',
];

const ANIMALS = [
  'falcon', 'otter', 'lynx', 'panda', 'tiger', 'wolf',
  'hawk', 'badger', 'eagle', 'jaguar', 'raven', 'fox',
  'heron', 'koala', 'puma',
];

const STORAGE_KEY = 'csv-sync-session';

export const SESSION_FORMAT = /^[a-z]+-[a-z]+$/;

export function generateSessionId(rand: () => number = Math.random): string {
  const adj = ADJECTIVES[Math.floor(rand() * ADJECTIVES.length)];
  const animal = ANIMALS[Math.floor(rand() * ANIMALS.length)];
  return `${adj}-${animal}`;
}

export function getOrCreateSessionId(): string {
  try {
    const existing = localStorage.getItem(STORAGE_KEY);
    if (existing && SESSION_FORMAT.test(existing)) return existing;
    const fresh = generateSessionId();
    localStorage.setItem(STORAGE_KEY, fresh);
    return fresh;
  } catch {
    // private mode / quota exceeded — fall back to a transient id
    return generateSessionId();
  }
}

export const SESSION_SPACE_SIZE = ADJECTIVES.length * ANIMALS.length;
