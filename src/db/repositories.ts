import type { SQLiteDatabase } from 'expo-sqlite';

import { dueOccurrences } from '@/features/recurrence';
import { todayKey } from '@/lib/date';
import { createId, nowISO } from '@/lib/id';
import type {
  Category,
  CategoryType,
  RecurringRule,
  Transaction,
  TransactionFilter,
  TransactionType,
  TransactionWithCategory,
} from '@/types/models';

import { FALLBACK_CATEGORY_ID } from './schema';

/* ----------------------------------------------------------- Row mapping */

interface CategoryRow {
  id: string;
  name: string;
  icon: string;
  color: string;
  type: CategoryType;
  is_default: number;
}

interface TxRow {
  id: string;
  title: string;
  amount: number;
  type: TransactionType;
  category_id: string;
  date: string;
  notes: string;
  created_at: string;
  recurring_id: string | null;
  category_name: string;
  category_icon: string;
  category_color: string;
}

interface RuleRow {
  id: string;
  title: string;
  amount: number;
  type: TransactionType;
  category_id: string;
  frequency: RecurringRule['frequency'];
  start_date: string;
  next_date: string;
  anchor_day: number;
  notes: string;
  is_active: number;
  created_at: string;
}

const toCategory = (r: CategoryRow): Category => ({
  id: r.id,
  name: r.name,
  icon: r.icon,
  color: r.color,
  type: r.type,
  isDefault: r.is_default === 1,
});

const toTx = (r: TxRow): TransactionWithCategory => ({
  id: r.id,
  title: r.title,
  amount: r.amount,
  type: r.type,
  categoryId: r.category_id,
  date: r.date,
  notes: r.notes,
  createdAt: r.created_at,
  recurringId: r.recurring_id,
  categoryName: r.category_name,
  categoryIcon: r.category_icon,
  categoryColor: r.category_color,
});

const toRule = (r: RuleRow): RecurringRule => ({
  id: r.id,
  title: r.title,
  amount: r.amount,
  type: r.type,
  categoryId: r.category_id,
  frequency: r.frequency,
  startDate: r.start_date,
  nextDate: r.next_date,
  anchorDay: r.anchor_day,
  notes: r.notes,
  isActive: r.is_active === 1,
  createdAt: r.created_at,
});

/* ------------------------------------------------------------ Categories */

export async function listCategories(db: SQLiteDatabase): Promise<Category[]> {
  const rows = await db.getAllAsync<CategoryRow>('SELECT * FROM categories ORDER BY is_default DESC, name COLLATE NOCASE');
  return rows.map(toCategory);
}

export async function getCategory(db: SQLiteDatabase, id: string): Promise<Category | null> {
  const row = await db.getFirstAsync<CategoryRow>('SELECT * FROM categories WHERE id = ?', id);
  return row ? toCategory(row) : null;
}

export async function saveCategory(db: SQLiteDatabase, input: Omit<Category, 'id' | 'isDefault'> & { id?: string }): Promise<string> {
  const duplicate = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM categories WHERE name = ? COLLATE NOCASE AND id != ?',
    input.name.trim(),
    input.id ?? '',
  );
  if (duplicate) throw new Error('A category with this name already exists.');
  if (input.id) {
    await db.runAsync('UPDATE categories SET name = ?, icon = ?, color = ?, type = ? WHERE id = ?', input.name.trim(), input.icon, input.color, input.type, input.id);
    return input.id;
  }
  const id = createId();
  await db.runAsync(
    'INSERT INTO categories (id, name, icon, color, type, is_default, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)',
    id, input.name.trim(), input.icon, input.color, input.type, nowISO(),
  );
  return id;
}

/** Deletes a custom category; its transactions move to "Other". */
export async function deleteCategory(db: SQLiteDatabase, id: string): Promise<void> {
  if (id === FALLBACK_CATEGORY_ID) throw new Error('The "Other" category cannot be deleted.');
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE transactions SET category_id = ? WHERE category_id = ?', FALLBACK_CATEGORY_ID, id);
    await db.runAsync('UPDATE recurring_rules SET category_id = ? WHERE category_id = ?', FALLBACK_CATEGORY_ID, id);
    await db.runAsync('DELETE FROM categories WHERE id = ?', id);
  });
}

export async function countTransactionsInCategory(db: SQLiteDatabase, id: string): Promise<number> {
  const r = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM transactions WHERE category_id = ?', id);
  return r?.n ?? 0;
}

/* ---------------------------------------------------------- Transactions */

const TX_SELECT = `
  SELECT t.*, c.name AS category_name, c.icon AS category_icon, c.color AS category_color
  FROM transactions t JOIN categories c ON c.id = t.category_id`;

export async function listTransactions(db: SQLiteDatabase, filter: TransactionFilter = {}): Promise<TransactionWithCategory[]> {
  const where: string[] = [];
  const params: (string | number)[] = [];
  if (filter.type && filter.type !== 'all') {
    where.push('t.type = ?');
    params.push(filter.type);
  }
  if (filter.categoryId) {
    where.push('t.category_id = ?');
    params.push(filter.categoryId);
  }
  if (filter.from) {
    where.push('t.date >= ?');
    params.push(filter.from);
  }
  if (filter.to) {
    where.push('t.date <= ?');
    params.push(filter.to);
  }
  if (filter.search?.trim()) {
    const q = `%${filter.search.trim().replace(/[%_\\]/g, (m) => `\\${m}`)}%`;
    where.push("(t.title LIKE ? ESCAPE '\\' OR t.notes LIKE ? ESCAPE '\\' OR c.name LIKE ? ESCAPE '\\')");
    params.push(q, q, q);
  }
  const sql = `${TX_SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY t.date DESC, t.created_at DESC ${filter.limit ? 'LIMIT ' + Math.floor(filter.limit) : ''}`;
  const rows = await db.getAllAsync<TxRow>(sql, params);
  return rows.map(toTx);
}

export async function getTransaction(db: SQLiteDatabase, id: string): Promise<TransactionWithCategory | null> {
  const row = await db.getFirstAsync<TxRow>(`${TX_SELECT} WHERE t.id = ?`, id);
  return row ? toTx(row) : null;
}

export type TransactionInput = Omit<Transaction, 'id' | 'createdAt' | 'recurringId'> & { id?: string; recurringId?: string | null };

export async function saveTransaction(db: SQLiteDatabase, input: TransactionInput): Promise<string> {
  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) throw new Error('Amount must be greater than zero.');
  if (input.id) {
    await db.runAsync(
      'UPDATE transactions SET title = ?, amount = ?, type = ?, category_id = ?, date = ?, notes = ? WHERE id = ?',
      input.title.trim(), input.amount, input.type, input.categoryId, input.date, input.notes.trim(), input.id,
    );
    return input.id;
  }
  const id = createId();
  await db.runAsync(
    'INSERT INTO transactions (id, title, amount, type, category_id, date, notes, created_at, recurring_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    id, input.title.trim(), input.amount, input.type, input.categoryId, input.date, input.notes.trim(), nowISO(), input.recurringId ?? null,
  );
  return id;
}

export async function deleteTransaction(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM transactions WHERE id = ?', id);
}

export async function getBalance(db: SQLiteDatabase): Promise<number> {
  const r = await db.getFirstAsync<{ v: number | null }>(
    "SELECT SUM(CASE WHEN type = 'income' THEN amount ELSE -amount END) AS v FROM transactions",
  );
  return r?.v ?? 0;
}

export async function getEarliestDate(db: SQLiteDatabase): Promise<string | null> {
  const r = await db.getFirstAsync<{ d: string | null }>('SELECT MIN(date) AS d FROM transactions');
  return r?.d ?? null;
}

/** Monthly expense totals keyed by YYYY-MM. */
export async function monthlyTotals(db: SQLiteDatabase, fromMonth: string): Promise<{ month: string; income: number; expense: number }[]> {
  return db.getAllAsync<{ month: string; income: number; expense: number }>(
    `SELECT substr(date, 1, 7) AS month,
            SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) AS income,
            SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) AS expense
     FROM transactions WHERE substr(date, 1, 7) >= ? GROUP BY month ORDER BY month`,
    fromMonth,
  );
}

/* ------------------------------------------------------- Recurring rules */

export async function listRules(db: SQLiteDatabase): Promise<RecurringRule[]> {
  const rows = await db.getAllAsync<RuleRow>('SELECT * FROM recurring_rules ORDER BY is_active DESC, next_date');
  return rows.map(toRule);
}

export async function getRule(db: SQLiteDatabase, id: string): Promise<RecurringRule | null> {
  const row = await db.getFirstAsync<RuleRow>('SELECT * FROM recurring_rules WHERE id = ?', id);
  return row ? toRule(row) : null;
}

export type RuleInput = Omit<RecurringRule, 'id' | 'createdAt' | 'nextDate' | 'anchorDay'> & { id?: string };

export async function saveRule(db: SQLiteDatabase, input: RuleInput): Promise<string> {
  const anchor = Number(input.startDate.slice(8, 10));
  if (input.id) {
    const existing = await getRule(db, input.id);
    // If the start date moved, restart the schedule from it; otherwise keep progress.
    let nextDate = existing && existing.startDate === input.startDate ? existing.nextDate : input.startDate;
    // Resuming a paused rule skips the occurrences missed while paused.
    if (existing && !existing.isActive && input.isActive) {
      nextDate = dueOccurrences(nextDate, input.frequency, anchor, todayKey()).next;
    }
    await db.runAsync(
      `UPDATE recurring_rules SET title = ?, amount = ?, type = ?, category_id = ?, frequency = ?, start_date = ?,
       next_date = ?, anchor_day = ?, notes = ?, is_active = ? WHERE id = ?`,
      input.title.trim(), input.amount, input.type, input.categoryId, input.frequency, input.startDate,
      nextDate, anchor, input.notes.trim(), input.isActive ? 1 : 0, input.id,
    );
    return input.id;
  }
  const id = createId();
  await db.runAsync(
    `INSERT INTO recurring_rules (id, title, amount, type, category_id, frequency, start_date, next_date, anchor_day, notes, is_active, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id, input.title.trim(), input.amount, input.type, input.categoryId, input.frequency, input.startDate,
    input.startDate, anchor, input.notes.trim(), input.isActive ? 1 : 0, nowISO(),
  );
  return id;
}

export async function deleteRule(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM recurring_rules WHERE id = ?', id);
}

export async function setRuleNextDate(db: SQLiteDatabase, id: string, nextDate: string): Promise<void> {
  await db.runAsync('UPDATE recurring_rules SET next_date = ? WHERE id = ?', nextDate, id);
}

/* ------------------------------------------------------------ Maintenance */

export async function deleteAllData(db: SQLiteDatabase): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM transactions');
    await db.runAsync('DELETE FROM recurring_rules');
    await db.runAsync('DELETE FROM categories WHERE is_default = 0');
  });
}

/** Multiplies every stored amount by 10^shift (used when switching to a currency with different minor units). */
export async function rescaleAmounts(db: SQLiteDatabase, shift: number): Promise<void> {
  if (shift === 0) return;
  const factor = 10 ** Math.abs(shift);
  const expr = shift > 0 ? `amount * ${factor}` : `MAX(1, CAST(ROUND(amount * 1.0 / ${factor}) AS INTEGER))`;
  await db.withTransactionAsync(async () => {
    await db.runAsync(`UPDATE transactions SET amount = ${expr}`);
    await db.runAsync(`UPDATE recurring_rules SET amount = ${expr}`);
  });
}
