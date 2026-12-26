import type { ZodType } from 'zod';
import type {
  ArticleRepository,
  CampaignRepository,
  CategoryRepository,
  Clock,
  CommentRepository,
  CrudRepository,
  IssueRepository,
  New,
  OfferRepository,
  OutboxRepository,
  PartnerRepository,
  PlanRepository,
  PollRepository,
  QuizRepository,
  UserRepository,
} from '../../../application/ports.js';
import type { ReportQueries } from '../../../application/reports/reports.js';
import type { ReportGenerator } from '../../../application/reports/ReportTemplate.js';
import type { ArticleService } from '../../../application/services/ArticleService.js';
import type { IssueService } from '../../../application/services/IssueService.js';
import type { OfferService } from '../../../application/services/OfferService.js';
import type { PollService } from '../../../application/services/PollService.js';
import type { QuizService } from '../../../application/services/QuizService.js';
import type { Article } from '../../../domain/article/Article.js';
import { ConflictError, NotFoundError } from '../../../domain/shared/errors.js';
import type { MediaStorage } from '../ports.js';
import { route, type Access, type Controller, type RouteSpec } from '../route.js';
import {
  articleActionSchema,
  articleSchema,
  campaignSchema,
  categorySchema,
  commentQuerySchema,
  commentStatusSchema,
  issueSchema,
  offerSchema,
  partnerSchema,
  planSchema,
  pollSchema,
  quizSchema,
  reportQuerySchema,
  roleSchema,
} from '../schemas.js';

export interface AdminDependencies {
  articles: ArticleRepository;
  articleService: ArticleService;
  issues: IssueRepository;
  issueService: IssueService;
  polls: PollRepository;
  pollService: PollService;
  quizzes: QuizRepository;
  quizService: QuizService;
  comments: CommentRepository;
  categories: CategoryRepository;
  plans: PlanRepository;
  partners: PartnerRepository;
  campaigns: CampaignRepository;
  offers: OfferRepository;
  offerService: OfferService;
  users: UserRepository;
  outbox: OutboxRepository;
  reports: ReportGenerator[];
  reportQueries: ReportQueries;
  media: MediaStorage;
  clock: Clock;
}

const TAG = 'Адмін-панель';

/** Адмін-частина: редактори працюють із контентом, адміністратори ще й з налаштуваннями та звітами. */
export class AdminController implements Controller {
  constructor(private readonly deps: AdminDependencies) {}

  routes(): RouteSpec[] {
    const { categories, plans, partners, campaigns, offers } = this.deps;
    return [
      ...this.articleRoutes(),
      ...this.issueRoutes(),
      ...this.interactiveRoutes(),
      ...this.commentRoutes(),
      ...this.crud('categories', 'рубрику', categories, categorySchema, 'admin'),
      ...this.crud('plans', 'тариф', plans, planSchema, 'admin'),
      ...this.crud('partners', 'партнера', partners, partnerSchema, 'admin'),
      ...this.crud('campaigns', 'рекламну кампанію', campaigns, campaignSchema, 'admin'),
      ...this.offerRoutes(offers),
      ...this.userRoutes(),
      ...this.reportRoutes(),
      ...this.mediaRoutes(),
    ];
  }

  /** Однакові маршрути для довідників: перелік, створення, зміна, видалення. */
  private crud<T extends { id: number }>(
    resource: string,
    label: string,
    repository: CrudRepository<T>,
    schema: ZodType,
    access: Access,
    toRecord: (body: New<T>) => New<T> = (body) => body,
  ): RouteSpec[] {
    const path = `/admin/${resource}`;
    return [
      route({
        method: 'get',
        path,
        tag: TAG,
        summary: `Перелік: ${resource}`,
        access,
        handler: () => repository.findAll(),
      }),
      route({
        method: 'post',
        path,
        tag: TAG,
        summary: `Додати ${label}`,
        access,
        status: 201,
        body: schema,
        handler: ({ body }) => repository.insert(toRecord(body as New<T>)),
      }),
      route({
        method: 'put',
        path: `${path}/:id`,
        tag: TAG,
        summary: `Змінити ${label}`,
        access,
        body: schema,
        handler: ({ id, body }) => repository.update(id(), body as Partial<New<T>>),
      }),
      route({
        method: 'delete',
        path: `${path}/:id`,
        tag: TAG,
        summary: `Видалити ${label}`,
        access,
        status: 204,
        handler: ({ id }) => repository.delete(id()),
      }),
    ];
  }

  private articleRoutes(): RouteSpec[] {
    const { articles, articleService } = this.deps;
    return [
      route({
        method: 'get',
        path: '/admin/articles',
        tag: TAG,
        summary: 'Усі матеріали з їхнім станом',
        access: 'editor',
        handler: () => articles.adminList(),
      }),
      route({
        method: 'get',
        path: '/admin/articles/:id',
        tag: TAG,
        summary: 'Матеріал для редагування та доступні дії',
        access: 'editor',
        handler: ({ id }) => toEditable(articleService.get(id())),
      }),
      route({
        method: 'post',
        path: '/admin/articles',
        tag: TAG,
        summary: 'Створити чернетку',
        access: 'editor',
        status: 201,
        body: articleSchema,
        handler: ({ body, user }) => toEditable(articleService.create(body, user.id)),
      }),
      route({
        method: 'put',
        path: '/admin/articles/:id',
        tag: TAG,
        summary: 'Зберегти зміни в матеріалі',
        access: 'editor',
        body: articleSchema,
        handler: ({ id, body }) => toEditable(articleService.update(id(), body)),
      }),
      route({
        method: 'post',
        path: '/admin/articles/:id/transitions',
        tag: TAG,
        summary: 'Змінити стан: submit, publish, reject, archive, restore',
        access: 'editor',
        body: articleActionSchema,
        handler: ({ id, body }) => toEditable(articleService.changeStatus(id(), body.action)),
      }),
      route({
        method: 'delete',
        path: '/admin/articles/:id',
        tag: TAG,
        summary: 'Видалити матеріал',
        access: 'admin',
        status: 204,
        handler: ({ id }) => articleService.delete(id()),
      }),
    ];
  }

  private issueRoutes(): RouteSpec[] {
    const { issues, issueService } = this.deps;
    return [
      route({
        method: 'get',
        path: '/admin/issues',
        tag: TAG,
        summary: 'Усі випуски разом із чернетками',
        access: 'editor',
        handler: () => ({ items: issueService.list(false), nextNumber: issues.nextNumber() }),
      }),
      route({
        method: 'post',
        path: '/admin/issues',
        tag: TAG,
        summary: 'Зібрати випуск вручну',
        access: 'editor',
        status: 201,
        body: issueSchema,
        handler: ({ body }) => issueService.create(body).toProps(),
      }),
      route({
        method: 'post',
        path: '/admin/issues/monthly',
        tag: TAG,
        summary: 'Автоматично зібрати «Журнал місяця» з популярних статей',
        access: 'editor',
        status: 201,
        handler: () => issueService.composeMonthly().toProps(),
      }),
      route({
        method: 'get',
        path: '/admin/issues/:id',
        tag: TAG,
        summary: 'Випуск для редагування',
        access: 'editor',
        handler: ({ id }) => issueService.get(id()).toProps(),
      }),
      route({
        method: 'put',
        path: '/admin/issues/:id',
        tag: TAG,
        summary: 'Змінити чернетку випуску',
        access: 'editor',
        body: issueSchema,
        handler: ({ id, body }) => issueService.update(id(), body).toProps(),
      }),
      route({
        method: 'post',
        path: '/admin/issues/:id/release',
        tag: TAG,
        summary: 'Випустити номер і сповістити читачів',
        access: 'editor',
        handler: ({ id }) => issueService.release(id()).toProps(),
      }),
      route({
        method: 'delete',
        path: '/admin/issues/:id',
        tag: TAG,
        summary: 'Видалити випуск',
        access: 'admin',
        status: 204,
        handler: ({ id }) => issues.delete(id()),
      }),
    ];
  }

  private interactiveRoutes(): RouteSpec[] {
    const { polls, pollService, quizzes, quizService, clock } = this.deps;
    const now = (): string => clock.now().toISOString();
    return [
      route({
        method: 'post',
        path: '/admin/polls',
        tag: TAG,
        summary: 'Створити опитування',
        access: 'editor',
        status: 201,
        body: pollSchema,
        handler: ({ body, viewer }) => pollService.get(polls.insert(body, now()).props.id, viewer),
      }),
      route({
        method: 'post',
        path: '/admin/polls/:id/close',
        tag: TAG,
        summary: 'Завершити голосування',
        access: 'editor',
        handler: ({ id, viewer }) => {
          polls.close(id(), now());
          return pollService.get(id(), viewer);
        },
      }),
      route({
        method: 'delete',
        path: '/admin/polls/:id',
        tag: TAG,
        summary: 'Видалити опитування',
        access: 'editor',
        status: 204,
        handler: ({ id }) => polls.delete(id()),
      }),
      route({
        method: 'post',
        path: '/admin/quizzes',
        tag: TAG,
        summary: 'Створити тест',
        access: 'editor',
        status: 201,
        body: quizSchema,
        handler: ({ body }) => quizService.create(body),
      }),
      route({
        method: 'delete',
        path: '/admin/quizzes/:id',
        tag: TAG,
        summary: 'Видалити тест',
        access: 'editor',
        status: 204,
        handler: ({ id }) => quizzes.delete(id()),
      }),
    ];
  }

  private commentRoutes(): RouteSpec[] {
    const { comments } = this.deps;
    return [
      route({
        method: 'get',
        path: '/admin/comments',
        tag: TAG,
        summary: 'Коментарі за станом модерації',
        access: 'editor',
        query: commentQuerySchema,
        handler: ({ query }) => comments.byStatus(query.status),
      }),
      route({
        method: 'patch',
        path: '/admin/comments/:id',
        tag: TAG,
        summary: 'Схвалити або відхилити коментар',
        access: 'editor',
        status: 204,
        body: commentStatusSchema,
        handler: ({ id, body }) => comments.setStatus(id(), body.status),
      }),
    ];
  }

  private offerRoutes(offers: OfferRepository): RouteSpec[] {
    return [
      ...this.crud('offers', 'акцію', offers, offerSchema, 'admin', (offer) => ({
        ...offer,
        publishedAt: null,
      })),
      route({
        method: 'post',
        path: '/admin/offers/:id/publish',
        tag: TAG,
        summary: 'Опублікувати акцію та сповістити читачів',
        access: 'admin',
        handler: ({ id }) => this.deps.offerService.publish(id()),
      }),
    ];
  }

  private userRoutes(): RouteSpec[] {
    const { users, outbox, clock } = this.deps;
    return [
      route({
        method: 'get',
        path: '/admin/users',
        tag: TAG,
        summary: 'Користувачі та їхні підписки',
        access: 'admin',
        handler: () => users.list(clock.now().toISOString()),
      }),
      route({
        method: 'patch',
        path: '/admin/users/:id',
        tag: TAG,
        summary: 'Змінити роль користувача',
        access: 'admin',
        status: 204,
        body: roleSchema,
        handler: ({ id, body, user }) => {
          if (id() === user.id) throw new ConflictError('Власну роль змінити не можна');
          users.update(id(), { role: body.role });
        },
      }),
      route({
        method: 'get',
        path: '/admin/emails',
        tag: TAG,
        summary: 'Вихідна пошта',
        access: 'admin',
        handler: () => outbox.list(100),
      }),
    ];
  }

  private reportRoutes(): RouteSpec[] {
    const { reports, reportQueries, clock } = this.deps;
    return [
      route({
        method: 'get',
        path: '/admin/dashboard',
        tag: TAG,
        summary: 'Головні показники',
        access: 'editor',
        handler: () => reportQueries.totals(clock.now().toISOString()),
      }),
      route({
        method: 'get',
        path: '/admin/reports',
        tag: TAG,
        summary: 'Доступні звіти',
        access: 'admin',
        handler: () => reports.map(({ code, title }) => ({ code, title })),
      }),
      route({
        method: 'get',
        path: '/admin/reports/:code',
        tag: TAG,
        summary: 'Звіт за період у JSON або CSV',
        access: 'admin',
        query: reportQuerySchema,
        handler: ({ param, query, res }) => {
          const report = reports.find((item) => item.code === param('code'));
          if (!report) throw new NotFoundError('Такого звіту немає');
          const period = { from: query.from, to: query.to };
          if (query.format === 'json') return report.generate(period);
          res.attachment(`${report.code}_${query.from}_${query.to}.csv`);
          res.type('text/csv; charset=utf-8').send(report.toCsv(period));
          return undefined;
        },
      }),
    ];
  }

  private mediaRoutes(): RouteSpec[] {
    const { media } = this.deps;
    return [
      route({
        method: 'get',
        path: '/admin/media',
        tag: TAG,
        summary: 'Фото й відео для статей',
        access: 'editor',
        handler: () => media.list(),
      }),
      route({
        method: 'post',
        path: '/admin/media',
        tag: TAG,
        summary: 'Завантажити файл (multipart/form-data, поле file)',
        access: 'editor',
        status: 201,
        upload: true,
        middleware: [media.receiveFile()],
        handler: ({ req }) => media.describe(req.file),
      }),
    ];
  }
}

function toEditable(article: Article): object {
  return { ...article.toProps(), actions: article.actions };
}
