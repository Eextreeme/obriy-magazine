import { Copy } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { useApi } from '../api/hooks';
import type { CollectionView, GalleryView, Offer, Poll, Quiz } from '../api/types';
import { ArticleCard } from '../components/ArticleCard';
import { Gallery } from '../components/Gallery';
import { PollCard } from '../components/PollCard';
import { QuizPlayer, QuizTeaser } from '../components/QuizPlayer';
import { useToast } from '../components/Toast';
import { Empty, Failure, HorizonBanner, Loading } from '../components/ui';
import { formatFullDate } from '../format';
import { useTitle } from '../useTitle';

export function PollsPage() {
  useTitle('Опитування');
  const { data: polls, isPending, isError, error } = useApi<Poll[]>('/polls');
  if (isPending) return <Loading />;
  if (isError) return <Failure error={error} />;
  return (
    <>
      <HorizonBanner title="Опитування">
        Один читач, один голос. Результати видно одразу після голосування
      </HorizonBanner>
      <section className="section polls">
        {polls.map((poll) => (
          <PollCard key={poll.id} poll={poll} />
        ))}
        {polls.length === 0 && <Empty title="Опитувань поки немає" />}
      </section>
    </>
  );
}

export function QuizzesPage() {
  useTitle('Тести');
  const { data: quizzes, isPending, isError, error } = useApi<Quiz[]>('/quizzes');
  if (isPending) return <Loading />;
  if (isError) return <Failure error={error} />;
  return (
    <>
      <HorizonBanner title="Тести">Кілька запитань, щоб дізнатися щось про себе</HorizonBanner>
      <section className="section quiz-list">
        {quizzes.map((quiz) => (
          <QuizTeaser key={quiz.id} quiz={quiz} />
        ))}
        {quizzes.length === 0 && <Empty title="Тестів поки немає" />}
      </section>
    </>
  );
}

export function QuizPage() {
  const { slug } = useParams();
  const { data: quiz, isPending, isError, error } = useApi<Quiz>(`/quizzes/${slug}`);
  useTitle(quiz?.title);
  if (isPending) return <Loading />;
  if (isError) return <Failure error={error} />;
  return (
    <>
      <HorizonBanner title={quiz.title}>{quiz.description}</HorizonBanner>
      <section className="section">
        <QuizPlayer key={quiz.id} quiz={quiz} />
      </section>
    </>
  );
}

export function GalleriesPage() {
  useTitle('Галереї');
  const { data: galleries, isPending, isError, error } = useApi<GalleryView[]>('/galleries');
  if (isPending) return <Loading />;
  if (isError) return <Failure error={error} />;
  return (
    <>
      <HorizonBanner title="Галереї">Фотоісторії з наших статей</HorizonBanner>
      <section className="section galleries">
        {galleries.map((gallery, index) => (
          <div key={index}>
            <Gallery title={gallery.title} photos={gallery.photos} />
            <Link to={`/article/${gallery.articleSlug}`}>{gallery.photos[0]?.articleTitle}</Link>
          </div>
        ))}
        {galleries.length === 0 && <Empty title="Галерей поки немає" />}
      </section>
    </>
  );
}

export function PartnersPage() {
  useTitle('Акції партнерів');
  const toast = useToast();
  const { data: offers, isPending, isError, error } = useApi<Offer[]>('/offers');
  if (isPending) return <Loading />;
  if (isError) return <Failure error={error} />;
  const copy = async (code: string) => {
    await navigator.clipboard.writeText(code);
    toast(`Промокод ${code} скопійовано`);
  };
  return (
    <>
      <HorizonBanner title="Акції">Пропозиції партнерів журналу для читачів</HorizonBanner>
      <section className="section offers">
        {offers.length === 0 && <Empty title="Зараз чинних акцій немає" />}
        {offers.map((offer) => (
          <article key={offer.id} className="offer">
            <div>
              <p className="offer__partner">{offer.partnerName}</p>
              <h2>{offer.title}</h2>
              <p>{offer.description}</p>
              <p className="muted">Діє до {formatFullDate(offer.validUntil)}</p>
            </div>
            <button type="button" className="offer__code" onClick={() => copy(offer.promoCode)}>
              <strong>{offer.promoCode}</strong>
              <span>
                <Copy size={14} aria-hidden="true" /> Скопіювати
              </span>
            </button>
          </article>
        ))}
      </section>
    </>
  );
}

/** Чужа підбірка, відкрита за посиланням. */
export function SharedCollectionPage() {
  const { code } = useParams();
  const { data: collection, isPending, isError, error } = useApi<CollectionView>(`/collections/${code}`);
  useTitle(collection?.title);
  if (isPending) return <Loading />;
  if (isError) return <Failure error={error} />;
  return (
    <>
      <HorizonBanner title={collection.title}>
        {collection.description && `${collection.description}. `}Підбірку склав читач {collection.ownerName}
      </HorizonBanner>
      <section className="section">
        <div className="grid grid--3">
          {collection.articles.map((article) => (
            <ArticleCard key={article.id} article={article} />
          ))}
        </div>
        {collection.articles.length === 0 && <Empty title="У підбірці поки порожньо" />}
      </section>
    </>
  );
}
