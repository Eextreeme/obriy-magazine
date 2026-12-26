import { ConflictError, NotFoundError, PaymentDeclinedError } from '../../domain/shared/errors.js';
import type { Payment, Plan } from '../../domain/shared/types.js';
import { Subscription } from '../../domain/subscription/Subscription.js';
import type { SubscriptionStatus } from '../../domain/subscription/SubscriptionState.js';
import type { EventBus } from '../events/EventBus.js';
import type {
  Clock,
  PaymentGateway,
  PaymentRepository,
  PaymentResult,
  PlanRepository,
  SubscriptionRepository,
} from '../ports.js';

export interface SubscriptionOverview {
  current: { status: SubscriptionStatus; planName: string; expiresAt: string; isValid: boolean } | null;
  payments: (Payment & { planName: string })[];
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Патерн FACADE (Фасад).
 *
 * Оформлення підписки зачіпає тарифи, банк, підписки, платежі та події.
 * Контролер бачить лише subscribe(), cancel(), resume() та overview().
 */
export class SubscriptionFacade {
  /** Читачі, чий платіж саме обробляє банк. Захищає від подвійного списання. */
  private readonly paying = new Set<number>();

  constructor(
    private readonly plans: PlanRepository,
    private readonly subscriptions: SubscriptionRepository,
    private readonly payments: PaymentRepository,
    private readonly gateway: PaymentGateway,
    private readonly events: EventBus,
    private readonly clock: Clock,
  ) {}

  async subscribe(userId: number, planCode: string, methodToken: string): Promise<SubscriptionOverview> {
    const plan = this.activePlan(planCode);
    const result = await this.charge(userId, plan, methodToken);

    if (!result.succeeded) {
      this.recordPayment(userId, plan, null, 'declined', result.reference);
      throw new PaymentDeclinedError(result.message);
    }

    const previous = this.findCurrent(userId) ?? undefined;
    const subscription = this.subscriptions.save(
      Subscription.start(userId, plan, this.clock.now(), previous),
    );
    this.recordPayment(userId, plan, subscription.id, 'succeeded', result.reference);
    this.events.publish({
      type: 'subscription.started',
      userId,
      planName: plan.name,
      expiresAt: subscription.expiresAt,
    });
    return this.overview(userId);
  }

  cancel(userId: number): SubscriptionOverview {
    const subscription = this.requireCurrent(userId);
    subscription.cancel();
    this.subscriptions.save(subscription);
    return this.overview(userId);
  }

  resume(userId: number): SubscriptionOverview {
    const subscription = this.requireCurrent(userId);
    subscription.resume();
    this.subscriptions.save(subscription);
    return this.overview(userId);
  }

  overview(userId: number): SubscriptionOverview {
    const current = this.findCurrent(userId);
    return {
      current: current && {
        status: current.status,
        planName: this.plans.findById(current.planId)?.name ?? '',
        expiresAt: current.expiresAt,
        isValid: current.isValidAt(this.clock.now()),
      },
      payments: this.payments.listOf(userId),
    };
  }

  hasAccess(userId: number): boolean {
    return this.subscriptions.findCurrent(userId)?.isValidAt(this.clock.now()) ?? false;
  }

  /** Регулярна перевірка: завершує прострочені підписки й один раз попереджає за три дні до кінця. */
  checkExpirations(): void {
    const now = this.clock.now();
    const soon = new Date(now.getTime() + 3 * DAY_MS);
    for (const subscription of this.subscriptions.findEndingBefore(soon.toISOString())) {
      const { userId, expiresAt } = subscription;
      if (new Date(expiresAt) <= now) {
        this.finish(subscription);
      } else if (subscription.needsReminder() && this.isLatest(subscription)) {
        subscription.markReminded();
        this.subscriptions.save(subscription);
        this.events.publish({ type: 'subscription.ending', userId, expiresAt });
      }
    }
  }

  /** Остання підписка читача. Якщо строк щойно минув, не чекає на регулярну перевірку. */
  private findCurrent(userId: number): Subscription | null {
    const subscription = this.subscriptions.findCurrent(userId);
    const isOverdue = subscription && new Date(subscription.expiresAt) <= this.clock.now();
    if (isOverdue && subscription.status !== 'expired') this.finish(subscription);
    return subscription;
  }

  private finish(subscription: Subscription): void {
    const { userId } = subscription;
    subscription.expire();
    this.subscriptions.save(subscription);
    if (!this.hasAccess(userId)) this.events.publish({ type: 'subscription.expired', userId });
  }

  private async charge(userId: number, plan: Plan, methodToken: string): Promise<PaymentResult> {
    if (this.paying.has(userId)) throw new ConflictError('Попередній платіж ще обробляється');
    this.paying.add(userId);
    try {
      return await this.gateway.charge({
        amount: plan.price,
        description: `Підписка «${plan.name}»`,
        methodToken,
      });
    } finally {
      this.paying.delete(userId);
    }
  }

  /** Якщо читач уже оплатив наступний період, нагадувати не потрібно. */
  private isLatest(subscription: Subscription): boolean {
    return this.subscriptions.findCurrent(subscription.userId)?.id === subscription.id;
  }

  private activePlan(code: string): Plan {
    const plan = this.plans.findAll().find((item) => item.code === code && item.isActive);
    if (!plan) throw new NotFoundError('Такого тарифу немає');
    return plan;
  }

  private requireCurrent(userId: number): Subscription {
    const subscription = this.findCurrent(userId);
    if (!subscription) throw new NotFoundError('У вас ще немає підписки');
    return subscription;
  }

  private recordPayment(
    userId: number,
    plan: Plan,
    subscriptionId: number | null,
    status: Payment['status'],
    reference: string,
  ): void {
    this.payments.insert({
      userId,
      planId: plan.id,
      subscriptionId,
      amount: plan.price,
      status,
      reference,
      createdAt: this.clock.now().toISOString(),
    });
  }
}
