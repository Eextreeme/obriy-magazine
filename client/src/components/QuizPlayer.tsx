import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api/client';
import { useAction, useMe } from '../api/hooks';
import type { Quiz, QuizResult } from '../api/types';
import { ArticleCard } from './ArticleCard';

/** Проходження тесту: одне запитання на екран, далі результат і статті за темою. */
export function QuizPlayer({ quiz, compact = false }: { quiz: Quiz; compact?: boolean }) {
  const { user } = useMe();
  const [answers, setAnswers] = useState<number[]>([]);
  const [result, setResult] = useState<QuizResult | null>(null);

  const submit = useAction(
    (answerIds: number[]) => api.post<QuizResult>(`/quizzes/${quiz.slug}/results`, { answerIds }),
    { refresh: [['me', 'quiz-results'], ['recommendations']], onSuccess: setResult },
  );

  const restart = () => {
    setAnswers([]);
    setResult(null);
  };

  const answer = (id: number) => {
    const next = [...answers, id];
    setAnswers(next);
    if (next.length === quiz.questions.length) submit.mutate(next);
  };

  if (result) {
    return (
      <section className="quiz quiz--result" aria-live="polite">
        <p className="quiz__step">
          {result.kind === 'knowledge'
            ? `Ваш результат: ${result.score} з ${result.maxScore}`
            : 'Ваш результат'}
        </p>
        <h3 className="quiz__outcome">{result.title}</h3>
        <p className="quiz__description">{result.description}</p>
        {!user && <p className="quiz__hint">Увійдіть, і результат збережеться в кабінеті.</p>}
        <button type="button" className="button button--ghost" onClick={restart}>
          Пройти ще раз
        </button>
        {!compact && result.articles.length > 0 && (
          <>
            <h4 className="section-title">Почитайте за темою</h4>
            <div className="grid grid--3">
              {result.articles.map((article) => (
                <ArticleCard key={article.id} article={article} />
              ))}
            </div>
          </>
        )}
      </section>
    );
  }

  const question = quiz.questions[answers.length];
  if (!question) {
    return submit.isError ? (
      <section className="quiz">
        <p>Не вдалося порахувати результат.</p>
        <button type="button" className="button" onClick={() => submit.mutate(answers)}>
          Спробувати ще раз
        </button>
      </section>
    ) : (
      <section className="quiz">Рахуємо результат…</section>
    );
  }

  return (
    <section className="quiz">
      <p className="quiz__step">
        Запитання {answers.length + 1} з {quiz.questions.length}
      </p>
      <progress value={answers.length} max={quiz.questions.length} aria-label="Поступ тесту" />
      <h3 className="quiz__question">{question.text}</h3>
      <div className="quiz__answers">
        {question.answers.map((item) => (
          <button key={item.id} type="button" onClick={() => answer(item.id)}>
            {item.text}
          </button>
        ))}
      </div>
      {answers.length > 0 && (
        <button type="button" className="link-button" onClick={() => setAnswers(answers.slice(0, -1))}>
          Повернутися до попереднього
        </button>
      )}
    </section>
  );
}

export function QuizTeaser({ quiz }: { quiz: Quiz }) {
  return (
    <Link className="quiz-teaser" to={`/quiz/${quiz.slug}`}>
      <img src={quiz.coverUrl} alt="" loading="lazy" />
      <span className="quiz-teaser__text">
        <strong>{quiz.title}</strong>
        <span>{quiz.description}</span>
        <span className="button button--sun">Пройти тест</span>
      </span>
    </Link>
  );
}
