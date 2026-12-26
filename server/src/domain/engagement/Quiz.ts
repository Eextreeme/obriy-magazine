import { DomainError } from '../shared/errors.js';

export type QuizKind = 'personality' | 'knowledge';

export interface QuizOutcome {
  id: number;
  code: string;
  minScore: number;
  title: string;
  description: string;
  categoryId: number | null;
}

export interface QuizAnswer {
  id: number;
  text: string;
  outcomeCode: string;
  points: number;
}

export interface QuizQuestion {
  id: number;
  text: string;
  answers: QuizAnswer[];
}

export interface QuizProps {
  id: number;
  slug: string;
  title: string;
  description: string;
  coverUrl: string;
  kind: QuizKind;
  createdAt: string;
  questions: QuizQuestion[];
  outcomes: QuizOutcome[];
}

export interface QuizScore {
  outcome: QuizOutcome;
  /** Для типажу: скільки відповідей збіглося. Для знань: сума балів. */
  score: number;
  maxScore: number;
}

/**
 * Патерн STRATEGY (Стратегія).
 *
 * Тест «Який стиль вам підходить?» шукає типаж, який трапився найчастіше,
 * а тест на знання рахує бали. Алгоритми взаємозамінні й не впливають на клас Quiz.
 */
export interface QuizScoringStrategy {
  score(quiz: QuizProps, answers: QuizAnswer[]): QuizScore;
}

export class PersonalityScoring implements QuizScoringStrategy {
  score(quiz: QuizProps, answers: QuizAnswer[]): QuizScore {
    const counts = new Map<string, number>();
    for (const answer of answers) {
      counts.set(answer.outcomeCode, (counts.get(answer.outcomeCode) ?? 0) + 1);
    }
    // За однакової кількості перемагає типаж, що стоїть раніше у списку.
    let best = quiz.outcomes[0]!;
    for (const outcome of quiz.outcomes) {
      if ((counts.get(outcome.code) ?? 0) > (counts.get(best.code) ?? 0)) best = outcome;
    }
    return { outcome: best, score: counts.get(best.code) ?? 0, maxScore: quiz.questions.length };
  }
}

export class KnowledgeScoring implements QuizScoringStrategy {
  score(quiz: QuizProps, answers: QuizAnswer[]): QuizScore {
    const score = answers.reduce((sum, answer) => sum + answer.points, 0);
    const maxScore = quiz.questions.reduce(
      (sum, question) => sum + Math.max(0, ...question.answers.map((answer) => answer.points)),
      0,
    );
    const outcomes = [...quiz.outcomes].sort((a, b) => b.minScore - a.minScore);
    const outcome = outcomes.find((item) => score >= item.minScore) ?? outcomes.at(-1)!;
    return { outcome, score, maxScore };
  }
}

const SCORING: Record<QuizKind, QuizScoringStrategy> = {
  personality: new PersonalityScoring(),
  knowledge: new KnowledgeScoring(),
};

/** Context: приймає відповіді читача й передає їх обраній стратегії. */
export class Quiz {
  constructor(
    readonly props: QuizProps,
    private readonly scoring: QuizScoringStrategy = SCORING[props.kind],
  ) {
    if (props.questions.length === 0 || props.outcomes.length === 0) {
      throw new DomainError('Тест повинен мати запитання та результати');
    }
  }

  /** answerIds містить по одній відповіді на кожне запитання. */
  evaluate(answerIds: number[]): QuizScore {
    const chosen = this.props.questions.map((question) => {
      const answer = question.answers.find((item) => answerIds.includes(item.id));
      if (!answer) throw new DomainError('Дайте відповідь на всі запитання тесту');
      return answer;
    });
    return this.scoring.score(this.props, chosen);
  }
}
