import { DomainError } from '../../domain/shared/errors.js';

export interface Period {
  /** Початок і кінець включно, формат РРРР-ММ-ДД. */
  from: string;
  to: string;
}

export interface ReportColumn<Row> {
  key: keyof Row & string;
  title: string;
  kind: 'text' | 'date' | 'month' | 'number' | 'money' | 'percent';
}

export interface Report<Row = Record<string, string | number>> {
  code: string;
  title: string;
  period: Period;
  columns: ReportColumn<Row>[];
  rows: Row[];
  summary: { label: string; value: number; kind: 'number' | 'money' | 'percent' }[];
  /** Колонка, за якою інтерфейс будує діаграму. */
  chart: { label: keyof Row & string; value: keyof Row & string };
}

/** Те, що контролер знає про будь-який звіт, незалежно від типу його рядків. */
export interface ReportGenerator {
  readonly code: string;
  readonly title: string;
  generate(period: Period): object;
  toCsv(period: Period): string;
}

/**
 * Патерн TEMPLATE METHOD (Шаблонний метод).
 *
 * generate() і toCsv() задають незмінний порядок: перевірити період → зібрати рядки → підсумувати →
 * оформити. Конкретні звіти визначають лише те, чим вони відрізняються.
 */
export abstract class ReportTemplate<Row extends object> implements ReportGenerator {
  abstract readonly code: string;
  abstract readonly title: string;
  protected abstract readonly columns: ReportColumn<Row>[];
  protected abstract readonly chart: Report<Row>['chart'];

  /** Шаблонний метод. */
  generate(period: Period): Report<Row> {
    this.validate(period);
    const rows = this.collect(this.toBounds(period));
    return {
      code: this.code,
      title: this.title,
      period,
      columns: this.columns,
      rows,
      summary: this.summarize(rows),
      chart: this.chart,
    };
  }

  toCsv(period: Period): string {
    const report = this.generate(period);
    const header = report.columns.map((column) => column.title);
    const lines = report.rows.map((row) =>
      report.columns.map((column) => this.formatCell(row[column.key], column.kind)),
    );
    // Крапка з комою та BOM потрібні, щоб Excel з українською локаллю одразу розклав дані по колонках.
    return '\uFEFF' + [header, ...lines].map((cells) => cells.map(escapeCsv).join(';')).join('\r\n');
  }

  /** Крок, який реалізує кожен звіт. */
  protected abstract collect(bounds: Period): Row[];

  /** Крок, який реалізує кожен звіт. */
  protected abstract summarize(rows: Row[]): Report<Row>['summary'];

  /** Необов'язковий крок (hook): звіт може змінити формат клітинки. */
  protected formatCell(value: unknown, kind: ReportColumn<Row>['kind']): string {
    if (kind === 'money') return (Number(value) / 100).toFixed(2).replace('.', ',');
    return kind === 'number' || kind === 'percent' ? String(value).replace('.', ',') : String(value);
  }

  private validate(period: Period): void {
    if (period.from > period.to) throw new DomainError('Початок періоду пізніший за його кінець');
  }

  /** Кінець періоду включно: до останньої мілісекунди дня. */
  private toBounds(period: Period): Period {
    return { from: `${period.from}T00:00:00.000Z`, to: `${period.to}T23:59:59.999Z` };
  }
}

function escapeCsv(cell: string): string {
  return /[";\r\n]/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell;
}

export function sumOf<Row>(rows: Row[], pick: (row: Row) => number): number {
  return rows.reduce((sum, row) => sum + pick(row), 0);
}
