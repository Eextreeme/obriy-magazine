import { useState } from 'react';
import type { Report } from '../../api/types';
import { formatDate } from '../../format';
import { formatValue } from './ManagementPages';

interface Point {
  label: string;
  value: number;
}

/** Діаграма звіту: стовпці за днями або горизонтальні смуги для категорій. Точні числа є в таблиці нижче. */
export function ReportChart({ report }: { report: Report }) {
  const { label, value } = report.chart;
  const column = report.columns.find((item) => item.key === value)!;

  // Кілька рядків з однаковим підписом (тариф у різні місяці) зводяться в один стовпчик.
  const totals = new Map<string, number>();
  for (const row of report.rows) {
    const key = String(row[label]);
    totals.set(key, (totals.get(key) ?? 0) + Number(row[value]));
  }
  const points = [...totals].map<Point>(([name, total]) => ({ label: name, value: total }));
  const max = Math.max(...points.map((point) => point.value), 1);
  const format = (number: number) => formatValue(number, column.kind);

  return (
    <figure className="chart">
      <figcaption>{`${column.title} за період`}</figcaption>
      {label === 'day' ? (
        <DayColumns points={points} max={max} format={format} />
      ) : (
        <ul className="bars">
          {points
            .sort((a, b) => b.value - a.value)
            .map((point) => (
              <li key={point.label} title={`${point.label}: ${format(point.value)}`}>
                <span className="bars__label">{point.label}</span>
                <span className="bars__track">
                  <span style={{ width: `${(point.value / max) * 100}%` }} />
                </span>
                <span className="bars__value">{format(point.value)}</span>
              </li>
            ))}
        </ul>
      )}
    </figure>
  );
}

function DayColumns({
  points,
  max,
  format,
}: {
  points: Point[];
  max: number;
  format: (value: number) => string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const current = active === null ? null : points[active]!;
  return (
    <div className="columns" onMouseLeave={() => setActive(null)}>
      <p className="columns__tooltip" aria-live="polite">
        {current
          ? `${formatDate(current.label)}: ${format(current.value)}`
          : `Найбільше за день: ${format(max)}`}
      </p>
      <div className="columns__plot">
        {points.map((point, index) => (
          <button
            key={point.label}
            type="button"
            className={index === active ? 'is-active' : undefined}
            aria-label={`${formatDate(point.label)}: ${format(point.value)}`}
            onMouseEnter={() => setActive(index)}
            onFocus={() => setActive(index)}
          >
            <span style={{ height: `${(point.value / max) * 100}%` }} />
          </button>
        ))}
      </div>
      <p className="columns__axis">
        <span>{formatDate(points[0]!.label)}</span>
        <span>{formatDate(points.at(-1)!.label)}</span>
      </p>
    </div>
  );
}
