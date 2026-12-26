import type { Quiz, QuizProps } from '../../domain/engagement/Quiz.js';
import { NotFoundError } from '../../domain/shared/errors.js';
import { slugify } from '../../domain/shared/slugify.js';
import type { Viewer } from '../../domain/shared/Viewer.js';
import type { ArticleCard, ArticleRepository, Clock, QuizDraft, QuizRepository } from '../ports.js';

/** Тест без правильних відповідей: їх читач не повинен побачити заздалегідь. */
export interface QuizView {
  id: number;
  slug: string;
  title: string;
  description: string;
  coverUrl: string;
  kind: QuizProps['kind'];
  questions: { id: number; text: string; answers: { id: number; text: string }[] }[];
}

export interface QuizResultView {
  title: string;
  description: string;
  score: number;
  maxScore: number;
  kind: QuizProps['kind'];
  articles: ArticleCard[];
}

export class QuizService {
  constructor(
    private readonly quizzes: QuizRepository,
    private readonly articles: ArticleRepository,
    private readonly clock: Clock,
  ) {}

  list(): QuizView[] {
    return this.quizzes.list().map((quiz) => this.toView(quiz));
  }

  get(slug: string): QuizView {
    return this.toView(this.require(slug));
  }

  /** Рахує результат; для гостя він не зберігається. */
  submit(slug: string, answerIds: number[], viewer: Viewer): QuizResultView {
    const quiz = this.require(slug);
    const { outcome, score, maxScore } = quiz.evaluate(answerIds);
    if (viewer.id !== null) {
      this.quizzes.addResult(quiz.props.id, outcome.id, viewer.id, score, this.clock.now().toISOString());
    }
    return {
      title: outcome.title,
      description: outcome.description,
      score,
      maxScore,
      kind: quiz.props.kind,
      articles: outcome.categoryId ? this.articles.inCategories([outcome.categoryId], [], 3) : [],
    };
  }

  create(draft: QuizDraft): QuizView {
    const base = slugify(draft.title);
    let slug = base;
    for (let suffix = 2; this.quizzes.findBySlug(slug); suffix += 1) slug = `${base}-${suffix}`;
    return this.toView(this.quizzes.insert(slug, draft, this.clock.now().toISOString()));
  }

  private require(slug: string): Quiz {
    const quiz = this.quizzes.findBySlug(slug);
    if (!quiz) throw new NotFoundError('Тест не знайдено');
    return quiz;
  }

  private toView({ props }: Quiz): QuizView {
    return {
      id: props.id,
      slug: props.slug,
      title: props.title,
      description: props.description,
      coverUrl: props.coverUrl,
      kind: props.kind,
      questions: props.questions.map(({ id, text, answers }) => ({
        id,
        text,
        answers: answers.map((answer) => ({ id: answer.id, text: answer.text })),
      })),
    };
  }
}
