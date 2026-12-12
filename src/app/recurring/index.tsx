import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React from 'react';
import { View } from 'react-native';

import { AppText, Badge, Card, Divider, EmptyState, Fab, IconCircle, ListRow, LoadingView, Screen, type IconName } from '@/components/ui';
import { listCategories, listRules } from '@/db/repositories';
import { FREQUENCY_LABEL } from '@/features/recurrence';
import { useFocusData } from '@/hooks/useAsync';
import { useCurrency } from '@/hooks/useSettings';
import { formatDate } from '@/lib/date';
import { formatMoney } from '@/lib/money';

export default function RecurringList() {
  const db = useSQLiteContext();
  const { code } = useCurrency();
  const { data, loading } = useFocusData(async () => {
    const [rules, cats] = await Promise.all([listRules(db), listCategories(db)]);
    return { rules, cats: new Map(cats.map((c) => [c.id, c])) };
  }, [db]);
  if (loading || !data) return <LoadingView />;

  return (
    <View style={{ flex: 1 }}>
      <Screen contentStyle={{ paddingBottom: 110 }}>
        <AppText tone="muted">
          Recurring items are added to your history automatically on their due date the next time you open the app. Nothing runs in the background.
        </AppText>
        {data.rules.length === 0 ? (
          <EmptyState icon="repeat" title="No recurring items" message="Add rent, salary or subscriptions once and they'll be recorded for you." actionLabel="Add recurring item" onAction={() => router.push('/recurring/edit')} />
        ) : (
          <Card>
            {data.rules.map((r, i) => {
              const c = data.cats.get(r.categoryId);
              return (
                <View key={r.id}>
                  {i ? <Divider /> : null}
                  <ListRow
                    title={r.title}
                    subtitle={`${FREQUENCY_LABEL[r.frequency]} · next ${formatDate(r.nextDate)}`}
                    leading={<IconCircle icon={(c?.icon ?? 'repeat') as IconName} color={c?.color ?? '#64748B'} />}
                    right={
                      <View style={{ alignItems: 'flex-end', gap: 4 }}>
                        <AppText variant="subheading" tone={r.type === 'income' ? 'success' : 'default'}>
                          {formatMoney(r.type === 'income' ? r.amount : -r.amount, code, { signed: true })}
                        </AppText>
                        {!r.isActive ? <Badge label="Paused" tone="warning" /> : null}
                      </View>
                    }
                    onPress={() => router.push({ pathname: '/recurring/edit', params: { id: r.id } })}
                  />
                </View>
              );
            })}
          </Card>
        )}
      </Screen>
      <Fab accessibilityLabel="Add recurring item" onPress={() => router.push('/recurring/edit')} />
    </View>
  );
}
