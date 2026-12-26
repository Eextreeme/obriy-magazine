import { useQueryClient } from '@tanstack/react-query';
import { Globe, Lock, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate, useParams } from 'react-router';
import { api } from '../../api/client';
import { useAction, useApi, useCategories, useMe } from '../../api/hooks';
import type {
  ArticleCard as Article,
  Collection,
  CollectionView,
  CurrentUser,
  Recommendation,
  SavedQuizResult,
  SubscriptionOverview,
} from '../../api/types';
import { ArticleCard } from '../../components/ArticleCard';
import type { Inbox } from '../../components/NotificationBell';
import { useToast } from '../../components/Toast';
import { Empty, Failure, Field, HorizonBanner, Loading, Modal, Toggle } from '../../components/ui';
import { formatDate, formatFullDate, formatMoney, plural } from '../../format';
import { useTitle } from '../../useTitle';
import { InterestPicker } from '../AuthPages';

const TABS = [
  { to: '/me', label: 'Для вас', end: true },
  { to: '/me/saved', label: 'Збережене' },
  { to: '/me/collections', label: 'Підбірки' },
  { to: '/me/notifications', label: 'Сповіщення' },
  { to: '/me/subscription', label: 'Підписка' },
  { to: '/me/settings', label: 'Налаштування' },
];

export function MeLayout() {
  useTitle('Кабінет');
  const { user, isPending } = useMe();
  const { pathname } = useLocation();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const logout = useAction(() => api.post('/auth/logout'), {
    onSuccess: () => {
      navigate('/');
      void queryClient.resetQueries();
    },
  });

  if (isPending) return <Loading />;
  if (!user) return <Navigate to="/login" state={{ from: pathname }} replace />;
  return (
    <>
      <HorizonBanner title={user.name}>
        {user.hasSubscription ? 'Передплатник журналу' : 'Читач журналу'}
      </HorizonBanner>
      <nav className="tabs" aria-label="Розділи кабінету">
        {TABS.map(({ to, label, end }) => (
          <NavLink key={to} to={to} end={end}>
            {label}
          </NavLink>
        ))}
        <button type="button" className="link-button" onClick={() => logout.mutate()}>
          Вийти
        </button>
      </nav>
      <section className="section">
        <Outlet />
      </section>
    </>
  );
}

function ArticleList({
  path,
  emptyTitle,
  emptyHint,
}: {
  path: string;
  emptyTitle: string;
  emptyHint: string;
}) {
  const { data, isPending, isError, error } = useApi<Article[]>(path);
  if (isPending) return <Loading />;
  if (isError) return <Failure error={error} />;
  if (data.length === 0) {
    return (
      <Empty title={emptyTitle}>
        <p>{emptyHint}</p>
      </Empty>
    );
  }
  return (
    <div className="grid grid--3">
      {data.map((article) => (
        <ArticleCard key={article.id} article={article} />
      ))}
    </div>
  );
}

export function ForYouTab() {
  const { data: recommendations = [] } = useApi<Recommendation[]>('/recommendations');
  const { data: results = [] } = useApi<SavedQuizResult[]>('/me/quiz-results');
  return (
    <>
      <h2 className="section-title">Радимо прочитати</h2>
      <div className="grid grid--3">
        {recommendations.map(({ article, reason }) => (
          <ArticleCard key={article.id} article={article} reason={reason} />
        ))}
      </div>
      <h2 className="section-title">Результати тестів</h2>
      {results.length === 0 ? (
        <p>
          Ви ще не проходили тестів. <Link to="/quizzes">Обрати тест</Link>
        </p>
      ) : (
        <ul className="results">
          {results.map((result, index) => (
            <li key={index}>
              <p className="muted">
                <Link to={`/quiz/${result.quizSlug}`}>{result.quizTitle}</Link>,{' '}
                {formatDate(result.createdAt)}
              </p>
              <h3>{result.outcomeTitle}</h3>
              <p>{result.outcomeDescription}</p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function SavedTab() {
  return (
    <>
      <h2 className="section-title">Збережені статті</h2>
      <ArticleList
        path="/me/saved"
        emptyTitle="Ще нічого не збережено"
        emptyHint="Натисніть «Зберегти» під статтею, щоб повернутися до неї пізніше."
      />
      <h2 className="section-title">Нещодавно прочитане</h2>
      <ArticleList
        path="/me/history"
        emptyTitle="Історія порожня"
        emptyHint="Тут з'являться статті, які ви відкривали."
      />
    </>
  );
}

export function CollectionsTab() {
  const { data: collections = [], isPending } = useApi<Collection[]>('/me/collections');
  const [title, setTitle] = useState('');
  const create = useAction(() => api.post('/me/collections', { title }), {
    refresh: [['me', 'collections']],
    success: 'Підбірку створено',
    onSuccess: () => setTitle(''),
  });
  if (isPending) return <Loading />;
  return (
    <>
      <h2 className="section-title">Мої підбірки</h2>
      <form
        className="inline-form"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          create.mutate();
        }}
      >
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Назва нової підбірки"
          aria-label="Назва нової підбірки"
          maxLength={120}
        />
        <button className="button" disabled={!title.trim()}>
          Створити
        </button>
      </form>
      {collections.length === 0 && (
        <Empty title="Підбірок ще немає">
          <p>Зберіть статті за темою, наприклад «Мої улюблені подорожі».</p>
        </Empty>
      )}
      <ul className="collection-list">
        {collections.map((collection) => (
          <li key={collection.id}>
            <Link to={`/me/collections/${collection.id}`}>
              <strong>{collection.title}</strong>
              <span>
                {collection.isPublic ? <Globe size={16} /> : <Lock size={16} />}
                {plural(collection.articleIds.length, ['стаття', 'статті', 'статей'])}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

export function CollectionTab() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: collection, isPending, isError, error } = useApi<CollectionView>(`/me/collections/${id}`);
  const refresh = [['me', 'collections']];
  const update = useAction(
    (changes: Partial<CollectionView>) => api.patch(`/me/collections/${id}`, changes),
    { refresh },
  );
  const removeArticle = useAction(
    (articleId: number) => api.delete(`/me/collections/${id}/articles/${articleId}`),
    { refresh },
  );
  const remove = useAction(() => api.delete(`/me/collections/${id}`), {
    refresh,
    success: 'Підбірку видалено',
    onSuccess: () => navigate('/me/collections'),
  });

  const [isRenaming, setIsRenaming] = useState(false);

  if (isPending) return <Loading />;
  if (isError) return <Failure error={error} />;

  const share = async () => {
    await navigator.clipboard.writeText(`${window.location.origin}/collection/${collection.shareCode}`);
    toast('Посилання на підбірку скопійовано');
  };
  return (
    <>
      <h2 className="section-title">{collection.title}</h2>
      {collection.description && <p>{collection.description}</p>}
      <div className="toolbar">
        <Toggle
          label="Відкрита за посиланням"
          checked={collection.isPublic}
          onChange={(isPublic) => update.mutate({ isPublic })}
        />
        {collection.isPublic && (
          <button type="button" className="button button--ghost" onClick={share}>
            Скопіювати посилання
          </button>
        )}
        <button type="button" className="button button--ghost" onClick={() => setIsRenaming(true)}>
          Перейменувати
        </button>
        <button
          type="button"
          className="button button--ghost"
          onClick={() => window.confirm('Видалити підбірку? Самі статті залишаться.') && remove.mutate()}
        >
          Видалити підбірку
        </button>
      </div>
      {isRenaming && (
        <RenameDialog
          title={collection.title}
          onSave={(title) => {
            update.mutate({ title });
            setIsRenaming(false);
          }}
          onClose={() => setIsRenaming(false)}
        />
      )}
      {collection.articles.length === 0 && (
        <Empty title="У підбірці поки порожньо">
          <p>Відкрийте статтю й натисніть «У підбірку».</p>
        </Empty>
      )}
      <div className="grid grid--3">
        {collection.articles.map((article) => (
          <div key={article.id}>
            <ArticleCard article={article} />
            <button type="button" className="link-button" onClick={() => removeArticle.mutate(article.id)}>
              <Trash2 size={14} aria-hidden="true" /> Прибрати
            </button>
          </div>
        ))}
      </div>
    </>
  );
}

function RenameDialog({
  title,
  onSave,
  onClose,
}: {
  title: string;
  onSave: (title: string) => void;
  onClose: () => void;
}) {
  const [value, setValue] = useState(title);
  return (
    <Modal title="Назва підбірки" onClose={onClose}>
      <form
        className="inline-form"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          onSave(value);
        }}
      >
        <input
          aria-label="Назва підбірки"
          maxLength={120}
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
        <button className="button" disabled={!value.trim()}>
          Зберегти
        </button>
      </form>
    </Modal>
  );
}

export function NotificationsTab() {
  const { data: inbox, isPending } = useApi<Inbox>('/me/notifications');
  const refresh = [['me', 'notifications']];
  const readAll = useAction(() => api.put('/me/notifications/read'), { refresh });
  const read = useAction((id: number) => api.put(`/me/notifications/${id}/read`), { refresh });
  if (isPending || !inbox) return <Loading />;
  return (
    <>
      <div className="toolbar">
        <h2 className="section-title">Сповіщення</h2>
        {inbox.unread > 0 && (
          <button type="button" className="link-button" onClick={() => readAll.mutate()}>
            Позначити всі прочитаними
          </button>
        )}
      </div>
      {inbox.items.length === 0 && <Empty title="Сповіщень поки немає" />}
      <ul className="inbox">
        {inbox.items.map((item) => (
          <li key={item.id} className={item.isRead ? undefined : 'is-new'}>
            <Link to={item.link} onClick={() => !item.isRead && read.mutate(item.id)}>
              <strong>{item.title}</strong>
              <span>{item.body}</span>
              <time dateTime={item.createdAt}>{formatDate(item.createdAt)}</time>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

const STATUS_LABEL = {
  active: 'Активна',
  cancelled: 'Скасована, але ще діє',
  expired: 'Завершена',
};

export function SubscriptionTab() {
  const { data: overview, isPending, isError, error } = useApi<SubscriptionOverview>('/me/subscription');
  const refresh = [['me', 'subscription'], ['auth']];
  const cancel = useAction(() => api.delete('/me/subscription'), { refresh, success: 'Підписку скасовано' });
  const resume = useAction(() => api.post('/me/subscription/resume'), {
    refresh,
    success: 'Підписку поновлено',
  });
  if (isPending) return <Loading />;
  if (isError) return <Failure error={error} />;

  const { current, payments } = overview;
  return (
    <>
      <h2 className="section-title">Підписка</h2>
      {current ? (
        <div className="subscription">
          <p className="subscription__plan">{current.planName}</p>
          <p>
            {STATUS_LABEL[current.status]}. {current.isValid ? 'Доступ відкрито до' : 'Діяла до'}{' '}
            {formatFullDate(current.expiresAt)}
          </p>
          <div className="toolbar">
            <Link className="button button--sun" to="/subscribe">
              {current.isValid ? 'Продовжити' : 'Оформити знову'}
            </Link>
            {current.status === 'active' && (
              <button type="button" className="button button--ghost" onClick={() => cancel.mutate()}>
                Скасувати підписку
              </button>
            )}
            {current.status === 'cancelled' && current.isValid && (
              <button type="button" className="button button--ghost" onClick={() => resume.mutate()}>
                Поновити
              </button>
            )}
          </div>
        </div>
      ) : (
        <Empty title="Підписки ще немає">
          <p>З нею відкриваються ексклюзивні фото, відео та статті без реклами.</p>
          <Link className="button button--sun" to="/subscribe">
            Обрати тариф
          </Link>
        </Empty>
      )}
      {payments.length > 0 && (
        <>
          <h2 className="section-title">Платежі</h2>
          <table className="table">
            <thead>
              <tr>
                <th>Дата</th>
                <th>Тариф</th>
                <th>Код операції</th>
                <th>Стан</th>
                <th className="is-number">Сума</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((payment) => (
                <tr key={payment.id}>
                  <td>{formatFullDate(payment.createdAt)}</td>
                  <td>{payment.planName}</td>
                  <td>{payment.reference}</td>
                  <td>{payment.status === 'succeeded' ? 'Оплачено' : 'Відхилено банком'}</td>
                  <td className="is-number">{formatMoney(payment.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </>
  );
}

const NOTIFICATION_SETTINGS = [
  { key: 'notifyIssues', label: 'Вихід нового випуску' },
  { key: 'notifyExclusives', label: 'Ексклюзивні матеріали для передплатників' },
  { key: 'notifyOffers', label: 'Акції партнерів' },
  { key: 'notifyEmail', label: 'Дублювати сповіщення на пошту' },
] as const;

export function SettingsTab() {
  const { user } = useMe();
  return user && <SettingsForm key={user.id} user={user} />;
}

function SettingsForm({ user }: { user: CurrentUser }) {
  const categories = useCategories();
  const [form, setForm] = useState(user);
  const save = useAction(
    async () => {
      const { name, bio, notifyIssues, notifyExclusives, notifyOffers, notifyEmail } = form;
      await api.patch('/me', { name, bio, notifyIssues, notifyExclusives, notifyOffers, notifyEmail });
      await api.put('/me/interests', { categoryIds: form.interests });
    },
    { refresh: [['auth'], ['recommendations']], success: 'Зміни збережено' },
  );
  return (
    <form
      className="settings"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <h2 className="section-title">Профіль</h2>
      <Field label="Ім'я">
        <input
          required
          maxLength={80}
          value={form.name}
          onChange={(event) => setForm({ ...form, name: event.target.value })}
        />
      </Field>
      <Field label="Про себе">
        <textarea
          rows={3}
          maxLength={500}
          value={form.bio}
          onChange={(event) => setForm({ ...form, bio: event.target.value })}
        />
      </Field>
      <InterestPicker
        categories={categories}
        value={form.interests}
        onChange={(interests) => setForm({ ...form, interests })}
      />
      <h2 className="section-title">Про що сповіщати</h2>
      {NOTIFICATION_SETTINGS.map(({ key, label }) => (
        <Toggle
          key={key}
          label={label}
          checked={form[key]}
          onChange={(value) => setForm({ ...form, [key]: value })}
        />
      ))}
      <button className="button" disabled={save.isPending}>
        Зберегти зміни
      </button>
    </form>
  );
}
