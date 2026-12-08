/** URL validation + deterministic short-code generation (mock mode). */

const BASE62 = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

/** A URL counts as a link when it starts with http(s):// and has a dotted host. */
export function isValidUrl(value: string): boolean {
  const v = value.trim();
  if (!/^https?:\/\//i.test(v)) return false;
  try {
    const u = new URL(v);
    return u.hostname.includes('.') && u.hostname.length > 3;
  } catch {
    return false;
  }
}

export const INVALID_URL_MESSAGE =
  'That address does not look like a link. Check it starts with https:// and try again.';

export const TAKEN_ALIAS_MESSAGE = 'This ending is already taken. Try another one.';

export const ALIAS_PATTERN_MESSAGE = 'Use only letters, numbers, and hyphens.';

export function isValidAlias(value: string): boolean {
  return /^[a-z0-9-]+$/.test(value);
}

/**
 * Deterministic code from a destination URL: same input always yields the
 * same code (first pool entry is the spec's example `kx7d2q`). No random
 * numbers, so the UI is stable across reloads.
 */
export function generateShortCode(destination: string): string {
  let hash = 0;
  for (let i = 0; i < destination.length; i += 1) {
    hash = (hash * 31 + destination.charCodeAt(i)) >>> 0;
  }
  if (hash % 5 === 0) return 'kx7d2q';
  let code = '';
  let h = hash;
  for (let i = 0; i < 6; i += 1) {
    code += BASE62[h % 62];
    h = Math.floor(h / 62) || hash + 7;
  }
  return code;
}
