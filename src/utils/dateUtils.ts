/**
 * Date & Birthday utilities for Nava Bharath School App.
 * Handles local-date parsing and Feb 29 -> Feb 28 mapping in non-leap years.
 */

export interface ParsedISODate {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * Parse a YYYY-MM-DD string safely without UTC timezone shift.
 */
export function parseISODate(dateStr: string | undefined | null): ParsedISODate | null {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

/**
 * Format a Date object into local YYYY-MM-DD.
 */
export function toISODateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Strip time component from a Date (local midnight).
 */
export function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * Returns the effective birthday Date in `targetYear`.
 * If DOB is Feb 29 and `targetYear` is NOT a leap year, maps to Feb 28.
 */
export function getBirthdayForYear(dobStr: string, targetYear: number): Date | null {
  const parsed = parseISODate(dobStr);
  if (!parsed) return null;

  let effectiveDay = parsed.day;
  if (parsed.month === 2 && parsed.day === 29 && !isLeapYear(targetYear)) {
    effectiveDay = 28;
  }

  return new Date(targetYear, parsed.month - 1, effectiveDay);
}

/**
 * Returns true if the student's birthday falls on `referenceDate` (default: today).
 * Handles Feb 29 -> Feb 28 in non-leap years.
 */
export function isBirthdayToday(dobStr: string, referenceDate: Date = new Date()): boolean {
  const today = startOfLocalDay(referenceDate);
  const bday = getBirthdayForYear(dobStr, today.getFullYear());
  if (!bday) return false;

  return (
    bday.getFullYear() === today.getFullYear() &&
    bday.getMonth() === today.getMonth() &&
    bday.getDate() === today.getDate()
  );
}

/**
 * Returns number of days from `referenceDate` until the next occurrence of the birthday.
 * Returns 0 if the birthday is today.
 */
export function getDaysUntilBirthday(
  dobStr: string,
  referenceDate: Date = new Date()
): number | null {
  const today = startOfLocalDay(referenceDate);
  const thisYear = today.getFullYear();
  let nextBday = getBirthdayForYear(dobStr, thisYear);
  if (!nextBday) return null;

  if (nextBday.getTime() < today.getTime()) {
    nextBday = getBirthdayForYear(dobStr, thisYear + 1);
    if (!nextBday) return null;
  }

  const msPerDay = 1000 * 60 * 60 * 24;
  return Math.round((nextBday.getTime() - today.getTime()) / msPerDay);
}

/**
 * Returns true if birthday is within the next `days` days (default: 7).
 * By default `includeToday = true` (0..days). Set `includeToday = false` for strictly upcoming (1..days).
 */
export function isBirthdayInNextDays(
  dobStr: string,
  days = 7,
  referenceDate: Date = new Date(),
  includeToday = true
): boolean {
  const diff = getDaysUntilBirthday(dobStr, referenceDate);
  if (diff === null) return false;
  return includeToday ? diff >= 0 && diff <= days : diff > 0 && diff <= days;
}

/**
 * Returns current age in years as of `referenceDate`.
 */
export function calculateAge(dobStr: string, referenceDate: Date = new Date()): number | null {
  const parsed = parseISODate(dobStr);
  if (!parsed) return null;

  const today = startOfLocalDay(referenceDate);
  let age = today.getFullYear() - parsed.year;

  const bdayThisYear = getBirthdayForYear(dobStr, today.getFullYear());
  if (bdayThisYear && today.getTime() < bdayThisYear.getTime()) {
    age -= 1;
  }

  return Math.max(0, age);
}

/**
 * Returns the age the student turns on their upcoming (or today's) birthday.
 */
export function getUpcomingAge(dobStr: string, referenceDate: Date = new Date()): number | null {
  const parsed = parseISODate(dobStr);
  if (!parsed) return null;

  const today = startOfLocalDay(referenceDate);
  const bdayThisYear = getBirthdayForYear(dobStr, today.getFullYear());
  if (!bdayThisYear) return null;

  const celebrationYear =
    bdayThisYear.getTime() >= today.getTime() ? today.getFullYear() : today.getFullYear() + 1;
  return Math.max(0, celebrationYear - parsed.year);
}

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/**
 * Format YYYY-MM-DD as "28 Dec 2026".
 */
export function formatDisplayDate(dateStr: string | undefined | null): string {
  const parsed = parseISODate(dateStr);
  if (!parsed) return dateStr || '—';
  const monthName = SHORT_MONTHS[parsed.month - 1] ?? '';
  return `${String(parsed.day).padStart(2, '0')} ${monthName} ${parsed.year}`;
}

/**
 * Format YYYY-MM-DD as "28 Dec".
 */
export function formatMonthDay(dateStr: string | undefined | null): string {
  const parsed = parseISODate(dateStr);
  if (!parsed) return '—';
  const monthName = SHORT_MONTHS[parsed.month - 1] ?? '';
  return `${parsed.day} ${monthName}`;
}
