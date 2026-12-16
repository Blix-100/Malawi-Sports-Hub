export const TZ = 'Africa/Blantyre'; // CAT, UTC+2, no daylight saving
const f = (o) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, ...o });
export const fmtDate = d => d ? f({ dateStyle: 'medium' }).format(new Date(d)) : '';
export const fmtTime = d => d ? f({ timeStyle: 'short' }).format(new Date(d)) : '';
export const fmtDT = d => d ? f({ dateStyle: 'medium', timeStyle: 'short' }).format(new Date(d)) + ' CAT' : '';
export const toInput = iso => iso ? new Date(new Date(iso).getTime() + 2 * 3600e3).toISOString().slice(0, 16) : '';
export const fromInput = s => s ? new Date(s + ':00+02:00').toISOString() : null;
export const mwk = n => n == null || n === '' ? '' : new Intl.NumberFormat('en-MW', { style: 'currency', currency: 'MWK', maximumFractionDigits: 0 }).format(n);
export const slugify = t => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

// Running match minute, calculated from the clock the console starts (so every visitor sees the same minute without polling)
export const minuteNumber = m => m.status === 'live' && m.clock_started_at ? (m.clock_offset || 0) + Math.floor((Date.now() - new Date(m.clock_started_at)) / 60000) + 1 : (m.minute ?? null);
export function liveMinute(m) {
  if (m.status === 'halftime') return 'HT'; if (m.status !== 'live') return m.minute ? m.minute + "'" : '';
  const n = minuteNumber(m); if (n == null) return 'LIVE'; const cap = (m.clock_offset || 0) >= 45 ? 90 : 45; return n > cap ? `${cap}+${n - cap}'` : n + "'";
}
