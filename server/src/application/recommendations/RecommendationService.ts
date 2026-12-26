import type { ArticleCard, ReaderActivityRepository } from '../ports.js';
import type { RecommendationStrategy } from './strategies.js';

export interface Recommendation {
  article: ArticleCard;
  reason: string;
}

/**
 * Context патерну Strategy. По черзі бере по одній статті від кожної стратегії,
 * тому добірка різноманітна, а нову стратегію можна додати без змін у цьому класі.
 */
export class RecommendationService {
  constructor(
    private readonly strategies: RecommendationStrategy[],
    private readonly activity: ReaderActivityRepository,
  ) {}

  recommend(userId: number | null, limit = 6): Recommendation[] {
    const alreadyRead = userId === null ? [] : this.activity.history(userId, 50).map((row) => row.articleId);
    const queues = this.strategies.map((strategy) => ({
      reason: strategy.reason,
      articles: strategy.pick(userId, alreadyRead, limit),
    }));

    const result: Recommendation[] = [];
    const taken = new Set<number>();
    while (result.length < limit && queues.some((queue) => queue.articles.length > 0)) {
      for (const queue of queues) {
        const article = queue.articles.shift();
        if (!article || taken.has(article.id) || result.length >= limit) continue;
        taken.add(article.id);
        result.push({ article, reason: queue.reason });
      }
    }
    return result;
  }
}
