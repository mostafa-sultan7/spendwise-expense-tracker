import { addDays, addMonths, addYears, parts, type DateKey } from '@/lib/date';
import type { RecurrenceFrequency } from '@/types/models';

export const FREQUENCY_LABEL: Record<RecurrenceFrequency, string> = {
  weekly: 'Weekly',
  monthly: 'Monthly',
  yearly: 'Yearly',
};

/** The occurrence after `date`, keeping the original day-of-month anchor. */
export function nextOccurrence(date: DateKey, frequency: RecurrenceFrequency, anchorDay: number): DateKey {
  switch (frequency) {
    case 'weekly':
      return addDays(date, 7);
    case 'monthly':
      return addMonths(date, 1, anchorDay);
    case 'yearly': {
      const next = addYears(date, 1);
      // Restore Feb 29 anchors in leap years.
      const p = parts(next);
      return addMonths(`${p.year}-${String(p.month).padStart(2, '0')}-01`, 0, anchorDay);
    }
  }
}

/**
 * Returns every occurrence date that is due (<= today) starting from
 * `nextDate`, plus the first date still in the future. A safety cap prevents
 * runaway loops if a rule has been dormant for many years.
 */
export function dueOccurrences(
  nextDate: DateKey,
  frequency: RecurrenceFrequency,
  anchorDay: number,
  today: DateKey,
  cap = 400,
): { due: DateKey[]; next: DateKey } {
  const due: DateKey[] = [];
  let cursor = nextDate;
  while (cursor <= today && due.length < cap) {
    due.push(cursor);
    cursor = nextOccurrence(cursor, frequency, anchorDay);
  }
  return { due, next: cursor };
}
