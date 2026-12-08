import type { ClickRow } from '../data/mock';

function escapeCell(value: string | number): string {
  const s = String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Build the analytics CSV string from click rows. */
export function buildClicksCsv(rows: ClickRow[], shortCode: string): string {
  const header = ['Time', 'City', 'Device', 'Browser', 'Referrer', 'Short link'];
  const lines = rows.map((r) =>
    [r.time, r.city, r.device, r.browser, r.referrer, `short.link/${shortCode}`]
      .map(escapeCell)
      .join(','),
  );
  return [header.join(','), ...lines].join('\n');
}

export function buildLinksCsv(
  links: { shortCode: string; title: string; destination: string; clicks: number; status: string }[],
): string {
  const header = ['Short link', 'Title', 'Destination', 'Clicks', 'Status'];
  const lines = links.map((l) =>
    [`short.link/${l.shortCode}`, l.title, l.destination, l.clicks, l.status]
      .map(escapeCell)
      .join(','),
  );
  return [header.join(','), ...lines].join('\n');
}
