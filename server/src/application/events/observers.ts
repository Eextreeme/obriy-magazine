import type { DomainEvent, EventType } from '../../domain/events.js';
import type { User } from '../../domain/shared/types.js';
import type { NotificationChannel } from '../notifications/channels.js';
import type { NotificationCreator } from '../notifications/creators.js';
import type { Notification } from '../notifications/Notification.js';
import type { Clock, ReaderActivityRepository, UserRepository } from '../ports.js';
import type { EventObserver } from './EventBus.js';

/** Concrete Observer: перетворює події на сповіщення та передає їх у канали доставки. */
export class NotificationObserver implements EventObserver {
  readonly interestedIn: readonly EventType[];

  constructor(
    private readonly creators: NotificationCreator[],
    private readonly channels: NotificationChannel[],
    private readonly users: UserRepository,
    private readonly clock: Clock,
  ) {
    this.interestedIn = creators.flatMap((creator) => creator.eventTypes);
  }

  handle(event: DomainEvent): void {
    for (const creator of this.creators) {
      const notification = creator.notificationFor(event);
      if (!notification) continue;
      for (const user of this.recipientsOf(notification)) {
        this.channels.forEach((channel) => channel.deliver(user, notification));
      }
    }
  }

  private recipientsOf({ audience, topic }: Notification): User[] {
    if (audience.kind === 'user') {
      const user = this.users.findById(audience.userId);
      return user ? [user] : [];
    }
    const now = this.clock.now().toISOString();
    return this.users.findRecipients(topic, audience.kind === 'subscribers', now);
  }
}

/** Concrete Observer: рахує перегляди та веде історію читання. */
export class ReadingStatsObserver implements EventObserver {
  readonly interestedIn = ['article.read'] as const;

  constructor(
    private readonly activity: ReaderActivityRepository,
    private readonly clock: Clock,
  ) {}

  handle(event: DomainEvent): void {
    if (event.type !== 'article.read') return;
    this.activity.addView(event.articleId, event.userId, this.clock.now().toISOString());
  }
}
