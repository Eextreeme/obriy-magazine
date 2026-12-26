import { rmSync } from 'node:fs';
import { loadConfig } from '../../../config.js';
import { ScryptPasswordHasher } from '../../security/security.js';
import { Database } from '../Database.js';
import { seed } from './seed.js';

/** npm run seed: видаляє локальну базу й створює її заново з демонстраційними даними. */
const { databasePath, seedPassword } = loadConfig();
for (const suffix of ['', '-wal', '-shm']) rmSync(databasePath + suffix, { force: true });

seed(Database.getInstance(databasePath).connection, new ScryptPasswordHasher(), seedPassword);
Database.close();
console.log(`Базу створено: ${databasePath}`);
console.log(`Пароль демонстраційних облікових записів: ${seedPassword}`);
