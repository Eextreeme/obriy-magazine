import type { Article, ArticleDraft } from '../../domain/article/Article.js';
import type { ArticleAction } from '../../domain/article/ArticleState.js';
import { NotFoundError } from '../../domain/shared/errors.js';
import { slugify } from '../../domain/shared/slugify.js';
import type { EventBus } from '../events/EventBus.js';
import type { ArticleRepository, Clock } from '../ports.js';

/** Робота редакції зі статтями: створення, редагування та переходи між станами. */
export class ArticleService {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly events: EventBus,
    private readonly clock: Clock,
  ) {}

  get(id: number): Article {
    const article = this.articles.findById(id);
    if (!article) throw new NotFoundError('Статтю не знайдено');
    return article;
  }

  create(draft: ArticleDraft, authorId: number): Article {
    const now = this.clock.now().toISOString();
    return this.articles.insert({
      ...draft,
      slug: this.uniqueSlug(draft.title),
      authorId,
      status: 'draft',
      publishedAt: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  update(id: number, draft: ArticleDraft): Article {
    const article = this.get(id);
    article.edit(draft, this.clock.now().toISOString());
    return this.articles.save(article);
  }

  changeStatus(id: number, action: ArticleAction): Article {
    const article = this.get(id);
    const isFirstPublication = article.toProps().publishedAt === null;
    article.perform(action, this.clock.now().toISOString());
    const saved = this.articles.save(article);

    if (action === 'publish' && isFirstPublication) {
      const { title, slug } = saved.toProps();
      const { isExclusive } = saved;
      this.events.publish({ type: 'article.published', articleId: id, title, slug, isExclusive });
    }
    return saved;
  }

  delete(id: number): void {
    this.get(id);
    this.articles.delete(id);
  }

  private uniqueSlug(title: string): string {
    const base = slugify(title);
    let slug = base;
    for (let suffix = 2; this.articles.slugExists(slug); suffix += 1) slug = `${base}-${suffix}`;
    return slug;
  }
}
