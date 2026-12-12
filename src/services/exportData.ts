import type { SQLiteDatabase } from 'expo-sqlite';

import { listCategories, listRules, listTransactions } from '@/db/repositories';
import { toCsv } from '@/lib/csv';
import { todayKey } from '@/lib/date';
import { getCurrency, toInputString } from '@/lib/money';
import { shareTextFile } from '@/services/share';

export async function exportCsv(db: SQLiteDatabase, currencyCode: string): Promise<number> {
  const txs = await listTransactions(db);
  const { decimals } = getCurrency(currencyCode);
  const csv = toCsv(
    ['Date', 'Type', 'Title', 'Category', `Amount (${currencyCode})`, 'Notes'],
    txs.map((t) => [t.date, t.type, t.title, t.categoryName, (t.type === 'expense' ? '-' : '') + toInputString(t.amount, decimals), t.notes]),
  );
  await shareTextFile(`spendwise-${todayKey()}.csv`, csv, 'text/csv');
  return txs.length;
}

export async function exportJson(db: SQLiteDatabase, currencyCode: string): Promise<number> {
  const [transactions, categories, recurring] = await Promise.all([listTransactions(db), listCategories(db), listRules(db)]);
  const payload = {
    app: 'Spendwise',
    exportedAt: new Date().toISOString(),
    currency: currencyCode,
    amountUnit: 'minor',
    categories,
    recurring,
    transactions: transactions.map(({ categoryName: _n, categoryIcon: _i, categoryColor: _c, ...t }) => t),
  };
  await shareTextFile(`spendwise-${todayKey()}.json`, JSON.stringify(payload, null, 2), 'application/json');
  return transactions.length;
}
