<div align="center">

<img src="docs/icon.png" alt="Spendwise icon" width="120" height="120" />

# 💸 Spendwise

**Track income and expenses offline, with budgets, reports and recurring entries.**

![Expo](https://img.shields.io/badge/Expo_SDK-58-000020?logo=expo&logoColor=white) ![React Native](https://img.shields.io/badge/React_Native-0.88.1-61DAFB?logo=react&logoColor=black) ![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white) ![SQLite](https://img.shields.io/badge/SQLite-on--device-003B57?logo=sqlite&logoColor=white) ![Offline](https://img.shields.io/badge/100%25-offline-2ea44f) ![Platform](https://img.shields.io/badge/platform-Android%20%7C%20iOS-lightgrey)

</div>

---

Spendwise gives you a clear picture of where your money goes. Record income and expenses in seconds, sort them into categories and keep an eye on your monthly budget, without an account and without an internet connection. Everything you enter stays on your phone.

<table>
  <tr>
    <td align="center" width="25%"><img src="docs/screenshots/1-dashboard.png" alt="Dashboard" width="220"/><br/><sub><b>Dashboard</b></sub></td>
    <td align="center" width="25%"><img src="docs/screenshots/2-history.png" alt="History" width="220"/><br/><sub><b>History</b></sub></td>
    <td align="center" width="25%"><img src="docs/screenshots/3-reports.png" alt="Reports" width="220"/><br/><sub><b>Reports</b></sub></td>
    <td align="center" width="25%"><img src="docs/screenshots/4-categories.png" alt="Categories" width="220"/><br/><sub><b>Categories</b></sub></td>
  </tr>
</table>

## ✨ Highlights

- Dashboard with your total balance, this month's income and spending, remaining budget, a spending-by-category chart and a six-month spending trend
- Add, edit, duplicate and delete transactions with amount, title, category, date and notes
- History with search across titles, notes and categories, plus filters by type, category and period (this month, last month, last 30 days, this year, all time or a custom range), grouped by day with daily totals
- Recurring transactions for rent, salary and bills: weekly, monthly or yearly, added automatically when they fall due
- Eight ready-made categories plus your own, each with its own icon and color
- Monthly reports: income, expenses, net, average daily spending, daily, weekly and 12-month charts, a comparison with last month and your top spending categories
- A monthly budget with a progress bar on the dashboard
- 20 currencies with the correct number of decimals, including EGP, SAR, AED, KWD, QAR and JOD

## 🔒 Privacy first

- **No account, no sign-up.** Open the app and start.
- **No internet required.** Everything is stored and computed on the device.
- **No ads, no trackers, no analytics.**
- Privacy policy: <https://mostafa-sultan7.github.io/apps-privacy/com.mostafasultan.spendwise/>

## Features

- **Onboarding** with currency selection.
- **Dashboard:** total balance, this month's income and spending, remaining monthly budget with progress, expense breakdown donut by category, six-month spending chart and recent transactions.
- **Transactions:** add, edit, duplicate and delete income or expenses with amount, title, category, date and notes. Inline validation.
- **History:** full-text search (title, notes, category), filters by type, category and period (this month, last month, last 30 days, this year, all time, custom range), grouped by day with daily net totals.
- **Recurring transactions:** weekly, monthly or yearly rules (rent, salary…). Due occurrences are generated locally the next time the app opens or returns to the foreground; month-end dates are anchored (Jan 31 → Feb 29 → Mar 31). Paused rules skip missed occurrences when resumed.
- **Categories:** eight defaults (Food, Transport, Shopping, Bills, Health, Entertainment, Salary, Other) plus custom categories with icon, color and type. Deleting a category moves its transactions to "Other".
- **Reports:** per-month summary (income, expenses, net, average daily spending over elapsed days), daily, weekly and 12-month charts, comparison with the previous month and top spending categories with month-over-month change.
- **Settings:** currency (20 currencies, correct minor units, e.g. JPY 0 and KWD 3 decimals), monthly budget, light/dark/system theme, CSV and JSON export, sample data, delete all data.

## Data model (SQLite)

| Table | Columns |
| --- | --- |
| `transactions` | id, title, amount (integer minor units, > 0), type (`income`/`expense`), category_id, date (`YYYY-MM-DD`), notes, created_at, recurring_id |
| `categories` | id, name, icon, color, type (`income`/`expense`/`both`), is_default, created_at |
| `recurring_rules` | id, title, amount, type, category_id, frequency, start_date, next_date, anchor_day, notes, is_active, created_at |

AsyncStorage keeps: currency, monthly budget, theme and onboarding flag.

**Currency changes** do not convert values (no exchange rates). Amounts keep their face value; if the new currency has a different number of decimal places, stored amounts are rescaled after confirmation.

## Tests

`src/features/__tests__/expense.test.ts` covers summaries, category ranking, daily/weekly series, average daily spending, month comparison, budget remaining, recurrence (month-end and leap-year anchors, backfill, runaway cap) and form validation. `src/lib/__tests__` covers money parsing and formatting, exact splitting, dates and CSV escaping.

## Getting started

Requirements: Node.js 20+ and npm. For a phone, install **Expo Go** or build a development client (see below).

```bash
npm install
npm start            # starts the Expo dev server; press a (Android) or i (iOS)
```

Useful scripts:

| Command | What it does |
| --- | --- |
| `npm start` | Start the Metro dev server |
| `npm run android` / `npm run ios` | Start and open on a device or emulator |
| `npm run typecheck` | `tsc --noEmit` with strict mode |
| `npm test` | Run the Jest unit tests |

### Production builds

The project uses Continuous Native Generation (no committed `ios/` or `android/` folders).

```bash
npx eas-cli@latest build --platform android --profile production
npx eas-cli@latest build --platform ios --profile production
# or build locally (requires Android Studio / Xcode):
npx expo run:android --variant release
npx expo run:ios --configuration Release
```

Run `npx eas-cli@latest build:configure` once to create `eas.json`. The bundle identifiers in `app.json` (`com.offline.*`) are placeholders, so change them to your own before publishing.

## Offline guarantee

- No backend, no accounts, no analytics, no network requests anywhere in the code.
- All data lives on the device (SQLite and/or AsyncStorage). Static content ships as JSON in `src/data/`.
- Exports go through the operating system's share sheet; the app itself never uploads anything.
- The test for this: put the device in airplane mode and use the app normally.

## Architecture

```
src/
  app/            Expo Router screens (file-based routes). Only UI + wiring.
  components/
    ui/           Design-system kit: Text, Card, Button, fields, pickers, charts, onboarding…
    AppProviders  Safe area, theme, navigation theme, status bar
  hooks/          React hooks (data loading on focus, persisted preferences, settings)
  services/       Side-effects: notifications, sharing/export, domain services
  db/             SQLite schema, versioned migrations (PRAGMA user_version) and repositories
  features/       Pure business logic (no React, no I/O) + unit tests
  lib/            Pure utilities: money (integer minor units), dates (timezone-safe day keys), CSV, ids, validation
  types/          Domain models
  constants/      App identity, icon sets and other constants
  data/           Static JSON content
  theme/          Design tokens (colors for light/dark, spacing, radius, typography) and ThemeProvider
```

Principles:

- **Business logic is pure and tested.** Screens call repositories/services; calculations live in `src/features` and `src/lib`.
- **Money is stored as integers** in minor units (cents) and formatted only for display.
- **Dates are local calendar days** (`YYYY-MM-DD`). Day arithmetic happens in UTC on those keys, so daylight-saving changes and time zones never shift a day.
- **Light and dark mode** follow the system by default and can be overridden in Settings.
- **Accessibility:** every interactive element has a role and label; touch targets are at least 44pt; charts carry text descriptions.

## Shared dependencies

| Package | Why |
| --- | --- |
| `expo`, `react`, `react-native` | Runtime |
| `expo-router`, `react-native-screens`, `react-native-safe-area-context`, `react-native-gesture-handler` | Navigation |
| `expo-sqlite` | Structured local database |
| `@react-native-async-storage/async-storage` | Small preferences (theme, currency, onboarding flag) |
| `expo-notifications` | Local (on-device) scheduled notifications. No push service is used |
| `expo-file-system`, `expo-sharing` | Writing export files and opening the share sheet |
| `react-native-svg` | Charts and rings |
| `@expo/vector-icons` | Icons |
| `expo-haptics` | Subtle tap feedback |
| `expo-clipboard` | Copy to clipboard |
| `expo-status-bar`, `expo-constants`, `expo-linking`, `expo-font`, `expo-splash-screen` | Standard Expo app plumbing |
| `jest`, `babel-jest`, `@types/jest` (dev) | Unit tests |

Some apps use fewer of these; unused packages are harmless but can be removed with `npm uninstall`.

## Native permissions

| Permission | When it is requested |
| --- | --- |
| Notifications | Only when you first turn on a reminder. If denied, the app keeps working and says reminders are off. |

## Verification performed

- `npm run typecheck`: passes with `strict` and `noUncheckedIndexedAccess`
- `npm test`: all suites pass
- `npx expo export --platform android`: bundles successfully with networking disabled (`EXPO_OFFLINE=1`)
- Screens were rendered and exercised in a headless browser (light and dark) to check for runtime errors.

---

<div align="center">

**Spendwise** v1.0.0 · `com.mostafasultan.spendwise` · Built with Expo + React Native + TypeScript

Made by [Mostafa Sultan](https://github.com/mostafa-sultan7)

</div>
