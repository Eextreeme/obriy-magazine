import { Check } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { api } from '../api/client';
import { useAction, useMe } from '../api/hooks';
import type { Poll } from '../api/types';
import { formatDate, plural } from '../format';

export function PollCard({ poll: initial }: { poll: Poll }) {
  const { user } = useMe();
  const location = useLocation();
  const [chosen, setChosen] = useState<number[]>([]);
  const [voted, setVoted] = useState<Poll | null>(null);
  const poll = voted ?? initial;

  const vote = useAction(() => api.post<Poll>(`/polls/${poll.id}/votes`, { optionIds: chosen }), {
    refresh: [['polls'], ['issues']],
    success: 'Ваш голос зараховано',
    onSuccess: setVoted,
  });

  const showResults = !poll.isOpen || poll.myVotes.length > 0;
  const toggle = (id: number) =>
    setChosen((list) => {
      if (!poll.isMultiple) return [id];
      return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
    });

  return (
    <section className="poll">
      <h3 className="poll__question">{poll.question}</h3>
      {showResults ? (
        <PollResults poll={poll} />
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            vote.mutate();
          }}
        >
          <fieldset>
            <legend>{poll.isMultiple ? 'Можна обрати кілька варіантів' : 'Оберіть один варіант'}</legend>
            {poll.options.map((option) => (
              <label key={option.id} className="poll__option">
                <input
                  type={poll.isMultiple ? 'checkbox' : 'radio'}
                  name={`poll-${poll.id}`}
                  checked={chosen.includes(option.id)}
                  onChange={() => toggle(option.id)}
                />
                <span>{option.text}</span>
              </label>
            ))}
          </fieldset>
          {user ? (
            <button className="button" disabled={chosen.length === 0 || vote.isPending}>
              Проголосувати
            </button>
          ) : (
            <Link className="button" to="/login" state={{ from: location.pathname }}>
              Увійти, щоб проголосувати
            </Link>
          )}
        </form>
      )}
      <p className="poll__footer">
        {plural(poll.totalVotes, ['голос', 'голоси', 'голосів'])}
        {!poll.isOpen && poll.closesAt && `. Голосування завершено ${formatDate(poll.closesAt)}`}
      </p>
    </section>
  );
}

function PollResults({ poll }: { poll: Poll }) {
  const best = Math.max(...poll.options.map((option) => option.votes));
  return (
    <ul className="poll__results">
      {poll.options.map((option) => {
        const percent = poll.totalVotes ? Math.round((option.votes / poll.totalVotes) * 100) : 0;
        return (
          <li key={option.id} className={option.votes === best && best > 0 ? 'is-leading' : undefined}>
            <span className="poll__label">
              {option.text}
              {poll.myVotes.includes(option.id) && <Check size={16} aria-label="ваш голос" />}
            </span>
            <span className="poll__percent">{percent}%</span>
            <span className="poll__bar">
              <span style={{ width: `${percent}%` }} />
            </span>
          </li>
        );
      })}
    </ul>
  );
}
