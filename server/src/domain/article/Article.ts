import { ArticleBody, type BlockData } from '../content/ContentNode.js';
import { DomainError } from '../shared/errors.js';
import {
  articleStateOf,
  type ArticleAction,
  type ArticleState,
  type ArticleStatus,
} from './ArticleState.js';

export interface ArticleProps {
  id: number;
  slug: string;
  title: string;
  lead: string;
  coverUrl: string;
  categoryId: number;
  authorId: number;
  content: BlockData[];
  status: ArticleStatus;
  isPremium: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ArticleDraft = Pick<
  ArticleProps,
  'title' | 'lead' | 'coverUrl' | 'categoryId' | 'content' | 'isPremium'
>;

/** Context патерну State: делегує всі переходи поточному стану. */
export class Article {
  private state: ArticleState;

  constructor(private props: ArticleProps) {
    this.state = articleStateOf(props.status);
  }

  get id(): number {
    return this.props.id;
  }

  get status(): ArticleStatus {
    return this.state.status;
  }

  get actions(): ArticleAction[] {
    return this.state.actions;
  }

  get isPublished(): boolean {
    return this.state.status === 'published';
  }

  get body(): ArticleBody {
    return ArticleBody.from(this.props.content);
  }

  edit(draft: ArticleDraft, now: string): void {
    this.props = { ...this.props, ...draft, updatedAt: now };
  }

  perform(action: ArticleAction, now: string): void {
    switch (action) {
      case 'submit':
        this.state.submit(this);
        break;
      case 'publish':
        this.state.publish(this, now);
        break;
      case 'reject':
        this.state.reject(this);
        break;
      case 'archive':
        this.state.archive(this);
        break;
      case 'restore':
        this.state.restore(this);
        break;
    }
    this.props.updatedAt = now;
  }

  // Методи нижче викликають лише класи станів.

  changeState(state: ArticleState): void {
    this.state = state;
    this.props.status = state.status;
  }

  markPublished(now: string): void {
    // Після повернення з архіву зберігаємо першу дату публікації.
    this.props.publishedAt ??= now;
  }

  assertReadyForReview(): void {
    if (this.body.words() === 0) {
      throw new DomainError('Додайте текст, перш ніж надсилати матеріал на перевірку');
    }
  }

  toProps(): ArticleProps {
    return { ...this.props };
  }
}
