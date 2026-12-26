import { X } from 'lucide-react';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router';
import type { ApiError } from '../api/client';
import type { CategoryRef } from '../api/types';

/** Кольори рубрики («небо» та «земля») передаються в CSS як змінні. */
export function horizonColors({
  skyColor,
  landColor,
}: Pick<CategoryRef, 'skyColor' | 'landColor'>): CSSProperties {
  return { '--sky': skyColor, '--land': landColor } as CSSProperties;
}

export function CategoryTag({ category, linked = true }: { category: CategoryRef; linked?: boolean }) {
  const content = (
    <>
      <span className="tag__flag" aria-hidden="true" />
      {category.name}
    </>
  );
  return linked ? (
    <Link className="tag" to={`/rubric/${category.slug}`} style={horizonColors(category)}>
      {content}
    </Link>
  ) : (
    <span className="tag" style={horizonColors(category)}>
      {content}
    </span>
  );
}

/** Заголовок, розрізаний лінією обрію: головний прийом айдентики журналу. */
export function HorizonBanner({
  title,
  colors,
  children,
}: {
  title: string;
  colors?: CSSProperties;
  children?: ReactNode;
}) {
  return (
    <header className="horizon" style={colors}>
      <h1 className="horizon__title">{title}</h1>
      {children && <div className="horizon__note">{children}</div>}
    </header>
  );
}

export function Loading({ label = 'Завантажуємо…' }: { label?: string }) {
  return (
    <div className="state" role="status">
      <span className="sunrise" aria-hidden="true" />
      {label}
    </div>
  );
}

export function Failure({ error }: { error: ApiError | null }) {
  return (
    <div className="state" role="alert">
      <p className="state__title">
        {error?.status === 404 ? 'Сторінку не знайдено' : 'Не вдалося завантажити'}
      </p>
      <p>{error?.message}</p>
      <Link className="button button--ghost" to="/">
        На головну
      </Link>
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="state">
      <p className="state__title">{title}</p>
      {children}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      {children}
      {hint && <span className="field__hint">{hint}</span>}
    </label>
  );
}

export function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="toggle">
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>{label}</span>
    </label>
  );
}

/** Модальне вікно на елементі dialog: фокус і клавішу Esc обробляє браузер. */
export function Modal({
  title,
  onClose,
  children,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={wide ? 'modal modal--wide' : 'modal'}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => event.target === ref.current && onClose()}
    >
      <div className="modal__body">
        <header className="modal__header">
          <h2>{title}</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Закрити">
            <X size={20} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
