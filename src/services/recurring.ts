import type { SQLiteDatabase } from 'expo-sqlite';

import { listRules, saveTransaction, setRuleNextDate } from '@/db/repositories';
import { dueOccurrences } from '@/features/recurrence';
import { todayKey } from '@/lib/date';

/**
 * Creates transactions for every recurring rule occurrence that has come due
 * since the app was last opened. Safe to call repeatedly.
 * Returns the number of transactions generated.
 */
export async function generateDueRecurring(db: SQLiteDatabase, today = todayKey()): Promise<number> {
  const rules = await listRules(db);
  let created = 0;
  for (const rule of rules) {
    if (!rule.isActive) continue;
    const { due, next } = dueOccurrences(rule.nextDate, rule.frequency, rule.anchorDay, today);
    if (!due.length) continue;
    await db.withTransactionAsync(async () => {
      for (const date of due) {
        await saveTransaction(db, {
          title: rule.title,
          amount: rule.amount,
          type: rule.type,
          categoryId: rule.categoryId,
          date,
          notes: rule.notes,
          recurringId: rule.id,
        });
        created += 1;
      }
      await setRuleNextDate(db, rule.id, next);
    });
  }
  return created;
}
