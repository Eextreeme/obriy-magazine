import { ConflictError } from '../shared/errors.js';
import type { Subscription } from './Subscription.js';

/**
 * Патерн STATE для підписки: активна → скасована (діє до кінця оплаченого періоду) → завершена.
 */

export type SubscriptionStatus = 'active' | 'cancelled' | 'expired';

export abstract class SubscriptionState {
  abstract readonly status: SubscriptionStatus;
  /** Чи відкриває цей стан ексклюзивні матеріали. */
  abstract readonly grantsAccess: boolean;

  cancel(_subscription: Subscription): void {
    throw new ConflictError('Цю підписку вже скасовано або завершено');
  }

  resume(_subscription: Subscription): void {
    throw new ConflictError('Поновити можна лише скасовану підписку, строк якої ще не минув');
  }

  expire(subscription: Subscription): void {
    subscription.changeState(new ExpiredState());
  }
}

export class ActiveState extends SubscriptionState {
  readonly status = 'active';
  readonly grantsAccess = true;

  override cancel(subscription: Subscription): void {
    subscription.changeState(new CancelledState());
  }
}

export class CancelledState extends SubscriptionState {
  readonly status = 'cancelled';
  readonly grantsAccess = true;

  override resume(subscription: Subscription): void {
    subscription.changeState(new ActiveState());
  }
}

export class ExpiredState extends SubscriptionState {
  readonly status = 'expired';
  readonly grantsAccess = false;

  override expire(): void {
    // Завершена підписка вже в кінцевому стані.
  }
}

const STATES: Record<SubscriptionStatus, () => SubscriptionState> = {
  active: () => new ActiveState(),
  cancelled: () => new CancelledState(),
  expired: () => new ExpiredState(),
};

export function subscriptionStateOf(status: SubscriptionStatus): SubscriptionState {
  return STATES[status]();
}
