import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import SqliteDatabase from 'better-sqlite3';

export type Connection = SqliteDatabase.Database;

/**
 * Патерн SINGLETON (Одинак).
 *
 * SQLite дозволяє лише одного записувача, тому весь процес користується одним з'єднанням.
 * getInstance() викликає тільки composition-root, а репозиторії отримують готове з'єднання
 * через конструктор. Так глобальний стан не просочується в бізнес-логіку й тести лишаються простими.
 */
export class Database {
  private static instance: Database | null = null;

  readonly connection: Connection;

  private constructor(path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.connection = new SqliteDatabase(path);
    this.connection.pragma('journal_mode = WAL');
    this.connection.pragma('foreign_keys = ON');
    this.connection.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  }

  static getInstance(path: string): Database {
    Database.instance ??= new Database(path);
    return Database.instance;
  }

  /** Закриває з'єднання; наступний getInstance() відкриє нове. */
  static close(): void {
    Database.instance?.connection.close();
    Database.instance = null;
  }

  get isEmpty(): boolean {
    const row = this.connection.prepare('SELECT COUNT(*) AS total FROM users').get() as { total: number };
    return row.total === 0;
  }
}
