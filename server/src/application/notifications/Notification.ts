import type { NotificationTopic } from '../../domain/shared/types.js';

/** Кому адресовано сповіщення. */
export type Audience = { kind: 'user'; userId: number } | { kind: 'readers' } | { kind: 'subscribers' };

/** Product патерну Factory Method. */
export interface Notification {
  readonly topic: NotificationTopic;
  readonly audience: Audience;
  readonly title: string;
  readonly body: string;
  readonly link: string;
}

export class IssueNotification implements Notification {
  readonly topic = 'issue';
  readonly audience: Audience = { kind: 'readers' };
  readonly title: string;
  readonly body: string;
  readonly link: string;

  constructor(issue: { slug: string; title: string; period: string }) {
    this.title = `Вийшов новий випуск: «${issue.title}»`;
    this.body = `${issue.period}. Гортайте статті, голосуйте й проходьте тест номера.`;
    this.link = `/issue/${issue.slug}`;
  }
}

export class ExclusiveNotification implements Notification {
  readonly topic = 'exclusive';
  readonly audience: Audience = { kind: 'subscribers' };
  readonly title = 'Ексклюзив для передплатників';
  readonly body: string;
  readonly link: string;

  constructor(article: { slug: string; title: string }) {
    this.body = `Щойно опубліковано: «${article.title}».`;
    this.link = `/article/${article.slug}`;
  }
}

export class OfferNotification implements Notification {
  readonly topic = 'offer';
  readonly audience: Audience = { kind: 'readers' };
  readonly title: string;
  readonly body: string;
  readonly link = '/partners';

  constructor(offer: { title: string; partnerName: string; promoCode: string }) {
    this.title = `Акція від партнера «${offer.partnerName}»`;
    this.body = `${offer.title}. Промокод: ${offer.promoCode}`;
  }
}

export class SubscriptionNotification implements Notification {
  readonly topic = 'subscription';
  readonly audience: Audience;
  readonly link = '/me/subscription';

  constructor(
    userId: number,
    readonly title: string,
    readonly body: string,
  ) {
    this.audience = { kind: 'user', userId };
  }
}
