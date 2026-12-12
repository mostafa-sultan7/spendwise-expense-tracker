import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React from 'react';
import { View } from 'react-native';

import { Badge, Card, Divider, Fab, IconCircle, ListRow, LoadingView, Screen, SectionHeader, type IconName } from '@/components/ui';
import { listCategories } from '@/db/repositories';
import { useFocusData } from '@/hooks/useAsync';
import type { Category } from '@/types/models';

const TYPE_LABEL = { expense: 'Expense', income: 'Income', both: 'Both' } as const;

export default function Categories() {
  const db = useSQLiteContext();
  const { data, loading } = useFocusData(() => listCategories(db), [db]);
  if (loading || !data) return <LoadingView />;

  const groups: [string, Category[]][] = [
    ['Expense categories', data.filter((c) => c.type === 'expense')],
    ['Income categories', data.filter((c) => c.type === 'income')],
    ['Used for both', data.filter((c) => c.type === 'both')],
  ];

  return (
    <View style={{ flex: 1 }}>
      <Screen contentStyle={{ paddingBottom: 110 }}>
        {groups
          .filter(([, list]) => list.length)
          .map(([title, list]) => (
            <View key={title} style={{ gap: 8 }}>
              <SectionHeader title={title} />
              <Card>
                {list.map((c, i) => (
                  <View key={c.id}>
                    {i ? <Divider /> : null}
                    <ListRow
                      title={c.name}
                      subtitle={TYPE_LABEL[c.type]}
                      leading={<IconCircle icon={c.icon as IconName} color={c.color} />}
                      right={c.isDefault ? <Badge label="Default" tone="muted" /> : null}
                      chevron
                      onPress={() => router.push({ pathname: '/categories/edit', params: { id: c.id } })}
                    />
                  </View>
                ))}
              </Card>
            </View>
          ))}
      </Screen>
      <Fab accessibilityLabel="New category" onPress={() => router.push('/categories/edit')} />
    </View>
  );
}
