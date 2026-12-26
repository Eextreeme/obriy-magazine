import { useState, type FormEvent, type ReactNode } from 'react';
import { api } from '../../api/client';
import { useAction, useApi, useCategories } from '../../api/hooks';
import type { Category, Offer, Plan } from '../../api/types';
import { Failure, Field, Loading, Modal, Toggle } from '../../components/ui';
import { formatFullDate, formatMoney, plural, toDateInput } from '../../format';
import { MediaPicker } from './MediaPicker';

/** Універсальна сторінка довідника: таблиця, форма створення та редагування. */

type Value = string | number | boolean | null;
type Row = Record<string, Value> & { id: number };

interface FieldSpec {
  key: string;
  label: string;
  kind: 'text' | 'textarea' | 'number' | 'money' | 'color' | 'date' | 'toggle' | 'image' | 'select';
  initial?: Value;
  hint?: string;
  /** Для select: порожнє значення та його підпис. */
  emptyLabel?: string;
  options?: { value: number; label: string }[];
}

interface DictionaryProps {
  title: string;
  path: string;
  addLabel: string;
  fields: FieldSpec[];
  columns: { title: string; render: (row: Row) => ReactNode }[];
  /** Публічні запити, які треба оновити після змін. */
  refresh: string[][];
  extraAction?: (row: Row) => ReactNode;
}

function Dictionary({ title, path, addLabel, fields, columns, refresh, extraAction }: DictionaryProps) {
  const { data: rows, isPending, isError, error } = useApi<Row[]>(path);
  const [editing, setEditing] = useState<Row | 'new' | null>(null);
  const keys = [path.split('/').filter(Boolean), ...refresh];
  const remove = useAction((id: number) => api.delete(`${path}/${id}`), {
    refresh: keys,
    success: 'Запис видалено',
  });

  if (isPending) return <Loading />;
  if (isError) return <Failure error={error} />;
  return (
    <>
      <div className="toolbar">
        <h1>{title}</h1>
        <button type="button" className="button" onClick={() => setEditing('new')}>
          {addLabel}
        </button>
      </div>
      <table className="table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.title}>{column.title}</th>
            ))}
            <th>Дії</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              {columns.map((column) => (
                <td key={column.title}>{column.render(row)}</td>
              ))}
              <td className="table__actions">
                {extraAction?.(row)}
                <button type="button" className="link-button" onClick={() => setEditing(row)}>
                  Змінити
                </button>
                <button
                  type="button"
                  className="link-button"
                  onClick={() => window.confirm('Видалити запис?') && remove.mutate(row.id)}
                >
                  Видалити
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {editing && (
        <RecordForm
          title={editing === 'new' ? addLabel : 'Зміна запису'}
          fields={fields}
          row={editing === 'new' ? null : editing}
          path={path}
          refresh={keys}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

const DEFAULTS: Record<FieldSpec['kind'], Value> = {
  text: '', textarea: '', number: 0, money: 0, color: '#12284c', date: '', toggle: true, image: '', select: null,
}; // prettier-ignore

function RecordForm({
  title,
  fields,
  row,
  path,
  refresh,
  onClose,
}: {
  title: string;
  fields: FieldSpec[];
  row: Row | null;
  path: string;
  refresh: string[][];
  onClose: () => void;
}) {
  const [form, setForm] = useState<Record<string, Value>>(() =>
    Object.fromEntries(
      fields.map((field) => [field.key, row ? row[field.key]! : (field.initial ?? DEFAULTS[field.kind])]),
    ),
  );
  const save = useAction(() => (row ? api.put(`${path}/${row.id}`, form) : api.post(path, form)), {
    refresh,
    success: 'Збережено',
    onSuccess: onClose,
  });
  const set = (key: string, value: Value) => setForm((current) => ({ ...current, [key]: value }));

  return (
    <Modal title={title} onClose={onClose}>
      <form
        className="record-form"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          save.mutate();
        }}
      >
        {fields.map((field) => (
          <FieldInput
            key={field.key}
            field={field}
            value={form[field.key] ?? null}
            onChange={(value) => set(field.key, value)}
          />
        ))}
        <button className="button" disabled={save.isPending}>
          Зберегти
        </button>
      </form>
    </Modal>
  );
}

function FieldInput({
  field,
  value,
  onChange,
}: {
  field: FieldSpec;
  value: Value;
  onChange: (value: Value) => void;
}) {
  const { label, hint, kind } = field;
  if (kind === 'toggle') return <Toggle label={label} checked={Boolean(value)} onChange={onChange} />;
  if (kind === 'image') {
    return (
      <div className="field">
        <span className="field__label">{label}</span>
        <MediaPicker value={String(value ?? '')} onChange={onChange} />
      </div>
    );
  }
  return (
    <Field label={label} hint={hint}>
      {kind === 'textarea' && (
        <textarea rows={3} value={String(value ?? '')} onChange={(event) => onChange(event.target.value)} />
      )}
      {kind === 'text' && (
        <input required value={String(value ?? '')} onChange={(event) => onChange(event.target.value)} />
      )}
      {kind === 'color' && (
        <input type="color" value={String(value)} onChange={(event) => onChange(event.target.value)} />
      )}
      {kind === 'number' && (
        <input
          type="number"
          min={0}
          required
          value={Number(value)}
          onChange={(event) => onChange(Number(event.target.value))}
        />
      )}
      {kind === 'money' && (
        <input
          type="number"
          min={1}
          step="0.01"
          required
          value={Number(value) / 100}
          onChange={(event) => onChange(Math.round(Number(event.target.value) * 100))}
        />
      )}
      {kind === 'date' && (
        <input
          type="date"
          required
          value={value ? toDateInput(new Date(String(value))) : ''}
          onChange={(event) =>
            onChange(event.target.value && new Date(`${event.target.value}T12:00:00`).toISOString())
          }
        />
      )}
      {kind === 'select' && (
        <select
          required={!field.emptyLabel}
          value={value === null ? '' : Number(value)}
          onChange={(event) => onChange(event.target.value ? Number(event.target.value) : null)}
        >
          <option value="">{field.emptyLabel ?? 'Оберіть…'}</option>
          {field.options?.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

// ───────────── Конкретні довідники ─────────────

export function CategoriesAdmin() {
  return (
    <Dictionary
      title="Рубрики"
      path="/admin/categories"
      addLabel="Нова рубрика"
      refresh={[['categories'], ['articles']]}
      fields={[
        { key: 'name', label: 'Назва', kind: 'text' },
        { key: 'slug', label: 'Адреса', kind: 'text', hint: 'Латинські літери, цифри та дефіс' },
        { key: 'description', label: 'Опис', kind: 'textarea' },
        { key: 'skyColor', label: 'Колір неба', kind: 'color', initial: '#bfe3f2' },
        { key: 'landColor', label: 'Колір землі', kind: 'color' },
        { key: 'position', label: 'Порядок у меню', kind: 'number' },
      ]}
      columns={[
        {
          title: 'Рубрика',
          render: (row) => (
            <span
              className="tag"
              style={{ '--sky': row.skyColor, '--land': row.landColor } as React.CSSProperties}
            >
              <span className="tag__flag" /> {row.name}
            </span>
          ),
        },
        { title: 'Адреса', render: (row) => `/rubric/${row.slug}` },
        { title: 'Опис', render: (row) => row.description },
      ]}
    />
  );
}

export function PlansAdmin() {
  return (
    <Dictionary
      title="Тарифи"
      path="/admin/plans"
      addLabel="Новий тариф"
      refresh={[['plans']]}
      fields={[
        { key: 'name', label: 'Назва', kind: 'text' },
        { key: 'code', label: 'Код', kind: 'text', hint: 'Латинські літери, цифри та дефіс' },
        { key: 'description', label: 'Опис', kind: 'textarea' },
        { key: 'price', label: 'Ціна, грн', kind: 'money', initial: 9900 },
        { key: 'periodDays', label: 'Тривалість, днів', kind: 'number', initial: 30 },
        { key: 'isActive', label: 'Доступний для оформлення', kind: 'toggle' },
      ]}
      columns={[
        { title: 'Назва', render: (row) => row.name },
        { title: 'Ціна', render: (row) => formatMoney((row as unknown as Plan).price) },
        {
          title: 'Період',
          render: (row) => plural((row as unknown as Plan).periodDays, ['день', 'дні', 'днів']),
        },
        { title: 'Стан', render: (row) => (row.isActive ? 'Доступний' : 'Прихований') },
      ]}
    />
  );
}

const PARTNERS_KEY = ['admin', 'partners'];

export function PartnersAdmin() {
  return (
    <Dictionary
      title="Партнери"
      path="/admin/partners"
      addLabel="Новий партнер"
      refresh={[['offers']]}
      fields={[
        { key: 'name', label: 'Назва', kind: 'text' },
        { key: 'description', label: 'Опис', kind: 'textarea' },
        { key: 'website', label: 'Сайт', kind: 'text', initial: 'https://' },
      ]}
      columns={[
        { title: 'Назва', render: (row) => row.name },
        { title: 'Опис', render: (row) => row.description },
        { title: 'Сайт', render: (row) => row.website },
      ]}
    />
  );
}

function usePartnerOptions() {
  const { data = [] } = useApi<Row[]>('/admin/partners');
  return data.map((partner) => ({ value: partner.id, label: String(partner.name) }));
}

export function CampaignsAdmin() {
  const partners = usePartnerOptions();
  const categories: Category[] = useCategories();
  const label = (list: { value: number; label: string }[], id: Value) =>
    list.find((item) => item.value === id)?.label;
  const rubricOptions = categories.map(({ id, name }) => ({ value: id, label: name }));
  const inMonths = (months: number) =>
    new Date(new Date().setMonth(new Date().getMonth() + months)).toISOString();
  return (
    <Dictionary
      title="Реклама"
      path="/admin/campaigns"
      addLabel="Нова кампанія"
      refresh={[['ads'], PARTNERS_KEY]}
      fields={[
        { key: 'partnerId', label: 'Партнер', kind: 'select', options: partners },
        { key: 'title', label: 'Заголовок', kind: 'text' },
        { key: 'text', label: 'Текст', kind: 'textarea' },
        { key: 'imageUrl', label: 'Фото', kind: 'image' },
        { key: 'linkUrl', label: 'Посилання', kind: 'text', initial: 'https://' },
        {
          key: 'categoryId',
          label: 'Де показувати',
          kind: 'select',
          options: rubricOptions,
          emptyLabel: 'В усіх рубриках',
        },
        { key: 'startsAt', label: 'Початок', kind: 'date', initial: inMonths(0) },
        { key: 'endsAt', label: 'Кінець', kind: 'date', initial: inMonths(1) },
        { key: 'isActive', label: 'Показувати читачам', kind: 'toggle' },
      ]}
      columns={[
        { title: 'Кампанія', render: (row) => row.title },
        { title: 'Партнер', render: (row) => label(partners, row.partnerId ?? null) },
        { title: 'Рубрика', render: (row) => label(rubricOptions, row.categoryId ?? null) ?? 'Усі' },
        { title: 'До', render: (row) => formatFullDate(String(row.endsAt)) },
        { title: 'Стан', render: (row) => (row.isActive ? 'Активна' : 'На паузі') },
      ]}
    />
  );
}

export function OffersAdmin() {
  const partners = usePartnerOptions();
  const publish = useAction((id: number) => api.post(`/admin/offers/${id}/publish`), {
    refresh: [['admin', 'offers'], ['offers'], ['me']],
    success: 'Акцію опубліковано, читачів сповіщено',
  });
  return (
    <Dictionary
      title="Акції"
      path="/admin/offers"
      addLabel="Нова акція"
      refresh={[['offers']]}
      fields={[
        { key: 'partnerId', label: 'Партнер', kind: 'select', options: partners },
        { key: 'title', label: 'Назва', kind: 'text' },
        { key: 'description', label: 'Опис', kind: 'textarea' },
        { key: 'promoCode', label: 'Промокод', kind: 'text' },
        { key: 'validUntil', label: 'Діє до', kind: 'date' },
      ]}
      columns={[
        { title: 'Акція', render: (row) => row.title },
        { title: 'Партнер', render: (row) => partners.find((item) => item.value === row.partnerId)?.label },
        { title: 'Промокод', render: (row) => row.promoCode },
        { title: 'Діє до', render: (row) => formatFullDate(String(row.validUntil)) },
        {
          title: 'Стан',
          render: (row) => ((row as unknown as Offer).publishedAt ? 'Опубліковано' : 'Чернетка'),
        },
      ]}
      extraAction={(row) =>
        !row.publishedAt && (
          <button
            type="button"
            className="button button--sun button--small"
            onClick={() => publish.mutate(row.id)}
          >
            Опублікувати
          </button>
        )
      }
    />
  );
}
