import { Stack } from 'expo-router';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import React, { useEffect } from 'react';
import { AppState, View } from 'react-native';

import { AppProviders, useStackOptions } from '@/components/AppProviders';
import { AppText, Button, LoadingView } from '@/components/ui';
import { APP_CONFIG } from '@/constants/app';
import { initDatabase } from '@/db/schema';
import { useOnboardingDone } from '@/hooks/useSettings';
import { generateDueRecurring } from '@/services/recurring';

function RecurringRunner() {
  const db = useSQLiteContext();
  useEffect(() => {
    void generateDueRecurring(db).catch(() => undefined);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void generateDueRecurring(db).catch(() => undefined);
    });
    return () => sub.remove();
  }, [db]);
  return null;
}

function RootStack() {
  const options = useStackOptions();
  const [done, , ready] = useOnboardingDone();
  if (!ready) return <LoadingView />;
  return (
    <>
      <RecurringRunner />
      <Stack screenOptions={options}>
        <Stack.Protected guard={!done}>
          <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={done}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="transaction/edit" options={{ presentation: 'modal', title: 'Transaction' }} />
          <Stack.Screen name="transaction/[id]" options={{ title: 'Details' }} />
          <Stack.Screen name="categories/index" options={{ title: 'Categories' }} />
          <Stack.Screen name="categories/edit" options={{ presentation: 'modal', title: 'Category' }} />
          <Stack.Screen name="recurring/index" options={{ title: 'Recurring' }} />
          <Stack.Screen name="recurring/edit" options={{ presentation: 'modal', title: 'Recurring transaction' }} />
        </Stack.Protected>
      </Stack>
    </>
  );
}

function DatabaseError({ error }: { error: Error }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 }}>
      <AppText variant="heading">Could not open your data</AppText>
      <AppText tone="muted" align="center">
        {error.message}
      </AppText>
    </View>
  );
}

export default function RootLayout() {
  const [dbError, setDbError] = React.useState<Error | null>(null);
  const [attempt, setAttempt] = React.useState(0);
  return (
    <AppProviders>
      {dbError ? (
        <View style={{ flex: 1 }}>
          <DatabaseError error={dbError} />
          <Button
            title="Try again"
            onPress={() => {
              setDbError(null);
              setAttempt((a) => a + 1);
            }}
            style={{ margin: 24 }}
          />
        </View>
      ) : (
        <SQLiteProvider key={attempt} databaseName={APP_CONFIG.databaseName} onInit={initDatabase} onError={setDbError}>
          <RootStack />
        </SQLiteProvider>
      )}
    </AppProviders>
  );
}
