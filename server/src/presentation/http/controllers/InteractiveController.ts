import type { PlanRepository } from '../../../application/ports.js';
import type { IssueService } from '../../../application/services/IssueService.js';
import type { PollService } from '../../../application/services/PollService.js';
import type { QuizService } from '../../../application/services/QuizService.js';
import { route, type Controller, type RouteSpec } from '../route.js';
import { quizAnswersSchema, voteSchema } from '../schemas.js';

/** Спеціальні випуски, опитування, тести та тарифи. */
export class InteractiveController implements Controller {
  constructor(
    private readonly issues: IssueService,
    private readonly polls: PollService,
    private readonly quizzes: QuizService,
    private readonly plans: PlanRepository,
  ) {}

  routes(): RouteSpec[] {
    return [
      route({
        method: 'get',
        path: '/issues',
        tag: 'Випуски',
        summary: 'Випуски, що вже вийшли',
        access: 'public',
        handler: () => this.issues.list(true),
      }),
      route({
        method: 'get',
        path: '/issues/:slug',
        tag: 'Випуски',
        summary: 'Випуск зі статтями, опитуваннями й тестами',
        access: 'public',
        handler: ({ param, viewer }) => this.issues.read(param('slug'), viewer),
      }),
      route({
        method: 'get',
        path: '/polls',
        tag: 'Інтерактив',
        summary: 'Опитування з результатами',
        access: 'public',
        handler: ({ viewer }) => this.polls.list(viewer),
      }),
      route({
        method: 'post',
        path: '/polls/:id/votes',
        tag: 'Інтерактив',
        summary: 'Проголосувати (один раз на читача)',
        access: 'user',
        status: 201,
        body: voteSchema,
        handler: ({ id, body, user }) => this.polls.vote(id(), body.optionIds, user),
      }),
      route({
        method: 'get',
        path: '/quizzes',
        tag: 'Інтерактив',
        summary: 'Перелік тестів',
        access: 'public',
        handler: () => this.quizzes.list(),
      }),
      route({
        method: 'get',
        path: '/quizzes/:slug',
        tag: 'Інтерактив',
        summary: 'Запитання тесту без правильних відповідей',
        access: 'public',
        handler: ({ param }) => this.quizzes.get(param('slug')),
      }),
      route({
        method: 'post',
        path: '/quizzes/:slug/results',
        tag: 'Інтерактив',
        summary: 'Надіслати відповіді й отримати результат',
        access: 'public',
        status: 201,
        body: quizAnswersSchema,
        handler: ({ param, body, viewer }) => this.quizzes.submit(param('slug'), body.answerIds, viewer),
      }),
      route({
        method: 'get',
        path: '/plans',
        tag: 'Підписка',
        summary: 'Чинні тарифи',
        access: 'public',
        handler: () => this.plans.findAll().filter((plan) => plan.isActive),
      }),
    ];
  }
}
