import { addDays, diffDays, rangeKeys, startOfWeek, type DateKey } from '@/lib/date';
import type { TransactionType } from '@/types/models';

export interface TxLike {
  amount: number;
  type: TransactionType;
  categoryId: string;
  date: DateKey;
}

export interface Summary {
  income: number;
  expense: number;
  net: number;
  count: number;
}

export function summarize(txs: readonly TxLike[]): Summary {
  let income = 0;
  let expense = 0;
  for (const t of txs) {
    if (t.type === 'income') income += t.amount;
    else expense += t.amount;
  }
  return { income, expense, net: income - expense, count: txs.length };
}

export interface CategoryTotal {
  categoryId: string;
  total: number;
  share: number;
}

/** Totals per category for one transaction type, largest first. */
export function totalsByCategory(txs: readonly TxLike[], type: TransactionType): CategoryTotal[] {
  const map = new Map<string, number>();
  let all = 0;
  for (const t of txs) {
    if (t.type !== type) continue;
    map.set(t.categoryId, (map.get(t.categoryId) ?? 0) + t.amount);
    all += t.amount;
  }
  return [...map.entries()]
    .map(([categoryId, total]) => ({ categoryId, total, share: all ? total / all : 0 }))
    .sort((a, b) => b.total - a.total || a.categoryId.localeCompare(b.categoryId));
}

/** Expense totals for each day in [from, to]. Days without spending are 0. */
export function dailyExpenses(txs: readonly TxLike[], from: DateKey, to: DateKey): { date: DateKey; total: number }[] {
  const map = new Map<DateKey, number>();
  for (const t of txs) {
    if (t.type === 'expense' && t.date >= from && t.date <= to) map.set(t.date, (map.get(t.date) ?? 0) + t.amount);
  }
  return rangeKeys(from, to).map((date) => ({ date, total: map.get(date) ?? 0 }));
}

/** Expense totals per week (weeks start Monday) between from and to. */
export function weeklyExpenses(txs: readonly TxLike[], from: DateKey, to: DateKey): { weekStart: DateKey; total: number }[] {
  const out: { weekStart: DateKey; total: number }[] = [];
  for (let w = startOfWeek(from, 1); w <= to; w = addDays(w, 7)) out.push({ weekStart: w, total: 0 });
  for (const t of txs) {
    if (t.type !== 'expense' || t.date < from || t.date > to) continue;
    const ws = startOfWeek(t.date, 1);
    const bucket = out.find((b) => b.weekStart === ws);
    if (bucket) bucket.total += t.amount;
  }
  return out;
}

/**
 * Average daily spending for a period. For the current period only the days
 * elapsed so far count, so the average isn't diluted by future days.
 */
export function averageDailySpending(expenseTotal: number, from: DateKey, to: DateKey, today: DateKey): number {
  const end = to < today ? to : today;
  if (end < from) return 0;
  const days = diffDays(from, end) + 1;
  return Math.round(expenseTotal / days);
}

export interface Comparison {
  current: number;
  previous: number;
  diff: number;
  /** Relative change; null when previous is 0 (no baseline). */
  change: number | null;
}

export function compare(current: number, previous: number): Comparison {
  return { current, previous, diff: current - previous, change: previous === 0 ? null : (current - previous) / previous };
}

/** Remaining budget for the month; negative when overspent. */
export function remainingBudget(budget: number, spent: number): { remaining: number; used: number; over: boolean } {
  const remaining = budget - spent;
  return { remaining, used: budget > 0 ? spent / budget : 0, over: remaining < 0 };
}
