import type { CommentStatus } from '../shared/types.js';

/**
 * Патерн CHAIN OF RESPONSIBILITY (Ланцюжок обов'язків).
 *
 * Коментар проходить перевірки по черзі. Кожна ланка або ухвалює рішення, або передає
 * коментар далі. Нову перевірку можна додати, не змінюючи наявних.
 */

export interface CommentCandidate {
  body: string;
  /** Скільки коментарів автор залишив за останню хвилину. */
  recentCount: number;
  /** Редакція не проходить автоматичної модерації. */
  byStaff: boolean;
}

export interface ModerationVerdict {
  status: CommentStatus;
  note: string;
}

export abstract class ModerationHandler {
  private next: ModerationHandler | null = null;

  /** Повертає наступну ланку, щоб ланцюжок можна було записати одним виразом. */
  setNext(handler: ModerationHandler): ModerationHandler {
    this.next = handler;
    return handler;
  }

  handle(candidate: CommentCandidate): ModerationVerdict {
    return this.check(candidate) ?? this.next?.handle(candidate) ?? { status: 'approved', note: '' };
  }

  /** Повертає рішення або null, якщо ланка не має зауважень. */
  protected abstract check(candidate: CommentCandidate): ModerationVerdict | null;
}

export class StaffHandler extends ModerationHandler {
  protected check(candidate: CommentCandidate): ModerationVerdict | null {
    return candidate.byStaff ? { status: 'approved', note: '' } : null;
  }
}

export class FloodHandler extends ModerationHandler {
  constructor(private readonly limitPerMinute = 3) {
    super();
  }

  protected check(candidate: CommentCandidate): ModerationVerdict | null {
    return candidate.recentCount >= this.limitPerMinute
      ? { status: 'rejected', note: 'Забагато коментарів за хвилину' }
      : null;
  }
}

export class ForbiddenWordsHandler extends ModerationHandler {
  private static readonly ROOTS = ['дурн', 'ідіот', 'тупиц', 'казино', 'ставки на спорт'];

  protected check(candidate: CommentCandidate): ModerationVerdict | null {
    const text = candidate.body.toLowerCase();
    const found = ForbiddenWordsHandler.ROOTS.find((root) => text.includes(root));
    return found ? { status: 'pending', note: `Можливе порушення правил: «${found}…»` } : null;
  }
}

export class LinkHandler extends ModerationHandler {
  protected check(candidate: CommentCandidate): ModerationVerdict | null {
    return /(https?:\/\/|www\.)/i.test(candidate.body)
      ? { status: 'pending', note: 'Містить посилання' }
      : null;
  }
}

export class ShoutingHandler extends ModerationHandler {
  protected check(candidate: CommentCandidate): ModerationVerdict | null {
    const letters = candidate.body.replace(/[^\p{L}]/gu, '');
    const isShouting = letters.length > 15 && letters === letters.toUpperCase();
    return isShouting ? { status: 'pending', note: 'Написано лише великими літерами' } : null;
  }
}

/** Стандартний ланцюжок журналу. */
export function createModerationChain(): ModerationHandler {
  const first = new StaffHandler();
  first
    .setNext(new FloodHandler())
    .setNext(new ForbiddenWordsHandler())
    .setNext(new LinkHandler())
    .setNext(new ShoutingHandler());
  return first;
}
