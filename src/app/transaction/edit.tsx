import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import {
  Button,
  Chip,
  DateField,
  LoadingView,
  Screen,
  SegmentedControl,
  SelectField,
  TextField,
  type IconName,
} from '@/components/ui';
import { getTransaction, listCategories, saveTransaction } from '@/db/repositories';
import { validateTransaction, type TransactionDraft } from '@/features/transactionForm';
import { useCurrency } from '@/hooks/useSettings';
import { notify } from '@/lib/confirm';
import { addDays, todayKey } from '@/lib/date';
import { toInputString } from '@/lib/money';
import type { Errors } from '@/lib/validation';
import type { Category, TransactionType } from '@/types/models';

export default function EditTransaction() {
  const db = useSQLiteContext();
  const { id, type: typeParam, duplicateOf } = useLocalSearchParams<{ id?: string; type?: TransactionType; duplicateOf?: string }>();
  const { currency } = useCurrency();
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [draft, setDraft] = useState<TransactionDraft>({
    title: '',
    amount: '',
    type: typeParam === 'income' ? 'income' : 'expense',
    categoryId: null,
    date: todayKey(),
    notes: '',
  });
  const [errors, setErrors] = useState<Errors<TransactionDraft>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const cats = await listCategories(db);
      const sourceId = id ?? duplicateOf;
      if (sourceId) {
        const tx = await getTransaction(db, sourceId);
        if (tx && alive) {
          setDraft({
            title: tx.title,
            amount: toInputString(tx.amount, currency.decimals),
            type: tx.type,
            categoryId: tx.categoryId,
            date: id ? tx.date : todayKey(),
            notes: tx.notes,
          });
        }
      }
      if (alive) setCategories(cats);
    })();
    return () => {
      alive = false;
    };
  }, [db, id, duplicateOf, currency.decimals]);

  const options = useMemo(
    () =>
      (categories ?? [])
        .filter((c) => c.type === draft.type || c.type === 'both')
        .map((c) => ({ value: c.id, label: c.name, icon: c.icon as IconName, color: c.color })),
    [categories, draft.type],
  );

  const set = <K extends keyof TransactionDraft>(k: K, v: TransactionDraft[K]) => {
    setDraft((d) => ({ ...d, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const onSave = async () => {
    const result = validateTransaction(draft, currency.decimals);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setSaving(true);
    try {
      await saveTransaction(db, { ...result.value, id });
      router.back();
    } catch (e) {
      notify('Could not save', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  if (!categories) return <LoadingView />;

  return (
    <>
      <Stack.Screen options={{ title: id ? 'Edit transaction' : 'New transaction' }} />
      <Screen bottomInset footer={<Button title={id ? 'Save changes' : 'Add transaction'} onPress={onSave} loading={saving} size="lg" />}>
        <SegmentedControl
          value={draft.type}
          onChange={(t) => {
            setDraft((d) => {
              const cat = categories.find((c) => c.id === d.categoryId);
              const keep = cat && (cat.type === t || cat.type === 'both');
              return { ...d, type: t, categoryId: keep ? d.categoryId : null };
            });
          }}
          options={[
            { value: 'expense', label: 'Expense' },
            { value: 'income', label: 'Income' },
          ]}
        />
        <TextField
          label="Amount"
          value={draft.amount}
          onChangeText={(v) => set('amount', v)}
          keyboardType={currency.decimals ? 'decimal-pad' : 'number-pad'}
          prefix={currency.symbol}
          placeholder={currency.decimals ? '0.00' : '0'}
          error={errors.amount}
          autoFocus={!id}
          style={{ fontSize: 22, fontWeight: '600' }}
        />
        <TextField label="Title" value={draft.title} onChangeText={(v) => set('title', v)} placeholder={draft.type === 'expense' ? 'e.g. Groceries' : 'e.g. Salary'} error={errors.title} maxLength={60} returnKeyType="next" />
        <SelectField label="Category" value={draft.categoryId} options={options} onChange={(v) => set('categoryId', v)} error={errors.categoryId} />
        <DateField label="Date" value={draft.date} onChange={(v) => set('date', v)} error={errors.date} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip label="Today" selected={draft.date === todayKey()} onPress={() => set('date', todayKey())} />
          <Chip label="Yesterday" selected={draft.date === addDays(todayKey(), -1)} onPress={() => set('date', addDays(todayKey(), -1))} />
        </View>
        <TextField label="Notes (optional)" value={draft.notes} onChangeText={(v) => set('notes', v)} multiline maxLength={500} error={errors.notes} placeholder="Anything worth remembering" />
      </Screen>
    </>
  );
}
