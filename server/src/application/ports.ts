import type { Article, ArticleProps } from '../domain/article/Article.js';
import type { ArticleStatus } from '../domain/article/ArticleState.js';
import type { BlockData } from '../domain/content/ContentNode.js';
import type { Poll } from '../domain/engagement/Poll.js';
import type { Quiz, QuizKind } from '../domain/engagement/Quiz.js';
import type { Issue } from '../domain/issue/Issue.js';
import type { Subscription } from '../domain/subscription/Subscription.js';
import type {
  Campaign,
  Category,
  Collection,
  Comment,
  CommentStatus,
  NotificationTopic,
  Offer,
  Partner,
  Payment,
  Plan,
  StoredNotification,
  User,
} from '../domain/shared/types.js';

/**
 * Порти застосунку: сервіси залежать від цих інтерфейсів, а не від SQLite чи банку
 * (SOLID: Dependency Inversion та Interface Segregation).
 */

export type New<T> = Omit<T, 'id'>;

/** Прості довідники з однаковим набором операцій. */
export interface CrudRepository<T extends { id: number }> {
  findAll(): T[];
  findById(id: number): T | null;
  insert(record: New<T>): T;
  update(id: number, changes: Partial<New<T>>): T;
  delete(id: number): void;
}

// ───────────── Користувачі ─────────────

export interface UserListItem {
  id: number;
  email: string;
  name: string;
  role: User['role'];
  createdAt: string;
  hasSubscription: boolean;
}

export interface UserRepository {
  findById(id: number): User | null;
  findByEmail(email: string): User | null;
  /** Створює користувача разом з інтересами: або все, або нічого. */
  register(user: New<User>, interests: number[]): User;
  update(id: number, changes: Partial<New<User>>): User;
  interestsOf(userId: number): number[];
  setInterests(userId: number, categoryIds: number[]): void;
  /** Хто увімкнув сповіщення на тему; onlySubscribers лишає тільки передплатників. */
  findRecipients(topic: NotificationTopic, onlySubscribers: boolean, now: string): User[];
  list(now: string): UserListItem[];
}

// ───────────── Статті ─────────────

export interface ArticleCard {
  id: number;
  slug: string;
  title: string;
  lead: string;
  coverUrl: string;
  isPremium: boolean;
  readingMinutes: number;
  publishedAt: string | null;
  authorName: string;
  category: Pick<Category, 'id' | 'slug' | 'name' | 'skyColor' | 'landColor'>;
  views: number;
  likes: number;
  comments: number;
}

export interface ArticleFilter {
  categorySlug?: string;
  search?: string;
  premium?: boolean;
  sort?: 'newest' | 'popular';
  page: number;
  limit: number;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pages: number;
}

export interface AdminArticleRow {
  id: number;
  slug: string;
  title: string;
  status: ArticleStatus;
  isPremium: boolean;
  categoryName: string;
  authorName: string;
  views: number;
  updatedAt: string;
}

export interface ArticleRepository {
  findById(id: number): Article | null;
  findBySlug(slug: string): Article | null;
  save(article: Article): Article;
  insert(article: New<ArticleProps>): Article;
  delete(id: number): void;
  slugExists(slug: string): boolean;

  card(id: number): ArticleCard | null;
  cards(ids: number[]): ArticleCard[];
  search(filter: ArticleFilter): Page<ArticleCard>;
  adminList(): AdminArticleRow[];
  /** Опубліковані статті за популярністю, починаючи з дати since. */
  popularSince(since: string, limit: number): ArticleCard[];
  inCategories(categoryIds: number[], excludeIds: number[], limit: number): ArticleCard[];
  publishedBodies(): { slug: string; title: string; content: BlockData[]; isPremium: boolean }[];
}

/** Дії читача зі статтею: перегляди, вподобання, збереження, поширення. */
export interface ReaderActivityRepository {
  addView(articleId: number, userId: number | null, at: string): void;
  history(userId: number, limit: number): { articleId: number; viewedAt: string }[];
  /** Рубрики, які користувач читає найчастіше. */
  favouriteCategories(userId: number, limit: number): number[];

  setLike(articleId: number, userId: number, liked: boolean, at: string): void;
  isLiked(articleId: number, userId: number): boolean;
  likesOf(articleId: number): number;

  setSaved(articleId: number, userId: number, saved: boolean, at: string): void;
  isSaved(articleId: number, userId: number): boolean;
  savedIds(userId: number): number[];

  addShare(articleId: number, network: string, at: string): void;
  sharesOf(articleId: number): number;
}

export interface CommentView extends Comment {
  authorName: string;
  articleTitle: string;
  articleSlug: string;
}

export interface CommentRepository {
  findById(id: number): Comment | null;
  insert(comment: New<Comment>): Comment;
  setStatus(id: number, status: CommentStatus): void;
  delete(id: number): void;
  /** Схвалені коментарі; відповіді на приховані коментарі не потрапляють. */
  approvedFor(articleId: number): CommentView[];
  byStatus(status: CommentStatus): CommentView[];
  countSince(userId: number, since: string): number;
}

// ───────────── Випуски та інтерактив ─────────────

export interface IssueRepository {
  findById(id: number): Issue | null;
  findBySlug(slug: string): Issue | null;
  list(onlyReleased: boolean): Issue[];
  save(issue: Issue): Issue;
  delete(id: number): void;
  nextNumber(): number;
}

export interface PollRepository {
  findById(id: number): Poll | null;
  list(): Poll[];
  insert(
    poll: { question: string; isMultiple: boolean; closesAt: string | null; options: string[] },
    at: string,
  ): Poll;
  close(id: number, at: string): void;
  delete(id: number): void;
  votesOf(pollId: number, userId: number): number[];
  addVotes(pollId: number, optionIds: number[], userId: number, at: string): void;
}

export interface QuizDraft {
  title: string;
  description: string;
  coverUrl: string;
  kind: QuizKind;
  outcomes: {
    code: string;
    minScore: number;
    title: string;
    description: string;
    categoryId: number | null;
  }[];
  questions: { text: string; answers: { text: string; outcomeCode: string; points: number }[] }[];
}

export interface QuizResultRow {
  quizSlug: string;
  quizTitle: string;
  outcomeTitle: string;
  outcomeDescription: string;
  createdAt: string;
}

export interface QuizRepository {
  findById(id: number): Quiz | null;
  findBySlug(slug: string): Quiz | null;
  list(): Quiz[];
  insert(slug: string, draft: QuizDraft, at: string): Quiz;
  delete(id: number): void;
  addResult(quizId: number, outcomeId: number, userId: number, score: number, at: string): void;
  resultsOf(userId: number): QuizResultRow[];
  /** Рубрики, які радять результати тестів користувача. */
  suggestedCategories(userId: number): number[];
}

// ───────────── Кабінет ─────────────

export interface CollectionRepository {
  findById(id: number): Collection | null;
  findByShareCode(code: string): Collection | null;
  listOf(userId: number): (Collection & { articleIds: number[] })[];
  insert(collection: New<Collection>): Collection;
  update(id: number, changes: Partial<New<Collection>>): Collection;
  delete(id: number): void;
  articleIds(id: number): number[];
  addArticle(id: number, articleId: number, at: string): void;
  removeArticle(id: number, articleId: number): void;
}

export interface NotificationRepository {
  insert(notification: New<StoredNotification>): StoredNotification;
  listOf(userId: number, limit: number): StoredNotification[];
  unreadCount(userId: number): number;
  markRead(userId: number, id: number): void;
  markAllRead(userId: number): void;
}

export interface OutboxEmail {
  id: number;
  recipient: string;
  subject: string;
  body: string;
  createdAt: string;
}

export interface OutboxRepository {
  insert(email: New<OutboxEmail>): void;
  list(limit: number): OutboxEmail[];
}

// ───────────── Підписки й партнери ─────────────

export interface SubscriptionRepository {
  findCurrent(userId: number): Subscription | null;
  save(subscription: Subscription): Subscription;
  /** Ще не завершені підписки, строк яких спливає до вказаної дати. */
  findEndingBefore(date: string): Subscription[];
}

export interface PaymentRepository {
  insert(payment: New<Payment>): Payment;
  listOf(userId: number): (Payment & { planName: string })[];
}

export type PlanRepository = CrudRepository<Plan>;
export type CategoryRepository = CrudRepository<Category>;
export type PartnerRepository = CrudRepository<Partner>;

export interface CampaignRepository extends CrudRepository<Campaign> {
  findRunning(now: string, categoryId: number | null): (Campaign & { partnerName: string })[];
  addEvent(campaignId: number, kind: 'impression' | 'click', at: string): void;
}

export interface OfferRepository extends CrudRepository<Offer> {
  findPublished(now: string): (Offer & { partnerName: string })[];
}

// ───────────── Зовнішні служби ─────────────

export interface PaymentRequest {
  /** Сума в копійках. */
  amount: number;
  description: string;
  /** Токен способу оплати. Дані картки до журналу не потрапляють. */
  methodToken: string;
}

export interface PaymentResult {
  succeeded: boolean;
  reference: string;
  message: string;
}

/** Target патерну Adapter: таким журнал хоче бачити будь-який банк. */
export interface PaymentGateway {
  charge(request: PaymentRequest): Promise<PaymentResult>;
}

export interface PasswordHasher {
  hash(password: string): string;
  verify(password: string, hash: string): boolean;
}

export interface TokenService {
  readonly lifetimeSeconds: number;
  issue(userId: number): string;
  verify(token: string): number | null;
}

/** Миттєва доставка сповіщень у відкриті вкладки користувача. */
export interface RealtimeGateway {
  send(userId: number, event: string, data: unknown): void;
}

export interface Clock {
  now(): Date;
}
