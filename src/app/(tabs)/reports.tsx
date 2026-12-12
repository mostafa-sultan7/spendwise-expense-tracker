import { useSQLiteContext } from 'expo-sqlite';
import React, { useState } from 'react';
import { View } from 'react-native';

import {
  AppText,
  BarChart,
  Card,
  Divider,
  EmptyState,
  IconCircle,
  LoadingView,
  MonthNavigator,
  ProgressBar,
  Row,
  Screen,
  SectionHeader,
  SegmentedControl,
  StatCard,
  type IconName,
} from '@/components/ui';
import { listCategories, listTransactions, monthlyTotals } from '@/db/repositories';
import {
  averageDailySpending,
  compare,
  dailyExpenses,
  summarize,
  totalsByCategory,
  weeklyExpenses,
} from '@/features/reports';
import { useFocusData } from '@/hooks/useAsync';
import { useCurrency } from '@/hooks/useSettings';
import { addMonths, endOfMonth, formatDate, formatMonth, MONTH_SHORT, parts, todayKey } from '@/lib/date';
import { formatMoney, formatPercent } from '@/lib/money';
import { useTheme } from '@/theme/ThemeProvider';

type View_ = 'daily' | 'weekly' | 'monthly';

export default function Reports() {
  const db = useSQLiteContext();
  const { colors, spacing } = useTheme();
  const { code } = useCurrency();
  const today = todayKey();
  const [ym, setYm] = useState(() => ({ year: parts(today).year, month: parts(today).month }));
  const [view, setView] = useState<View_>('daily');

  const monthStart = `${ym.year}-${String(ym.month).padStart(2, '0')}-01`;
  const monthEnd = endOfMonth(monthStart);
  const prevStart = addMonths(monthStart, -1);

  const { data, loading } = useFocusData(async () => {
    const [current, previous, categories, yearly] = await Promise.all([
      listTransactions(db, { from: monthStart, to: monthEnd }),
      listTransactions(db, { from: prevStart, to: endOfMonth(prevStart) }),
      listCategories(db),
      monthlyTotals(db, addMonths(monthStart, -11).slice(0, 7)),
    ]);
    return { current, previous, categories, yearly };
  }, [db, monthStart]);

  if (loading && !data) return <LoadingView />;
  if (!data) return null;

  const cur = summarize(data.current);
  const prev = summarize(data.previous);
  const expCmp = compare(cur.expense, prev.expense);
  const incCmp = compare(cur.income, prev.income);
  const avg = averageDailySpending(cur.expense, monthStart, monthEnd, today);
  const catById = new Map(data.categories.map((c) => [c.id, c]));
  const top = totalsByCategory(data.current, 'expense');
  const prevByCat = new Map(totalsByCategory(data.previous, 'expense').map((c) => [c.categoryId, c.total]));

  let chart: { label: string; value: number }[] = [];
  if (view === 'daily') {
    chart = dailyExpenses(data.current, monthStart, monthEnd).map((d) => {
      const day = parts(d.date).day;
      return { label: day === 1 || day % 5 === 0 ? String(day) : '', value: d.total };
    });
  } else if (view === 'weekly') {
    chart = weeklyExpenses(data.current, monthStart, monthEnd).map((w) => ({ label: formatDate(w.weekStart, 'short'), value: w.total }));
  } else {
    chart = Array.from({ length: 12 }, (_, i) => {
      const key = addMonths(monthStart, i - 11).slice(0, 7);
      return { label: MONTH_SHORT[Number(key.slice(5)) - 1]!.slice(0, 1), value: data.yearly.find((m) => m.month === key)?.expense ?? 0 };
    });
  }

  const changeText = (c: ReturnType<typeof compare>, goodWhenDown: boolean) => {
    if (c.change === null) return { text: c.current ? 'No data last month' : '—', tone: 'muted' as const };
    const up = c.diff > 0;
    const tone = c.diff === 0 ? ('muted' as const) : up === goodWhenDown ? ('danger' as const) : ('success' as const);
    return { text: `${up ? '▲' : c.diff < 0 ? '▼' : ''} ${formatPercent(Math.abs(c.change))} vs last month`, tone };
  };
  const e = changeText(expCmp, true);
  const inc = changeText(incCmp, false);

  return (
    <Screen>
      <MonthNavigator year={ym.year} month={ym.month} onChange={(year, month) => setYm({ year, month })} />

      <Row wrap>
        <StatCard label="Income" value={formatMoney(cur.income, code, { compact: true })} tone="success" icon="arrow-down-circle" hint={inc.text} />
        <StatCard label="Expenses" value={formatMoney(cur.expense, code, { compact: true })} tone="danger" icon="arrow-up-circle" hint={e.text} />
      </Row>
      <Row wrap>
        <StatCard label="Net" value={formatMoney(cur.net, code, { signed: true, compact: true })} tone={cur.net >= 0 ? 'success' : 'danger'} icon="swap-vertical" />
        <StatCard label="Avg daily spending" value={formatMoney(avg, code)} icon="calendar" hint={monthStart > today ? 'Month not started' : undefined} />
      </Row>

      <SectionHeader title="Spending over time" />
      <Card>
        <SegmentedControl
          value={view}
          onChange={setView}
          options={[
            { value: 'daily', label: 'Daily' },
            { value: 'weekly', label: 'Weekly' },
            { value: 'monthly', label: '12 months' },
          ]}
        />
        <View style={{ height: spacing.md }} />
        <BarChart
          data={chart}
          height={190}
          showValues={view !== 'daily'}
          formatValue={(v) => formatMoney(v, code, { compact: true })}
          accessibilityLabel={`${view} spending chart for ${formatMonth(ym.year, ym.month)}`}
        />
      </Card>

      <SectionHeader title="Compared with last month" />
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <AppText tone="muted">{formatMonth(parts(prevStart).year, parts(prevStart).month)}</AppText>
          <AppText variant="subheading">{formatMoney(prev.expense, code)}</AppText>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
          <AppText tone="muted">{formatMonth(ym.year, ym.month)}</AppText>
          <AppText variant="subheading">{formatMoney(cur.expense, code)}</AppText>
        </View>
        <Divider />
        <AppText variant="label" tone={e.tone} style={{ marginTop: 8 }}>
          {expCmp.diff === 0
            ? 'Same spending as last month'
            : `Spent ${formatMoney(Math.abs(expCmp.diff), code)} ${expCmp.diff > 0 ? 'more' : 'less'} than last month`}
        </AppText>
      </Card>

      <SectionHeader title="Top spending categories" />
      {top.length === 0 ? (
        <Card>
          <EmptyState icon="pie-chart-outline" title="No expenses this month" message="Spending for this month will be broken down here." />
        </Card>
      ) : (
        <Card>
          {top.map((c, i) => {
            const cat = catById.get(c.categoryId);
            const before = prevByCat.get(c.categoryId) ?? 0;
            const delta = c.total - before;
            return (
              <View key={c.categoryId} style={{ paddingVertical: 10, gap: 8, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <IconCircle icon={(cat?.icon ?? 'pricetag') as IconName} color={cat?.color ?? colors.textSubtle} size={36} />
                  <View style={{ flex: 1 }}>
                    <AppText variant="subheading">{cat?.name ?? 'Unknown'}</AppText>
                    <AppText variant="caption" tone={delta > 0 ? 'danger' : delta < 0 ? 'success' : 'muted'}>
                      {before === 0 ? 'New this month' : `${delta >= 0 ? '+' : '−'}${formatMoney(Math.abs(delta), code)} vs last month`}
                    </AppText>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <AppText variant="subheading">{formatMoney(c.total, code)}</AppText>
                    <AppText variant="caption" tone="muted">
                      {formatPercent(c.share)}
                    </AppText>
                  </View>
                </View>
                <ProgressBar value={c.share} color={cat?.color} height={6} />
              </View>
            );
          })}
        </Card>
      )}
    </Screen>
  );
}
