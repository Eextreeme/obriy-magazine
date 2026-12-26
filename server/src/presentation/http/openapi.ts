import { z } from 'zod';
import type { RouteSpec } from './route.js';

const ACCESS_NOTE: Record<RouteSpec['access'], string> = {
  public: 'Доступно всім.',
  user: 'Потрібен вхід.',
  editor: 'Для редакторів та адміністраторів.',
  admin: 'Лише для адміністраторів.',
};

/** Будує документ OpenAPI 3.0 з тих самих описів маршрутів, які обслуговує Express. */
export function buildOpenApi(specs: RouteSpec[], serverUrl: string): object {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const spec of specs) {
    const path = spec.path.replace(/:(\w+)/g, '{$1}');
    const operation = {
      tags: [spec.tag],
      summary: spec.summary,
      description: ACCESS_NOTE[spec.access],
      ...(spec.access === 'public' ? {} : { security: [{ session: [] }] }),
      parameters: [...pathParameters(spec.path), ...queryParameters(spec)],
      ...requestBody(spec),
      responses: {
        [spec.status ?? 200]: { description: 'Успішно' },
        ...(spec.access === 'public' ? {} : { 401: { description: 'Потрібен вхід' } }),
        ...(spec.body || spec.query ? { 422: { description: 'Неправильні дані' } } : {}),
      },
    };
    (paths[path] ??= {})[spec.method] = operation;
  }

  return {
    openapi: '3.0.3',
    info: {
      title: 'API журналу «Обрій»',
      version: '1.0.0',
      description: 'REST API тематичного онлайн-журналу. Сесія зберігається в cookie після POST /auth/login.',
    },
    servers: [{ url: serverUrl }],
    components: { securitySchemes: { session: { type: 'apiKey', in: 'cookie', name: 'session' } } },
    paths,
  };
}

function requestBody({ body, upload }: RouteSpec): object {
  if (upload) {
    const file = { type: 'object', properties: { file: { type: 'string', format: 'binary' } } };
    return { requestBody: { required: true, content: { 'multipart/form-data': { schema: file } } } };
  }
  if (!body) return {};
  return { requestBody: { required: true, content: { 'application/json': { schema: toSchema(body) } } } };
}

function toSchema(schema: z.ZodType): object {
  return z.toJSONSchema(schema, { target: 'openapi-3.0', io: 'input', unrepresentable: 'any' });
}

function pathParameters(path: string): object[] {
  return [...path.matchAll(/:(\w+)/g)].map(([, name]) => ({
    name,
    in: 'path',
    required: true,
    schema: { type: name?.toLowerCase().endsWith('id') ? 'integer' : 'string' },
  }));
}

function queryParameters(spec: RouteSpec): object[] {
  if (!spec.query) return [];
  const { properties = {}, required = [] } = toSchema(spec.query) as {
    properties?: Record<string, object>;
    required?: string[];
  };
  return Object.entries(properties).map(([name, schema]) => ({
    name,
    in: 'query',
    required: required.includes(name),
    schema,
  }));
}
