import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { PasswordHasher, TokenService } from '../../application/ports.js';

/** Паролі зберігаються як scrypt-хеш з унікальною сіллю: «сіль:хеш». */
export class ScryptPasswordHasher implements PasswordHasher {
  private static readonly KEY_LENGTH = 64;

  hash(password: string): string {
    const salt = randomBytes(16).toString('hex');
    return `${salt}:${this.derive(password, salt).toString('hex')}`;
  }

  verify(password: string, stored: string): boolean {
    const [salt, hash] = stored.split(':');
    if (!salt || !hash) return false;
    return timingSafeEqual(Buffer.from(hash, 'hex'), this.derive(password, salt));
  }

  private derive(password: string, salt: string): Buffer {
    return scryptSync(password, salt, ScryptPasswordHasher.KEY_LENGTH);
  }
}

export class JwtTokenService implements TokenService {
  readonly lifetimeSeconds = 7 * 24 * 60 * 60;

  constructor(private readonly secret: string) {}

  issue(userId: number): string {
    return jwt.sign({}, this.secret, {
      subject: String(userId),
      expiresIn: this.lifetimeSeconds,
    });
  }

  verify(token: string): number | null {
    try {
      return Number(jwt.verify(token, this.secret, { algorithms: ['HS256'] }).sub);
    } catch {
      return null;
    }
  }
}
