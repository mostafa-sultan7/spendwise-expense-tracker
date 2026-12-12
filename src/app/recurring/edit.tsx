import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useEffect, useMemo, useState } from 'react';

import {
  AppText,
  Button,
  DateField,
  LoadingView,
  Screen,
  SegmentedControl,
  SelectField,
  SwitchRow,
  TextField,
  type IconName,
} from '@/components/ui';
import { deleteRule, getRule, listCategories, saveRule } from '@/db/repositories';
import { dueOccurrences } from '@/features/recurrence';
import { validateTransaction, type TransactionDraft } from '@/features/transactionForm';
import { useCurrency } from '@/hooks/useSettings';
import { confirmDestructive, notify } from '@/lib/confirm';
import { formatDate, todayKey } from '@/lib/date';
import { toInputString } from '@/lib/money';
import type { Errors } from '@/lib/validation';
import { generateDueRecurring } from '@/services/recurring';
import type { Category, RecurrenceFrequency } from '@/types/models';

export default function EditRecurring() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { currency } = useCurrency();
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [draft, setDraft] = useState<TransactionDraft>({ title: '', amount: '', type: 'expense', categoryId: null, date: todayKey(), notes: '' });
  const [frequency, setFrequency] = useState<RecurrenceFrequency>('monthly');
  const [active, setActive] = useState(true);
  const [nextDate, setNextDate] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors<TransactionDraft>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const cats = await listCategories(db);
      if (id) {
        const r = await getRule(db, id);
        if (r) {
          setDraft({ title: r.title, amount: toInputString(r.amount, currency.decimals), type: r.type, categoryId: r.categoryId, date: r.startDate, notes: r.notes });
          setFrequency(r.frequency);
          setActive(r.isActive);
          setNextDate(r.nextDate);
        }
      }
      setCategories(cats);
    })();
  }, [db, id, currency.decimals]);

  const options = useMemo(
    () => (categories ?? []).filter((c) => c.type === draft.type || c.type === 'both').map((c) => ({ value: c.id, label: c.name, icon: c.icon as IconName, color: c.color })),
    [categories, draft.type],
  );

  const backfill = !id ? dueOccurrences(draft.date, frequency, Number(draft.date.slice(8, 10)), todayKey()).due.length : 0;

  const set = <K extends keyof TransactionDraft>(k: K, v: TransactionDraft[K]) => {
    setDraft((d) => ({ ...d, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const onSave = async () => {
    const r = validateTransaction(draft, currency.decimals);
    if (!r.ok) return setErrors(r.errors);
    setSaving(true);
    try {
      await saveRule(db, { id, title: r.value.title, amount: r.value.amount, type: r.value.type, categoryId: r.value.categoryId, frequency, startDate: r.value.date, notes: r.value.notes, isActive: active });
      await generateDueRecurring(db);
      router.back();
    } catch (e) {
      notify('Could not save', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async () => {
    if (!id) return;
    if (await confirmDestructive('Delete recurring item?', 'Transactions already recorded stay in your history.')) {
      await deleteRule(db, id);
      router.back();
    }
  };

  if (!categories) return <LoadingView />;

  return (
    <>
      <Stack.Screen options={{ title: id ? 'Edit recurring' : 'New recurring' }} />
      <Screen bottomInset footer={<Button title="Save" size="lg" onPress={onSave} loading={saving} />}>
        <SegmentedControl
          value={draft.type}
          onChange={(t) => setDraft((d) => ({ ...d, type: t, categoryId: null }))}
          options={[
            { value: 'expense', label: 'Expense' },
            { value: 'income', label: 'Income' },
          ]}
        />
        <TextField label="Title" value={draft.title} onChangeText={(v) => set('title', v)} error={errors.title} placeholder="e.g. Rent" maxLength={60} />
        <TextField label="Amount" value={draft.amount} onChangeText={(v) => set('amount', v)} keyboardType="decimal-pad" prefix={currency.symbol} error={errors.amount} />
        <SelectField label="Category" value={draft.categoryId} options={options} onChange={(v) => set('categoryId', v)} error={errors.categoryId} />
        <SegmentedControl
          label="Repeats"
          value={frequency}
          onChange={setFrequency}
          options={[
            { value: 'weekly', label: 'Weekly' },
            { value: 'monthly', label: 'Monthly' },
            { value: 'yearly', label: 'Yearly' },
          ]}
        />
        <DateField label="First occurrence" value={draft.date} onChange={(v) => set('date', v)} error={errors.date} />
        {nextDate ? (
          <AppText variant="caption" tone="muted">
            Next occurrence: {formatDate(nextDate, 'long')}
          </AppText>
        ) : null}
        {backfill > 0 ? (
          <AppText variant="caption" tone="warning">
            {backfill} past occurrence{backfill === 1 ? '' : 's'} will be added to your history when you save.
          </AppText>
        ) : null}
        <TextField label="Notes (optional)" value={draft.notes} onChangeText={(v) => set('notes', v)} multiline maxLength={500} />
        <SwitchRow label="Active" description="Paused items stop creating transactions." value={active} onValueChange={setActive} />
        {id ? <Button title="Delete" variant="danger" icon="trash-outline" onPress={onDelete} /> : null}
      </Screen>
    </>
  );
}
