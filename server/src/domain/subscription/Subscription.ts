import type { Plan } from '../shared/types.js';
import { subscriptionStateOf, type SubscriptionState, type SubscriptionStatus } from './SubscriptionState.js';

export interface SubscriptionProps {
  id: number;
  userId: number;
  planId: number;
  status: SubscriptionStatus;
  startedAt: string;
  expiresAt: string;
  isReminded: boolean;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export class Subscription {
  private state: SubscriptionState;

  constructor(private props: SubscriptionProps) {
    this.state = subscriptionStateOf(props.status);
  }

  /** Нова підписка. Якщо попередня ще діє, новий період починається після неї. */
  static start(userId: number, plan: Plan, now: Date, previous?: Subscription): Subscription {
    const startsFrom = previous?.isValidAt(now) ? new Date(previous.expiresAt) : now;
    return new Subscription({
      id: 0,
      userId,
      planId: plan.id,
      status: 'active',
      startedAt: now.toISOString(),
      expiresAt: new Date(startsFrom.getTime() + plan.periodDays * DAY_MS).toISOString(),
      isReminded: false,
    });
  }

  get id(): number {
    return this.props.id;
  }

  get userId(): number {
    return this.props.userId;
  }

  get planId(): number {
    return this.props.planId;
  }

  get status(): SubscriptionStatus {
    return this.state.status;
  }

  get expiresAt(): string {
    return this.props.expiresAt;
  }

  isValidAt(now: Date): boolean {
    return this.state.grantsAccess && new Date(this.props.expiresAt) > now;
  }

  /** Чи час нагадати про завершення. Нагадування надсилається один раз. */
  needsReminder(): boolean {
    return this.state.grantsAccess && !this.props.isReminded;
  }

  markReminded(): void {
    this.props.isReminded = true;
  }

  cancel(): void {
    this.state.cancel(this);
  }

  resume(): void {
    this.state.resume(this);
  }

  expire(): void {
    this.state.expire(this);
  }

  changeState(state: SubscriptionState): void {
    this.state = state;
    this.props.status = state.status;
  }

  toProps(): SubscriptionProps {
    return { ...this.props };
  }
}
