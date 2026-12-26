import { Check } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../api/client';
import { useAction, useApi, useMe } from '../api/hooks';
import type { Plan, SubscriptionOverview } from '../api/types';
import { Failure, HorizonBanner, Loading, Modal } from '../components/ui';
import { formatMoney, plural } from '../format';
import { useTitle } from '../useTitle';

const BENEFITS = [
  'Повні тексти всіх преміум-статей',
  'Ексклюзивні фото й відео до матеріалів',
  'Жодної реклами',
  'Сповіщення про нові ексклюзиви',
];

/** Токени навчального банку: дані справжніх карток журнал не запитує. */
const TEST_CARDS = [
  { token: 'tok_success', label: 'Тестова картка: оплата пройде' },
  { token: 'tok_no_funds', label: 'Тестова картка: недостатньо коштів' },
];

export function SubscribePage() {
  useTitle('Підписка');
  const { user } = useMe();
  const navigate = useNavigate();
  const { data: plans, isPending, isError, error } = useApi<Plan[]>('/plans');
  const [chosen, setChosen] = useState<Plan | null>(null);

  if (isPending) return <Loading />;
  if (isError) return <Failure error={error} />;

  const choose = (plan: Plan) =>
    user ? setChosen(plan) : navigate('/login', { state: { from: '/subscribe' } });

  return (
    <>
      <HorizonBanner title="Підписка">
        {user?.hasSubscription
          ? 'Ваша підписка діє. Новий період додасться до поточного'
          : 'Читайте без меж і без реклами'}
      </HorizonBanner>
      <section className="section subscribe">
        <ul className="benefits">
          {BENEFITS.map((benefit) => (
            <li key={benefit}>
              <Check size={20} aria-hidden="true" /> {benefit}
            </li>
          ))}
        </ul>
        <div className="plans">
          {plans.map((plan) => (
            <article key={plan.id} className="plan">
              <h2>{plan.name}</h2>
              <p className="plan__price">{formatMoney(plan.price)}</p>
              <p>
                на {plural(plan.periodDays, ['день', 'дні', 'днів'])}, це{' '}
                {formatMoney(Math.round(plan.price / plan.periodDays))} за день
              </p>
              <p className="muted">{plan.description}</p>
              <button type="button" className="button button--sun" onClick={() => choose(plan)}>
                Обрати
              </button>
            </article>
          ))}
        </div>
      </section>
      {chosen && <Checkout plan={chosen} onClose={() => setChosen(null)} />}
    </>
  );
}

function Checkout({ plan, onClose }: { plan: Plan; onClose: () => void }) {
  const navigate = useNavigate();
  const [token, setToken] = useState(TEST_CARDS[0]!.token);
  const pay = useAction(
    () => api.post<SubscriptionOverview>('/me/subscription', { planCode: plan.code, methodToken: token }),
    {
      refresh: [['auth'], ['me'], ['articles'], ['galleries'], ['ads']],
      // Повідомлення «Підписку оформлено» надійде через потік сповіщень.
      onSuccess: () => {
        onClose();
        navigate('/me/subscription');
      },
    },
  );
  return (
    <Modal title="Тестова оплата" onClose={onClose}>
      <p>
        Тариф «{plan.name}», <strong>{formatMoney(plan.price)}</strong> на{' '}
        {plural(plan.periodDays, ['день', 'дні', 'днів'])}. Гроші не списуються: це навчальний проєкт.
      </p>
      <fieldset className="radio-list">
        <legend>Спосіб оплати</legend>
        {TEST_CARDS.map((card) => (
          <label key={card.token}>
            <input
              type="radio"
              name="card"
              checked={token === card.token}
              onChange={() => setToken(card.token)}
            />
            {card.label}
          </label>
        ))}
      </fieldset>
      {pay.isError && (
        <p className="form-error" role="alert">
          {pay.error.message}
        </p>
      )}
      <button
        type="button"
        className="button button--sun"
        onClick={() => pay.mutate()}
        disabled={pay.isPending}
      >
        {pay.isPending ? "Зв'язуємося з банком…" : `Оплатити ${formatMoney(plan.price)}`}
      </button>
    </Modal>
  );
}
