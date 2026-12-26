import { useParams, useSearchParams } from 'react-router';
import { useApi, useCategories } from '../api/hooks';
import type { ArticleCard as Article, Page } from '../api/types';
import { ArticleCard } from '../components/ArticleCard';
import { Empty, Failure, HorizonBanner, horizonColors, Loading } from '../components/ui';
import { plural } from '../format';
import { useTitle } from '../useTitle';

/** Усі статті, рубрика та результати пошуку. Фільтри зберігаються в адресі сторінки. */
export function ArticlesPage() {
  const { rubric } = useParams();
  const [params, setParams] = useSearchParams();
  const categories = useCategories();
  const category = categories.find((item) => item.slug === rubric);
  const query = params.get('q') ?? '';

  const search = new URLSearchParams({ limit: '12', page: params.get('page') ?? '1' });
  if (rubric) search.set('category', rubric);
  for (const key of ['q', 'sort', 'premium']) {
    const value = params.get(key);
    if (value) search.set(key, value);
  }
  const { data, isPending, isError, error } = useApi<Page<Article>>(`/articles?${search}`);
  useTitle(category?.name ?? (query ? `Пошук: ${query}` : 'Статті'));

  const setFilter = (key: string, value: string) =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (value) next.set(key, value);
      else next.delete(key);
      if (key !== 'page') next.delete('page');
      return next;
    });

  return (
    <>
      <HorizonBanner
        title={category?.name ?? (query ? `«${query}»` : 'Статті')}
        colors={category && horizonColors(category)}
      >
        {category?.description ?? (data && plural(data.total, ['матеріал', 'матеріали', 'матеріалів']))}
      </HorizonBanner>

      <section className="section">
        <div className="filters">
          <label>
            Спершу
            <select
              value={params.get('sort') ?? ''}
              onChange={(event) => setFilter('sort', event.target.value)}
            >
              <option value="">нові</option>
              <option value="popular">популярні</option>
            </select>
          </label>
          <label>
            Доступ
            <select
              value={params.get('premium') ?? ''}
              onChange={(event) => setFilter('premium', event.target.value)}
            >
              <option value="">усі матеріали</option>
              <option value="false">безкоштовні</option>
              <option value="true">преміум</option>
            </select>
          </label>
        </div>

        {isPending && <Loading />}
        {isError && <Failure error={error} />}
        {data?.items.length === 0 && (
          <Empty title="Нічого не знайшлося">
            <p>Спробуйте інше слово або приберіть фільтри.</p>
          </Empty>
        )}
        <div className="grid grid--3">
          {data?.items.map((article) => (
            <ArticleCard key={article.id} article={article} />
          ))}
        </div>

        {data && data.pages > 1 && (
          <nav className="pager" aria-label="Сторінки">
            {Array.from({ length: data.pages }, (_, index) => index + 1).map((page) => (
              <button
                key={page}
                type="button"
                aria-current={page === data.page ? 'page' : undefined}
                onClick={() => {
                  setFilter('page', String(page));
                  window.scrollTo(0, 0);
                }}
              >
                {page}
              </button>
            ))}
          </nav>
        )}
      </section>
    </>
  );
}
