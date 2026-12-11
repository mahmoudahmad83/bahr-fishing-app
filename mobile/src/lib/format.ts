import type { Lang } from './i18n';

export const TZ = 'Africa/Cairo';

export function windText(kmh: number | null | undefined, units: 'kmh' | 'knots', lang: Lang): string {
  if (kmh == null) return '–';
  if (units === 'knots') return `${Math.round(kmh / 1.852)} ${lang === 'ar' ? 'عقدة' : 'kn'}`;
  return `${Math.round(kmh)} ${lang === 'ar' ? 'كم/س' : 'km/h'}`;
}

export const fixed = (v: number | null | undefined, digits = 1, unit = '') =>
  v == null ? '–' : `${v.toFixed(digits)}${unit}`;

const COMPASS_EN = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const COMPASS_AR = ['ش', 'ش.ق', 'ق', 'ج.ق', 'ج', 'ج.غ', 'غ', 'ش.غ'];

export function compass(deg: number | null | undefined, lang: Lang): string {
  if (deg == null) return '';
  const i = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
  return (lang === 'ar' ? COMPASS_AR : COMPASS_EN)[i];
}

/** Arrow pointing where the wind blows TO (it comes FROM deg). */
export const arrowRotation = (fromDeg: number) => `${(fromDeg + 180) % 360}deg`;

function fmt(d: Date, lang: Lang, opts: Intl.DateTimeFormatOptions): string {
  const locale = lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB';
  try {
    return d.toLocaleString(locale, { timeZone: TZ, ...opts });
  } catch {
    return d.toLocaleString(locale, opts); // Intl without time zone support: fall back to device time
  }
}

export const timeOf = (iso: string | Date, lang: Lang) =>
  fmt(new Date(iso), lang, { hour: '2-digit', minute: '2-digit', hour12: false });

export const weekdayOf = (iso: string | Date, lang: Lang) => fmt(new Date(iso), lang, { weekday: 'short' });

/** "06:00 – 09:00"; a window ending at midnight ends at 24:00, and a whole day is "all day" (null). */
export function rangeOf(start: string, end: string, lang: Lang): string | null {
  const a = timeOf(start, lang);
  let b = timeOf(end, lang);
  if (b === '00:00') b = '24:00';
  if (a === '00:00' && b === '24:00') return null;
  return `${a} – ${b}`;
}

export const dayOf = (iso: string | Date, lang: Lang) =>
  fmt(new Date(iso), lang, { weekday: 'short', day: 'numeric', month: 'short' });

export const dateTimeOf = (iso: string | Date, lang: Lang) =>
  fmt(new Date(iso), lang, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });

/** Cairo calendar date as YYYY-MM-DD, to compare with the API's day dates. */
export function cairoDate(d: Date): string {
  try {
    return d.toLocaleDateString('en-CA', { timeZone: TZ });
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

export const SCORE_COLORS = ['#e5484d', '#f76b15', '#e8a600', '#46a758', '#12a594'];
export const scoreColor = (s: number) => SCORE_COLORS[Math.min(5, Math.max(1, s)) - 1];
