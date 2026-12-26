import type { Viewer } from '../../domain/shared/Viewer.js';
import type { EventBus } from '../events/EventBus.js';
import type { ArticleRepository, ReaderActivityRepository } from '../ports.js';
import type { AdService } from '../services/AdService.js';
import type { ArticleReader, ArticleView } from './ArticleReader.js';
import { buildShareLinks } from './shareLinks.js';

/**
 * Патерн DECORATOR (Декоратор).
 *
 * Базовий декоратор передає виклик обгорнутому об'єкту. Кожен нащадок додає до статті щось одне,
 * а composition-root вирішує, які обгортки й у якому порядку застосувати.
 */
export abstract class ArticleReaderDecorator implements ArticleReader {
  constructor(protected readonly inner: ArticleReader) {}

  read(slug: string, viewer: Viewer): ArticleView {
    return this.inner.read(slug, viewer);
  }
}

/** Додає рекламу партнера для читачів без підписки. */
export class AdsDecorator extends ArticleReaderDecorator {
  constructor(
    inner: ArticleReader,
    private readonly ads: AdService,
  ) {
    super(inner);
  }

  override read(slug: string, viewer: Viewer): ArticleView {
    const view = super.read(slug, viewer);
    return { ...view, ad: this.ads.pick(viewer, view.article.category.id) };
  }
}

/** Додає добірку «Читайте також» з тієї самої рубрики. */
export class RelatedArticlesDecorator extends ArticleReaderDecorator {
  constructor(
    inner: ArticleReader,
    private readonly articles: ArticleRepository,
  ) {
    super(inner);
  }

  override read(slug: string, viewer: Viewer): ArticleView {
    const view = super.read(slug, viewer);
    const { id, category } = view.article;
    return { ...view, related: this.articles.inCategories([category.id], [id], 3) };
  }
}

/** Додає вподобання, збереження та кнопки поширення. */
export class EngagementDecorator extends ArticleReaderDecorator {
  constructor(
    inner: ArticleReader,
    private readonly activity: ReaderActivityRepository,
    private readonly siteUrl: string,
  ) {
    super(inner);
  }

  override read(slug: string, viewer: Viewer): ArticleView {
    const view = super.read(slug, viewer);
    const { id, title } = view.article;
    return {
      ...view,
      engagement: {
        liked: viewer.id !== null && this.activity.isLiked(id, viewer.id),
        saved: viewer.id !== null && this.activity.isSaved(id, viewer.id),
        shares: this.activity.sharesOf(id),
        shareLinks: buildShareLinks(`${this.siteUrl}/article/${slug}`, title),
      },
    };
  }
}

/** Повідомляє шину подій про прочитання, щоб оновилися статистика та історія. */
export class ReadTrackingDecorator extends ArticleReaderDecorator {
  constructor(
    inner: ArticleReader,
    private readonly events: EventBus,
  ) {
    super(inner);
  }

  override read(slug: string, viewer: Viewer): ArticleView {
    const view = super.read(slug, viewer);
    if (!viewer.isStaff) {
      this.events.publish({ type: 'article.read', articleId: view.article.id, userId: viewer.id });
    }
    return view;
  }
}
