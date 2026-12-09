export function formatNumber(n: number): string {
  return n.toLocaleString('en-IN');
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** '2026-11-14' -> '14 Nov 2026'. Returns the input unchanged if unparsable. */
export function formatDate(iso: string | null): string {
  if (!iso) return 'Never';
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** Short human expiry label, e.g. 'Expires in 30 days' / 'Expired 2 Dec 2026' / 'Never expires'. */
export function expiryLabel(expiresAt: string | null): string {
  if (!expiresAt) return 'Never expires';
  const end = new Date(`${expiresAt}T23:59:59`);
  const now = new Date();
  const days = Math.ceil((end.getTime() - now.getTime()) / 86400000);
  if (days < 0) return `Expired ${formatDate(expiresAt)}`;
  if (days === 0) return 'Expires today';
  if (days === 1) return 'Expires in 1 day';
  return `Expires in ${days} days`;
}

export function shortUrl(code: string): string {
  return `short.link/${code}`;
}

/** Date-only ISO string (`YYYY-MM-DD`) `days` days from today, for expiry chips. */
export function isoFromDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Whole days from today until an ISO date (negative once it has passed). */
export function daysUntil(iso: string | null): number | null {
  if (!iso) return null;
  const end = new Date(`${iso.slice(0, 10)}T23:59:59`);
  if (Number.isNaN(end.getTime())) return null;
  return Math.ceil((end.getTime() - Date.now()) / 86400000);
}

export function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}
