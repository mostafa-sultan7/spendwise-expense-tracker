import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  Divider,
  ListRow,
  Screen,
  SectionHeader,
  SelectField,
  TextField,
  ThemeModePicker,
} from '@/components/ui';
import { AboutSection } from '@/components/AboutSection';
import { APP_CONFIG } from '@/constants/app';
import { deleteAllData, rescaleAmounts } from '@/db/repositories';
import { useCurrency, useMonthlyBudget } from '@/hooks/useSettings';
import { confirmDestructive, notify } from '@/lib/confirm';
import { CURRENCIES, getCurrency, parseAmount, toInputString } from '@/lib/money';
import { exportCsv, exportJson } from '@/services/exportData';
import { loadSampleData } from '@/services/sampleData';

export default function Settings() {
  const db = useSQLiteContext();
  const { code, currency, setCode } = useCurrency();
  const { budget, setBudget } = useMonthlyBudget();
  const [budgetText, setBudgetText] = useState('');
  const [budgetError, setBudgetError] = useState<string>();
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    setBudgetText(budget ? toInputString(budget, currency.decimals) : '');
  }, [budget, currency.decimals]);

  const changeCurrency = async (next: string) => {
    if (next === code) return;
    const shift = getCurrency(next).decimals - currency.decimals;
    if (shift !== 0) {
      const ok = await confirmDestructive(
        'Change currency?',
        `${next} uses ${getCurrency(next).decimals} decimal places and ${code} uses ${currency.decimals}. Amounts keep their face value (e.g. 12.50 stays 12.50${shift < 0 ? ', rounded' : ''}). No exchange rate is applied.`,
        'Change',
      );
      if (!ok) return;
      await rescaleAmounts(db, shift);
      const factor = 10 ** Math.abs(shift);
      setBudget(shift > 0 ? budget * factor : Math.round(budget / factor));
    }
    setCode(next);
  };

  const saveBudget = () => {
    if (!budgetText.trim()) {
      setBudget(0);
      setBudgetError(undefined);
      return;
    }
    const v = parseAmount(budgetText, currency.decimals);
    if (v === null) {
      setBudgetError('Enter a valid amount.');
      return;
    }
    setBudgetError(undefined);
    setBudget(v);
  };

  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(label);
    try {
      await fn();
    } catch (e) {
      notify('Something went wrong', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen>
      <SectionHeader title="Preferences" />
      <Card>
        <View style={{ gap: 16 }}>
          <SelectField
            label="Currency"
            value={code}
            searchable
            onChange={(v) => void changeCurrency(v)}
            options={CURRENCIES.map((c) => ({ value: c.code, label: `${c.code} · ${c.name}`, description: c.symbol }))}
          />
          <TextField
            label="Monthly budget"
            value={budgetText}
            onChangeText={setBudgetText}
            onBlur={saveBudget}
            onSubmitEditing={saveBudget}
            keyboardType="decimal-pad"
            prefix={currency.symbol}
            placeholder="Not set"
            error={budgetError}
            helper="Used for “remaining budget” on the dashboard. Leave empty to turn off."
            returnKeyType="done"
          />
          <ThemeModePicker />
        </View>
      </Card>

      <SectionHeader title="Manage" />
      <Card>
        <ListRow title="Categories" subtitle="Create categories, change icons and colors" icon="pricetags" chevron onPress={() => router.push('/categories')} />
        <Divider />
        <ListRow title="Recurring transactions" subtitle="Rent, salary and other repeating items" icon="repeat" chevron onPress={() => router.push('/recurring')} />
      </Card>

      <SectionHeader title="Your data" />
      <Card>
        <View style={{ gap: 10 }}>
          <Button
            title="Export CSV"
            variant="secondary"
            icon="document-text-outline"
            loading={busy === 'csv'}
            onPress={() =>
              run('csv', async () => {
                const n = await exportCsv(db, code);
                if (n === 0) notify('Nothing to export yet', 'Add a transaction first.');
              })
            }
          />
          <Button
            title="Export JSON backup"
            variant="secondary"
            icon="code-download-outline"
            loading={busy === 'json'}
            onPress={() => run('json', async () => void (await exportJson(db, code)))}
          />
          <Button
            title="Load sample data"
            variant="ghost"
            icon="sparkles-outline"
            loading={busy === 'sample'}
            onPress={() =>
              run('sample', async () => {
                await loadSampleData(db, code);
                notify('Sample data added', 'Three months of example transactions were added.');
              })
            }
          />
          <Button
            title="Delete all data"
            variant="danger"
            icon="trash-outline"
            loading={busy === 'delete'}
            onPress={() =>
              run('delete', async () => {
                const ok = await confirmDestructive('Delete all data?', 'All transactions, recurring items and custom categories will be permanently removed from this device.', 'Delete everything');
                if (!ok) return;
                await deleteAllData(db);
                notify('All data deleted');
              })
            }
          />
        </View>
      </Card>

      <AppText variant="caption" tone="subtle" align="center">
        {APP_CONFIG.name} works fully offline. Your data never leaves this device unless you export it.
      </AppText>
      <AboutSection />
    </Screen>
  );
}
