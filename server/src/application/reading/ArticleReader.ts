import type { BlockData, MediaCount } from '../../domain/content/ContentNode.js';
import { NotFoundError } from '../../domain/shared/errors.js';
import type { Viewer } from '../../domain/shared/Viewer.js';
import type { ArticleCard, ArticleRepository } from '../ports.js';

export interface AdView {
  campaignId: number;
  partnerName: string;
  title: string;
  text: string;
  imageUrl: string;
}

export interface ShareLink {
  network: string;
  label: string;
  url: string;
}

/** Готова до показу стаття. Поля наприкінці заповнюють декоратори. */
export interface ArticleView {
  article: ArticleCard;
  body: BlockData[];
  /** full: усе відкрито; partial: приховано ексклюзивні розділи; preview: видно лише вступ. */
  access: 'full' | 'partial' | 'preview';
  /** Скільки ексклюзивних фото й відео приховано від цього читача. */
  hiddenMedia: MediaCount;
  ad: AdView | null;
  related: ArticleCard[];
  engagement: { liked: boolean; saved: boolean; shares: number; shareLinks: ShareLink[] };
}

/**
 * Спільний інтерфейс для трьох ролей:
 *   PublishedArticleReader  (Real Subject / Concrete Component) дістає статтю з бази;
 *   PremiumAccessProxy      (Proxy) вирішує, що з неї можна показати;
 *   AdsDecorator та інші    (Decorator) доповнюють результат.
 */
export interface ArticleReader {
  read(slug: string, viewer: Viewer): ArticleView;
}

export class PublishedArticleReader implements ArticleReader {
  constructor(private readonly articles: ArticleRepository) {}

  read(slug: string, viewer: Viewer): ArticleView {
    const article = this.articles.findBySlug(slug);
    // Редакція може переглянути й неопублікований матеріал.
    if (!article || (!article.isPublished && !viewer.isStaff)) {
      throw new NotFoundError('Такої статті немає або її знято з публікації');
    }
    return {
      article: this.articles.card(article.id)!,
      body: article.body.toJSON(),
      access: 'full',
      hiddenMedia: { photos: 0, videos: 0 },
      ad: null,
      related: [],
      engagement: { liked: false, saved: false, shares: 0, shareLinks: [] },
    };
  }
}
