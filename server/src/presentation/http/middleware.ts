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
  const { status, code, message, field } = describe(error);
  if (status >= 500) console.error(error);
  res.status(status).json({ error: { code, message, field } });
};

interface ErrorView {
  status: number;
  code: string;
  message: string;
  field?: string;
}

function describe(error: unknown): ErrorView {
  if (error instanceof DomainError) return error;
  if (error instanceof MulterError) {
    return error.code === 'LIMIT_FILE_SIZE'
      ? { status: 413, code: 'too_large', message: 'Файл завеликий: дозволено до 20 МБ' }
      : { status: 400, code: 'bad_request', message: 'Надішліть один файл у полі file' };
  }
  const { code = '', status = 500 } = error as { code?: string; status?: number };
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
  // Помилки самого Express: пошкоджений JSON, завеликий запит, відсутній файл.
  if (status === 404) return { status, code: 'not_found', message: 'Файл не знайдено' };
  if (status === 413) return { status, code: 'too_large', message: 'Запит завеликий' };
  if (status >= 400 && status < 500) return { status, code: 'bad_request', message: 'Неправильний запит' };
  return { status: 500, code: 'internal_error', message: 'Помилка на сервері. Спробуйте ще раз' };
}
