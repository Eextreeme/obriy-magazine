import type { DomainEvent, EventOf, EventType } from '../../domain/events.js';
import {
  ExclusiveNotification,
  IssueNotification,
  OfferNotification,
  SubscriptionNotification,
  type Notification,
} from './Notification.js';

/**
 * Патерн FACTORY METHOD (Фабричний метод).
 *
 * notificationFor() містить спільну логіку, а те, яке саме сповіщення створити,
 * вирішують нащадки у фабричному методі createNotification().
 */
export abstract class NotificationCreator<T extends EventType = EventType> {
  abstract readonly eventTypes: readonly T[];

  notificationFor(event: DomainEvent): Notification | null {
    if (!(this.eventTypes as readonly EventType[]).includes(event.type)) return null;
    return this.createNotification(event as EventOf<T>);
  }

  /** Фабричний метод. null означає, що подія не варта сповіщення. */
  protected abstract createNotification(event: EventOf<T>): Notification | null;
}

export class IssueNotificationCreator extends NotificationCreator<'issue.released'> {
  readonly eventTypes = ['issue.released'] as const;

  protected createNotification(event: EventOf<'issue.released'>): Notification {
    return new IssueNotification(event);
  }
}

export class ExclusiveNotificationCreator extends NotificationCreator<'article.published'> {
  readonly eventTypes = ['article.published'] as const;

  protected createNotification(event: EventOf<'article.published'>): Notification | null {
    return event.isExclusive ? new ExclusiveNotification(event) : null;
  }
}

export class OfferNotificationCreator extends NotificationCreator<'offer.published'> {
  readonly eventTypes = ['offer.published'] as const;

  protected createNotification(event: EventOf<'offer.published'>): Notification {
    return new OfferNotification(event);
  }
}

type SubscriptionEvent = 'subscription.started' | 'subscription.ending' | 'subscription.expired';

export class SubscriptionNotificationCreator extends NotificationCreator<SubscriptionEvent> {
  readonly eventTypes = ['subscription.started', 'subscription.ending', 'subscription.expired'] as const;

  protected createNotification(event: EventOf<SubscriptionEvent>): Notification {
    switch (event.type) {
      case 'subscription.started':
        return new SubscriptionNotification(
          event.userId,
          'Підписку оформлено',
          `Тариф «${event.planName}» діє до ${formatDate(event.expiresAt)}. Реклами більше немає.`,
        );
      case 'subscription.ending':
        return new SubscriptionNotification(
          event.userId,
          'Підписка скоро завершиться',
          `Доступ до ексклюзивних матеріалів діє до ${formatDate(event.expiresAt)}.`,
        );
      case 'subscription.expired':
        return new SubscriptionNotification(
          event.userId,
          'Підписка завершилася',
          'Оформіть її знову, щоб читати ексклюзивні матеріали без реклами.',
        );
    }
  }
}

function formatDate(iso: string): string {
  const date = new Date(iso).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' });
  return date.replace(' р.', ' року');
}
