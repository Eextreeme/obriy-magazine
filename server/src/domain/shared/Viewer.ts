import type { Role } from './types.js';

/**
 * Той, хто зараз звертається до системи. Гість має id = null.
 * Правила доступу зібрані тут (GRASP Information Expert), а не розкидані по сервісах.
 */
export class Viewer {
  private constructor(
    readonly id: number | null,
    readonly role: Role | 'guest',
    readonly hasSubscription: boolean,
  ) {}

  static guest(): Viewer {
    return new Viewer(null, 'guest', false);
  }

  static of(user: { id: number; role: Role }, hasSubscription: boolean): Viewer {
    return new Viewer(user.id, user.role, hasSubscription);
  }

  get isStaff(): boolean {
    return this.role === 'editor' || this.role === 'admin';
  }

  /** Ексклюзивні матеріали бачать передплатники та редакція. */
  get canReadExclusive(): boolean {
    return this.hasSubscription || this.isStaff;
  }

  /** Рекламу бачать усі, крім передплатників. */
  get seesAds(): boolean {
    return !this.hasSubscription;
  }
}
