import type { DomainEvent, EventType } from '../../domain/events.js';

/**
 * Патерн OBSERVER (Спостерігач).
 *
 * Сервіс, який опублікував випуск, не знає, хто на це зреагує: сповіщення, статистика чи щось
 * нове. Спостерігачі підписуються на потрібні типи подій, а шина розсилає їм повідомлення.
 */
export interface EventObserver {
  readonly interestedIn: readonly EventType[];
  handle(event: DomainEvent): void;
}

export class EventBus {
  private readonly observers = new Map<EventType, Set<EventObserver>>();

  subscribe(observer: EventObserver): void {
    for (const type of observer.interestedIn) {
      const group = this.observers.get(type) ?? new Set();
      group.add(observer);
      this.observers.set(type, group);
    }
  }

  unsubscribe(observer: EventObserver): void {
    for (const group of this.observers.values()) group.delete(observer);
  }

  publish(event: DomainEvent): void {
    for (const observer of this.observers.get(event.type) ?? []) {
      try {
        observer.handle(event);
      } catch (error) {
        // Збій одного спостерігача не повинен зупинити публікацію та решту спостерігачів.
        console.error(`Спостерігач ${observer.constructor.name} не обробив ${event.type}:`, error);
      }
    }
  }
}
