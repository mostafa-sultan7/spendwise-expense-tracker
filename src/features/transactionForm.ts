import { isValidDateKey } from '@/lib/date';
import { parseAmount } from '@/lib/money';
import type { Errors } from '@/lib/validation';
import type { TransactionType } from '@/types/models';

export interface TransactionDraft {
  title: string;
  amount: string;
  type: TransactionType;
  categoryId: string | null;
  date: string;
  notes: string;
}

export interface ValidTransaction {
  title: string;
  amount: number;
  type: TransactionType;
  categoryId: string;
  date: string;
  notes: string;
}

export const MAX_AMOUNT_MINOR = 1_000_000_000_00; // one billion major units

export function validateTransaction(
  d: TransactionDraft,
  decimals: number,
): { ok: true; value: ValidTransaction } | { ok: false; errors: Errors<TransactionDraft> } {
  const errors: Errors<TransactionDraft> = {};
  const title = d.title.trim();
  if (!title) errors.title = 'Give this transaction a title.';
  else if (title.length > 60) errors.title = 'Keep the title under 60 characters.';
  const amount = parseAmount(d.amount, decimals);
  if (amount === null) errors.amount = decimals === 0 ? 'Enter a whole number.' : `Enter a valid amount (up to ${decimals} decimals).`;
  else if (amount <= 0) errors.amount = 'Amount must be greater than zero.';
  else if (amount > MAX_AMOUNT_MINOR) errors.amount = 'That amount is too large.';
  if (!d.categoryId) errors.categoryId = 'Choose a category.';
  if (!isValidDateKey(d.date)) errors.date = 'Choose a valid date.';
  if (d.notes.length > 500) errors.notes = 'Notes must be 500 characters or fewer.';
  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: { title, amount: amount!, type: d.type, categoryId: d.categoryId!, date: d.date, notes: d.notes.trim() },
  };
}
