import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useState } from 'react';
import { RefreshControl, View } from 'react-native';

import { TransactionRow } from '@/components/TransactionRow';
import {
  AppText,
  BarChart,
  Button,
  Card,
  Divider,
  DonutChart,
  EmptyState,
  Fab,
  FadeIn,
  Legend,
  LoadingView,
  ProgressBar,
  Row,
  Screen,
  SectionHeader,
  StatCard,
} from '@/components/ui';
import { getBalance, listCategories, listTransactions, monthlyTotals } from '@/db/repositories';
import { remainingBudget, summarize, totalsByCategory } from '@/features/reports';
import { useFocusData } from '@/hooks/useAsync';
import { useCurrency, useMonthlyBudget } from '@/hooks/useSettings';
import { addMonths, endOfMonth, formatMonth, MONTH_SHORT, parts, startOfMonth, todayKey } from '@/lib/date';
import { formatMoney, formatPercent } from '@/lib/money';
import { loadSampleData } from '@/services/sampleData';
import { useTheme } from '@/theme/ThemeProvider';

export default function Dashboard() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { code } = useCurrency();
  const { budget } = useMonthlyBudget();
  const [refreshing, setRefreshing] = useState(false);

  const { data, loading, reload } = useFocusData(async () => {
    const today = todayKey();
    const from = startOfMonth(today);
    const to = endOfMonth(today);
    const sixAgo = addMonths(from, -5).slice(0, 7);
    const [balance, month, recent, categories, monthly] = await Promise.all([
      getBalance(db),
      listTransactions(db, { from, to }),
      listTransactions(db, { limit: 5 }),
      listCategories(db),
      monthlyTotals(db, sixAgo),
    ]);
    const series = Array.from({ length: 6 }, (_, i) => {
      const key = addMonths(from, i - 5).slice(0, 7);
      return { key, expense: monthly.find((m) => m.month === key)?.expense ?? 0 };
    });
    return { balance, month, recent, categories, series, today };
  }, [db]);

  if (loading || !data) return <LoadingView />;

  const s = summarize(data.month);
  const breakdown = totalsByCategory(data.month, 'expense');
  const catById = new Map(data.categories.map((c) => [c.id, c]));
  const top = breakdown.slice(0, 5);
  const restTotal = breakdown.slice(5).reduce((a, b) => a + b.total, 0);
  const slices = [
    ...top.map((b) => ({ label: catById.get(b.categoryId)?.name ?? 'Other', value: b.total, color: catById.get(b.categoryId)?.color ?? colors.textSubtle })),
    ...(restTotal > 0 ? [{ label: 'Everything else', value: restTotal, color: colors.textSubtle }] : []),
  ];
  const b = remainingBudget(budget, s.expense);
  const { year, month } = parts(data.today);
  const isEmpty = data.recent.length === 0;

  return (
    <View style={{ flex: 1 }}>
      <Screen
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await reload();
              setRefreshing(false);
            }}
          />
        }
        contentStyle={{ paddingBottom: 110 }}
      >
        <FadeIn>
          <Card tone="primary">
            <AppText variant="label" tone="onPrimary" style={{ opacity: 0.85 }}>
              Total balance
            </AppText>
            <AppText variant="display" tone="onPrimary" numberOfLines={1} adjustsFontSizeToFit accessibilityLabel={`Total balance ${formatMoney(data.balance, code)}`}>
              {formatMoney(data.balance, code)}
            </AppText>
            <AppText variant="caption" tone="onPrimary" style={{ opacity: 0.85 }}>
              All income minus all expenses
            </AppText>
          </Card>
        </FadeIn>

        <Row>
          <StatCard label={`Income · ${MONTH_SHORT[month - 1]}`} value={formatMoney(s.income, code, { compact: true })} icon="arrow-down-circle" tone="success" />
          <StatCard label={`Spent · ${MONTH_SHORT[month - 1]}`} value={formatMoney(s.expense, code, { compact: true })} icon="arrow-up-circle" tone="danger" />
        </Row>

        <Card onPress={() => router.push('/(tabs)/settings')} accessibilityLabel="Monthly budget. Opens settings to change it.">
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <AppText variant="subheading">Remaining budget</AppText>
            {budget > 0 ? (
              <AppText variant="label" tone={b.over ? 'danger' : 'muted'}>
                {formatPercent(b.used)} used
              </AppText>
            ) : null}
          </View>
          {budget > 0 ? (
            <>
              <AppText variant="title" tone={b.over ? 'danger' : 'default'}>
                {b.over ? `${formatMoney(-b.remaining, code)} over` : formatMoney(b.remaining, code)}
              </AppText>
              <View style={{ marginVertical: 10 }}>
                <ProgressBar value={b.used} color={b.over ? colors.danger : b.used > 0.85 ? colors.warning : colors.primary} />
              </View>
              <AppText variant="caption" tone="muted">
                {formatMoney(s.expense, code)} of {formatMoney(budget, code)} for {formatMonth(year, month)}
              </AppText>
            </>
          ) : (
            <AppText tone="muted">No monthly budget set. Tap to set one in Settings.</AppText>
          )}
        </Card>

        {isEmpty ? (
          <Card>
            <EmptyState
              icon="receipt-outline"
              title="No transactions yet"
              message="Add your first income or expense, or load some sample data to explore the app."
              actionLabel="Add transaction"
              onAction={() => router.push('/transaction/edit')}
            />
            <Button
              title="Load sample data"
              variant="ghost"
              icon="sparkles-outline"
              onPress={async () => {
                await loadSampleData(db, code);
                await reload();
              }}
            />
          </Card>
        ) : (
          <>
            <SectionHeader title="Spending by category" actionLabel="Reports" onAction={() => router.push('/(tabs)/reports')} />
            <Card>
              {slices.length ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                  <DonutChart
                    slices={slices}
                    size={140}
                    centerValue={formatMoney(s.expense, code, { compact: true })}
                    centerLabel="this month"
                    accessibilityLabel={`Spending this month by category: ${slices.map((x) => `${x.label} ${formatMoney(x.value, code)}`).join(', ')}`}
                  />
                  <Legend items={slices.map((x) => ({ label: x.label, color: x.color, value: formatPercent(x.value / Math.max(1, s.expense)) }))} />
                </View>
              ) : (
                <AppText tone="muted">No expenses recorded this month yet.</AppText>
              )}
            </Card>

            <SectionHeader title="Monthly spending" />
            <Card>
              <BarChart
                data={data.series.map((m, i) => ({
                  label: MONTH_SHORT[Number(m.key.slice(5, 7)) - 1] ?? '',
                  value: m.expense,
                  color: i === 5 ? colors.primary : colors.primary + '88',
                }))}
                formatValue={(v) => formatMoney(v, code, { compact: true })}
                showValues
                accessibilityLabel={`Spending over the last six months: ${data.series.map((m) => `${m.key} ${formatMoney(m.expense, code)}`).join(', ')}`}
              />
            </Card>

            <SectionHeader title="Recent transactions" actionLabel="See all" onAction={() => router.push('/(tabs)/history')} />
            <Card>
              {data.recent.map((t, i) => (
                <View key={t.id}>
                  {i > 0 ? <Divider /> : null}
                  <TransactionRow tx={t} currency={code} />
                </View>
              ))}
            </Card>
          </>
        )}
      </Screen>
      <Fab accessibilityLabel="Add transaction" onPress={() => router.push('/transaction/edit')} />
    </View>
  );
}
