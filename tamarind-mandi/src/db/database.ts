import * as SQLite from 'expo-sqlite';
import { DB_NAME } from './migrations';
import type { SqlDatabase, SqlRunResult } from './types';
import { migrateDatabase } from './migrate';
import { seedDemoPartiesIfEmpty } from './demoSeed';

let dbPromise: Promise<SqlDatabase> | null = null;

class ExpoSqlDatabase implements SqlDatabase {
  constructor(private db: SQLite.SQLiteDatabase) {}

  async exec(sql: string): Promise<void> {
    await this.db.execAsync(sql);
  }

  async run(sql: string, params: unknown[] = []): Promise<SqlRunResult> {
    const result = await this.db.runAsync(sql, params as SQLite.SQLiteBindValue[]);
    return {
      changes: result.changes,
      lastInsertRowId: result.lastInsertRowId,
    };
  }

  async get<T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = []
  ): Promise<T | null> {
    const row = await this.db.getFirstAsync<T>(
      sql,
      params as SQLite.SQLiteBindValue[]
    );
    return row ?? null;
  }

  async all<T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = []
  ): Promise<T[]> {
    return this.db.getAllAsync<T>(sql, params as SQLite.SQLiteBindValue[]);
  }

  async withTransaction<T>(fn: () => Promise<T>): Promise<T> {
    await this.db.execAsync('BEGIN IMMEDIATE');
    try {
      const result = await fn();
      await this.db.execAsync('COMMIT');
      return result;
    } catch (e) {
      await this.db.execAsync('ROLLBACK');
      throw e;
    }
  }
}

export async function getDatabase(): Promise<SqlDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const native = await SQLite.openDatabaseAsync(DB_NAME);
      const db = new ExpoSqlDatabase(native);
      await migrateDatabase(db);
      await seedDemoPartiesIfEmpty(db);
      return db;
    })();
  }
  return dbPromise;
}

export function resetDatabaseSingleton(): void {
  dbPromise = null;
}

export { ExpoSqlDatabase, migrateDatabase };
