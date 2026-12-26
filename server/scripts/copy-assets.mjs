// tsc копіює лише .ts-файли, тому SQL-схему переносимо в dist окремо.
import { copyFileSync, mkdirSync } from 'node:fs';

mkdirSync('dist/infrastructure/db', { recursive: true });
copyFileSync('src/infrastructure/db/schema.sql', 'dist/infrastructure/db/schema.sql');
