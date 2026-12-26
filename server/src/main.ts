import { createApp } from './app.js';
import { compose } from './composition-root.js';
import { loadConfig } from './config.js';
import { Database } from './infrastructure/db/Database.js';
import { seed } from './infrastructure/db/seed/seed.js';

const HOUR_MS = 60 * 60 * 1000;

const config = loadConfig();
const container = compose(config);

if (container.database.isEmpty) {
  console.log('База порожня: додаю демонстраційні дані…');
  seed(container.database.connection, container.hasher, config.seedPassword);
}

container.subscriptions.checkExpirations();
const timer = setInterval(() => container.subscriptions.checkExpirations(), HOUR_MS);

const server = createApp(container).listen(config.port, (error) => {
  if (error) {
    // Express 5 передає сюди й помилки запуску, наприклад зайнятий порт.
    console.error(`Не вдалося запустити сервер на порту ${config.port}: ${error.message}`);
    process.exit(1);
  }
  console.log(`Сервер «Обрію» працює: http://localhost:${config.port}`);
  console.log(`Документація API:      http://localhost:${config.port}/docs`);
});

function shutdown(): void {
  clearInterval(timer);
  server.close(() => {
    Database.close();
    process.exit(0);
  });
  server.closeAllConnections();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
