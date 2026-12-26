import type { Issue, IssueItem, IssueProps } from '../../domain/issue/Issue.js';
import { IssueBuilder, type MonthlyIssueDirector } from '../../domain/issue/IssueBuilder.js';
import { ConflictError, NotFoundError } from '../../domain/shared/errors.js';
import type { Viewer } from '../../domain/shared/Viewer.js';
import type { EventBus } from '../events/EventBus.js';
import type {
  ArticleCard,
  ArticleRepository,
  Clock,
  IssueRepository,
  PollRepository,
  QuizRepository,
} from '../ports.js';
import type { PollService, PollView } from './PollService.js';
import type { QuizService, QuizView } from './QuizService.js';

export interface IssueDraft {
  number: number;
  title: string;
  period: string;
  coverUrl: string;
  editorNote: string;
  sections: { title: string; items: IssueItem[] }[];
}

export type IssueCard = Omit<IssueProps, 'sections'> & { articlesCount: number };

export type IssueItemView =
  | { kind: 'article'; article: ArticleCard }
  | { kind: 'poll'; poll: PollView }
  | { kind: 'quiz'; quiz: QuizView };

export interface IssueView extends Omit<IssueProps, 'sections'> {
  sections: { title: string; items: IssueItemView[] }[];
}

export class IssueService {
  constructor(
    private readonly issues: IssueRepository,
    private readonly articles: ArticleRepository,
    private readonly pollRepository: PollRepository,
    private readonly quizRepository: QuizRepository,
    private readonly polls: PollService,
    private readonly quizzes: QuizService,
    private readonly director: MonthlyIssueDirector,
    private readonly events: EventBus,
    private readonly clock: Clock,
  ) {}

  list(onlyReleased: boolean): IssueCard[] {
    return this.issues.list(onlyReleased).map((issue) => {
      const { sections, ...rest } = issue.toProps();
      const items = sections.flatMap((section) => section.items);
      return { ...rest, articlesCount: items.filter((item) => item.kind === 'article').length };
    });
  }

  /** Випуск із завантаженими статтями, опитуваннями й тестами. */
  read(slug: string, viewer: Viewer): IssueView {
    const issue = this.issues.findBySlug(slug);
    if (!issue || (!issue.isReleased && !viewer.isStaff)) throw new NotFoundError('Випуск не знайдено');
    const props = issue.toProps();
    return {
      ...props,
      sections: props.sections
        .map(({ title, items }) => ({
          title,
          items: items.map((item) => this.load(item, viewer)).filter((item) => item !== null),
        }))
        .filter(({ items }) => items.length > 0),
    };
  }

  /** Випуск для редагування: розділи містять лише посилання на матеріали. */
  get(id: number): Issue {
    const issue = this.issues.findById(id);
    if (!issue) throw new NotFoundError('Випуск не знайдено');
    return issue;
  }

  /** Редактор збирає випуск вручну. */
  create(draft: IssueDraft): Issue {
    return this.issues.save(this.assemble(draft));
  }

  /** Чернетку, зокрема автоматично зібраний «Журнал місяця», можна доопрацювати. */
  update(id: number, draft: IssueDraft): Issue {
    const issue = this.get(id);
    issue.replaceWith(this.assemble(draft));
    return this.issues.save(issue);
  }

  private assemble(draft: IssueDraft): Issue {
    const builder = new IssueBuilder()
      .numbered(draft.number)
      .titled(draft.title, draft.period)
      .withCover(draft.coverUrl)
      .withEditorNote(draft.editorNote);
    draft.sections.forEach((section) => builder.addSection(section.title, section.items));
    const issue = builder.build(this.clock.now().toISOString());
    this.checkMaterials(issue);
    return issue;
  }

  /** Директор збирає «Журнал місяця» з найпопулярнішого за останні 30 днів. */
  composeMonthly(): Issue {
    const now = this.clock.now();
    const since = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const month = now.toLocaleDateString('uk-UA', { month: 'long' });
    const issue = this.director.compose(
      {
        number: this.issues.nextNumber(),
        period: `${month.charAt(0).toUpperCase()}${month.slice(1)} ${now.getFullYear()}`,
        articles: this.articles
          .popularSince(since, 7)
          .map(({ id, title, coverUrl, category }) => ({ id, title, coverUrl, categoryName: category.name })),
        pollId: this.pollRepository.list().find((poll) => poll.isOpenAt(now))?.props.id,
        quizId: this.quizRepository.list()[0]?.props.id,
      },
      now.toISOString(),
    );
    return this.issues.save(issue);
  }

  release(id: number): Issue {
    const issue = this.get(id);
    this.checkMaterials(issue);
    issue.release(this.clock.now().toISOString());
    const saved = this.issues.save(issue);
    const { slug, title, period } = saved.toProps();
    this.events.publish({ type: 'issue.released', issueId: id, slug, title, period });
    return saved;
  }

  /** Читач не повинен побачити у випуску порожнє місце замість статті чи тесту. */
  private checkMaterials(issue: Issue): void {
    const exists: Record<IssueItem['kind'], (id: number) => boolean> = {
      article: (id) => this.articles.findById(id)?.isPublished ?? false,
      poll: (id) => this.pollRepository.findById(id) !== null,
      quiz: (id) => this.quizRepository.findById(id) !== null,
    };
    for (const { title, items } of issue.toProps().sections) {
      if (items.some(({ kind, refId }) => !exists[kind](refId))) {
        throw new ConflictError(`У розділі «${title}» є матеріал, який не опубліковано або видалено`);
      }
    }
  }

  private load({ kind, refId }: IssueItem, viewer: Viewer): IssueItemView | null {
    if (kind === 'article') {
      const article = this.articles.card(refId);
      const isVisible = article && (viewer.isStaff || this.articles.findById(refId)?.isPublished);
      return isVisible ? { kind, article } : null;
    }
    if (kind === 'poll') {
      return this.pollRepository.findById(refId) ? { kind, poll: this.polls.get(refId, viewer) } : null;
    }
    const quiz = this.quizRepository.findById(refId);
    return quiz ? { kind, quiz: this.quizzes.get(quiz.props.slug) } : null;
  }
}
