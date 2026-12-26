import { useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { api } from '../api/client';
import { useAction, useCategories } from '../api/hooks';
import { Field, horizonColors } from '../components/ui';
import { useTitle } from '../useTitle';

/** Після входу кеш очищується: стаття, реклама й рекомендації залежать від читача. */
function useEnter() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { state } = useLocation() as { state: { from?: string } | null };
  return () => {
    void queryClient.resetQueries();
    navigate(state?.from ?? '/', { replace: true });
  };
}

export function LoginPage() {
  useTitle('Вхід');
  const { state } = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const login = useAction(() => api.post('/auth/login', form), { onSuccess: useEnter() });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    login.mutate();
  };
  return (
    <section className="auth">
      <h1>Вхід</h1>
      <form onSubmit={submit}>
        <Field label="Пошта">
          <input
            type="email"
            required
            autoComplete="email"
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
          />
        </Field>
        <Field label="Пароль">
          <input
            type="password"
            required
            autoComplete="current-password"
            value={form.password}
            onChange={(event) => setForm({ ...form, password: event.target.value })}
          />
        </Field>
        <button className="button" disabled={login.isPending}>
          Увійти
        </button>
      </form>
      <p>
        Ще не з нами?{' '}
        <Link to="/register" state={state}>
          Створити обліковий запис
        </Link>
      </p>
    </section>
  );
}

export function RegisterPage() {
  useTitle('Реєстрація');
  const categories = useCategories();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [interests, setInterests] = useState<number[]>([]);
  const register = useAction(() => api.post('/auth/register', { ...form, interests }), {
    success: 'Вітаємо в «Обрії»!',
    onSuccess: useEnter(),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    register.mutate();
  };
  return (
    <section className="auth">
      <h1>Реєстрація</h1>
      <form onSubmit={submit}>
        <Field label="Ім'я">
          <input
            required
            autoComplete="name"
            maxLength={80}
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
          />
        </Field>
        <Field label="Пошта">
          <input
            type="email"
            required
            autoComplete="email"
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
          />
        </Field>
        <Field label="Пароль" hint="Щонайменше 8 символів">
          <input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={form.password}
            onChange={(event) => setForm({ ...form, password: event.target.value })}
          />
        </Field>
        <InterestPicker value={interests} onChange={setInterests} categories={categories} />
        <button className="button" disabled={register.isPending}>
          Створити обліковий запис
        </button>
      </form>
      <p>
        Уже маєте запис? <Link to="/login">Увійти</Link>
      </p>
    </section>
  );
}

export function InterestPicker({
  value,
  onChange,
  categories,
}: {
  value: number[];
  onChange: (ids: number[]) => void;
  categories: ReturnType<typeof useCategories>;
}) {
  const toggle = (id: number) =>
    onChange(value.includes(id) ? value.filter((item) => item !== id) : [...value, id]);
  return (
    <fieldset className="interests">
      <legend>Що вам цікаво?</legend>
      {categories.map((category) => (
        <label key={category.id} style={horizonColors(category)}>
          <input type="checkbox" checked={value.includes(category.id)} onChange={() => toggle(category.id)} />
          <span>{category.name}</span>
        </label>
      ))}
    </fieldset>
  );
}
