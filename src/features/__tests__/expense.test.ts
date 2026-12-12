import { dueOccurrences, nextOccurrence } from '../recurrence';
import { averageDailySpending, compare, dailyExpenses, remainingBudget, summarize, totalsByCategory, weeklyExpenses, type TxLike } from '../reports';
import { validateTransaction } from '../transactionForm';

const tx = (amount: number, type: 'income' | 'expense', categoryId: string, date: string): TxLike => ({ amount, type, categoryId, date });

describe('reports', () => {
  const data = [
    tx(500000, 'income', 'salary', '2024-05-01'),
    tx(1250, 'expense', 'food', '2024-05-01'),
    tx(3000, 'expense', 'food', '2024-05-03'),
    tx(10000, 'expense', 'bills', '2024-05-03'),
    tx(99, 'expense', 'other', '2024-05-10'),
  ];

  it('summarizes exactly in minor units', () => {
    expect(summarize(data)).toEqual({ income: 500000, expense: 14349, net: 485651, count: 5 });
  });

  it('ranks categories by spend with shares', () => {
    const r = totalsByCategory(data, 'expense');
    expect(r.map((c) => c.categoryId)).toEqual(['bills', 'food', 'other']);
    expect(r[0]!.total).toBe(10000);
    expect(r.reduce((a, c) => a + c.share, 0)).toBeCloseTo(1);
  });

  it('builds daily and weekly series', () => {
    const daily = dailyExpenses(data, '2024-05-01', '2024-05-04');
    expect(daily.map((d) => d.total)).toEqual([1250, 0, 13000, 0]);
    const weekly = weeklyExpenses(data, '2024-05-01', '2024-05-12');
    expect(weekly).toEqual([
      { weekStart: '2024-04-29', total: 14250 },
      { weekStart: '2024-05-06', total: 99 },
    ]);
  });

  it('averages over elapsed days only', () => {
    expect(averageDailySpending(3100, '2024-05-01', '2024-05-31', '2024-05-10')).toBe(310);
    expect(averageDailySpending(3100, '2024-04-01', '2024-04-30', '2024-05-10')).toBe(103);
    expect(averageDailySpending(100, '2024-06-01', '2024-06-30', '2024-05-10')).toBe(0);
  });

  it('compares months and handles a zero baseline', () => {
    expect(compare(150, 100)).toEqual({ current: 150, previous: 100, diff: 50, change: 0.5 });
    expect(compare(150, 0).change).toBeNull();
  });

  it('computes remaining budget', () => {
    expect(remainingBudget(1000, 1200)).toEqual({ remaining: -200, used: 1.2, over: true });
    expect(remainingBudget(0, 50).used).toBe(0);
  });
});

describe('recurrence', () => {
  it('keeps month-end anchors', () => {
    expect(nextOccurrence('2024-01-31', 'monthly', 31)).toBe('2024-02-29');
    expect(nextOccurrence('2024-02-29', 'monthly', 31)).toBe('2024-03-31');
    expect(nextOccurrence('2024-02-29', 'yearly', 29)).toBe('2025-02-28');
    expect(nextOccurrence('2027-02-28', 'yearly', 29)).toBe('2028-02-29');
    expect(nextOccurrence('2024-05-01', 'weekly', 1)).toBe('2024-05-08');
  });

  it('lists all due occurrences up to today', () => {
    expect(dueOccurrences('2024-01-15', 'monthly', 15, '2024-04-14')).toEqual({
      due: ['2024-01-15', '2024-02-15', '2024-03-15'],
      next: '2024-04-15',
    });
    expect(dueOccurrences('2024-09-01', 'monthly', 1, '2024-04-14').due).toEqual([]);
  });

  it('caps runaway generation', () => {
    expect(dueOccurrences('2000-01-01', 'weekly', 1, '2024-01-01', 10).due).toHaveLength(10);
  });
});

describe('validateTransaction', () => {
  const base = { title: 'Lunch', amount: '12.50', type: 'expense' as const, categoryId: 'food', date: '2024-05-01', notes: '' };
  it('accepts a valid draft and converts the amount', () => {
    const r = validateTransaction(base, 2);
    expect(r.ok && r.value.amount).toBe(1250);
  });
  it('reports each invalid field', () => {
    const r = validateTransaction({ ...base, title: ' ', amount: '0', categoryId: null, date: '2024-02-31' }, 2);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(['amount', 'categoryId', 'date', 'title']);
  });
  it('respects currency decimals', () => {
    expect(validateTransaction({ ...base, amount: '12.5' }, 0).ok).toBe(false);
    expect(validateTransaction({ ...base, amount: '1200' }, 0).ok).toBe(true);
  });
});
