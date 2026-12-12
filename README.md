# Spendwise

A simple expense tracker for Android and iOS. I wanted something where I could log a purchase in a couple of seconds and see where the month's money went, without signing up for anything or syncing to a server. Everything is stored in a local SQLite database on the phone.

<p align="center">
  <img src="docs/screenshots/1-dashboard.png" width="200" alt="Dashboard" />
  <img src="docs/screenshots/2-history.png" width="200" alt="History" />
  <img src="docs/screenshots/3-reports.png" width="200" alt="Reports" />
  <img src="docs/screenshots/4-categories.png" width="200" alt="Categories" />
</p>

## Features

- Dashboard with balance, this month's income and spending, budget left and a 6 month trend
- Add, edit, duplicate and delete transactions (amount, category, date, notes)
- History with search and filters by type, category and date range
- Recurring transactions (weekly, monthly, yearly) that get added automatically when due
- Monthly reports: daily/weekly charts, comparison with last month, top categories
- Custom categories with their own icon and color
- 20 currencies, including EGP, SAR, AED and KWD
- Export to CSV or JSON through the share sheet

It works fully offline. No account, no ads, no analytics, and nothing gets uploaded anywhere.

## Running it

You need Node 20+.

```bash
npm install
npx expo start
```

Then press `a` to open it on an Android emulator, or scan the QR code with Expo Go.

To run the tests:

```bash
npm test
npm run typecheck
```

For a release build: `npx expo prebuild` and then `npx expo run:android --variant release`, or use EAS Build.

## Built with

Expo + React Native, TypeScript, Expo Router, SQLite (expo-sqlite).

```
src/
  app/         screens (Expo Router)
  components/  UI components
  db/          SQLite schema and queries
  features/    business logic + tests
  lib/         helpers (money, dates, ...)
  data/        static JSON content
```

## A few notes

- Money is stored as integers in minor units (piasters, cents, fils) so there are no floating point rounding issues.
- Recurring items are generated on app start for any due dates that passed while the app was closed.

## Privacy

Privacy policy: https://mostafa-sultan7.github.io/apps-privacy/com.mostafasultan.spendwise/
