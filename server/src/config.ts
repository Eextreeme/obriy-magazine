import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export interface Config {
  port: number;
  siteUrl: string;
  databasePath: string;
  jwtSecret: string;
  /** Пароль облікових записів, з якими наповнюється порожня база. */
  seedPassword: string;
  /** true, якщо сайт працює за nginx, Caddy чи іншим проксі. */
  trustProxy: boolean;
  mediaDir: string;
  uploadsDir: string;
  clientDir: string;
}

const serverRoot = fileURLToPath(new URL('..', import.meta.url));

export function loadConfig(): Config {
  const envFile = `${serverRoot}.env`;
  if (existsSync(envFile)) process.loadEnvFile(envFile);

  const env = process.env;
  const isProduction = env.NODE_ENV === 'production';
  for (const name of ['JWT_SECRET', 'SEED_PASSWORD']) {
    if (isProduction && !env[name]) {
      throw new Error(`Для NODE_ENV=production задайте ${name} у файлі server/.env`);
    }
  }

  const port = Number(env.PORT ?? 4000);
  const clientDir = fileURLToPath(new URL('../../client/dist', import.meta.url));
  // Поки інтерфейс не зібрано, сторінки сайту роздає Vite на порту 5173.
  const sitePort = existsSync(clientDir) ? port : 5173;
  return {
    port,
    siteUrl: env.SITE_URL ?? `http://localhost:${sitePort}`,
    databasePath: env.DATABASE_PATH ?? `${serverRoot}data/obriy.db`,
    jwtSecret: env.JWT_SECRET ?? localSecret(`${serverRoot}data`),
    seedPassword: env.SEED_PASSWORD ?? 'obriy2026',
    trustProxy: env.TRUST_PROXY === 'true',
    mediaDir: `${serverRoot}media`,
    uploadsDir: `${serverRoot}uploads`,
    clientDir,
  };
}

/** Для локального запуску ключ сесій створюється один раз і лежить поруч із базою, поза репозиторієм. */
function localSecret(directory: string): string {
  const file = `${directory}/session.key`;
  if (!existsSync(file)) {
    mkdirSync(directory, { recursive: true });
    writeFileSync(file, randomBytes(32).toString('hex'), { mode: 0o600 });
  }
  return readFileSync(file, 'utf8');
}
