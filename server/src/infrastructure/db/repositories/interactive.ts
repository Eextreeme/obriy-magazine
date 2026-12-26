import type {
  IssueRepository,
  PollRepository,
  QuizDraft,
  QuizRepository,
  QuizResultRow,
} from '../../../application/ports.js';
import { Poll, type PollOption, type PollProps } from '../../../domain/engagement/Poll.js';
import {
  Quiz,
  type QuizAnswer,
  type QuizOutcome,
  type QuizProps,
  type QuizQuestion,
} from '../../../domain/engagement/Quiz.js';
import { Issue, type IssueItem, type IssueProps, type IssueSection } from '../../../domain/issue/Issue.js';
import { NotFoundError } from '../../../domain/shared/errors.js';
import type { Connection } from '../Database.js';
import { fromRow } from '../TableRepository.js';

/** Репозиторії складених об'єктів: випуски, опитування й тести лежать у кількох таблицях. */

type IssueRow = Omit<IssueProps, 'id' | 'sections'>;

export class SqliteIssueRepository implements IssueRepository {
  constructor(private readonly db: Connection) {}

  findById(id: number): Issue | null {
    return this.load(this.db.prepare('SELECT * FROM issues WHERE id = ?').get(id));
  }

  findBySlug(slug: string): Issue | null {
    return this.load(this.db.prepare('SELECT * FROM issues WHERE slug = ?').get(slug));
  }

  list(onlyReleased: boolean): Issue[] {
    const where = onlyReleased ? "WHERE status = 'released'" : '';
    return this.db
      .prepare(`SELECT * FROM issues ${where} ORDER BY number DESC`)
      .all()
      .map((row) => this.load(row)!);
  }

  save(issue: Issue): Issue {
    const { id, sections, ...row } = issue.toProps();
    const issueId = this.db.transaction(() => {
      const savedId = id === 0 ? this.insertRow(row) : this.updateRow(id, row);
      this.replaceSections(savedId, sections);
      return savedId;
    })();
    return this.findById(issueId)!;
  }

  delete(id: number): void {
    const { changes } = this.db.prepare('DELETE FROM issues WHERE id = ?').run(id);
    if (changes === 0) throw new NotFoundError('Випуск не знайдено');
  }

  nextNumber(): number {
    return this.db.prepare('SELECT COALESCE(MAX(number), 0) + 1 FROM issues').pluck().get() as number;
  }

  private insertRow(row: IssueRow): number {
    const { lastInsertRowid } = this.db
      .prepare(
        `INSERT INTO issues (slug, number, title, period, cover_url, editor_note, status, released_at, created_at)
         VALUES (@slug, @number, @title, @period, @coverUrl, @editorNote, @status, @releasedAt, @createdAt)`,
      )
      .run(row);
    return Number(lastInsertRowid);
  }

  private updateRow(id: number, row: IssueRow): number {
    this.db
      .prepare(
        `UPDATE issues SET slug = @slug, number = @number, title = @title, period = @period,
           cover_url = @coverUrl, editor_note = @editorNote, status = @status, released_at = @releasedAt
         WHERE id = @id`,
      )
      .run({ ...row, id });
    return id;
  }

  private replaceSections(issueId: number, sections: IssueSection[]): void {
    const insertSection = this.db.prepare(
      'INSERT INTO issue_sections (issue_id, title, position) VALUES (?, ?, ?)',
    );
    const insertItem = this.db.prepare(
      'INSERT INTO issue_items (section_id, kind, ref_id, position) VALUES (?, ?, ?, ?)',
    );
    this.db.prepare('DELETE FROM issue_sections WHERE issue_id = ?').run(issueId);
    sections.forEach((section, sectionIndex) => {
      const { lastInsertRowid } = insertSection.run(issueId, section.title, sectionIndex);
      section.items.forEach((item, index) => insertItem.run(lastInsertRowid, item.kind, item.refId, index));
    });
  }

  private load(row: unknown): Issue | null {
    if (!row) return null;
    const props = fromRow<Omit<IssueProps, 'sections'>>(row);
    const sections = this.db
      .prepare('SELECT id, title FROM issue_sections WHERE issue_id = ? ORDER BY position')
      .all(props.id) as { id: number; title: string }[];
    const items = this.db.prepare(
      'SELECT kind, ref_id FROM issue_items WHERE section_id = ? ORDER BY position',
    );
    return new Issue({
      ...props,
      sections: sections.map<IssueSection>((section) => ({
        title: section.title,
        items: items.all(section.id).map((item) => fromRow<IssueItem>(item)),
      })),
    });
  }
}

export class SqlitePollRepository implements PollRepository {
  constructor(private readonly db: Connection) {}

  findById(id: number): Poll | null {
    return this.load(this.db.prepare('SELECT * FROM polls WHERE id = ?').get(id));
  }

  list(): Poll[] {
    return this.db
      .prepare('SELECT * FROM polls ORDER BY created_at DESC, id DESC')
      .all()
      .map((row) => this.load(row)!);
  }

  insert(
    poll: { question: string; isMultiple: boolean; closesAt: string | null; options: string[] },
    at: string,
  ): Poll {
    const insertOption = this.db.prepare(
      'INSERT INTO poll_options (poll_id, text, position) VALUES (?, ?, ?)',
    );
    const id = this.db.transaction(() => {
      const { lastInsertRowid } = this.db
        .prepare('INSERT INTO polls (question, is_multiple, closes_at, created_at) VALUES (?, ?, ?, ?)')
        .run(poll.question, Number(poll.isMultiple), poll.closesAt, at);
      poll.options.forEach((text, index) => insertOption.run(lastInsertRowid, text, index));
      return Number(lastInsertRowid);
    })();
    return this.findById(id)!;
  }

  close(id: number, at: string): void {
    this.db.prepare('UPDATE polls SET closes_at = ? WHERE id = ?').run(at, id);
  }

  delete(id: number): void {
    const { changes } = this.db.prepare('DELETE FROM polls WHERE id = ?').run(id);
    if (changes === 0) throw new NotFoundError('Опитування не знайдено');
    this.db.prepare("DELETE FROM issue_items WHERE kind = 'poll' AND ref_id = ?").run(id);
  }

  votesOf(pollId: number, userId: number): number[] {
    return this.db
      .prepare('SELECT option_id FROM poll_votes WHERE poll_id = ? AND user_id = ?')
      .pluck()
      .all(pollId, userId) as number[];
  }

  addVotes(pollId: number, optionIds: number[], userId: number, at: string): void {
    const insert = this.db.prepare(
      'INSERT INTO poll_votes (poll_id, option_id, user_id, created_at) VALUES (?, ?, ?, ?)',
    );
    this.db.transaction(() => optionIds.forEach((optionId) => insert.run(pollId, optionId, userId, at)))();
  }

  private load(row: unknown): Poll | null {
    if (!row) return null;
    const props = fromRow<Omit<PollProps, 'options'>>(row);
    const options = this.db
      .prepare(
        `SELECT o.id, o.text, (SELECT COUNT(*) FROM poll_votes v WHERE v.option_id = o.id) AS votes
         FROM poll_options o WHERE o.poll_id = ? ORDER BY o.position`,
      )
      .all(props.id) as PollOption[];
    return new Poll({ ...props, options });
  }
}

export class SqliteQuizRepository implements QuizRepository {
  constructor(private readonly db: Connection) {}

  findById(id: number): Quiz | null {
    return this.load(this.db.prepare('SELECT * FROM quizzes WHERE id = ?').get(id));
  }

  findBySlug(slug: string): Quiz | null {
    return this.load(this.db.prepare('SELECT * FROM quizzes WHERE slug = ?').get(slug));
  }

  list(): Quiz[] {
    return this.db
      .prepare('SELECT * FROM quizzes ORDER BY created_at DESC, id DESC')
      .all()
      .map((row) => this.load(row)!);
  }

  insert(slug: string, draft: QuizDraft, at: string): Quiz {
    const insertOutcome = this.db.prepare(
      `INSERT INTO quiz_outcomes (quiz_id, code, min_score, title, description, category_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
    );
    const insertQuestion = this.db.prepare(
      'INSERT INTO quiz_questions (quiz_id, text, position) VALUES (?, ?, ?)',
    );
    const insertAnswer = this.db.prepare(
      'INSERT INTO quiz_answers (question_id, text, outcome_code, points, position) VALUES (?, ?, ?, ?, ?)',
    );
    const id = this.db.transaction(() => {
      const { lastInsertRowid: quizId } = this.db
        .prepare(
          'INSERT INTO quizzes (slug, title, description, cover_url, kind, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .run(slug, draft.title, draft.description, draft.coverUrl, draft.kind, at);
      for (const outcome of draft.outcomes) {
        const { code, minScore, title, description, categoryId } = outcome;
        insertOutcome.run(quizId, code, minScore, title, description, categoryId);
      }
      draft.questions.forEach((question, index) => {
        const { lastInsertRowid: questionId } = insertQuestion.run(quizId, question.text, index);
        question.answers.forEach((answer, position) =>
          insertAnswer.run(questionId, answer.text, answer.outcomeCode, answer.points, position),
        );
      });
      return Number(quizId);
    })();
    return this.findById(id)!;
  }

  delete(id: number): void {
    const { changes } = this.db.prepare('DELETE FROM quizzes WHERE id = ?').run(id);
    if (changes === 0) throw new NotFoundError('Тест не знайдено');
    this.db.prepare("DELETE FROM issue_items WHERE kind = 'quiz' AND ref_id = ?").run(id);
  }

  addResult(quizId: number, outcomeId: number, userId: number, score: number, at: string): void {
    this.db
      .prepare(
        'INSERT INTO quiz_results (quiz_id, outcome_id, user_id, score, created_at) VALUES (?, ?, ?, ?, ?)',
      )
      .run(quizId, outcomeId, userId, score, at);
  }

  resultsOf(userId: number): QuizResultRow[] {
    return this.db
      .prepare(
        `SELECT q.slug AS quiz_slug, q.title AS quiz_title, o.title AS outcome_title,
                o.description AS outcome_description, r.created_at
         FROM quiz_results r
         JOIN quizzes q ON q.id = r.quiz_id
         JOIN quiz_outcomes o ON o.id = r.outcome_id
         WHERE r.user_id = ? ORDER BY r.created_at DESC, r.id DESC`,
      )
      .all(userId)
      .map((row) => fromRow<QuizResultRow>(row));
  }

  suggestedCategories(userId: number): number[] {
    return this.db
      .prepare(
        `SELECT DISTINCT o.category_id FROM quiz_results r JOIN quiz_outcomes o ON o.id = r.outcome_id
         WHERE r.user_id = ? AND o.category_id IS NOT NULL`,
      )
      .pluck()
      .all(userId) as number[];
  }

  private load(row: unknown): Quiz | null {
    if (!row) return null;
    const props = fromRow<Omit<QuizProps, 'questions' | 'outcomes'>>(row);
    const outcomes = this.db
      .prepare(
        'SELECT id, code, min_score, title, description, category_id FROM quiz_outcomes WHERE quiz_id = ? ORDER BY id',
      )
      .all(props.id)
      .map((outcome) => fromRow<QuizOutcome>(outcome));
    const answers = this.db.prepare(
      'SELECT id, text, outcome_code, points FROM quiz_answers WHERE question_id = ? ORDER BY position',
    );
    const questions = this.db
      .prepare('SELECT id, text FROM quiz_questions WHERE quiz_id = ? ORDER BY position')
      .all(props.id) as { id: number; text: string }[];
    return new Quiz({
      ...props,
      outcomes,
      questions: questions.map<QuizQuestion>((question) => ({
        ...question,
        answers: answers.all(question.id).map((answer) => fromRow<QuizAnswer>(answer)),
      })),
    });
  }
}
