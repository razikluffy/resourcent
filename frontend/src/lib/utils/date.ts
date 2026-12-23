/**
 * Date utilities locked to Asia/Kolkata (IST, UTC+5:30)
 */

export const SHOP_TIMEZONE = 'Asia/Kolkata';

export function formatDateIST(isoString: string | Date): string {
  const d = typeof isoString === 'string' ? new Date(isoString) : isoString;
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: SHOP_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function formatDateTimeIST(isoString: string | Date): string {
  const d = typeof isoString === 'string' ? new Date(isoString) : isoString;
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: SHOP_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(d);
}

export function formatDateTamil(isoString: string | Date): string {
  const d = typeof isoString === 'string' ? new Date(isoString) : isoString;
  return new Intl.DateTimeFormat('ta-IN', {
    timeZone: SHOP_TIMEZONE,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d);
}

export function isSameDayIST(a: Date, b: Date): boolean {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: SHOP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return fmt.format(a) === fmt.format(b);
}

export function getOverdueDays(expectedReturnAt: string, referenceDate = new Date()): number {
  const expected = new Date(expectedReturnAt).getTime();
  const now = referenceDate.getTime();
  if (now <= expected) return 0;
  const diffMs = now - expected;
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}
