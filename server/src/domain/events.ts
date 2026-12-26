/** Події, про які сервіси повідомляють решту системи через EventBus. */
export type DomainEvent =
  | { type: 'article.published'; articleId: number; title: string; slug: string; isExclusive: boolean }
  | { type: 'article.read'; articleId: number; userId: number | null }
  | { type: 'issue.released'; issueId: number; slug: string; title: string; period: string }
  | { type: 'offer.published'; offerId: number; title: string; partnerName: string; promoCode: string }
  | { type: 'subscription.started'; userId: number; planName: string; expiresAt: string }
  | { type: 'subscription.ending'; userId: number; expiresAt: string }
  | { type: 'subscription.expired'; userId: number };

export type EventType = DomainEvent['type'];
export type EventOf<T extends EventType> = Extract<DomainEvent, { type: T }>;
