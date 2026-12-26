import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { useApi } from '../api/hooks';
import type { IssueCard, IssueItem, IssueView } from '../api/types';
import { PremiumMark } from '../components/ArticleCard';
import { PollCard } from '../components/PollCard';
import { QuizPlayer } from '../components/QuizPlayer';
import { CategoryTag, Empty, Failure, HorizonBanner, horizonColors, Loading } from '../components/ui';
import { plural } from '../format';
import { useTitle } from '../useTitle';

export function IssuesPage() {
  useTitle('Випуски');
  const { data: issues, isPending, isError, error } = useApi<IssueCard[]>('/issues');
  if (isPending) return <Loading />;
  if (isError) return <Failure error={error} />;
  return (
    <>
      <HorizonBanner title="Випуски">Номери, які можна гортати сторінка за сторінкою</HorizonBanner>
      <section className="section">
        {issues.length === 0 && <Empty title="Перший випуск ще готується" />}
        <div className="shelf">
          {issues.map((issue) => (
            <Link key={issue.id} to={`/issue/${issue.slug}`} className="shelf__issue">
              <span className="shelf__cover">
                <img src={issue.coverUrl} alt="" loading="lazy" />
                <span className="shelf__logo">Обрій</span>
                <span className="shelf__title">{issue.title}</span>
              </span>
              <span className="shelf__caption">
                Випуск {issue.number}, {issue.period}
                <br />
                {plural(issue.articlesCount, ['стаття', 'статті', 'статей'])}
              </span>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}

interface Spread {
  title: string;
  content: ReactNode;
}

/** Інтерактивний випуск: розвороти гортаються кнопками, клавішами та жестом. */
export function IssuePage() {
  const { slug } = useParams();
  const { data: issue, isPending, isError, error } = useApi<IssueView>(`/issues/${slug}`);
  useTitle(issue && `${issue.title}, ${issue.period}`);

  if (isPending) return <Loading label="Розгортаємо випуск…" />;
  if (isError) return <Failure error={error} />;
  return <IssueReader key={issue.id} issue={issue} />;
}

function IssueReader({ issue }: { issue: IssueView }) {
  const [page, setPage] = useState(0);
  const [touchStart, setTouchStart] = useState(0);

  const items = issue.sections.flatMap((section) =>
    section.items.map((item) => ({ section: section.title, item })),
  );
  const go = useCallback(
    (next: number) => setPage(Math.max(0, Math.min(items.length + 1, next))),
    [items.length],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) return;
      if (event.key === 'ArrowRight') go(page + 1);
      if (event.key === 'ArrowLeft') go(page - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, page]);

  const spreads: Spread[] = [
    { title: 'Обкладинка', content: <CoverSpread issue={issue} onOpen={() => go(1)} /> },
    {
      title: 'Зміст',
      content: <ContentsSpread issue={issue} items={items.map(({ item }) => item)} onOpen={go} />,
    },
    ...items.map(({ section, item }) => ({
      title: section,
      content: <ItemSpread section={section} item={item} />,
    })),
  ];
  const last = spreads.length - 1;

  return (
    <section
      className="reader"
      aria-roledescription="випуск журналу"
      onTouchStart={(event) => setTouchStart(event.touches[0]!.clientX)}
      onTouchEnd={(event) => {
        if (event.target instanceof HTMLInputElement) return; // повзунок гортає сам
        const distance = event.changedTouches[0]!.clientX - touchStart;
        if (Math.abs(distance) > 60) go(page + (distance < 0 ? 1 : -1));
      }}
    >
      <div className="reader__spread" key={page}>
        {spreads[page]!.content}
      </div>
      <nav className="reader__nav" aria-label="Сторінки випуску">
        <button
          type="button"
          onClick={() => go(page - 1)}
          disabled={page === 0}
          aria-label="Попередня сторінка"
        >
          <ChevronLeft />
        </button>
        <label className="reader__horizon">
          <span aria-live="polite">
            {spreads[page]!.title}, {page + 1} з {spreads.length}
          </span>
          <input
            type="range"
            min={0}
            max={last}
            value={page}
            onChange={(event) => go(Number(event.target.value))}
            aria-label="Сторінка випуску"
          />
        </label>
        <button
          type="button"
          onClick={() => go(page + 1)}
          disabled={page === last}
          aria-label="Наступна сторінка"
        >
          <ChevronRight />
        </button>
      </nav>
    </section>
  );
}

function CoverSpread({ issue, onOpen }: { issue: IssueView; onOpen: () => void }) {
  return (
    <button type="button" className="spread spread--cover" onClick={onOpen} aria-label="Розгорнути випуск">
      <img src={issue.coverUrl} alt="" />
      <span className="spread__logo">Обрій</span>
      <span className="spread__cover-text">
        <span>
          Випуск {issue.number}, {issue.period}
        </span>
        <strong>{issue.title}</strong>
      </span>
    </button>
  );
}

function ContentsSpread({
  issue,
  items,
  onOpen,
}: {
  issue: IssueView;
  items: IssueItem[];
  onOpen: (page: number) => void;
}) {
  return (
    <div className="spread spread--contents">
      <div className="spread__note">
        <h2>Слово редактора</h2>
        <p>{issue.editorNote}</p>
      </div>
      <div>
        <h2>У номері</h2>
        <ol className="contents">
          {items.map((item, index) => (
            <li key={index}>
              <button type="button" onClick={() => onOpen(index + 2)}>
                <span>{index + 3}</span>
                {titleOf(item)}
              </button>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function titleOf(item: IssueItem): string {
  if (item.kind === 'article') return item.article.title;
  return item.kind === 'poll' ? `Опитування: ${item.poll.question}` : `Тест: ${item.quiz.title}`;
}

function ItemSpread({ section, item }: { section: string; item: IssueItem }) {
  if (item.kind === 'article') {
    const { article } = item;
    return (
      <div className="spread spread--article" style={horizonColors(article.category)}>
        <img src={article.coverUrl} alt="" />
        <div className="spread__text">
          <div className="story__meta">
            <CategoryTag category={article.category} linked={false} />
            {article.isPremium && <PremiumMark />}
          </div>
          <h2>{article.title}</h2>
          <p>{article.lead}</p>
          <Link className="button" to={`/article/${article.slug}`}>
            Читати статтю
          </Link>
        </div>
      </div>
    );
  }
  return (
    <div className="spread spread--interactive">
      {item.kind === 'quiz' && <img src={item.quiz.coverUrl} alt="" />}
      <div className="spread__text">
        <h2>{item.kind === 'quiz' ? item.quiz.title : section}</h2>
        {item.kind === 'quiz' ? <QuizPlayer quiz={item.quiz} compact /> : <PollCard poll={item.poll} />}
      </div>
    </div>
  );
}
