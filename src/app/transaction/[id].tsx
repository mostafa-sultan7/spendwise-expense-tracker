import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React from 'react';
import { View } from 'react-native';

import { AppText, Badge, Button, Card, Divider, EmptyState, IconCircle, IconButton, LoadingView, Screen, type IconName } from '@/components/ui';
import { deleteTransaction, getTransaction } from '@/db/repositories';
import { useFocusData } from '@/hooks/useAsync';
import { useCurrency } from '@/hooks/useSettings';
import { confirmDestructive } from '@/lib/confirm';
import { formatDate, formatDateTime } from '@/lib/date';
import { formatMoney } from '@/lib/money';

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ paddingVertical: 12, gap: 2 }}>
      <AppText variant="caption" tone="muted">
        {label}
      </AppText>
      <AppText variant="body">{value}</AppText>
    </View>
  );
}

export default function TransactionDetails() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { code } = useCurrency();
  const { data: tx, loading } = useFocusData(() => getTransaction(db, id), [db, id]);

  if (loading) return <LoadingView />;
  if (!tx) {
    return (
      <Screen>
        <EmptyState icon="alert-circle-outline" title="Transaction not found" message="It may have been deleted." actionLabel="Go back" onAction={() => router.back()} />
      </Screen>
    );
  }

  const onDelete = async () => {
    if (await confirmDestructive('Delete transaction?', `“${tx.title}” will be permanently removed.`)) {
      await deleteTransaction(db, tx.id);
      router.back();
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => <IconButton icon="create-outline" accessibilityLabel="Edit transaction" onPress={() => router.push({ pathname: '/transaction/edit', params: { id: tx.id } })} />,
        }}
      />
      <Screen>
        <Card>
          <View style={{ alignItems: 'center', gap: 10, paddingVertical: 8 }}>
            <IconCircle icon={tx.categoryIcon as IconName} color={tx.categoryColor} size={60} />
            <AppText variant="heading" align="center">
              {tx.title}
            </AppText>
            <AppText variant="display" tone={tx.type === 'income' ? 'success' : 'default'}>
              {formatMoney(tx.type === 'expense' ? -tx.amount : tx.amount, code, { signed: true })}
            </AppText>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Badge label={tx.type === 'income' ? 'Income' : 'Expense'} tone={tx.type === 'income' ? 'success' : 'muted'} />
              {tx.recurringId ? <Badge label="Recurring" /> : null}
            </View>
          </View>
        </Card>
        <Card>
          <Field label="Category" value={tx.categoryName} />
          <Divider />
          <Field label="Date" value={formatDate(tx.date, 'long')} />
          <Divider />
          <Field label="Notes" value={tx.notes || '—'} />
          <Divider />
          <Field label="Added" value={formatDateTime(tx.createdAt)} />
        </Card>
        <Button title="Edit" icon="create-outline" onPress={() => router.push({ pathname: '/transaction/edit', params: { id: tx.id } })} />
        <Button title="Duplicate for today" variant="secondary" icon="copy-outline" onPress={() => router.push({ pathname: '/transaction/edit', params: { duplicateOf: tx.id } })} />
        <Button title="Delete" variant="danger" icon="trash-outline" onPress={onDelete} />
      </Screen>
    </>
  );
}
