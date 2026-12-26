import type {
  CampaignRepository,
  OfferRepository,
  PaymentRepository,
  SubscriptionRepository,
} from '../../../application/ports.js';
import type { Campaign, Offer, Payment } from '../../../domain/shared/types.js';
import { Subscription, type SubscriptionProps } from '../../../domain/subscription/Subscription.js';
import type { Connection } from '../Database.js';
import { fromRow, TableRepository } from '../TableRepository.js';

/** Репозиторії монетизації: підписки, платежі, рекламні кампанії та акції партнерів. */

export class SqliteSubscriptionRepository implements SubscriptionRepository {
  private readonly table: TableRepository<SubscriptionProps>;

  constructor(private readonly db: Connection) {
    this.table = new TableRepository<SubscriptionProps>(db, 'subscriptions');
  }

  findCurrent(userId: number): Subscription | null {
    const row = this.db
      .prepare('SELECT * FROM subscriptions WHERE user_id = ? ORDER BY expires_at DESC, id DESC LIMIT 1')
      .get(userId);
    return row ? new Subscription(fromRow<SubscriptionProps>(row)) : null;
  }

  save(subscription: Subscription): Subscription {
    const { id, ...props } = subscription.toProps();
    return new Subscription(id === 0 ? this.table.insert(props) : this.table.update(id, props));
  }

  findEndingBefore(date: string): Subscription[] {
    return this.db
      .prepare("SELECT * FROM subscriptions WHERE status <> 'expired' AND expires_at <= ?")
      .all(date)
      .map((row) => new Subscription(fromRow<SubscriptionProps>(row)));
  }
}

export class SqlitePaymentRepository extends TableRepository<Payment> implements PaymentRepository {
  constructor(db: Connection) {
    super(db, 'payments');
  }

  listOf(userId: number): (Payment & { planName: string })[] {
    return this.db
      .prepare(
        `SELECT p.*, t.name AS plan_name FROM payments p JOIN plans t ON t.id = p.plan_id
         WHERE p.user_id = ? ORDER BY p.created_at DESC, p.id DESC`,
      )
      .all(userId)
      .map((row) => fromRow(row));
  }
}

export class SqliteCampaignRepository extends TableRepository<Campaign> implements CampaignRepository {
  constructor(db: Connection) {
    super(db, 'campaigns');
  }

  findRunning(now: string, categoryId: number | null): (Campaign & { partnerName: string })[] {
    return this.db
      .prepare(
        `SELECT k.*, p.name AS partner_name FROM campaigns k JOIN partners p ON p.id = k.partner_id
         WHERE k.is_active = 1 AND k.starts_at <= @now AND k.ends_at >= @now
           AND (k.category_id IS NULL OR @categoryId IS NULL OR k.category_id = @categoryId)`,
      )
      .all({ now, categoryId })
      .map((row) => fromRow(row));
  }

  addEvent(campaignId: number, kind: 'impression' | 'click', at: string): void {
    this.db
      .prepare('INSERT INTO ad_events (campaign_id, kind, created_at) VALUES (?, ?, ?)')
      .run(campaignId, kind, at);
  }
}

export class SqliteOfferRepository extends TableRepository<Offer> implements OfferRepository {
  constructor(db: Connection) {
    super(db, 'offers');
  }

  findPublished(now: string): (Offer & { partnerName: string })[] {
    return this.db
      .prepare(
        `SELECT o.*, p.name AS partner_name FROM offers o JOIN partners p ON p.id = o.partner_id
         WHERE o.published_at IS NOT NULL AND o.valid_until >= ? ORDER BY o.published_at DESC`,
      )
      .all(now)
      .map((row) => fromRow(row));
  }
}
