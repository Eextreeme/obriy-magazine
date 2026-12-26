import type { User } from '../../domain/shared/types.js';
import type { Clock, NotificationRepository, OutboxRepository, RealtimeGateway } from '../ports.js';
import type { Notification } from './Notification.js';

/** Канал доставки. Щоб додати SMS чи Telegram, достатньо ще однієї реалізації. */
export interface NotificationChannel {
  deliver(user: User, notification: Notification): void;
}

/** Дзвіночок на сайті: запис у базі та миттєве оновлення відкритої вкладки. */
export class InAppChannel implements NotificationChannel {
  constructor(
    private readonly notifications: NotificationRepository,
    private readonly realtime: RealtimeGateway,
    private readonly clock: Clock,
  ) {}

  deliver(user: User, notification: Notification): void {
    const stored = this.notifications.insert({
      userId: user.id,
      topic: notification.topic,
      title: notification.title,
      body: notification.body,
      link: notification.link,
      isRead: false,
      createdAt: this.clock.now().toISOString(),
    });
    this.realtime.send(user.id, 'notification', stored);
  }
}

/** Пошта: листи складаються у вихідну скриньку, яку видно в адмін-панелі. */
export class EmailChannel implements NotificationChannel {
  constructor(
    private readonly outbox: OutboxRepository,
    private readonly clock: Clock,
    private readonly siteUrl: string,
  ) {}

  deliver(user: User, notification: Notification): void {
    if (!user.notifyEmail) return;
    this.outbox.insert({
      recipient: user.email,
      subject: notification.title,
      body: `Вітаємо, ${user.name}!\n\n${notification.body}\n\n${this.siteUrl}${notification.link}`,
      createdAt: this.clock.now().toISOString(),
    });
  }
}
