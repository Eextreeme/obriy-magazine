import { Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../../api/client';
import { useAction, useApi, useMe } from '../../api/hooks';
import type { AdminArticleRow, IssueCard, Poll, Quiz } from '../../api/types';
import { Field, Loading } from '../../components/ui';
import { formatDate } from '../../format';
import { MediaPicker } from './MediaPicker';

interface IssueList {
  items: IssueCard[];
  nextNumber: number;
}

export function IssuesAdmin() {
  const { user } = useMe();
  const { data, isPending } = useApi<IssueList>('/admin/issues');
  const refresh = [['admin', 'issues'], ['issues']];
  const compose = useAction(() => api.post('/admin/issues/monthly'), {
    refresh,
    success: 'Чернетку «Журналу місяця» зібрано з найпопулярніших статей',
  });
  const release = useAction((id: number) => api.post(`/admin/issues/${id}/release`), {
    refresh: [...refresh, ['me']],
    success: 'Випуск вийшов, читачів сповіщено',
  });
  const remove = useAction((id: number) => api.delete(`/admin/issues/${id}`), {
    refresh,
    success: 'Випуск видалено',
  });

  if (isPending || !data) return <Loading />;
  return (
    <>
      <div className="toolbar">
        <h1>Випуски</h1>
        <Link className="button" to="/admin/issues/new">
          Зібрати вручну
        </Link>
        <button
          type="button"
          className="button button--ghost"
          onClick={() => compose.mutate()}
          disabled={compose.isPending}
        >
          Зібрати «Журнал місяця»
        </button>
      </div>
      <table className="table">
        <thead>
          <tr>
            <th>№</th>
            <th>Назва</th>
            <th>Період</th>
            <th className="is-number">Статей</th>
            <th>Стан</th>
            <th>Дії</th>
          </tr>
        </thead>
        <tbody>
          {data.items.map((issue) => (
            <tr key={issue.id}>
              <td>{issue.number}</td>
              <td>
                <Link to={`/issue/${issue.slug}`}>{issue.title}</Link>
              </td>
              <td>{issue.period}</td>
              <td className="is-number">{issue.articlesCount}</td>
              <td>
                {issue.status === 'released' ? (
                  <span className="status status--published">Вийшов {formatDate(issue.releasedAt)}</span>
                ) : (
                  <span className="status status--draft">Чернетка</span>
                )}
              </td>
              <td className="table__actions">
                {issue.status === 'draft' && (
                  <button
                    type="button"
                    className="button button--sun button--small"
                    onClick={() => release.mutate(issue.id)}
                  >
                    Випустити
                  </button>
                )}
                {user?.role === 'admin' && (
                  <button
                    type="button"
                    className="link-button"
                    onClick={() =>
                      window.confirm(`Видалити випуск «${issue.title}»?`) && remove.mutate(issue.id)
                    }
                  >
                    Видалити
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

interface SectionDraft {
  title: string;
  /** Значення виду «article:12», «poll:3», «quiz:1». */
  items: string[];
}

export function IssueEditorPage() {
  const { data: issues } = useApi<IssueList>('/admin/issues');
  if (!issues) return <Loading />;
  return <IssueEditor nextNumber={issues.nextNumber} />;
}

function IssueEditor({ nextNumber }: { nextNumber: number }) {
  const navigate = useNavigate();
  const { data: articles = [] } = useApi<AdminArticleRow[]>('/admin/articles');
  const { data: polls = [] } = useApi<Poll[]>('/polls');
  const { data: quizzes = [] } = useApi<Quiz[]>('/quizzes');
  const [form, setForm] = useState({
    number: nextNumber,
    title: '',
    period: '',
    coverUrl: '',
    editorNote: '',
  });
  const [sections, setSections] = useState<SectionDraft[]>([{ title: 'Тема номера', items: [] }]);

  const save = useAction(
    () =>
      api.post('/admin/issues', {
        ...form,
        sections: sections.map(({ title, items }) => ({
          title,
          items: items.map((item) => {
            const [kind, refId] = item.split(':');
            return { kind, refId: Number(refId) };
          }),
        })),
      }),
    {
      refresh: [['admin', 'issues']],
      success: 'Чернетку випуску створено',
      onSuccess: () => navigate('/admin/issues'),
    },
  );

  const options = [
    {
      label: 'Статті',
      items: articles
        .filter((item) => item.status === 'published')
        .map(({ id, title }) => ({ value: `article:${id}`, title })),
    },
    {
      label: 'Опитування',
      items: polls.map(({ id, question }) => ({ value: `poll:${id}`, title: question })),
    },
    { label: 'Тести', items: quizzes.map(({ id, title }) => ({ value: `quiz:${id}`, title })) },
  ];
  const titleOf = (value: string) =>
    options.flatMap((group) => group.items).find((item) => item.value === value)?.title;
  const changeSection = (index: number, part: Partial<SectionDraft>) =>
    setSections((list) => list.map((section, i) => (i === index ? { ...section, ...part } : section)));

  return (
    <form
      className="editor"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <h1>Новий випуск</h1>
      <div className="editor__columns">
        <div>
          <div className="field-row">
            <Field label="Номер">
              <input
                type="number"
                min={1}
                required
                value={form.number}
                onChange={(event) => setForm({ ...form, number: Number(event.target.value) })}
              />
            </Field>
            <Field label="Період">
              <input
                required
                placeholder="Січень 2027"
                value={form.period}
                onChange={(event) => setForm({ ...form, period: event.target.value })}
              />
            </Field>
          </div>
          <Field label="Назва">
            <input
              required
              maxLength={120}
              value={form.title}
              onChange={(event) => setForm({ ...form, title: event.target.value })}
            />
          </Field>
          <Field label="Слово редактора">
            <textarea
              rows={4}
              maxLength={1500}
              value={form.editorNote}
              onChange={(event) => setForm({ ...form, editorNote: event.target.value })}
            />
          </Field>
          <h2>Розділи</h2>
          {sections.map((section, index) => (
            <fieldset key={index} className="block">
              <legend>Розділ {index + 1}</legend>
              <input
                required
                aria-label="Назва розділу"
                value={section.title}
                onChange={(event) => changeSection(index, { title: event.target.value })}
              />
              <ul className="picked">
                {section.items.map((item) => (
                  <li key={item}>
                    {titleOf(item)}
                    <button
                      type="button"
                      aria-label="Прибрати"
                      onClick={() =>
                        changeSection(index, { items: section.items.filter((value) => value !== item) })
                      }
                    >
                      <Trash2 size={16} />
                    </button>
                  </li>
                ))}
              </ul>
              <select
                aria-label="Додати матеріал"
                value=""
                onChange={(event) => changeSection(index, { items: [...section.items, event.target.value] })}
              >
                <option value="">Додати матеріал…</option>
                {options.map((group) => (
                  <optgroup key={group.label} label={group.label}>
                    {group.items
                      .filter((item) => !sections.some((other) => other.items.includes(item.value)))
                      .map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.title}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            </fieldset>
          ))}
          <button
            type="button"
            className="button button--ghost"
            onClick={() => setSections([...sections, { title: '', items: [] }])}
          >
            Додати розділ
          </button>
        </div>
        <div className="field">
          <span className="field__label">Обкладинка</span>
          <MediaPicker value={form.coverUrl} onChange={(coverUrl) => setForm({ ...form, coverUrl })} />
        </div>
      </div>
      <button className="button" disabled={save.isPending}>
        Створити чернетку випуску
      </button>
    </form>
  );
}
