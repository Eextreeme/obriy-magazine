import type { Request, RequestHandler, Response, Router } from 'express';
import type { z, ZodType } from 'zod';
import { DomainError, ForbiddenError, UnauthorizedError } from '../../domain/shared/errors.js';
import type { Viewer } from '../../domain/shared/Viewer.js';

/**
 * Декларативний опис маршруту. З одного опису виходять три речі: обробник Express,
 * перевірка вхідних даних і документація OpenAPI, тому вони не можуть розійтися.
 */

export type Access = 'public' | 'user' | 'editor' | 'admin';

export interface RequestContext<Body, Query> {
  viewer: Viewer;
  /** Поточний користувач; доступний на маршрутах, де access не public. */
  user: Viewer & { id: number };
  body: Body;
  query: Query;
  req: Request;
  res: Response;
  param(name: string): string;
  id(name?: string): number;
}

export interface RouteSpec<Body = unknown, Query = unknown> {
  method: 'get' | 'post' | 'put' | 'patch' | 'delete';
  path: string;
  tag: string;
  summary: string;
  access: Access;
  status?: number;
  body?: ZodType<Body>;
  query?: ZodType<Query>;
  middleware?: RequestHandler[];
  handler(context: RequestContext<Body, Query>): unknown;
}

/** Контролер (GRASP Controller) приймає запити одного розділу API й передає їх сервісам. */
export interface Controller {
  routes(): RouteSpec[];
}

/** Допомагає TypeScript вивести типи body та query зі схем zod. */
export function route<B extends ZodType = ZodType<undefined>, Q extends ZodType = ZodType<undefined>>(
  spec: Omit<RouteSpec, 'body' | 'query' | 'handler'> & {
    body?: B;
    query?: Q;
    handler(context: RequestContext<z.infer<B>, z.infer<Q>>): unknown;
  },
): RouteSpec {
  return spec as unknown as RouteSpec;
}

export function register(router: Router, spec: RouteSpec): void {
  router[spec.method](spec.path, ...(spec.middleware ?? []), async (req: Request, res: Response) => {
    const viewer = res.locals.viewer as Viewer;
    assertAccess(viewer, spec.access);

    const result = await spec.handler({
      viewer,
      user: viewer as Viewer & { id: number },
      body: spec.body ? parse(spec.body, req.body) : undefined,
      query: spec.query ? parse(spec.query, req.query) : undefined,
      req,
      res,
      param: (name) => String(req.params[name]),
      id: (name = 'id') => parseId(req.params[name]),
    });

    if (res.headersSent) return; // потік SSE або файл уже надіслано
    if (result === undefined) res.status(204).end();
    else res.status(spec.status ?? 200).json(result);
  });
}

function assertAccess(viewer: Viewer, access: Access): void {
  if (access === 'public') return;
  if (viewer.id === null) throw new UnauthorizedError();
  if (access === 'editor' && !viewer.isStaff) throw new ForbiddenError();
  if (access === 'admin' && viewer.role !== 'admin') throw new ForbiddenError();
}

function parse<T>(schema: ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value ?? {});
  if (result.success) return result.data;
  const issue = result.error.issues[0];
  const field = issue?.path.join('.');
  throw new DomainError(
    field ? `${issue?.message} (поле ${field})` : 'Неправильні дані',
    422,
    'validation_error',
  );
}

function parseId(value: unknown): number {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) throw new DomainError('Неправильний ідентифікатор');
  return id;
}
