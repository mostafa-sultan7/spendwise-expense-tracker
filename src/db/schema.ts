import type { SQLiteDatabase } from 'expo-sqlite';

import defaultCategories from '@/data/defaultCategories.json';
import { nowISO } from '@/lib/id';

import { runMigrations } from './migrate';

const migrations = [
  async (db: SQLiteDatabase) => {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS categories (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        icon TEXT NOT NULL,
        color TEXT NOT NULL,
        type TEXT NOT NULL CHECK (type IN ('income','expense','both')),
        is_default INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS recurring_rules (
        id TEXT PRIMARY KEY NOT NULL,
        title TEXT NOT NULL,
        amount INTEGER NOT NULL CHECK (amount > 0),
        type TEXT NOT NULL CHECK (type IN ('income','expense')),
        category_id TEXT NOT NULL REFERENCES categories(id),
        frequency TEXT NOT NULL CHECK (frequency IN ('weekly','monthly','yearly')),
        start_date TEXT NOT NULL,
        next_date TEXT NOT NULL,
        anchor_day INTEGER NOT NULL,
        notes TEXT NOT NULL DEFAULT '',
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS transactions (
        id TEXT PRIMARY KEY NOT NULL,
        title TEXT NOT NULL,
        amount INTEGER NOT NULL CHECK (amount > 0),
        type TEXT NOT NULL CHECK (type IN ('income','expense')),
        category_id TEXT NOT NULL REFERENCES categories(id),
        date TEXT NOT NULL,
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        recurring_id TEXT REFERENCES recurring_rules(id) ON DELETE SET NULL
      );
      CREATE INDEX IF NOT EXISTS idx_tx_date ON transactions(date);
      CREATE INDEX IF NOT EXISTS idx_tx_category ON transactions(category_id);
      CREATE INDEX IF NOT EXISTS idx_tx_type_date ON transactions(type, date);
    `);
    const now = nowISO();
    for (const c of defaultCategories) {
      await db.runAsync(
        'INSERT OR IGNORE INTO categories (id, name, icon, color, type, is_default, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)',
        c.id, c.name, c.icon, c.color, c.type, now,
      );
    }
  },
];

export async function initDatabase(db: SQLiteDatabase): Promise<void> {
  await runMigrations(db, migrations);
}

export const FALLBACK_CATEGORY_ID = 'cat_other';
