import { EventBus } from './application/events/EventBus.js';
import { NotificationObserver, ReadingStatsObserver } from './application/events/observers.js';
import { EmailChannel, InAppChannel } from './application/notifications/channels.js';
import {
  ExclusiveNotificationCreator,
  IssueNotificationCreator,
  OfferNotificationCreator,
  SubscriptionNotificationCreator,
} from './application/notifications/creators.js';
import type { Clock } from './application/ports.js';
import { PublishedArticleReader } from './application/reading/ArticleReader.js';
import {
  AdsDecorator,
  EngagementDecorator,
  ReadTrackingDecorator,
  RelatedArticlesDecorator,
} from './application/reading/decorators.js';
import { PremiumAccessProxy } from './application/reading/PremiumAccessProxy.js';
import { RecommendationService } from './application/recommendations/RecommendationService.js';
import {
  HistoryStrategy,
  InterestStrategy,
  PopularityStrategy,
  QuizResultStrategy,
} from './application/recommendations/strategies.js';
import {
  AudienceReport,
  CampaignReport,
  ContentReport,
  RevenueReport,
} from './application/reports/reports.js';
import { AdService } from './application/services/AdService.js';
import { ArticleService } from './application/services/ArticleService.js';
import { AuthService } from './application/services/AuthService.js';
import { CollectionService } from './application/services/CollectionService.js';
import { CommentService } from './application/services/CommentService.js';
import { GalleryService } from './application/services/GalleryService.js';
import { IssueService } from './application/services/IssueService.js';
import { OfferService } from './application/services/OfferService.js';
import { PollService } from './application/services/PollService.js';
import { PreviewService } from './application/services/PreviewService.js';
import { QuizService } from './application/services/QuizService.js';
import { SubscriptionFacade } from './application/subscriptions/SubscriptionFacade.js';
import type { Config } from './config.js';
import { createModerationChain } from './domain/comments/CommentModeration.js';
import { MonthlyIssueDirector } from './domain/issue/IssueBuilder.js';
import type { Category, Partner, Plan } from './domain/shared/types.js';
import { Database } from './infrastructure/db/Database.js';
import {
  SqliteCampaignRepository,
  SqliteOfferRepository,
  SqlitePaymentRepository,
  SqliteSubscriptionRepository,
} from './infrastructure/db/repositories/commerce.js';
import {
  SqliteIssueRepository,
  SqlitePollRepository,
  SqliteQuizRepository,
} from './infrastructure/db/repositories/interactive.js';
import {
  SqliteCollectionRepository,
  SqliteCommentRepository,
  SqliteNotificationRepository,
  SqliteOutboxRepository,
  SqliteReaderActivityRepository,
  SqliteUserRepository,
} from './infrastructure/db/repositories/readers.js';
import { SqliteArticleRepository } from './infrastructure/db/repositories/SqliteArticleRepository.js';
import { SqliteReportQueries } from './infrastructure/db/repositories/SqliteReportQueries.js';
import { TableRepository } from './infrastructure/db/TableRepository.js';
import { MediaLibrary } from './infrastructure/media/MediaLibrary.js';
import { SandboxBankApi } from './infrastructure/payments/SandboxBankApi.js';
import { SandboxPaymentAdapter } from './infrastructure/payments/SandboxPaymentAdapter.js';
import { SseHub } from './infrastructure/realtime/SseHub.js';
import { JwtTokenService, ScryptPasswordHasher } from './infrastructure/security/security.js';
import { AdminController } from './presentation/http/controllers/AdminController.js';
import { AuthController } from './presentation/http/controllers/AuthController.js';
import { ContentController } from './presentation/http/controllers/ContentController.js';
import { InteractiveController } from './presentation/http/controllers/InteractiveController.js';
import { ProfileController } from './presentation/http/controllers/ProfileController.js';

/**
 * Composition Root: єдине місце, де створюються об'єкти й визначаються їхні залежності.
 * Решта класів отримує готові залежності через конструктор.
 */
export function compose(config: Config, clock: Clock = { now: () => new Date() }) {
  const database = Database.getInstance(config.databasePath);
  const db = database.connection;

  // Репозиторії
  const users = new SqliteUserRepository(db);
  const articles = new SqliteArticleRepository(db);
  const activity = new SqliteReaderActivityRepository(db);
  const comments = new SqliteCommentRepository(db);
  const collections = new SqliteCollectionRepository(db);
  const notifications = new SqliteNotificationRepository(db);
  const outbox = new SqliteOutboxRepository(db);
  const issues = new SqliteIssueRepository(db);
  const polls = new SqlitePollRepository(db);
  const quizzes = new SqliteQuizRepository(db);
  const subscriptionRepository = new SqliteSubscriptionRepository(db);
  const payments = new SqlitePaymentRepository(db);
  const campaigns = new SqliteCampaignRepository(db);
  const offers = new SqliteOfferRepository(db);
  const categories = new TableRepository<Category>(db, 'categories', 'position, id');
  const plans = new TableRepository<Plan>(db, 'plans', 'price');
  const partners = new TableRepository<Partner>(db, 'partners', 'name');
  const reportQueries = new SqliteReportQueries(db);

  // Зовнішні служби
  const realtime = new SseHub();
  const hasher = new ScryptPasswordHasher();
  const tokens = new JwtTokenService(config.jwtSecret);
  const gateway = new SandboxPaymentAdapter(new SandboxBankApi());
  const media = new MediaLibrary(config.mediaDir, config.uploadsDir);

  // Події та спостерігачі
  const events = new EventBus();
  events.subscribe(new ReadingStatsObserver(activity, clock));
  events.subscribe(
    new NotificationObserver(
      [
        new IssueNotificationCreator(),
        new ExclusiveNotificationCreator(),
        new OfferNotificationCreator(),
        new SubscriptionNotificationCreator(),
      ],
      [new InAppChannel(notifications, realtime, clock), new EmailChannel(outbox, clock, config.siteUrl)],
      users,
      clock,
    ),
  );

  // Сервіси
  const auth = new AuthService(users, hasher, clock);
  const articleService = new ArticleService(articles, events, clock);
  const commentService = new CommentService(comments, articles, createModerationChain(), clock);
  const collectionService = new CollectionService(collections, articles, users, clock);
  const galleries = new GalleryService(articles);
  const previews = new PreviewService(articles, issues);
  const pollService = new PollService(polls, clock);
  const quizService = new QuizService(quizzes, articles, clock);
  const issueService = new IssueService(
    issues, articles, polls, quizzes, pollService, quizService, new MonthlyIssueDirector(), events, clock,
  ); // prettier-ignore
  const offerService = new OfferService(offers, partners, events, clock);
  const ads = new AdService(campaigns, clock);
  const subscriptions = new SubscriptionFacade(
    plans,
    subscriptionRepository,
    payments,
    gateway,
    events,
    clock,
  );
  const recommendations = new RecommendationService(
    [
      new InterestStrategy(users, articles),
      new HistoryStrategy(activity, articles),
      new QuizResultStrategy(quizzes, articles),
      new PopularityStrategy(articles, clock),
    ],
    activity,
  );

  // Читання статті: замісник відповідає за доступ, декоратори додають решту
  const reader = new ReadTrackingDecorator(
    new EngagementDecorator(
      new RelatedArticlesDecorator(
        new AdsDecorator(new PremiumAccessProxy(new PublishedArticleReader(articles)), ads),
        articles,
      ),
      activity,
      config.siteUrl,
    ),
    events,
  );

  const reports = [
    new ContentReport(reportQueries),
    new RevenueReport(reportQueries),
    new CampaignReport(reportQueries),
    new AudienceReport(reportQueries),
  ];

  const controllers = [
    new AuthController(auth, tokens, users, subscriptions, {
      secureCookie: config.siteUrl.startsWith('https://'),
      loginAttempts: 30,
    }),
    new ContentController(
      reader, articles, categories, activity, comments, commentService,
      collectionService, galleries, recommendations, ads, offers, clock,
    ), // prettier-ignore
    new InteractiveController(issueService, pollService, quizService, plans),
    new ProfileController(
      users, articles, activity, collections, collectionService,
      notifications, quizzes, subscriptions, realtime, clock,
    ), // prettier-ignore
    new AdminController({
      articles, articleService, issues, issueService, polls, pollService, quizzes, quizService,
      comments, categories, plans, partners, campaigns, offers, offerService, users, outbox,
      reports, reportQueries, media, clock,
    }), // prettier-ignore
  ];

  return { config, database, controllers, tokens, users, hasher, subscriptions, previews, events };
}

export type Container = ReturnType<typeof compose>;
