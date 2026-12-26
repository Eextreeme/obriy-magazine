import type { ErrorRequestHandler, RequestHandler } from 'express';
import { MulterError } from 'multer';
import { DomainError } from '../../domain/shared/errors.js';
import { Viewer } from '../../domain/shared/Viewer.js';
import type { TokenService, UserRepository } from '../../application/ports.js';
import type { SubscriptionFacade } from '../../application/subscriptions/SubscriptionFacade.js';

export const SESSION_COOKIE = 'session';

/** Визначає читача за cookie. Роль і підписку щоразу бере з бази, тож зміни діють одразу. */
export function identifyViewer(
  tokens: TokenService,
  users: UserRepository,
  subscriptions: SubscriptionFacade,
): RequestHandler {
  return (req, res, next) => {
    const token: unknown = req.cookies?.[SESSION_COOKIE];
    const userId = typeof token === 'string' ? tokens.verify(token) : null;
    const user = userId === null ? null : users.findById(userId);
    res.locals.viewer = user ? Viewer.of(user, subscriptions.hasAccess(user.id)) : Viewer.guest();
    next();
  };
}

/** Єдине місце, де помилки перетворюються на відповіді API. */
export const handleErrors: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);
  const { status, code, message } = describe(error);
  if (status >= 500) console.error(error);
  res.status(status).json({ error: { code, message } });
};

function describe(error: unknown): { status: number; code: string; message: string } {
  if (error instanceof DomainError) return error;
  if (error instanceof MulterError) {
    return { status: 413, code: 'upload_error', message: 'Файл завеликий: дозволено до 20 МБ' };
  }
  const code = (error as { code?: string }).code ?? '';
  if (code === 'SQLITE_CONSTRAINT_FOREIGNKEY') {
    return {
      status: 409,
      code: 'conflict',
      message: "Запис пов'язаний з іншими даними, тому дію не виконано",
    };
  }
  if (code.startsWith('SQLITE_CONSTRAINT')) {
    return { status: 409, code: 'conflict', message: 'Такий запис уже існує' };
  }
  if ((error as { type?: string }).type === 'entity.parse.failed') {
    return { status: 400, code: 'bad_request', message: 'Тіло запиту має бути у форматі JSON' };
  }
  return { status: 500, code: 'internal_error', message: 'Помилка на сервері. Спробуйте ще раз' };
}
