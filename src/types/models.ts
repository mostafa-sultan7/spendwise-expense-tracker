import type { DateKey } from '@/lib/date';

export type TransactionType = 'income' | 'expense';
export type CategoryType = TransactionType | 'both';
export type RecurrenceFrequency = 'weekly' | 'monthly' | 'yearly';

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  type: CategoryType;
  isDefault: boolean;
}

export interface Transaction {
  id: string;
  title: string;
  /** Positive integer in minor currency units. Direction comes from `type`. */
  amount: number;
  type: TransactionType;
  categoryId: string;
  date: DateKey;
  notes: string;
  createdAt: string;
  recurringId: string | null;
}

export interface TransactionWithCategory extends Transaction {
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
}

export interface RecurringRule {
  id: string;
  title: string;
  amount: number;
  type: TransactionType;
  categoryId: string;
  frequency: RecurrenceFrequency;
  startDate: DateKey;
  nextDate: DateKey;
  /** Day-of-month the rule was anchored to, so Jan 31 → Feb 29 → Mar 31. */
  anchorDay: number;
  notes: string;
  isActive: boolean;
  createdAt: string;
}

export interface TransactionFilter {
  search?: string;
  type?: TransactionType | 'all';
  categoryId?: string | null;
  from?: DateKey | null;
  to?: DateKey | null;
  limit?: number;
}
