import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../../api/client';
import { useAction, useApi, useCategories } from '../../api/hooks';
import type { Poll, Quiz } from '../../api/types';
import { Field, Loading, Toggle } from '../../components/ui';
import { plural, toDateInput } from '../../format';
import { MediaPicker } from './MediaPicker';
import { RemoveButton } from './RemoveButton';

export function InteractiveAdmin() {
  const { data: polls } = useApi<Poll[]>('/polls');
  const { data: quizzes } = useApi<Quiz[]>('/quizzes');
  const close = useAction((id: number) => api.post(`/admin/polls/${id}/close`), {
    refresh: [['polls']],
    success: 'Голосування завершено',
  });
  const removePoll = useAction((id: number) => api.delete(`/admin/polls/${id}`), {
    refresh: [['polls']],
    success: 'Опитування видалено',
  });
  const removeQuiz = useAction((id: number) => api.delete(`/admin/quizzes/${id}`), {
    refresh: [['quizzes']],
    success: 'Тест видалено',
  });
  if (!polls || !quizzes) return <Loading />;
  return (
    <>
      <div className="toolbar">
        <h1>Опитування</h1>
        <Link className="button" to="/admin/polls/new">
          Нове опитування
        </Link>
      </div>
      <table className="table">
        <thead>
          <tr>
            <th>Запитання</th>
            <th className="is-number">Голосів</th>
            <th>Стан</th>
            <th>Дії</th>
          </tr>
        </thead>
        <tbody>
          {polls.map((poll) => (
            <tr key={poll.id}>
              <td>{poll.question}</td>
              <td className="is-number">{poll.totalVotes}</td>
              <td>
                <span className={poll.isOpen ? 'status status--published' : 'status status--archived'}>
                  {poll.isOpen ? 'Триває' : 'Завершено'}
                </span>
              </td>
              <td className="table__actions">
                {poll.isOpen && (
                  <button type="button" className="link-button" onClick={() => close.mutate(poll.id)}>
                    Завершити
                  </button>
                )}
                <button
                  type="button"
                  className="link-button"
                  onClick={() =>
                    window.confirm('Видалити опитування разом із голосами?') && removePoll.mutate(poll.id)
                  }
                >
                  Видалити
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="toolbar">
        <h1>Тести</h1>
        <Link className="button" to="/admin/quizzes/new">
          Новий тест
        </Link>
      </div>
      <table className="table">
        <thead>
          <tr>
            <th>Назва</th>
            <th>Тип</th>
            <th>Обсяг</th>
            <th>Дії</th>
          </tr>
        </thead>
        <tbody>
          {quizzes.map((quiz) => (
            <tr key={quiz.id}>
              <td>
                <Link to={`/quiz/${quiz.slug}`}>{quiz.title}</Link>
              </td>
              <td>{quiz.kind === 'personality' ? 'Визначає типаж' : 'Перевіряє знання'}</td>
              <td>{plural(quiz.questions.length, ['запитання', 'запитання', 'запитань'])}</td>
              <td>
                <button
                  type="button"
                  className="link-button"
                  onClick={() =>
                    window.confirm('Видалити тест разом із результатами читачів?') &&
                    removeQuiz.mutate(quiz.id)
                  }
                >
                  Видалити
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

export function PollEditorPage() {
  const navigate = useNavigate();
  const [question, setQuestion] = useState('');
  const [isMultiple, setIsMultiple] = useState(false);
  const [lastDay, setLastDay] = useState('');
  const [options, setOptions] = useState(['', '']);
  const save = useAction(
    () =>
      api.post('/admin/polls', {
        question,
        isMultiple,
        options: options.filter((option) => option.trim()),
        closesAt: lastDay ? new Date(`${lastDay}T23:59:59`).toISOString() : null,
      }),
    {
      refresh: [['polls']],
      success: 'Опитування опубліковано',
      onSuccess: () => navigate('/admin/interactive'),
    },
  );
  return (
    <form
      className="editor editor--narrow"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <h1>Нове опитування</h1>
      <Field label="Запитання">
        <input
          required
          maxLength={300}
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
        />
      </Field>
      {options.map((option, index) => (
        <Field key={index} label={`Варіант ${index + 1}`}>
          <input
            required={index < 2}
            maxLength={200}
            value={option}
            onChange={(event) =>
              setOptions(options.map((item, i) => (i === index ? event.target.value : item)))
            }
          />
        </Field>
      ))}
      {options.length < 10 && (
        <button type="button" className="link-button" onClick={() => setOptions([...options, ''])}>
          Додати варіант
        </button>
      )}
      <Toggle label="Можна обрати кілька варіантів" checked={isMultiple} onChange={setIsMultiple} />
      <Field label="Останній день голосування" hint="Залиште порожнім, щоб завершити вручну">
        <input
          type="date"
          min={toDateInput(new Date())}
          value={lastDay}
          onChange={(event) => setLastDay(event.target.value)}
        />
      </Field>
      <button className="button" disabled={save.isPending}>
        Опублікувати опитування
      </button>
    </form>
  );
}

interface OutcomeDraft {
  code: string;
  minScore: number;
  title: string;
  description: string;
  categoryId: number | null;
}

interface AnswerDraft {
  text: string;
  outcomeCode: string;
  points: number;
}

const OUTCOME_CODES = ['a', 'b', 'c', 'd', 'e', 'f'];
const newOutcome = (index: number): OutcomeDraft => ({
  code: OUTCOME_CODES[index]!,
  minScore: index,
  title: '',
  description: '',
  categoryId: null,
});
const newQuestion = () => ({
  text: '',
  answers: [0, 1].map<AnswerDraft>((index) => ({
    text: '',
    outcomeCode: OUTCOME_CODES[index]!,
    points: index === 0 ? 1 : 0,
  })),
});

export function QuizEditorPage() {
  const navigate = useNavigate();
  const categories = useCategories();
  const [info, setInfo] = useState({ title: '', description: '', coverUrl: '' });
  const [kind, setKind] = useState<Quiz['kind']>('personality');
  const [outcomes, setOutcomes] = useState([newOutcome(0), newOutcome(1)]);
  const [questions, setQuestions] = useState([newQuestion()]);
  const isPersonality = kind === 'personality';

  const save = useAction(() => api.post('/admin/quizzes', { ...info, kind, outcomes, questions }), {
    refresh: [['quizzes']],
    success: 'Тест опубліковано',
    onSuccess: () => navigate('/admin/interactive'),
  });
  const addOutcome = () => {
    const free = OUTCOME_CODES.findIndex((code) => !outcomes.some((outcome) => outcome.code === code));
    setOutcomes([...outcomes, newOutcome(free)]);
  };
  /** Відповіді, що вели до видаленого результату, переходять до першого з решти. */
  const removeOutcome = (code: string) => {
    const rest = outcomes.filter((outcome) => outcome.code !== code);
    setOutcomes(rest);
    setQuestions(
      questions.map((question) => ({
        ...question,
        answers: question.answers.map((answer) =>
          answer.outcomeCode === code ? { ...answer, outcomeCode: rest[0]!.code } : answer,
        ),
      })),
    );
  };
  const removeAnswer = (question: number, answer: number) =>
    setQuestions(
      questions.map((item, i) =>
        i === question ? { ...item, answers: item.answers.filter((_, j) => j !== answer) } : item,
      ),
    );
  const changeOutcome = (index: number, part: Partial<OutcomeDraft>) =>
    setOutcomes(outcomes.map((item, i) => (i === index ? { ...item, ...part } : item)));
  const changeAnswer = (question: number, answer: number, part: Partial<AnswerDraft>) =>
    setQuestions(
      questions.map((item, i) =>
        i === question
          ? {
              ...item,
              answers: item.answers.map((value, j) => (j === answer ? { ...value, ...part } : value)),
            }
          : item,
      ),
    );

  return (
    <form
      className="editor editor--narrow"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <h1>Новий тест</h1>
      <Field label="Назва">
        <input
          required
          maxLength={200}
          value={info.title}
          onChange={(event) => setInfo({ ...info, title: event.target.value })}
        />
      </Field>
      <Field label="Опис">
        <textarea
          rows={2}
          maxLength={500}
          value={info.description}
          onChange={(event) => setInfo({ ...info, description: event.target.value })}
        />
      </Field>
      <div className="field">
        <span className="field__label">Обкладинка</span>
        <MediaPicker value={info.coverUrl} onChange={(coverUrl) => setInfo({ ...info, coverUrl })} />
      </div>
      <Field label="Як рахувати результат">
        <select value={kind} onChange={(event) => setKind(event.target.value as Quiz['kind'])}>
          <option value="personality">Визначити типаж за найчастішою відповіддю</option>
          <option value="knowledge">Порахувати бали за правильні відповіді</option>
        </select>
      </Field>

      <h2>Результати</h2>
      {outcomes.map((outcome, index) => (
        <fieldset key={outcome.code} className="block">
          <legend>Результат {index + 1}</legend>
          {outcomes.length > 2 && (
            <RemoveButton
              label={`Прибрати результат ${index + 1}`}
              onClick={() => removeOutcome(outcome.code)}
            />
          )}
          <input
            required
            placeholder="Назва"
            value={outcome.title}
            onChange={(event) => changeOutcome(index, { title: event.target.value })}
          />
          <textarea
            required
            rows={2}
            placeholder="Опис"
            value={outcome.description}
            onChange={(event) => changeOutcome(index, { description: event.target.value })}
          />
          {!isPersonality && (
            <Field label="Від скількох балів">
              <input
                type="number"
                min={0}
                value={outcome.minScore}
                onChange={(event) => changeOutcome(index, { minScore: Number(event.target.value) })}
              />
            </Field>
          )}
          <Field label="Радити статті з рубрики">
            <select
              value={outcome.categoryId ?? ''}
              onChange={(event) => changeOutcome(index, { categoryId: Number(event.target.value) || null })}
            >
              <option value="">Не радити</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </Field>
        </fieldset>
      ))}
      {outcomes.length < OUTCOME_CODES.length && (
        <button type="button" className="link-button" onClick={addOutcome}>
          Додати результат
        </button>
      )}

      <h2>Запитання</h2>
      {questions.map((question, questionIndex) => (
        <fieldset key={questionIndex} className="block">
          <legend>Запитання {questionIndex + 1}</legend>
          {questions.length > 1 && (
            <RemoveButton
              label={`Прибрати запитання ${questionIndex + 1}`}
              onClick={() => setQuestions(questions.filter((_, i) => i !== questionIndex))}
            />
          )}
          <input
            required
            placeholder="Текст запитання"
            value={question.text}
            onChange={(event) =>
              setQuestions(
                questions.map((item, i) =>
                  i === questionIndex ? { ...item, text: event.target.value } : item,
                ),
              )
            }
          />
          {question.answers.map((answer, answerIndex) => (
            <div key={answerIndex} className="answer-row">
              <input
                required
                placeholder={`Відповідь ${answerIndex + 1}`}
                value={answer.text}
                onChange={(event) => changeAnswer(questionIndex, answerIndex, { text: event.target.value })}
              />
              {isPersonality ? (
                <select
                  aria-label="До якого результату веде"
                  value={answer.outcomeCode}
                  onChange={(event) =>
                    changeAnswer(questionIndex, answerIndex, { outcomeCode: event.target.value })
                  }
                >
                  {outcomes.map((outcome, index) => (
                    <option key={outcome.code} value={outcome.code}>
                      {outcome.title || `Результат ${index + 1}`}
                    </option>
                  ))}
                </select>
              ) : (
                <Toggle
                  label="правильна"
                  checked={answer.points > 0}
                  onChange={(correct) =>
                    changeAnswer(questionIndex, answerIndex, { points: correct ? 1 : 0 })
                  }
                />
              )}
              {question.answers.length > 2 && (
                <RemoveButton
                  label={`Прибрати відповідь ${answerIndex + 1}`}
                  onClick={() => removeAnswer(questionIndex, answerIndex)}
                />
              )}
            </div>
          ))}
          <button
            type="button"
            className="link-button"
            onClick={() =>
              setQuestions(
                questions.map((item, i) =>
                  i === questionIndex
                    ? {
                        ...item,
                        answers: [...item.answers, { text: '', outcomeCode: outcomes[0]!.code, points: 0 }],
                      }
                    : item,
                ),
              )
            }
          >
            Додати відповідь
          </button>
        </fieldset>
      ))}
      <button
        type="button"
        className="button button--ghost"
        onClick={() => setQuestions([...questions, newQuestion()])}
      >
        Додати запитання
      </button>
      <button className="button" disabled={save.isPending}>
        Опублікувати тест
      </button>
    </form>
  );
}
