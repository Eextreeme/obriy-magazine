import { Sun } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link, useParams } from 'react-router';
import { useApi, useMe } from '../api/hooks';
import type { ArticleView } from '../api/types';
import { AdBanner } from '../components/AdBanner';
import { ArticleActions } from '../components/ArticleActions';
import { ArticleBlocks } from '../components/ArticleBlocks';
import { ArticleCard, PremiumMark } from '../components/ArticleCard';
import { Comments } from '../components/Comments';
import { CategoryTag, Failure, horizonColors, Loading } from '../components/ui';
import { formatDate, plural } from '../format';
import { useTitle } from '../useTitle';

export function ArticlePage() {
  const { slug } = useParams();
  const { user } = useMe();
  const { data: view, isPending, isError, error } = useApi<ArticleView>(`/articles/${slug}`);
  useTitle(view?.article.title);

  if (isPending) return <Loading />;
  if (isError) return <Failure error={error} />;

  const { article, body, access, ad, related } = view;
  return (
    <article className="article" style={horizonColors(article.category)}>
      <ReadingProgress />
      <header className="article__header">
        <img src={article.coverUrl} alt="" className="article__cover" />
        <div className="article__heading">
          <div className="story__meta">
            <CategoryTag category={article.category} />
            {article.isPremium && <PremiumMark />}
          </div>
          <h1>{article.title}</h1>
          <p className="article__lead">{article.lead}</p>
          <p className="article__byline">
            {article.authorName}, {formatDate(article.publishedAt)}. Читати{' '}
            {plural(article.readingMinutes, ['хвилину', 'хвилини', 'хвилин'])}
          </p>
        </div>
      </header>

      <div className={access === 'preview' ? 'prose prose--preview' : 'prose'}>
        <ArticleBlocks blocks={body} middle={<AdBanner ad={ad} />} />
      </div>

      {access === 'preview' && <Paywall view={view} />}
      {access === 'partial' && <LockedSection view={view} />}

      <div className="article__after">
        <ArticleActions key={`${article.id}-${user?.id}`} view={view} />
        <Comments articleId={article.id} />
      </div>

      {related.length > 0 && (
        <section className="section">
          <h2 className="section-title">Читайте також</h2>
          <div className="grid grid--3">
            {related.map((item) => (
              <ArticleCard key={item.id} article={item} />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}

/** Сонце рухається вздовж лінії обрію разом із прокручуванням. */
function ReadingProgress() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const update = () => {
      const distance = document.documentElement.scrollHeight - window.innerHeight;
      const progress = distance > 0 ? Math.min(1, window.scrollY / distance) : 0;
      ref.current?.style.setProperty('--progress', String(progress));
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  return <div ref={ref} className="reading-progress" aria-hidden="true" />;
}

function describeMedia({ photos, videos }: ArticleView['hiddenMedia']): string {
  return [
    photos > 0 && plural(photos, ['фото', 'фото', 'фото']),
    videos > 0 && plural(videos, ['відео', 'відео', 'відео']),
  ]
    .filter(Boolean)
    .join(' і ');
}

function Paywall({ view }: { view: ArticleView }) {
  const media = describeMedia(view.hiddenMedia);
  return (
    <aside className="paywall">
      <Sun size={28} aria-hidden="true" />
      <h2>Продовження для передплатників</h2>
      <p>Повний текст{media && `, ${media}`} без реклами. Підписку можна скасувати будь-коли.</p>
      <Link className="button button--sun" to="/subscribe">
        Обрати підписку
      </Link>
    </aside>
  );
}

function LockedSection({ view }: { view: ArticleView }) {
  const media = describeMedia(view.hiddenMedia) || 'додатковий розділ';
  return (
    <aside className="paywall paywall--small">
      <Sun size={22} aria-hidden="true" />
      <p>
        <strong>До статті є ексклюзив: {media}.</strong> Його бачать передплатники.
      </p>
      <Link className="button button--sun" to="/subscribe">
        Відкрити
      </Link>
    </aside>
  );
}
