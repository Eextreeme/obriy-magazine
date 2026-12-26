import type {
  ArticleRepository,
  Clock,
  CollectionRepository,
  NotificationRepository,
  QuizRepository,
  ReaderActivityRepository,
  UserRepository,
} from '../../../application/ports.js';
import type { CollectionService } from '../../../application/services/CollectionService.js';
import type { SubscriptionFacade } from '../../../application/subscriptions/SubscriptionFacade.js';
import { NotFoundError } from '../../../domain/shared/errors.js';
import type { LiveConnections } from '../ports.js';
import { route, type Controller, type RouteSpec } from '../route.js';
import {
  collectionPatchSchema,
  collectionSchema,
  interestsSchema,
  profileSchema,
  subscribeSchema,
} from '../schemas.js';

/** Особистий кабінет читача. Усі маршрути працюють лише з даними поточного користувача. */
export class ProfileController implements Controller {
  constructor(
    private readonly users: UserRepository,
    private readonly articles: ArticleRepository,
    private readonly activity: ReaderActivityRepository,
    private readonly collectionRepository: CollectionRepository,
    private readonly collections: CollectionService,
    private readonly notifications: NotificationRepository,
    private readonly quizzes: QuizRepository,
    private readonly subscriptions: SubscriptionFacade,
    private readonly realtime: LiveConnections,
    private readonly clock: Clock,
  ) {}

  routes(): RouteSpec[] {
    return [
      ...this.profileRoutes(),
      ...this.libraryRoutes(),
      ...this.subscriptionRoutes(),
      ...this.notificationRoutes(),
    ];
  }

  private profileRoutes(): RouteSpec[] {
    const tag = 'Кабінет';
    return [
      route({
        method: 'patch',
        path: '/me',
        tag,
        summary: 'Змінити профіль і налаштування сповіщень',
        access: 'user',
        status: 204,
        body: profileSchema,
        handler: ({ user, body }) => {
          this.users.update(user.id, body);
        },
      }),
      route({
        method: 'put',
        path: '/me/interests',
        tag,
        summary: 'Обрати цікаві рубрики',
        access: 'user',
        status: 204,
        body: interestsSchema,
        handler: ({ user, body }) => this.users.setInterests(user.id, body.categoryIds),
      }),
      route({
        method: 'get',
        path: '/me/history',
        tag,
        summary: 'Нещодавно прочитане',
        access: 'user',
        handler: ({ user }) =>
          this.articles.cards(this.activity.history(user.id, 20).map((row) => row.articleId)),
      }),
      route({
        method: 'get',
        path: '/me/quiz-results',
        tag,
        summary: 'Результати пройдених тестів',
        access: 'user',
        handler: ({ user }) => this.quizzes.resultsOf(user.id),
      }),
    ];
  }

  private libraryRoutes(): RouteSpec[] {
    const tag = 'Кабінет';
    return [
      route({
        method: 'get',
        path: '/me/saved',
        tag,
        summary: 'Збережені статті',
        access: 'user',
        handler: ({ user }) => this.articles.cards(this.activity.savedIds(user.id)),
      }),
      route({
        method: 'put',
        path: '/me/saved/:articleId',
        tag,
        summary: 'Зберегти статтю',
        access: 'user',
        handler: ({ user, id }) => this.setSaved(id('articleId'), user.id, true),
      }),
      route({
        method: 'delete',
        path: '/me/saved/:articleId',
        tag,
        summary: 'Прибрати статтю зі збережених',
        access: 'user',
        handler: ({ user, id }) => this.setSaved(id('articleId'), user.id, false),
      }),
      route({
        method: 'get',
        path: '/me/collections',
        tag,
        summary: 'Мої підбірки',
        access: 'user',
        handler: ({ user }) => this.collectionRepository.listOf(user.id),
      }),
      route({
        method: 'post',
        path: '/me/collections',
        tag,
        summary: 'Створити підбірку',
        access: 'user',
        status: 201,
        body: collectionSchema,
        handler: ({ user, body }) => this.collections.create(user.id, body),
      }),
      route({
        method: 'get',
        path: '/me/collections/:id',
        tag,
        summary: 'Відкрити власну підбірку',
        access: 'user',
        handler: ({ user, id }) => this.collections.openOwn(id(), user.id),
      }),
      route({
        method: 'patch',
        path: '/me/collections/:id',
        tag,
        summary: 'Перейменувати підбірку або змінити доступ',
        access: 'user',
        body: collectionPatchSchema,
        handler: ({ user, id, body }) => this.collections.update(id(), user.id, body),
      }),
      route({
        method: 'delete',
        path: '/me/collections/:id',
        tag,
        summary: 'Видалити підбірку',
        access: 'user',
        status: 204,
        handler: ({ user, id }) => this.collections.delete(id(), user.id),
      }),
      route({
        method: 'put',
        path: '/me/collections/:id/articles/:articleId',
        tag,
        summary: 'Додати статтю до підбірки',
        access: 'user',
        status: 204,
        handler: ({ user, id }) => this.collections.addArticle(id(), user.id, id('articleId')),
      }),
      route({
        method: 'delete',
        path: '/me/collections/:id/articles/:articleId',
        tag,
        summary: 'Прибрати статтю з підбірки',
        access: 'user',
        status: 204,
        handler: ({ user, id }) => this.collections.removeArticle(id(), user.id, id('articleId')),
      }),
    ];
  }

  private subscriptionRoutes(): RouteSpec[] {
    const tag = 'Підписка';
    return [
      route({
        method: 'get',
        path: '/me/subscription',
        tag,
        summary: 'Стан підписки та платежі',
        access: 'user',
        handler: ({ user }) => this.subscriptions.overview(user.id),
      }),
      route({
        method: 'post',
        path: '/me/subscription',
        tag,
        summary: 'Оформити або продовжити підписку (тестова оплата)',
        access: 'user',
        status: 201,
        body: subscribeSchema,
        handler: ({ user, body }) => this.subscriptions.subscribe(user.id, body.planCode, body.methodToken),
      }),
      route({
        method: 'delete',
        path: '/me/subscription',
        tag,
        summary: 'Скасувати підписку; доступ діє до кінця оплаченого періоду',
        access: 'user',
        handler: ({ user }) => this.subscriptions.cancel(user.id),
      }),
      route({
        method: 'post',
        path: '/me/subscription/resume',
        tag,
        summary: 'Поновити скасовану підписку',
        access: 'user',
        handler: ({ user }) => this.subscriptions.resume(user.id),
      }),
    ];
  }

  private notificationRoutes(): RouteSpec[] {
    const tag = 'Сповіщення';
    return [
      route({
        method: 'get',
        path: '/me/notifications',
        tag,
        summary: 'Сповіщення та кількість непрочитаних',
        access: 'user',
        handler: ({ user }) => ({
          unread: this.notifications.unreadCount(user.id),
          items: this.notifications.listOf(user.id, 50),
        }),
      }),
      route({
        method: 'get',
        path: '/me/notifications/stream',
        tag,
        summary: 'Потік нових сповіщень (Server-Sent Events)',
        access: 'user',
        handler: ({ user, res }) => this.realtime.connect(user.id, res),
      }),
      route({
        method: 'put',
        path: '/me/notifications/read',
        tag,
        summary: 'Позначити всі сповіщення прочитаними',
        access: 'user',
        status: 204,
        handler: ({ user }) => this.notifications.markAllRead(user.id),
      }),
      route({
        method: 'put',
        path: '/me/notifications/:id/read',
        tag,
        summary: 'Позначити сповіщення прочитаним',
        access: 'user',
        status: 204,
        handler: ({ user, id }) => this.notifications.markRead(user.id, id()),
      }),
    ];
  }

  private setSaved(articleId: number, userId: number, saved: boolean): object {
    if (!this.articles.findById(articleId)?.isPublished) throw new NotFoundError('Статтю не знайдено');
    this.activity.setSaved(articleId, userId, saved, this.clock.now().toISOString());
    return { saved };
  }
}
