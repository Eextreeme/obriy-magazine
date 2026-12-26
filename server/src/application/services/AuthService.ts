import { ConflictError, UnauthorizedError } from '../../domain/shared/errors.js';
import type { User } from '../../domain/shared/types.js';
import type { Clock, PasswordHasher, UserRepository } from '../ports.js';

export interface RegistrationData {
  email: string;
  password: string;
  name: string;
  interests: number[];
}

export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly clock: Clock,
  ) {}

  register({ email, password, name, interests }: RegistrationData): User {
    if (this.users.findByEmail(email)) {
      throw new ConflictError('Користувач із такою поштою вже зареєстрований');
    }
    const user = this.users.insert({
      email,
      name,
      passwordHash: this.hasher.hash(password),
      bio: '',
      role: 'reader',
      notifyIssues: true,
      notifyExclusives: true,
      notifyOffers: true,
      notifyEmail: false,
      createdAt: this.clock.now().toISOString(),
    });
    this.users.setInterests(user.id, interests);
    return user;
  }

  login(email: string, password: string): User {
    const user = this.users.findByEmail(email);
    if (!user || !this.hasher.verify(password, user.passwordHash)) {
      // Однакове повідомлення не видає, чи існує така пошта.
      throw new UnauthorizedError('Неправильна пошта або пароль');
    }
    return user;
  }
}
