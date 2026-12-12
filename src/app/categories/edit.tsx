import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  ColorPicker,
  IconCircle,
  IconPicker,
  LoadingView,
  Screen,
  SegmentedControl,
  TextField,
  type IconName,
} from '@/components/ui';
import { CATEGORY_ICONS } from '@/constants/icons';
import { countTransactionsInCategory, deleteCategory, getCategory, saveCategory } from '@/db/repositories';
import { FALLBACK_CATEGORY_ID } from '@/db/schema';
import { confirmDestructive, notify } from '@/lib/confirm';
import { requiredText } from '@/lib/validation';
import type { CategoryType } from '@/types/models';

export default function EditCategory() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [loaded, setLoaded] = useState(!id);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<IconName>('pricetag');
  const [color, setColor] = useState('#3B82F6');
  const [type, setType] = useState<CategoryType>('expense');
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    getCategory(db, id).then((c) => {
      if (c) {
        setName(c.name);
        setIcon(c.icon as IconName);
        setColor(c.color);
        setType(c.type);
      }
      setLoaded(true);
    });
  }, [db, id]);

  const onSave = async () => {
    const err = requiredText(name, 'Name', 30);
    if (err) return setError(err);
    setSaving(true);
    try {
      await saveCategory(db, { id, name, icon, color, type });
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async () => {
    if (!id) return;
    const n = await countTransactionsInCategory(db, id);
    const ok = await confirmDestructive(
      'Delete category?',
      n ? `${n} transaction${n === 1 ? '' : 's'} will be moved to “Other”.` : 'This category has no transactions.',
    );
    if (!ok) return;
    try {
      await deleteCategory(db, id);
      router.back();
    } catch (e) {
      notify('Cannot delete', e instanceof Error ? e.message : String(e));
    }
  };

  if (!loaded) return <LoadingView />;

  return (
    <>
      <Stack.Screen options={{ title: id ? 'Edit category' : 'New category' }} />
      <Screen bottomInset footer={<Button title="Save" size="lg" onPress={onSave} loading={saving} />}>
        <Card>
          <View style={{ alignItems: 'center', gap: 8 }}>
            <IconCircle icon={icon} color={color} size={64} />
            <AppText variant="subheading">{name.trim() || 'Category name'}</AppText>
          </View>
        </Card>
        <TextField
          label="Name"
          value={name}
          onChangeText={(v) => {
            setName(v);
            setError(undefined);
          }}
          error={error}
          maxLength={30}
          placeholder="e.g. Groceries"
        />
        <SegmentedControl
          label="Used for"
          value={type}
          onChange={setType}
          options={[
            { value: 'expense', label: 'Expenses' },
            { value: 'income', label: 'Income' },
            { value: 'both', label: 'Both' },
          ]}
        />
        <ColorPicker value={color} onChange={setColor} />
        <IconPicker value={icon} onChange={setIcon} icons={CATEGORY_ICONS} color={color} />
        {id && id !== FALLBACK_CATEGORY_ID ? <Button title="Delete category" variant="danger" icon="trash-outline" onPress={onDelete} /> : null}
      </Screen>
    </>
  );
}
