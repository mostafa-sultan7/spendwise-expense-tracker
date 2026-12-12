import type { SQLiteDatabase } from 'expo-sqlite';

import { saveTransaction } from '@/db/repositories';
import { addDays, addMonths, startOfMonth, todayKey } from '@/lib/date';
import { getCurrency } from '@/lib/money';

/** Realistic demo data spanning the last three months. Amounts are in major units and scaled to the currency. */
export async function loadSampleData(db: SQLiteDatabase, currencyCode: string): Promise<void> {
  const scale = 10 ** getCurrency(currencyCode).decimals;
  const today = todayKey();
  const months = [addMonths(startOfMonth(today), -2), addMonths(startOfMonth(today), -1), startOfMonth(today)];
  const items: [string, number, 'income' | 'expense', string, number][] = [
    ['Monthly salary', 3200, 'income', 'cat_salary', 0],
    ['Rent', 950, 'expense', 'cat_bills', 1],
    ['Electricity bill', 64.3, 'expense', 'cat_bills', 4],
    ['Groceries', 82.45, 'expense', 'cat_food', 2],
    ['Coffee with Sam', 7.8, 'expense', 'cat_food', 5],
    ['Metro card top-up', 40, 'expense', 'cat_transport', 3],
    ['Cinema tickets', 24, 'expense', 'cat_entertainment', 9],
    ['Pharmacy', 18.6, 'expense', 'cat_health', 11],
    ['Groceries', 67.1, 'expense', 'cat_food', 13],
    ['Running shoes', 89.99, 'expense', 'cat_shopping', 15],
    ['Freelance design job', 450, 'income', 'cat_other', 17],
    ['Dinner out', 38.5, 'expense', 'cat_food', 19],
    ['Taxi', 14.2, 'expense', 'cat_transport', 21],
    ['Internet', 29.99, 'expense', 'cat_bills', 22],
    ['Streaming subscription', 11.99, 'expense', 'cat_entertainment', 24],
  ];
  await db.withTransactionAsync(async () => {
    for (const [mi, month] of months.entries()) {
      for (const [title, major, type, categoryId, offset] of items) {
        const date = addDays(month, offset);
        if (date > today) continue;
        const jitter = mi === 1 ? 1.08 : mi === 0 ? 0.93 : 1;
        const amount = Math.max(1, Math.round(major * (type === 'expense' ? jitter : 1) * scale));
        await saveTransaction(db, { title, amount, type, categoryId, date, notes: '' });
      }
    }
  });
}
