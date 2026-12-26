import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export interface Config {
  port: number;
  siteUrl: string;
  databasePath: string;
  jwtSecret: string;
  isProduction: boolean;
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
  if (isProduction && !env.JWT_SECRET) {
    throw new Error('Для NODE_ENV=production задайте JWT_SECRET у файлі server/.env');
  }

  const port = Number(env.PORT ?? 4000);
  const clientDir = fileURLToPath(new URL('../../client/dist', import.meta.url));
  // Поки інтерфейс не зібрано, сторінки сайту роздає Vite на порту 5173.
  const sitePort = existsSync(clientDir) ? port : 5173;
  return {
    port,
    siteUrl: env.SITE_URL ?? `http://localhost:${sitePort}`,
    databasePath: env.DATABASE_PATH ?? `${serverRoot}data/obriy.db`,
    jwtSecret: env.JWT_SECRET ?? 'local-development-secret',
    isProduction,
    mediaDir: `${serverRoot}media`,
    uploadsDir: `${serverRoot}uploads`,
    clientDir,
  };
}
