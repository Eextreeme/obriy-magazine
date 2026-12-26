import { existsSync } from 'node:fs';
import cookieParser from 'cookie-parser';
import express, { type Express } from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-dist';
import type { Container } from './composition-root.js';
import { NotFoundError } from './domain/shared/errors.js';
import { handleErrors, identifyViewer } from './presentation/http/middleware.js';
import { buildOpenApi } from './presentation/http/openapi.js';
import { register } from './presentation/http/route.js';

export function createApp({ config, controllers, tokens, users, subscriptions }: Container): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          'img-src': ["'self'", 'data:', 'https:'],
          'media-src': ["'self'", 'https:'],
          'frame-src': ['https://www.youtube-nocookie.com'],
          'upgrade-insecure-requests': null, // локально сайт працює через http
        },
      },
    }),
  );

  const specs = controllers.flatMap((controller) => controller.routes());
  const api = express.Router();
  api.use(express.json({ limit: '1mb' }), cookieParser(), identifyViewer(tokens, users, subscriptions));
  api.get('/openapi.json', (_req, res) => {
    res.json(buildOpenApi(specs, '/api'));
  });
  specs.forEach((spec) => register(api, spec));
  api.use(() => {
    throw new NotFoundError('Такої адреси в API немає');
  });
  app.use('/api', api);

  // Swagger UI показує документацію, побудовану з описів маршрутів.
  app.get('/docs/swagger-initializer.js', (_req, res) => {
    res
      .type('js')
      .send(
        "window.ui = SwaggerUIBundle({ url: '/api/openapi.json', dom_id: '#swagger-ui', docExpansion: 'none' });",
      );
  });
  app.use('/docs', express.static(swaggerUi.absolutePath()));
  app.use('/media', express.static(config.mediaDir, { maxAge: '7d' }));
  app.use('/uploads', express.static(config.uploadsDir, { maxAge: '7d' }));

  // Зібраний інтерфейс; під час розробки його роздає Vite.
  if (existsSync(config.clientDir)) {
    app.use(express.static(config.clientDir));
    app.get('/{*path}', (_req, res) => res.sendFile('index.html', { root: config.clientDir }));
  }

  app.use(handleErrors);
  return app;
}
