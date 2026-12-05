import Database from 'better-sqlite3';
import type { SqlDatabase, SqlRunResult } from './types';
import { migrateDatabase } from './migrate';

/** In-memory SQLite for Node/Jest functional tests */
export class MemorySqlDatabase implements SqlDatabase {
  private db: Database.Database;

  constructor() {
    this.db = new Database(':memory:');
    this.db.pragma('foreign_keys = ON');
  }

  async exec(sql: string): Promise<void> {
    this.db.exec(sql);
  }

  async run(sql: string, params: unknown[] = []): Promise<SqlRunResult> {
    const info = this.db.prepare(sql).run(...params);
    return {
      changes: info.changes,
      lastInsertRowId: Number(info.lastInsertRowid),
    };
  }

  async get<T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = []
  ): Promise<T | null> {
    const row = this.db.prepare(sql).get(...params) as T | undefined;
    return row ?? null;
  }

  async all<T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = []
  ): Promise<T[]> {
    return this.db.prepare(sql).all(...params) as T[];
  }

  async withTransaction<T>(fn: () => Promise<T>): Promise<T> {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = await fn();
      this.db.exec('COMMIT');
      return result;
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
  }

  close(): void {
    this.db.close();
  }
}

export async function createTestDatabase(): Promise<MemorySqlDatabase> {
  const db = new MemorySqlDatabase();
  await migrateDatabase(db);
  return db;
}
