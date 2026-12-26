import { ArticleBody, type BlockData } from '../content/ContentNode.js';
import { DomainError } from '../shared/errors.js';
import { articleStateOf, type ArticleAction, type ArticleState, type ArticleStatus } from './ArticleState.js';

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

  /** Чи є в матеріалі щось лише для передплатників. */
  get isExclusive(): boolean {
    return this.props.isPremium || this.body.hasExclusive();
  }

  edit(draft: ArticleDraft, now: string): void {
    if (this.state.requiresText) assertHasText(ArticleBody.from(draft.content));
    this.props = { ...this.props, ...draft, updatedAt: now };
  }

  perform(action: ArticleAction, now: string): void {
    this.state[action](this, now); // назви дій збігаються з методами стану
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
    assertHasText(this.body);
  }

  toProps(): ArticleProps {
    return { ...this.props };
  }
}

function assertHasText(body: ArticleBody): void {
  if (body.words() === 0) throw new DomainError('Додайте до матеріалу текст');
}
