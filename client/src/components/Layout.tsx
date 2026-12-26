import { Menu, Search, User, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useCategories, useMe } from '../api/hooks';
import { NotificationBell } from './NotificationBell';
import { horizonColors } from './ui';

const SECTIONS = [
  { to: '/articles', label: 'Статті' },
  { to: '/issues', label: 'Випуски' },
  { to: '/galleries', label: 'Галереї' },
  { to: '/polls', label: 'Опитування' },
  { to: '/quizzes', label: 'Тести' },
  { to: '/partners', label: 'Акції' },
];

export function Layout() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return (
    <>
      <a className="skip-link" href="#main">
        До вмісту
      </a>
      <Header />
      <main id="main">
        <Outlet />
      </main>
      <Footer />
    </>
  );
}

function Header() {
  const { user, isPending } = useMe();
  const categories = useCategories();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => setMenuOpen(false), [pathname]);

  return (
    <header className={menuOpen ? 'header is-open' : 'header'}>
      <div className="header__top">
        <Link to="/" className="logo" aria-label="Обрій, на головну">
          Обрій
        </Link>
        <nav className="header__sections" aria-label="Розділи">
          {SECTIONS.map(({ to, label }) => (
            <NavLink key={to} to={to}>
              {label}
            </NavLink>
          ))}
        </nav>
        <SearchForm />
        <div className="header__user">
          {user && <NotificationBell />}
          {!isPending &&
            (user ? (
              <Link to="/me" className="icon-button" aria-label={`Кабінет: ${user.name}`}>
                <User size={20} />
              </Link>
            ) : (
              <Link to="/login" className="header__login">
                Увійти
              </Link>
            ))}
          {user && user.role !== 'reader' && (
            <Link to="/admin" className="button button--small">
              Редакція
            </Link>
          )}
          {!isPending && !user?.hasSubscription && user?.role !== 'editor' && user?.role !== 'admin' && (
            <Link to="/subscribe" className="button button--sun button--small">
              Підписка
            </Link>
          )}
          <button
            type="button"
            className="icon-button header__menu"
            aria-expanded={menuOpen}
            aria-label="Меню"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>
      <nav className="header__rubrics" aria-label="Рубрики">
        {categories.map((category) => (
          <NavLink key={category.id} to={`/rubric/${category.slug}`} style={horizonColors(category)}>
            <span className="tag__flag" aria-hidden="true" />
            {category.name}
          </NavLink>
        ))}
      </nav>
    </header>
  );
}

function SearchForm() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (query.trim()) navigate(`/articles?q=${encodeURIComponent(query.trim())}`);
  };
  return (
    <form className="search" role="search" onSubmit={submit}>
      <Search size={18} aria-hidden="true" />
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Пошук"
        aria-label="Пошук статей"
      />
    </form>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <p className="footer__logo" aria-hidden="true">
        Обрій
      </p>
      <div className="footer__text">
        <p>Журнал про дороги, людей і речі, на які варто подивитися двічі.</p>
        <p>
          Навчальний проєкт. Герої інтерв'ю та бренди вигадані, оплата тестова.{' '}
          <a href="/docs">Документація API</a>
        </p>
      </div>
    </footer>
  );
}
