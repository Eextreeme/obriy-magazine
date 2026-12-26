import { ConflictError } from '../shared/errors.js';
import type { Article } from './Article.js';

/**
 * Патерн STATE (Стан).
 *
 * Матеріал проходить редакційний шлях: чернетка → на перевірці → опубліковано → архів.
 * Кожен стан сам знає, які переходи дозволені, тому в класі Article немає ланцюжків if/switch.
 */

export type ArticleStatus = 'draft' | 'review' | 'published' | 'archived';
export type ArticleAction = 'submit' | 'publish' | 'reject' | 'archive' | 'restore';

export abstract class ArticleState {
  abstract readonly status: ArticleStatus;
  /** Дії, які інтерфейс може запропонувати редактору. */
  abstract readonly actions: ArticleAction[];
  protected abstract readonly label: string;
  /** На перевірці та в журналі матеріал не може бути порожнім. */
  readonly requiresText: boolean = false;

  submit(_article: Article): void {
    this.refuse('надіслати на перевірку');
  }

  publish(_article: Article, _now: string): void {
    this.refuse('опублікувати');
  }

  reject(_article: Article): void {
    this.refuse('повернути на доопрацювання');
  }

  archive(_article: Article): void {
    this.refuse('перенести в архів');
  }

  restore(_article: Article): void {
    this.refuse('відновити');
  }

  private refuse(action: string): never {
    throw new ConflictError(`Матеріал у стані «${this.label}» неможливо ${action}`);
  }
}

export class DraftState extends ArticleState {
  readonly status = 'draft';
  readonly actions: ArticleAction[] = ['submit'];
  protected readonly label = 'Чернетка';

  override submit(article: Article): void {
    article.assertReadyForReview();
    article.changeState(new ReviewState());
  }
}

export class ReviewState extends ArticleState {
  readonly status = 'review';
  readonly actions: ArticleAction[] = ['publish', 'reject'];
  protected readonly label = 'На перевірці';
  override readonly requiresText = true;

  override publish(article: Article, now: string): void {
    article.markPublished(now);
    article.changeState(new PublishedState());
  }

  override reject(article: Article): void {
    article.changeState(new DraftState());
  }
}

export class PublishedState extends ArticleState {
  readonly status = 'published';
  readonly actions: ArticleAction[] = ['archive'];
  protected readonly label = 'Опубліковано';
  override readonly requiresText = true;

  override archive(article: Article): void {
    article.changeState(new ArchivedState());
  }
}

export class ArchivedState extends ArticleState {
  readonly status = 'archived';
  readonly actions: ArticleAction[] = ['restore'];
  protected readonly label = 'Архів';

  override restore(article: Article): void {
    article.changeState(new DraftState());
  }
}

const STATES: Record<ArticleStatus, () => ArticleState> = {
  draft: () => new DraftState(),
  review: () => new ReviewState(),
  published: () => new PublishedState(),
  archived: () => new ArchivedState(),
};

export function articleStateOf(status: ArticleStatus): ArticleState {
  return STATES[status]();
}
