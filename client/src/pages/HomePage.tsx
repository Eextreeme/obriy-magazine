import { Link } from 'react-router';
import { useApi, useCategories, useMe } from '../api/hooks';
import type { Ad, ArticleCard as Article, IssueCard, Page, Poll, Quiz, Recommendation } from '../api/types';
import { AdBanner } from '../components/AdBanner';
import { ArticleCard } from '../components/ArticleCard';
import { PollCard } from '../components/PollCard';
import { QuizTeaser } from '../components/QuizPlayer';
import { Failure, horizonColors, Loading } from '../components/ui';
import { useTitle } from '../useTitle';

export function HomePage() {
  useTitle();
  const { user } = useMe();
  const categories = useCategories();
  const latest = useApi<Page<Article>>('/articles?limit=7');
  const { data: issues } = useApi<IssueCard[]>('/issues');
  const { data: polls } = useApi<Poll[]>('/polls');
  const { data: quizzes } = useApi<Quiz[]>('/quizzes');
  const { data: recommendations } = useApi<Recommendation[]>('/recommendations');
  const { data: advertising } = useApi<{ ad: Ad | null }>('/ads/random');

  if (latest.isPending) return <Loading />;
  if (latest.isError) return <Failure error={latest.error} />;

  const issue = issues?.[0];
  const poll = polls?.find((item) => item.isOpen);
  const quiz = quizzes?.at(-1);
  const [main, second, third, ...rest] = latest.data.items;

  return (
    <>
      {issue && <IssueHero issue={issue} />}

      <section className="section">
        <h2 className="section-title">Щойно вийшло</h2>
        <div className="front">
          {main && <ArticleCard article={main} size="hero" />}
          <div className="front__side">
            {[second, third].map((article) => article && <ArticleCard key={article.id} article={article} />)}
          </div>
        </div>
      </section>

      {(poll || quiz) && (
        <section className="band">
          {poll && <PollCard poll={poll} />}
          {quiz && <QuizTeaser quiz={quiz} />}
        </section>
      )}

      <section className="section">
        <div className="grid grid--4">
          {rest.map((article) => (
            <ArticleCard key={article.id} article={article} />
          ))}
        </div>
        <AdBanner ad={advertising?.ad} />
      </section>

      <nav className="rubrics" aria-label="Усі рубрики">
        {categories.map((category) => (
          <Link key={category.id} to={`/rubric/${category.slug}`} style={horizonColors(category)}>
            <span>{category.name}</span>
          </Link>
        ))}
      </nav>

      {recommendations && recommendations.length > 0 && (
        <section className="section">
          <h2 className="section-title">{user ? 'Радимо саме вам' : 'Читають зараз'}</h2>
          <div className="grid grid--3">
            {recommendations.map(({ article, reason }) => (
              <ArticleCard key={article.id} article={article} reason={user ? reason : undefined} size="row" />
            ))}
          </div>
        </section>
      )}
    </>
  );
}

/** Обкладинка номера: назву журналу перетинає лінія обрію між фото та сторінкою. */
function IssueHero({ issue }: { issue: IssueCard }) {
  return (
    <section className="cover" aria-label={`Випуск ${issue.number}: ${issue.title}`}>
      <div className="cover__photo">
        <img src={issue.coverUrl} alt="" fetchPriority="high" />
        <p className="cover__word cover__word--sky">Обрій</p>
      </div>
      <div className="cover__land">
        <p className="cover__word cover__word--land" aria-hidden="true">
          Обрій
        </p>
        <div className="cover__text">
          <div>
            <p className="cover__period">
              Випуск {issue.number}, {issue.period}
            </p>
            <h1 className="cover__title">{issue.title}</h1>
          </div>
          <div>
            <p className="cover__note">{issue.editorNote}</p>
            <Link className="button button--sun" to={`/issue/${issue.slug}`}>
              Гортати випуск
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
