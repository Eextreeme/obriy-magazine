import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api } from '../../api/client';
import { useAction, useApi, useCategories, useMe } from '../../api/hooks';
import type {
  AdminArticleRow,
  ArticleAction,
  ArticleDraft,
  ArticleStatus,
  Block,
  Category,
  EditableArticle,
  ImageBlock,
} from '../../api/types';
import { Failure, Field, Loading, Toggle } from '../../components/ui';
import { formatDate, formatNumber } from '../../format';
import { MediaPicker } from './MediaPicker';

const STATUS: Record<ArticleStatus, string> = {
  draft: 'Чернетка',
  review: 'На перевірці',
  published: 'Опубліковано',
  archived: 'Архів',
};

const ACTIONS: Record<ArticleAction, string> = {
  submit: 'Надіслати на перевірку',
  publish: 'Опублікувати',
  reject: 'Повернути на доопрацювання',
  archive: 'Перенести в архів',
  restore: 'Відновити як чернетку',
};

export function ArticlesAdmin() {
  const { data: articles, isPending } = useApi<AdminArticleRow[]>('/admin/articles');
  const [status, setStatus] = useState<ArticleStatus | ''>('');
  if (isPending || !articles) return <Loading />;
  const visible = articles.filter((article) => !status || article.status === status);
  return (
    <>
      <div className="toolbar">
        <h1>Статті</h1>
        <Link className="button" to="/admin/articles/new">
          Нова стаття
        </Link>
      </div>
      <div className="filters">
        <label>
          Стан
          <select value={status} onChange={(event) => setStatus(event.target.value as ArticleStatus | '')}>
            <option value="">усі ({articles.length})</option>
            {Object.entries(STATUS).map(([key, label]) => (
              <option key={key} value={key}>
                {label.toLowerCase()} ({articles.filter((article) => article.status === key).length})
              </option>
            ))}
          </select>
        </label>
      </div>
      <table className="table">
        <thead>
          <tr>
            <th>Заголовок</th>
            <th>Рубрика</th>
            <th>Автор</th>
            <th>Стан</th>
            <th className="is-number">Перегляди</th>
            <th>Змінено</th>
          </tr>
        </thead>
        <tbody>
          {visible.map((article) => (
            <tr key={article.id}>
              <td>
                <Link to={`/admin/articles/${article.id}`}>{article.title}</Link>
                {article.isPremium && <span className="muted"> (преміум)</span>}
              </td>
              <td>{article.categoryName}</td>
              <td>{article.authorName}</td>
              <td>
                <span className={`status status--${article.status}`}>{STATUS[article.status]}</span>
              </td>
              <td className="is-number">{formatNumber(article.views)}</td>
              <td>{formatDate(article.updatedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

export function ArticleEditorPage() {
  const { id } = useParams();
  const categories = useCategories();
  const isNew = id === undefined;
  const {
    data: article,
    isError,
    error,
  } = useApi<EditableArticle>(`/admin/articles/${id}`, { enabled: !isNew });

  if (isError) return <Failure error={error} />;
  if (categories.length === 0 || (!isNew && !article)) return <Loading />;
  return <ArticleEditor key={`${id}-${article?.status}`} article={article} categories={categories} />;
}

function ArticleEditor({ article, categories }: { article?: EditableArticle; categories: Category[] }) {
  const navigate = useNavigate();
  const { user } = useMe();
  const [draft, setDraft] = useState<ArticleDraft>(
    article ?? {
      title: '',
      lead: '',
      coverUrl: '',
      categoryId: categories[0]!.id,
      isPremium: false,
      content: [{ type: 'paragraph', text: '' }],
    },
  );
  const refresh = [['admin'], ['articles'], ['auth', 'me']];
  const change = (part: Partial<ArticleDraft>) => setDraft((current) => ({ ...current, ...part }));

  const save = useAction(
    () =>
      article
        ? api.put<EditableArticle>(`/admin/articles/${article.id}`, draft)
        : api.post<EditableArticle>('/admin/articles', draft),
    {
      refresh,
      success: 'Збережено',
      onSuccess: (saved) => !article && navigate(`/admin/articles/${saved.id}`, { replace: true }),
    },
  );
  const move = useAction(
    async (action: ArticleAction) => {
      // Спершу зберігаємо правки, щоб на перевірку пішла остання версія.
      await api.put(`/admin/articles/${article!.id}`, draft);
      return api.post<EditableArticle>(`/admin/articles/${article!.id}/transitions`, { action });
    },
    { refresh, success: 'Стан матеріалу змінено' },
  );
  const remove = useAction(() => api.delete(`/admin/articles/${article!.id}`), {
    refresh,
    success: 'Матеріал видалено',
    onSuccess: () => navigate('/admin/articles'),
  });

  return (
    <form
      className="editor"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <div className="toolbar">
        <h1>{article ? 'Редагування статті' : 'Нова стаття'}</h1>
        {article && <span className={`status status--${article.status}`}>{STATUS[article.status]}</span>}
      </div>
      <div className="toolbar toolbar--sticky">
        <button className="button" disabled={save.isPending}>
          Зберегти
        </button>
        {article?.actions.map((action) => (
          <button
            key={action}
            type="button"
            className={action === 'publish' ? 'button button--sun' : 'button button--ghost'}
            onClick={() => move.mutate(action)}
            disabled={move.isPending}
          >
            {ACTIONS[action]}
          </button>
        ))}
        {article && (
          <Link className="button button--ghost" to={`/article/${article.slug}`} target="_blank">
            Переглянути
          </Link>
        )}
        {article && user?.role === 'admin' && (
          <button
            type="button"
            className="button button--ghost"
            onClick={() =>
              window.confirm('Видалити матеріал разом із коментарями? Це неможливо скасувати.') &&
              remove.mutate()
            }
          >
            Видалити
          </button>
        )}
      </div>

      <div className="editor__columns">
        <div>
          <Field label="Заголовок">
            <input
              required
              maxLength={200}
              value={draft.title}
              onChange={(event) => change({ title: event.target.value })}
            />
          </Field>
          <Field label="Вступ">
            <textarea
              required
              rows={3}
              maxLength={600}
              value={draft.lead}
              onChange={(event) => change({ lead: event.target.value })}
            />
          </Field>
          <h2>Вміст</h2>
          <BlocksEditor blocks={draft.content} onChange={(content) => change({ content })} allowExclusive />
        </div>
        <div>
          <div className="field">
            <span className="field__label">Обкладинка</span>
            <MediaPicker value={draft.coverUrl} onChange={(coverUrl) => change({ coverUrl })} />
          </div>
          <Field label="Рубрика">
            <select
              value={draft.categoryId}
              onChange={(event) => change({ categoryId: Number(event.target.value) })}
            >
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </Field>
          <Toggle
            label="Лише для передплатників"
            checked={draft.isPremium}
            onChange={(isPremium) => change({ isPremium })}
          />
        </div>
      </div>
    </form>
  );
}

const BLOCK_LABEL: Record<Block['type'], string> = {
  paragraph: 'Абзац',
  heading: 'Підзаголовок',
  quote: 'Цитата',
  image: 'Фото',
  video: 'Відео',
  gallery: 'Галерея',
  exclusive: 'Ексклюзивний розділ',
};

const NEW_BLOCK: Record<Block['type'], () => Block> = {
  paragraph: () => ({ type: 'paragraph', text: '' }),
  heading: () => ({ type: 'heading', text: '' }),
  quote: () => ({ type: 'quote', text: '', author: '' }),
  image: () => ({ type: 'image', url: '', caption: '' }),
  video: () => ({ type: 'video', url: '', caption: '' }),
  gallery: () => ({ type: 'gallery', title: '', children: [] }),
  exclusive: () => ({ type: 'exclusive', title: '', children: [{ type: 'paragraph', text: '' }] }),
};

/** Редактор дерева блоків. Для ексклюзивного розділу викликає сам себе. */
function BlocksEditor({
  blocks,
  onChange,
  allowExclusive,
}: {
  blocks: Block[];
  onChange: (blocks: Block[]) => void;
  allowExclusive?: boolean;
}) {
  const replace = (index: number, block: Block) =>
    onChange(blocks.map((item, i) => (i === index ? block : item)));
  const swap = (from: number, to: number) => {
    const next = [...blocks];
    [next[from], next[to]] = [next[to]!, next[from]!];
    onChange(next);
  };
  const types = (Object.keys(BLOCK_LABEL) as Block['type'][]).filter(
    (type) => allowExclusive || type !== 'exclusive',
  );

  return (
    <div className="blocks">
      {blocks.map((block, index) => (
        <fieldset key={index} className={`block block--${block.type}`}>
          <legend>{BLOCK_LABEL[block.type]}</legend>
          <div className="block__tools">
            <button
              type="button"
              aria-label="Вище"
              disabled={index === 0}
              onClick={() => swap(index, index - 1)}
            >
              <ArrowUp size={16} />
            </button>
            <button
              type="button"
              aria-label="Нижче"
              disabled={index === blocks.length - 1}
              onClick={() => swap(index, index + 1)}
            >
              <ArrowDown size={16} />
            </button>
            <button
              type="button"
              aria-label="Видалити блок"
              onClick={() => onChange(blocks.filter((_, i) => i !== index))}
            >
              <Trash2 size={16} />
            </button>
          </div>
          <BlockFields block={block} onChange={(next) => replace(index, next)} />
        </fieldset>
      ))}
      <div className="blocks__add">
        {types.map((type) => (
          <button key={type} type="button" onClick={() => onChange([...blocks, NEW_BLOCK[type]()])}>
            + {BLOCK_LABEL[type]}
          </button>
        ))}
      </div>
    </div>
  );
}

function BlockFields({ block, onChange }: { block: Block; onChange: (block: Block) => void }) {
  switch (block.type) {
    case 'paragraph':
      return (
        <textarea
          rows={4}
          aria-label="Текст абзацу"
          value={block.text}
          onChange={(event) => onChange({ ...block, text: event.target.value })}
        />
      );
    case 'heading':
      return (
        <input
          aria-label="Підзаголовок"
          value={block.text}
          onChange={(event) => onChange({ ...block, text: event.target.value })}
        />
      );
    case 'quote':
      return (
        <>
          <textarea
            rows={2}
            aria-label="Цитата"
            value={block.text}
            onChange={(event) => onChange({ ...block, text: event.target.value })}
          />
          <input
            placeholder="Хто сказав"
            value={block.author ?? ''}
            onChange={(event) => onChange({ ...block, author: event.target.value })}
          />
        </>
      );
    case 'image':
    case 'video':
      return (
        <>
          <MediaPicker kind={block.type} value={block.url} onChange={(url) => onChange({ ...block, url })} />
          <input
            placeholder="Підпис"
            value={block.caption ?? ''}
            onChange={(event) => onChange({ ...block, caption: event.target.value })}
          />
        </>
      );
    case 'gallery':
      return <GalleryFields block={block} onChange={onChange} />;
    case 'exclusive':
      return (
        <>
          <input
            placeholder="Назва розділу"
            value={block.title ?? ''}
            onChange={(event) => onChange({ ...block, title: event.target.value })}
          />
          <BlocksEditor blocks={block.children} onChange={(children) => onChange({ ...block, children })} />
        </>
      );
  }
}

function GalleryFields({
  block,
  onChange,
}: {
  block: Extract<Block, { type: 'gallery' }>;
  onChange: (block: Block) => void;
}) {
  const setPhoto = (index: number, photo: ImageBlock) =>
    onChange({ ...block, children: block.children.map((item, i) => (i === index ? photo : item)) });
  return (
    <>
      <input
        placeholder="Назва галереї"
        value={block.title ?? ''}
        onChange={(event) => onChange({ ...block, title: event.target.value })}
      />
      <div className="gallery-fields">
        {block.children.map((photo, index) => (
          <div key={index}>
            <MediaPicker value={photo.url} onChange={(url) => setPhoto(index, { ...photo, url })} />
            <input
              placeholder="Підпис"
              value={photo.caption ?? ''}
              onChange={(event) => setPhoto(index, { ...photo, caption: event.target.value })}
            />
            <button
              type="button"
              className="link-button"
              onClick={() => onChange({ ...block, children: block.children.filter((_, i) => i !== index) })}
            >
              Прибрати
            </button>
          </div>
        ))}
      </div>
      <MediaPicker
        value=""
        onChange={(url) =>
          onChange({ ...block, children: [...block.children, { type: 'image', url, caption: '' }] })
        }
      />
    </>
  );
}
