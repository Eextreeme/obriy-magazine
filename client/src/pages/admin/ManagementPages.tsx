import { Download } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../api/client';
import { useAction, useApi, useMe } from '../../api/hooks';
import type { Comment, Email, Report, UserRow, ValueKind } from '../../api/types';
import { Empty, Failure, Loading } from '../../components/ui';
import {
  formatDate,
  formatFullDate,
  formatMoney,
  formatMonth,
  formatNumber,
  toDateInput,
} from '../../format';
import { ReportChart } from './ReportChart';

const COMMENT_STATUS = { pending: 'чекають перевірки', approved: 'схвалені', rejected: 'відхилені' };

export function CommentsAdmin() {
  const [status, setStatus] = useState<Comment['status']>('pending');
  const { data: comments, isPending } = useApi<Comment[]>(`/admin/comments?status=${status}`);
  const decide = useAction(
    ({ id, verdict }: { id: number; verdict: 'approved' | 'rejected' }) =>
      api.patch(`/admin/comments/${id}`, { status: verdict }),
    { refresh: [['admin'], ['articles']], success: 'Рішення збережено' },
  );
  return (
    <>
      <h1>Коментарі</h1>
      <div className="filters">
        <label>
          Показати
          <select value={status} onChange={(event) => setStatus(event.target.value as Comment['status'])}>
            {Object.entries(COMMENT_STATUS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {isPending && <Loading />}
      {comments?.length === 0 && <Empty title="Тут порожньо" />}
      <ul className="moderation">
        {comments?.map((comment) => (
          <li key={comment.id}>
            <p className="muted">
              {comment.authorName}, {formatDate(comment.createdAt)}, до статті{' '}
              <Link to={`/article/${comment.articleSlug}`}>{comment.articleTitle}</Link>
            </p>
            <p>{comment.body}</p>
            {comment.note && <p className="moderation__note">{comment.note}</p>}
            <div className="toolbar">
              {status !== 'approved' && (
                <button
                  type="button"
                  className="button button--small"
                  onClick={() => decide.mutate({ id: comment.id, verdict: 'approved' })}
                >
                  Схвалити
                </button>
              )}
              {status !== 'rejected' && (
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() => decide.mutate({ id: comment.id, verdict: 'rejected' })}
                >
                  Відхилити
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

const ROLES: Record<UserRow['role'], string> = {
  reader: 'Читач',
  editor: 'Редактор',
  admin: 'Адміністратор',
};

export function UsersAdmin() {
  const { user: me } = useMe();
  const { data: users, isPending, isError, error } = useApi<UserRow[]>('/admin/users');
  const change = useAction(
    ({ id, role }: { id: number; role: string }) => api.patch(`/admin/users/${id}`, { role }),
    {
      refresh: [['admin', 'users']],
      success: 'Роль змінено',
    },
  );
  if (isPending) return <Loading />;
  if (isError) return <Failure error={error} />;
  return (
    <>
      <h1>Користувачі</h1>
      <table className="table">
        <thead>
          <tr>
            <th>Ім'я</th>
            <th>Пошта</th>
            <th>З нами з</th>
            <th>Підписка</th>
            <th>Роль</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr key={user.id}>
              <td>{user.name}</td>
              <td>{user.email}</td>
              <td>{formatFullDate(user.createdAt)}</td>
              <td>{user.hasSubscription ? 'Діє' : 'Немає'}</td>
              <td>
                <select
                  aria-label={`Роль: ${user.name}`}
                  value={user.role}
                  disabled={user.id === me?.id}
                  onChange={(event) => change.mutate({ id: user.id, role: event.target.value })}
                >
                  {Object.entries(ROLES).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

export function EmailsAdmin() {
  const { data: emails, isPending, isError, error } = useApi<Email[]>('/admin/emails');
  if (isPending) return <Loading />;
  if (isError) return <Failure error={error} />;
  return (
    <>
      <h1>Вихідна пошта</h1>
      <p>Листи не надсилаються назовні: навчальна версія складає їх сюди.</p>
      {emails.length === 0 && (
        <Empty title="Листів ще немає">
          <p>Вони з'являться, коли ви випустите номер або опублікуєте акцію.</p>
        </Empty>
      )}
      <ul className="moderation">
        {emails.map((email) => (
          <li key={email.id}>
            <p className="muted">
              {email.recipient}, {formatDate(email.createdAt)}
            </p>
            <details>
              <summary>{email.subject}</summary>
              <pre>{email.body}</pre>
            </details>
          </li>
        ))}
      </ul>
    </>
  );
}

export function formatValue(value: string | number, kind: ValueKind): string {
  if (kind === 'money') return formatMoney(Number(value));
  if (kind === 'percent') return `${formatNumber(Number(value))}%`;
  if (kind === 'number') return formatNumber(Number(value));
  if (kind === 'date') return formatDate(String(value));
  if (kind === 'month') return formatMonth(String(value));
  return String(value);
}

const isText = (kind: ValueKind): boolean => ['text', 'date', 'month'].includes(kind);

export function ReportsAdmin() {
  const today = new Date();
  const { data: reports = [] } = useApi<{ code: string; title: string }[]>('/admin/reports');
  const [code, setCode] = useState('content');
  const [from, setFrom] = useState(toDateInput(new Date(today.getTime() - 29 * 24 * 60 * 60 * 1000)));
  const [to, setTo] = useState(toDateInput(today));
  const query = `/admin/reports/${code}?from=${from}&to=${to}`;
  const { data: report, isError, error } = useApi<Report>(query, { enabled: Boolean(from && to) });

  return (
    <>
      <h1>Звіти</h1>
      <div className="filters">
        <label>
          Звіт
          <select value={code} onChange={(event) => setCode(event.target.value)}>
            {reports.map((item) => (
              <option key={item.code} value={item.code}>
                {item.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Від
          <input type="date" value={from} max={to} onChange={(event) => setFrom(event.target.value)} />
        </label>
        <label>
          До
          <input type="date" value={to} min={from} onChange={(event) => setTo(event.target.value)} />
        </label>
        <a className="button button--ghost" href={`/api${query}&format=csv`} download>
          <Download size={18} aria-hidden="true" /> Завантажити CSV
        </a>
      </div>
      {isError && <p className="form-error">{error.message}</p>}
      {report && (
        <>
          <dl className="totals">
            {report.summary.map((item) => (
              <div key={item.label}>
                <dt>{item.label}</dt>
                <dd>{formatValue(item.value, item.kind)}</dd>
              </div>
            ))}
          </dl>
          {report.rows.length === 0 ? (
            <Empty title="За цей період даних немає" />
          ) : (
            <ReportChart report={report} />
          )}
          <table className="table">
            <thead>
              <tr>
                {report.columns.map((column) => (
                  <th key={column.key} className={isText(column.kind) ? undefined : 'is-number'}>
                    {column.title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {report.rows.map((row, index) => (
                <tr key={index}>
                  {report.columns.map((column) => (
                    <td key={column.key} className={isText(column.kind) ? undefined : 'is-number'}>
                      {formatValue(row[column.key] ?? '', column.kind)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </>
  );
}
