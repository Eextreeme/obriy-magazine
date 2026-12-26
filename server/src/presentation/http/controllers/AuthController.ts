import type { Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import type { TokenService, UserRepository } from '../../../application/ports.js';
import type { AuthService } from '../../../application/services/AuthService.js';
import type { SubscriptionFacade } from '../../../application/subscriptions/SubscriptionFacade.js';
import type { User } from '../../../domain/shared/types.js';
import { SESSION_COOKIE } from '../middleware.js';
import { route, type Controller, type RouteSpec } from '../route.js';
import { loginSchema, registerSchema } from '../schemas.js';

export class AuthController implements Controller {
  constructor(
    private readonly auth: AuthService,
    private readonly tokens: TokenService,
    private readonly users: UserRepository,
    private readonly subscriptions: SubscriptionFacade,
    private readonly options: { secureCookie: boolean; loginAttempts: number },
  ) {}

  routes(): RouteSpec[] {
    const limiter = rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: this.options.loginAttempts,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: { code: 'too_many_requests', message: 'Забагато спроб. Спробуйте за 15 хвилин' } },
    });

    return [
      route({
        method: 'post',
        path: '/auth/register',
        tag: 'Вхід',
        summary: 'Зареєструвати читача',
        access: 'public',
        status: 201,
        body: registerSchema,
        middleware: [limiter],
        handler: ({ body, res }) => this.startSession(res, this.auth.register(body)),
      }),
      route({
        method: 'post',
        path: '/auth/login',
        tag: 'Вхід',
        summary: 'Увійти',
        access: 'public',
        body: loginSchema,
        middleware: [limiter],
        handler: ({ body, res }) => this.startSession(res, this.auth.login(body.email, body.password)),
      }),
      route({
        method: 'post',
        path: '/auth/logout',
        tag: 'Вхід',
        summary: 'Вийти',
        access: 'public',
        status: 204,
        handler: ({ res }) => {
          res.clearCookie(SESSION_COOKIE);
        },
      }),
      route({
        method: 'get',
        path: '/auth/me',
        tag: 'Вхід',
        summary: 'Поточний користувач або null для гостя',
        access: 'public',
        handler: ({ viewer }) => ({
          user: viewer.id === null ? null : this.toPublic(this.users.findById(viewer.id)!),
        }),
      }),
    ];
  }

  private startSession(res: Response, user: User): object {
    res.cookie(SESSION_COOKIE, this.tokens.issue(user.id), {
      httpOnly: true, // скрипти сторінки не можуть прочитати сесію
      sameSite: 'lax', // чужі сайти не надсилають запити від імені читача
      secure: this.options.secureCookie,
      maxAge: this.tokens.lifetimeSeconds * 1000,
    });
    return { user: this.toPublic(user) };
  }

  private toPublic({ passwordHash: _hidden, ...user }: User): object {
    return {
      ...user,
      interests: this.users.interestsOf(user.id),
      hasSubscription: this.subscriptions.hasAccess(user.id),
    };
  }
}
