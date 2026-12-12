import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useMemo, useState } from 'react';
import { SectionList, View } from 'react-native';

import { TransactionRow } from '@/components/TransactionRow';
import {
  AppText,
  Chip,
  ChipRow,
  DateField,
  EmptyState,
  Fab,
  LoadingView,
  SegmentedControl,
  TextField,
  type IconName,
} from '@/components/ui';
import { listCategories, listTransactions } from '@/db/repositories';
import { summarize } from '@/features/reports';
import { useFocusData } from '@/hooks/useAsync';
import { useCurrency } from '@/hooks/useSettings';
import { addDays, addMonths, endOfMonth, formatDate, relativeDay, startOfMonth, todayKey, type DateKey } from '@/lib/date';
import { formatMoney } from '@/lib/money';
import { useTheme } from '@/theme/ThemeProvider';
import type { TransactionType, TransactionWithCategory } from '@/types/models';

type Period = 'month' | 'lastMonth' | '30d' | 'year' | 'all' | 'custom';
const PERIODS: { value: Period; label: string }[] = [
  { value: 'month', label: 'This month' },
  { value: 'lastMonth', label: 'Last month' },
  { value: '30d', label: 'Last 30 days' },
  { value: 'year', label: 'This year' },
  { value: 'all', label: 'All time' },
  { value: 'custom', label: 'Custom' },
];

function periodRange(p: Period, custom: { from: DateKey | null; to: DateKey | null }): { from: DateKey | null; to: DateKey | null } {
  const t = todayKey();
  switch (p) {
    case 'month':
      return { from: startOfMonth(t), to: endOfMonth(t) };
    case 'lastMonth': {
      const s = addMonths(startOfMonth(t), -1);
      return { from: s, to: endOfMonth(s) };
    }
    case '30d':
      return { from: addDays(t, -29), to: t };
    case 'year':
      return { from: `${t.slice(0, 4)}-01-01`, to: `${t.slice(0, 4)}-12-31` };
    case 'all':
      return { from: null, to: null };
    case 'custom':
      return custom;
  }
}

export default function History() {
  const db = useSQLiteContext();
  const { colors, spacing } = useTheme();
  const { code } = useCurrency();
  const [search, setSearch] = useState('');
  const [type, setType] = useState<TransactionType | 'all'>('all');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [period, setPeriod] = useState<Period>('month');
  const [custom, setCustom] = useState<{ from: DateKey | null; to: DateKey | null }>({ from: addDays(todayKey(), -6), to: todayKey() });

  const range = periodRange(period, custom);
  const { data, loading } = useFocusData(
    async () => {
      const [txs, categories] = await Promise.all([
        listTransactions(db, { search, type, categoryId, from: range.from, to: range.to }),
        listCategories(db),
      ]);
      return { txs, categories };
    },
    [db, search, type, categoryId, range.from, range.to],
  );

  const sections = useMemo(() => {
    const groups = new Map<string, TransactionWithCategory[]>();
    for (const t of data?.txs ?? []) {
      const g = groups.get(t.date) ?? [];
      g.push(t);
      groups.set(t.date, g);
    }
    return [...groups.entries()].map(([date, items]) => ({ date, data: items, net: summarize(items).net }));
  }, [data?.txs]);

  const totals = summarize(data?.txs ?? []);
  const customInvalid = period === 'custom' && !!custom.from && !!custom.to && custom.from > custom.to;

  const header = (
    <View style={{ gap: spacing.md, paddingBottom: spacing.sm }}>
      <TextField placeholder="Search title, notes or category" value={search} onChangeText={setSearch} returnKeyType="search" autoCorrect={false} accessibilityLabel="Search transactions" clearButtonMode="while-editing" />
      <SegmentedControl
        value={type}
        onChange={setType}
        options={[
          { value: 'all', label: 'All' },
          { value: 'expense', label: 'Expenses' },
          { value: 'income', label: 'Income' },
        ]}
      />
      <ChipRow>
        {PERIODS.map((p) => (
          <Chip key={p.value} label={p.label} selected={period === p.value} onPress={() => setPeriod(p.value)} />
        ))}
      </ChipRow>
      {period === 'custom' ? (
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <DateField label="From" value={custom.from} onChange={(from) => setCustom((c) => ({ ...c, from }))} maxDate={custom.to ?? undefined} />
          </View>
          <View style={{ flex: 1 }}>
            <DateField label="To" value={custom.to} onChange={(to) => setCustom((c) => ({ ...c, to }))} minDate={custom.from ?? undefined} error={customInvalid ? 'Must be after start' : undefined} />
          </View>
        </View>
      ) : null}
      <ChipRow>
        <Chip label="All categories" selected={!categoryId} onPress={() => setCategoryId(null)} />
        {(data?.categories ?? [])
          .filter((c) => type === 'all' || c.type === type || c.type === 'both')
          .map((c) => (
            <Chip key={c.id} label={c.name} icon={c.icon as IconName} color={c.color} selected={categoryId === c.id} onPress={() => setCategoryId(categoryId === c.id ? null : c.id)} />
          ))}
      </ChipRow>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <AppText variant="caption" tone="muted">
          {totals.count} transaction{totals.count === 1 ? '' : 's'}
        </AppText>
        <AppText variant="caption" tone="muted">
          In {formatMoney(totals.income, code)} · Out {formatMoney(totals.expense, code)}
        </AppText>
      </View>
    </View>
  );

  if (!data && loading) return <LoadingView />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <SectionList
        sections={sections}
        keyExtractor={(t) => t.id}
        ListHeaderComponent={header}
        keyboardShouldPersistTaps="handled"
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120, maxWidth: 760, width: '100%', alignSelf: 'center' }}
        renderSectionHeader={({ section }) => (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: spacing.lg, paddingBottom: spacing.xs }}>
            <AppText variant="label" tone="muted">
              {['Today', 'Yesterday'].includes(relativeDay(section.date)) ? relativeDay(section.date) : formatDate(section.date, 'long')}
            </AppText>
            <AppText variant="label" tone={section.net >= 0 ? 'success' : 'muted'}>
              {formatMoney(section.net, code, { signed: true })}
            </AppText>
          </View>
        )}
        renderItem={({ item }) => (
          <View style={{ backgroundColor: colors.surface, paddingHorizontal: spacing.md, borderRadius: 12, marginBottom: 6 }}>
            <TransactionRow tx={item} currency={code} showDate={false} />
          </View>
        )}
        ListEmptyComponent={
          <EmptyState
            icon="search"
            title={search || categoryId || type !== 'all' ? 'No matching transactions' : 'Nothing in this period'}
            message={search || categoryId || type !== 'all' ? 'Try a different search or clear some filters.' : 'Transactions you add will appear here.'}
            actionLabel="Add transaction"
            onAction={() => router.push('/transaction/edit')}
          />
        }
      />
      <Fab accessibilityLabel="Add transaction" onPress={() => router.push('/transaction/edit')} />
    </View>
  );
}
