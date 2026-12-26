import type { CrudRepository, New } from '../../application/ports.js';
import { NotFoundError } from '../../domain/shared/errors.js';
import type { Connection } from './Database.js';

type Row = Record<string, unknown>;

const BOOLEAN_COLUMN = /^(is|notify)_/;

/** reading_minutes → readingMinutes; 0/1 у колонках is_* та notify_* → boolean. */
export function fromRow<T>(row: unknown): T {
  const record: Row = {};
  for (const [column, value] of Object.entries(row as Row)) {
    const key = column.replace(/_([a-z])/g, (_match, letter: string) => letter.toUpperCase());
    record[key] = BOOLEAN_COLUMN.test(column) ? Boolean(value) : value;
  }
  return record as T;
}

/** Зворотне перетворення: поля об'єкта → колонки таблиці. */
export function toRow(record: object): Row {
  const row: Row = {};
  for (const [key, value] of Object.entries(record)) {
    if (value === undefined) continue;
    const column = key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
    row[column] = typeof value === 'boolean' ? Number(value) : value;
  }
  return row;
}

/** Базовий репозиторій: типові операції з однією таблицею. */
export class TableRepository<T extends { id: number }> implements CrudRepository<T> {
  constructor(
    protected readonly db: Connection,
    private readonly table: string,
    private readonly orderBy = 'id',
  ) {}

  findAll(): T[] {
    return this.db
      .prepare(`SELECT * FROM ${this.table} ORDER BY ${this.orderBy}`)
      .all()
      .map((row) => fromRow<T>(row));
  }

  findById(id: number): T | null {
    const row = this.db.prepare(`SELECT * FROM ${this.table} WHERE id = ?`).get(id);
    return row ? fromRow<T>(row) : null;
  }

  insert(record: New<T>): T {
    const row = toRow(record);
    const columns = Object.keys(row);
    const result = this.db
      .prepare(
        `INSERT INTO ${this.table} (${columns.join(', ')}) VALUES (${columns.map((name) => `@${name}`).join(', ')})`,
      )
      .run(row);
    return this.findById(Number(result.lastInsertRowid))!;
  }

  update(id: number, changes: Partial<New<T>>): T {
    const row = toRow(changes);
    const columns = Object.keys(row);
    if (columns.length > 0) {
      this.db
        .prepare(
          `UPDATE ${this.table} SET ${columns.map((name) => `${name} = @${name}`).join(', ')} WHERE id = @id`,
        )
        .run({ ...row, id });
    }
    const updated = this.findById(id);
    if (!updated) throw new NotFoundError();
    return updated;
  }

  delete(id: number): void {
    const { changes } = this.db.prepare(`DELETE FROM ${this.table} WHERE id = ?`).run(id);
    if (changes === 0) throw new NotFoundError();
  }
}
