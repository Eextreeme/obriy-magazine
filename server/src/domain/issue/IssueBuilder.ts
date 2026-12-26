import { DomainError } from '../shared/errors.js';
import { slugify } from '../shared/slugify.js';
import { Issue, type IssueItem, type IssueSection } from './Issue.js';

/**
 * Патерн BUILDER (Будівельник).
 *
 * Випуск має багато частин: обкладинку, слово редактора, розділи зі статтями, опитуваннями й тестами.
 * Будівельник збирає його крок за кроком і не дає створити неповний випуск.
 */
export class IssueBuilder {
  private number = 0;
  private title = '';
  private period = '';
  private coverUrl = '';
  private editorNote = '';
  private readonly sections: IssueSection[] = [];

  numbered(number: number): this {
    this.number = number;
    return this;
  }

  titled(title: string, period: string): this {
    this.title = title.trim();
    this.period = period.trim();
    return this;
  }

  withCover(url: string): this {
    this.coverUrl = url;
    return this;
  }

  withEditorNote(note: string): this {
    this.editorNote = note.trim();
    return this;
  }

  addSection(title: string, items: IssueItem[] = []): this {
    this.sections.push({ title: title.trim(), items: [...items] });
    return this;
  }

  addArticle(id: number): this {
    return this.addItem({ kind: 'article', refId: id });
  }

  addPoll(id: number): this {
    return this.addItem({ kind: 'poll', refId: id });
  }

  addQuiz(id: number): this {
    return this.addItem({ kind: 'quiz', refId: id });
  }

  build(now: string): Issue {
    if (this.number < 1) throw new DomainError('Вкажіть номер випуску');
    if (!this.title || !this.period) throw new DomainError('Вкажіть назву та період випуску');
    if (!this.coverUrl) throw new DomainError('Додайте обкладинку випуску');

    const sections = this.sections.filter((section) => section.items.length > 0);
    const hasArticle = sections.some((section) => section.items.some((item) => item.kind === 'article'));
    if (!hasArticle) throw new DomainError('Додайте до випуску хоча б одну статтю');

    return new Issue({
      id: 0,
      slug: `${this.number}-${slugify(this.title)}`,
      number: this.number,
      title: this.title,
      period: this.period,
      coverUrl: this.coverUrl,
      editorNote: this.editorNote,
      status: 'draft',
      releasedAt: null,
      createdAt: now,
      sections,
    });
  }

  private addItem(item: IssueItem): this {
    const section = this.sections.at(-1);
    if (!section) throw new DomainError('Спочатку додайте розділ, а потім матеріали до нього');
    section.items.push(item);
    return this;
  }
}

export interface MonthlyMaterials {
  number: number;
  period: string;
  /** Статті, впорядковані за популярністю. */
  articles: { id: number; title: string; coverUrl: string; categoryName: string }[];
  pollId?: number;
  quizId?: number;
}

/** Director: знає рецепт «Журналу місяця», а будівельник виконує кроки. */
export class MonthlyIssueDirector {
  constructor(private readonly createBuilder: () => IssueBuilder = () => new IssueBuilder()) {}

  compose(materials: MonthlyMaterials, now: string): Issue {
    const [hero, ...rest] = materials.articles;
    if (!hero) throw new DomainError('За цей місяць ще немає опублікованих статей');

    const builder = this.createBuilder()
      .numbered(materials.number)
      .titled('Журнал місяця', materials.period)
      .withCover(hero.coverUrl)
      .withEditorNote(
        `У цьому випуску зібрано те, що читачі «Обрію» відкривали найчастіше. Головна тема: «${hero.title}».`,
      )
      .addSection('Тема номера')
      .addArticle(hero.id);

    if (materials.pollId) builder.addPoll(materials.pollId);

    const byCategory = Map.groupBy(rest, (article) => article.categoryName);
    for (const [category, articles] of byCategory) {
      builder.addSection(category);
      articles.forEach((article) => builder.addArticle(article.id));
    }

    if (materials.quizId) builder.addSection('Тест номера').addQuiz(materials.quizId);

    return builder.build(now);
  }
}
