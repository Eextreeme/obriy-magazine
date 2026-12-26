import type {
  ArticleCard,
  ArticleRepository,
  Clock,
  QuizRepository,
  ReaderActivityRepository,
  UserRepository,
} from '../ports.js';

/**
 * Патерн STRATEGY (Стратегія): різні способи підібрати статті для читача.
 */
export interface RecommendationStrategy {
  /** Пояснення, яке читач бачить біля рекомендації. */
  readonly reason: string;
  pick(userId: number | null, excludeIds: number[], limit: number): ArticleCard[];
}

/** За рубриками, які читач обрав у профілі. */
export class InterestStrategy implements RecommendationStrategy {
  readonly reason = 'За вашими інтересами';

  constructor(
    private readonly users: UserRepository,
    private readonly articles: ArticleRepository,
  ) {}

  pick(userId: number | null, excludeIds: number[], limit: number): ArticleCard[] {
    if (userId === null) return [];
    return this.articles.inCategories(this.users.interestsOf(userId), excludeIds, limit);
  }
}

/** За рубриками, які читач справді відкриває найчастіше. */
export class HistoryStrategy implements RecommendationStrategy {
  readonly reason = 'Схоже на те, що ви читали';

  constructor(
    private readonly activity: ReaderActivityRepository,
    private readonly articles: ArticleRepository,
  ) {}

  pick(userId: number | null, excludeIds: number[], limit: number): ArticleCard[] {
    if (userId === null) return [];
    return this.articles.inCategories(this.activity.favouriteCategories(userId, 2), excludeIds, limit);
  }
}

/** За результатами тестів: кожен типаж пов'язаний із рубрикою. */
export class QuizResultStrategy implements RecommendationStrategy {
  readonly reason = 'За результатом тесту';

  constructor(
    private readonly quizzes: QuizRepository,
    private readonly articles: ArticleRepository,
  ) {}

  pick(userId: number | null, excludeIds: number[], limit: number): ArticleCard[] {
    if (userId === null) return [];
    return this.articles.inCategories(this.quizzes.suggestedCategories(userId), excludeIds, limit);
  }
}

/** Найпопулярніше за місяць. Працює навіть для гостя. */
export class PopularityStrategy implements RecommendationStrategy {
  readonly reason = 'Популярне цього місяця';
  private static readonly WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

  constructor(
    private readonly articles: ArticleRepository,
    private readonly clock: Clock,
  ) {}

  pick(_userId: number | null, excludeIds: number[], limit: number): ArticleCard[] {
    const since = new Date(this.clock.now().getTime() - PopularityStrategy.WINDOW_MS).toISOString();
    return this.articles
      .popularSince(since, limit + excludeIds.length)
      .filter((article) => !excludeIds.includes(article.id))
      .slice(0, limit);
  }
}
