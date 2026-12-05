import { formatInTimeZone, toZonedTime } from 'date-fns-tz';
import { format, parse, addDays, subDays } from 'date-fns';

export const BUSINESS_TZ = 'Asia/Kolkata';

/** Today's business date as YYYY-MM-DD in Asia/Kolkata */
export function todayBusinessDate(now: Date = new Date()): string {
  return formatInTimeZone(now, BUSINESS_TZ, 'yyyy-MM-dd');
}

export function formatBusinessDateDisplay(
  ymd: string,
  pattern = 'dd/MM/yyyy'
): string {
  const d = parse(ymd, 'yyyy-MM-dd', new Date());
  return format(d, pattern);
}

export function shiftBusinessDate(ymd: string, deltaDays: number): string {
  const d = parse(ymd, 'yyyy-MM-dd', new Date());
  const shifted = deltaDays >= 0 ? addDays(d, deltaDays) : subDays(d, -deltaDays);
  return format(shifted, 'yyyy-MM-dd');
}

export function nowIsoUtc(now: Date = new Date()): string {
  return now.toISOString();
}

export function kolkataWallClock(now: Date = new Date()): Date {
  return toZonedTime(now, BUSINESS_TZ);
}
