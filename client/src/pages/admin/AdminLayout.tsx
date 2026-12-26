import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router';
import { useApi, useMe } from '../../api/hooks';
import { Loading } from '../../components/ui';
import { formatNumber } from '../../format';
import { useTitle } from '../../useTitle';

const CONTENT = [
  { to: '/admin', label: 'Огляд', end: true },
  { to: '/admin/articles', label: 'Статті' },
  { to: '/admin/issues', label: 'Випуски' },
  { to: '/admin/interactive', label: 'Опитування й тести' },
  { to: '/admin/comments', label: 'Коментарі' },
];

const MANAGEMENT = [
  { to: '/admin/reports', label: 'Звіти' },
  { to: '/admin/categories', label: 'Рубрики' },
  { to: '/admin/plans', label: 'Тарифи' },
  { to: '/admin/partners', label: 'Партнери' },
  { to: '/admin/campaigns', label: 'Реклама' },
  { to: '/admin/offers', label: 'Акції' },
  { to: '/admin/users', label: 'Користувачі' },
  { to: '/admin/emails', label: 'Вихідна пошта' },
];

export function AdminLayout() {
  useTitle('Редакція');
  const { user, isPending } = useMe();
  const { pathname } = useLocation();
  if (isPending) return <Loading />;
  if (!user) return <Navigate to="/login" state={{ from: pathname }} replace />;
  if (user.role === 'reader') return <Navigate to="/" replace />;

  const links = (items: typeof CONTENT) =>
    items.map(({ to, label, ...rest }) => (
      <NavLink key={to} to={to} {...rest}>
        {label}
      </NavLink>
    ));
  return (
    <div className="admin">
      <aside className="admin__menu">
        <Link to="/" className="logo" aria-label="Обрій, на сайт">
          Обрій
        </Link>
        <nav aria-label="Контент">{links(CONTENT)}</nav>
        {user.role === 'admin' && <nav aria-label="Керування">{links(MANAGEMENT)}</nav>}
        <p className="admin__user">
          {user.name}
          <br />
          <Link to="/me">Мій кабінет</Link>
        </p>
      </aside>
      <main className="admin__main">
        <Outlet />
      </main>
    </div>
  );
}

const TOTALS: { key: string; label: string; to: string }[] = [
  { key: 'onReview', label: 'Статей на перевірці', to: '/admin/articles' },
  { key: 'pendingComments', label: 'Коментарів чекають модерації', to: '/admin/comments' },
  { key: 'published', label: 'Опублікованих статей', to: '/admin/articles' },
  { key: 'readers', label: 'Читачів', to: '/admin/users' },
  { key: 'subscribers', label: 'Передплатників', to: '/admin/reports' },
];

export function OverviewPage() {
  const { user } = useMe();
  const { data } = useApi<Record<string, number>>('/admin/dashboard');
  if (!data) return <Loading />;
  return (
    <>
      <h1>Огляд</h1>
      <dl className="totals">
        {TOTALS.map(({ key, label, to }) => {
          const isOpenForEditor = to === '/admin/articles' || to === '/admin/comments';
          return (
            <div key={key}>
              <dt>{user?.role === 'admin' || isOpenForEditor ? <Link to={to}>{label}</Link> : label}</dt>
              <dd>{formatNumber(data[key] ?? 0)}</dd>
            </div>
          );
        })}
      </dl>
    </>
  );
}
