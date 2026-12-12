/** Per-app identity. Every storage key and the database name derive from this. */
export const APP_CONFIG = {
  name: 'Spendwise',
  storagePrefix: 'expense-tracker',
  databaseName: 'expense-tracker.db',
  accent: {
    light: '#0F766E',
    lightSoft: '#CCFBF1',
    dark: '#5EEAD4',
    darkSoft: '#0F2E2B',
  },
} as const;
