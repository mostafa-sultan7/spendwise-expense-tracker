import { router } from 'expo-router';
import React from 'react';

import { IconCircle, ListRow, type IconName } from '@/components/ui';
import { formatDate } from '@/lib/date';
import { formatMoney } from '@/lib/money';
import type { TransactionWithCategory } from '@/types/models';

export function TransactionRow({ tx, currency, showDate = true }: { tx: TransactionWithCategory; currency: string; showDate?: boolean }) {
  const signed = tx.type === 'expense' ? -tx.amount : tx.amount;
  return (
    <ListRow
      title={tx.title}
      subtitle={[tx.categoryName, showDate ? formatDate(tx.date, 'short') : null, tx.recurringId ? 'Recurring' : null].filter(Boolean).join(' · ')}
      leading={<IconCircle icon={tx.categoryIcon as IconName} color={tx.categoryColor} />}
      rightText={formatMoney(signed, currency, { signed: true })}
      rightTone={tx.type === 'income' ? 'success' : 'default'}
      onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: tx.id } })}
    />
  );
}
