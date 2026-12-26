import { describe, expect, it } from 'vitest';
import { Article, type ArticleProps } from '../src/domain/article/Article.js';
import { createModerationChain } from '../src/domain/comments/CommentModeration.js';
import { ArticleBody, type BlockData } from '../src/domain/content/ContentNode.js';
import { Poll } from '../src/domain/engagement/Poll.js';
import { Quiz, type QuizProps } from '../src/domain/engagement/Quiz.js';
import { IssueBuilder, MonthlyIssueDirector } from '../src/domain/issue/IssueBuilder.js';
import { slugify } from '../src/domain/shared/slugify.js';
import type { Plan } from '../src/domain/shared/types.js';
import { Subscription } from '../src/domain/subscription/Subscription.js';

const NOW = '2026-12-26T10:00:00.000Z';

const CONTENT: BlockData[] = [
  { type: 'paragraph', text: 'один два три' },
  {
    type: 'gallery',
    children: [
      { type: 'image', url: '/media/a.jpg' },
      { type: 'image', url: '/media/b.jpg' },
    ],
  },
  {
    type: 'exclusive',
    children: [
      { type: 'video', url: '/media/v.mp4' },
      { type: 'gallery', children: [{ type: 'image', url: '/media/c.jpg' }] },
    ],
  },
];

describe('Composite: вміст статті', () => {
  it('рекурсивно рахує слова, фото й відео у вкладених блоках', () => {
    const body = ArticleBody.from(CONTENT);
    expect(body.words()).toBe(3);
    expect(body.media()).toEqual({ photos: 3, videos: 1 });
  });

  it('відокремлює публічну частину від ексклюзивної', () => {
    const body = ArticleBody.from(CONTENT);
    expect(body.publicPart().media()).toEqual({ photos: 2, videos: 0 });
    expect(body.exclusiveMedia()).toEqual({ photos: 1, videos: 1 });
  });
});

describe('State: шлях статті', () => {
  const article = (status: ArticleProps['status'], content = CONTENT): Article =>
    new Article({
      id: 1, slug: 'a', title: 'A', lead: 'L', coverUrl: '/media/a.jpg', categoryId: 1, authorId: 1,
      content, status, isPremium: false, publishedAt: null, createdAt: NOW, updatedAt: NOW,
    }); // prettier-ignore

  it('проходить шлях від чернетки до архіву', () => {
    const item = article('draft');
    item.perform('submit', NOW);
    expect(item.status).toBe('review');
    item.perform('publish', NOW);
    expect(item.status).toBe('published');
    expect(item.toProps().publishedAt).toBe(NOW);
    item.perform('archive', NOW);
    expect(item.status).toBe('archived');
  });

  it('не дозволяє опублікувати чернетку в обхід перевірки', () => {
    expect(() => article('draft').perform('publish', NOW)).toThrow('неможливо опублікувати');
  });

  it('не приймає на перевірку порожній матеріал', () => {
    expect(() => article('draft', []).perform('submit', NOW)).toThrow('Додайте до матеріалу текст');
  });
});

describe('State: підписка', () => {
  const plan: Plan = {
    id: 1,
    code: 'month',
    name: 'Місячна',
    description: '',
    price: 9900,
    periodDays: 30,
    isActive: true,
  };
  const start = new Date(NOW);

  it('після скасування діє до кінця оплаченого періоду', () => {
    const subscription = Subscription.start(1, plan, start);
    subscription.cancel();
    expect(subscription.status).toBe('cancelled');
    expect(subscription.isValidAt(new Date('2027-01-20'))).toBe(true);
    expect(subscription.isValidAt(new Date('2027-01-26'))).toBe(false);
  });

  it('завершену підписку не можна поновити', () => {
    const subscription = Subscription.start(1, plan, start);
    subscription.expire();
    expect(() => subscription.resume()).toThrow();
  });

  it('продовження додає період після поточного', () => {
    const first = Subscription.start(1, plan, start);
    const second = Subscription.start(1, plan, new Date('2027-01-05'), first);
    expect(second.expiresAt).toBe('2027-02-24T10:00:00.000Z');
  });
});

describe('Builder: випуск журналу', () => {
  it('збирає випуск і генерує адресу', () => {
    const issue = new IssueBuilder()
      .numbered(4)
      .titled('Зимове світло', 'Грудень 2026')
      .withCover('/media/a.jpg')
      .addSection('Тема номера')
      .addArticle(1)
      .addPoll(2)
      .addSection('Порожній розділ')
      .build(NOW)
      .toProps();
    expect(issue.slug).toBe('4-zymove-svitlo');
    expect(issue.sections).toHaveLength(1);
  });

  it('не дає створити випуск без статей', () => {
    const builder = new IssueBuilder()
      .numbered(1)
      .titled('Т', 'П')
      .withCover('/media/a.jpg')
      .addSection('Р')
      .addPoll(1);
    expect(() => builder.build(NOW)).toThrow('хоча б одну статтю');
  });

  it('директор групує статті за рубриками', () => {
    const articles = [
      { id: 1, title: 'Герой', coverUrl: '/media/a.jpg', categoryName: 'Мода' },
      { id: 2, title: 'Друга', coverUrl: '/media/b.jpg', categoryName: 'Спорт' },
      { id: 3, title: 'Третя', coverUrl: '/media/c.jpg', categoryName: 'Спорт' },
    ];
    const issue = new MonthlyIssueDirector()
      .compose({ number: 5, period: 'Грудень 2026', articles, quizId: 7 }, NOW)
      .toProps();
    expect(issue.sections.map((section) => section.title)).toEqual(['Тема номера', 'Спорт', 'Тест номера']);
    expect(issue.coverUrl).toBe('/media/a.jpg');
  });
});

describe('Strategy: підрахунок тестів', () => {
  const outcome = (id: number, code: string, minScore: number) => ({
    id, code, minScore, title: code, description: '', categoryId: null,
  }); // prettier-ignore
  const base = { id: 1, slug: 't', title: 'Т', description: '', coverUrl: '', createdAt: NOW };

  it('типаж визначає найчастіша відповідь', () => {
    const quiz: QuizProps = {
      ...base,
      kind: 'personality',
      outcomes: [outcome(1, 'a', 0), outcome(2, 'b', 0)],
      questions: [1, 2, 3].map((id) => ({
        id,
        text: '',
        answers: [
          { id: id * 10, text: '', outcomeCode: 'a', points: 0 },
          { id: id * 10 + 1, text: '', outcomeCode: 'b', points: 0 },
        ],
      })),
    };
    expect(new Quiz(quiz).evaluate([10, 21, 31])).toMatchObject({
      outcome: { code: 'b' },
      score: 2,
      maxScore: 3,
    });
    expect(() => new Quiz(quiz).evaluate([10])).toThrow('всі запитання');
  });

  it('тест на знання порівнює бали з порогами', () => {
    const quiz: QuizProps = {
      ...base,
      kind: 'knowledge',
      outcomes: [outcome(1, 'low', 0), outcome(2, 'high', 2)],
      questions: [1, 2].map((id) => ({
        id,
        text: '',
        answers: [
          { id: id * 10, text: '', outcomeCode: '', points: 1 },
          { id: id * 10 + 1, text: '', outcomeCode: '', points: 0 },
        ],
      })),
    };
    expect(new Quiz(quiz).evaluate([10, 20]).outcome.code).toBe('high');
    expect(new Quiz(quiz).evaluate([10, 21]).outcome.code).toBe('low');
  });
});

describe('Chain of Responsibility: модерація', () => {
  const check = (body: string, recentCount = 0, byStaff = false) =>
    createModerationChain().handle({ body, recentCount, byStaff });

  it.each([
    ['Дякую за статтю!', 0, false, 'approved'],
    ['Дивіться https://spam.example', 0, false, 'pending'],
    ['Автор дурний', 0, false, 'pending'],
    ['ЦЕ НАЙКРАЩА СТАТТЯ ЗА ВЕСЬ РІК', 0, false, 'pending'],
    ['Ще один коментар', 3, false, 'rejected'],
    ['Деталі на https://obriy.example', 9, true, 'approved'],
  ])('«%s» → %s', (body, recent, staff, status) => {
    expect(check(body, recent, staff).status).toBe(status);
  });
});

describe('Опитування та адреси', () => {
  const poll = new Poll({
    id: 1, question: '?', isMultiple: false, closesAt: '2026-12-31T00:00:00.000Z', createdAt: NOW,
    options: [{ id: 1, text: 'а', votes: 0 }, { id: 2, text: 'б', votes: 0 }],
  }); // prettier-ignore

  it('приймає один голос і лише до завершення', () => {
    expect(poll.accept([1], false, new Date(NOW))).toEqual([1]);
    expect(() => poll.accept([1, 2], false, new Date(NOW))).toThrow('лише один');
    expect(() => poll.accept([1], true, new Date(NOW))).toThrow('вже проголосували');
    expect(() => poll.accept([1], false, new Date('2027-01-01'))).toThrow('завершено');
    expect(() => poll.accept([9], false, new Date(NOW))).toThrow('немає');
  });

  it('транслітерує українські заголовки', () => {
    expect(slugify('Який стиль вам підходить?')).toBe('yakyi-styl-vam-pidkhodyt');
    expect(slugify("Чому дощ — це добре? П'ять причин")).toBe('chomu-doshch-tse-dobre-piat-prychyn');
  });
});
