import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Express } from 'express';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { compose, type Container } from '../src/composition-root.js';
import { Database } from '../src/infrastructure/db/Database.js';
import { seed } from '../src/infrastructure/db/seed/seed.js';

/** Тести API на базі в пам'яті: перевіряють роботу патернів разом, а не поодинці. */

const PASSWORD = 'test-password';

let app: Express;
let container: Container;
let uploadsDir: string;

beforeEach(() => {
  uploadsDir = mkdtempSync(join(tmpdir(), 'obriy-'));
  container = compose({
    port: 0,
    siteUrl: 'http://localhost:4000',
    databasePath: ':memory:',
    jwtSecret: 'test',
    seedPassword: PASSWORD,
    trustProxy: false,
    mediaDir: uploadsDir,
    uploadsDir,
    clientDir: uploadsDir,
  });
  writeFileSync(join(uploadsDir, 'index.html'), '<head><title>Обрій</title></head>');
  seed(container.database.connection, container.hasher, PASSWORD);
  app = createApp(container);
});

afterEach(() => {
  Database.close();
  rmSync(uploadsDir, { recursive: true, force: true });
});

async function login(name: 'reader' | 'premium' | 'editor' | 'admin') {
  const agent = request.agent(app);
  await agent
    .post('/api/auth/login')
    .send({ email: `${name}@obriy.example`, password: PASSWORD })
    .expect(200);
  return agent;
}

async function slugOf(start: string): Promise<string> {
  const { body } = await request(app).get('/api/articles?limit=50');
  return body.items.find((item: { title: string }) => item.title.startsWith(start)).slug;
}

/** Створює статтю й проводить її через редакційний шлях. Повертає адресу. */
async function publish(editor: Awaited<ReturnType<typeof login>>, part: object): Promise<string> {
  const draft = {
    title: 'Стаття',
    lead: 'Вступ',
    coverUrl: '/media/fjord.jpg',
    categoryId: 1,
    content: [{ type: 'paragraph', text: 'Текст' }],
    ...part,
  };
  const { body } = await editor.post('/api/admin/articles').send(draft).expect(201);
  for (const action of ['submit', 'publish']) {
    await editor.post(`/api/admin/articles/${body.id}/transitions`).send({ action }).expect(200);
  }
  return body.slug;
}

describe('Singleton', () => {
  it("повертає одне й те саме з'єднання", () => {
    expect(Database.getInstance(':memory:')).toBe(container.database);
    expect(() => Database.getInstance('other.db')).toThrow('Базу вже відкрито');
  });
});

describe('Стрічка', () => {
  it('шукає кирилицею без урахування регістру', async () => {
    const { body } = await request(app).get('/api/articles').query({ q: 'ВЕЛОСИПЕД' }).expect(200);
    expect(body.items[0].title).toContain('Велосипед');
  });

  it('фільтрує за рубрикою і не показує чернеток', async () => {
    const { body } = await request(app).get('/api/articles').query({ category: 'travel', limit: 50 });
    expect(body.items.every((item: { category: { slug: string } }) => item.category.slug === 'travel')).toBe(
      true,
    );
    expect(body.items.some((item: { title: string }) => item.title.startsWith('Зимове озеро'))).toBe(false);
  });
});

describe('Proxy і Decorator: читання статті', () => {
  it('гість бачить уривок платної статті та рекламу', async () => {
    const { body } = await request(app)
      .get(`/api/articles/${await slugOf('Північ, де сонце')}`)
      .expect(200);
    expect(body.access).toBe('preview');
    expect(body.body).toHaveLength(2);
    expect(body.hiddenMedia.photos).toBeGreaterThan(0);
    expect(body.ad).not.toBeNull();
    expect(body.engagement.shareLinks).toHaveLength(5);
  });

  it('передплатник читає все без реклами', async () => {
    const agent = await login('premium');
    const { body } = await agent.get(`/api/articles/${await slugOf('Північ, де сонце')}`);
    expect(body.access).toBe('full');
    expect(body.ad).toBeNull();
  });

  it('ексклюзивний розділ безкоштовної статті не потрапляє до гостя', async () => {
    const slug = await slugOf('Сто куль');
    const guest = await request(app).get(`/api/articles/${slug}`);
    expect(JSON.stringify(guest.body.body)).not.toContain('exclusive');
    expect(guest.body.access).toBe('partial');
    expect(guest.body.hiddenMedia).toEqual({ photos: 2, videos: 1 });

    const premium = await (await login('premium')).get(`/api/articles/${slug}`);
    expect(JSON.stringify(premium.body.body)).toContain('exclusive');
  });

  it('фото й відео платної статті не потрапляють до уривка', async () => {
    const editor = await login('editor');
    const slug = await publish(editor, {
      title: 'Галерея на початку',
      isPremium: true,
      content: [
        { type: 'gallery', children: [{ type: 'image', url: '/media/fjord.jpg' }] },
        { type: 'video', url: '/media/secret.mp4' },
        { type: 'paragraph', text: 'Перший абзац' },
      ],
    });
    const { body } = await request(app).get(`/api/articles/${slug}`);
    expect(body.body).toEqual([{ type: 'paragraph', text: 'Перший абзац' }]);
    expect(body.hiddenMedia).toEqual({ photos: 1, videos: 1 });
    const { body: galleries } = await request(app).get('/api/galleries');
    expect(galleries.some((item: { articleSlug: string }) => item.articleSlug === slug)).toBe(false);
  });

  it('чернетку бачить лише редакція', async () => {
    const editor = await login('editor');
    const { body: list } = await editor.get('/api/admin/articles');
    const draft = list.find((item: { status: string }) => item.status === 'draft');
    await request(app).get(`/api/articles/${draft.slug}`).expect(404);
    await editor.get(`/api/articles/${draft.slug}`).expect(200);
  });
});

describe('Facade, Adapter та Observer: підписка', () => {
  it('успішна оплата відкриває доступ і створює сповіщення', async () => {
    const agent = await login('reader');
    const { body } = await agent
      .post('/api/me/subscription')
      .send({ planCode: 'month', methodToken: 'tok_success' })
      .expect(201);
    expect(body.current).toMatchObject({ status: 'active', planName: 'Місячна', isValid: true });

    const { body: inbox } = await agent.get('/api/me/notifications');
    expect(inbox.items[0]).toMatchObject({ topic: 'subscription', title: 'Підписку оформлено' });
    const article = await agent.get(`/api/articles/${await slugOf('Північ, де сонце')}`);
    expect(article.body.access).toBe('full');
  });

  it('відмову банку показує зрозуміло й записує в історію', async () => {
    const agent = await login('reader');
    const { body } = await agent
      .post('/api/me/subscription')
      .send({ planCode: 'month', methodToken: 'tok_no_funds' })
      .expect(402);
    expect(body.error.message).toContain('недостатньо коштів');
    const overview = await agent.get('/api/me/subscription');
    expect(overview.body.current).toBeNull();
    expect(overview.body.payments[0].status).toBe('declined');
  });

  it('подвійне натискання не списує гроші двічі', async () => {
    const agent = await login('reader');
    const pay = () =>
      agent.post('/api/me/subscription').send({ planCode: 'month', methodToken: 'tok_success' });
    const responses = await Promise.all([pay(), pay()]);
    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    expect((await agent.get('/api/me/subscription')).body.payments).toHaveLength(1);
  });

  it('скасування лишає доступ до кінця періоду', async () => {
    const agent = await login('premium');
    const { body } = await agent.delete('/api/me/subscription').expect(200);
    expect(body.current).toMatchObject({ status: 'cancelled', isValid: true });
    await agent.delete('/api/me/subscription').expect(409);
    expect((await agent.post('/api/me/subscription/resume')).body.current.status).toBe('active');
  });

  it('прострочена підписка завершується, а нагадування надходить один раз', async () => {
    const db = container.database.connection;
    const premium = container.users.findByEmail('premium@obriy.example')!;
    const count = (title: string) =>
      db
        .prepare('SELECT COUNT(*) FROM notifications WHERE user_id = ? AND title = ?')
        .pluck()
        .get(premium.id, title);
    const setEnd = (ms: number) =>
      db
        .prepare('UPDATE subscriptions SET expires_at = ? WHERE user_id = ?')
        .run(new Date(Date.now() + ms).toISOString(), premium.id);

    setEnd(36e5);
    container.subscriptions.checkExpirations();
    container.subscriptions.checkExpirations();
    expect(count('Підписка скоро завершиться')).toBe(1);

    setEnd(-36e5);
    // Завершена підписка видна одразу, ще до регулярної перевірки.
    expect(container.subscriptions.overview(premium.id).current?.status).toBe('expired');
    expect(() => container.subscriptions.cancel(premium.id)).toThrow('вже скасовано або завершено');
    container.subscriptions.checkExpirations();
    expect(count('Підписка завершилася')).toBe(1);
    expect(container.subscriptions.hasAccess(premium.id)).toBe(false);
  });
});

describe('Інтерактив', () => {
  it('приймає один голос від читача', async () => {
    const agent = await login('reader');
    const { body: polls } = await agent.get('/api/polls');
    const poll = polls.find(
      (item: { isOpen: boolean; isMultiple: boolean }) => item.isOpen && !item.isMultiple,
    );
    const optionIds = [poll.options[0].id];
    const { body } = await agent.post(`/api/polls/${poll.id}/votes`).send({ optionIds }).expect(201);
    expect(body.totalVotes).toBe(poll.totalVotes + 1);
    await agent.post(`/api/polls/${poll.id}/votes`).send({ optionIds }).expect(409);
    await request(app).post(`/api/polls/${poll.id}/votes`).send({ optionIds }).expect(401);
  });

  it('тест не видає правильних відповідей і повертає результат', async () => {
    const { body: quizzes } = await request(app).get('/api/quizzes');
    const quiz = quizzes.find((item: { kind: string }) => item.kind === 'knowledge');
    expect(JSON.stringify(quiz)).not.toContain('points');
    const answerIds = quiz.questions.map(
      (question: { answers: { id: number }[] }) => question.answers[0]!.id,
    );
    const { body } = await request(app)
      .post(`/api/quizzes/${quiz.slug}/results`)
      .send({ answerIds })
      .expect(201);
    expect(body).toMatchObject({ score: 1, maxScore: 4, title: 'Початківець із мрією' });
  });

  it('коментар із посиланням чекає на модератора', async () => {
    const agent = await login('reader');
    const { body: feed } = await agent.get('/api/articles');
    const path = `/api/articles/${feed.items[0].id}/comments`;
    const { body: comment } = await agent.post(path).send({ body: 'Дивіться www.example.com' }).expect(201);
    expect(comment.status).toBe('pending');

    const editor = await login('editor');
    await editor.patch(`/api/admin/comments/${comment.id}`).send({ status: 'approved' }).expect(204);
    const { body: visible } = await request(app).get(path);
    expect(visible.some((item: { id: number }) => item.id === comment.id)).toBe(true);
  });
});

describe('Кабінет', () => {
  it('невдала реєстрація не лишає напівстворений обліковий запис', async () => {
    const account = { name: 'Новий', email: 'new@example.com', password: 'довгий-пароль' };
    await request(app)
      .post('/api/auth/register')
      .send({ ...account, interests: [99999] })
      .expect(409);
    await request(app)
      .post('/api/auth/register')
      .send({ ...account, interests: [1] })
      .expect(201);
  });

  it('рекомендації враховують інтереси та не повторюються', async () => {
    const { body } = await (await login('reader')).get('/api/recommendations');
    const ids = body.map((item: { article: { id: number } }) => item.article.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(body[0].reason).toBe('За вашими інтересами');
    const guest = await request(app).get('/api/recommendations');
    expect(guest.body.every((item: { reason: string }) => item.reason === 'Популярне цього місяця')).toBe(
      true,
    );
  });

  it('чужу підбірку не можна змінити, а приватну не можна відкрити', async () => {
    const owner = await login('reader');
    const { body: created } = await owner.post('/api/me/collections').send({ title: 'Таємна' }).expect(201);
    const stranger = await login('premium');
    await stranger.delete(`/api/me/collections/${created.id}`).expect(404);
    await request(app).get(`/api/collections/${created.shareCode}`).expect(404);
    await request(app).get('/api/collections/podorozhi').expect(200);
  });
});

describe('Адмін-частина', () => {
  it('закрита для гостей, читачів і частково для редакторів', async () => {
    await request(app).get('/api/admin/articles').expect(401);
    await (await login('reader')).get('/api/admin/articles').expect(403);
    const editor = await login('editor');
    await editor.get('/api/admin/articles').expect(200);
    await editor.get('/api/admin/reports/revenue?from=2026-01-01&to=2026-12-31').expect(403);
  });

  it('стаття проходить шлях від чернетки до сповіщення передплатників', async () => {
    const editor = await login('editor');
    const draft = {
      title: 'Нова ексклюзивна стаття',
      lead: 'Вступ',
      coverUrl: '/media/fjord.jpg',
      categoryId: 1,
      isPremium: true,
      content: [{ type: 'paragraph', text: 'Текст' }],
    };
    const { body: article } = await editor.post('/api/admin/articles').send(draft).expect(201);
    const move = (action: string) =>
      editor.post(`/api/admin/articles/${article.id}/transitions`).send({ action });
    await move('publish').expect(409);
    await move('submit').expect(200);
    await move('publish').expect(200);

    const premium = await (await login('premium')).get('/api/me/notifications');
    expect(premium.body.items[0].topic).toBe('exclusive');
    const reader = await (await login('reader')).get('/api/me/notifications');
    expect(reader.body.items.some((item: { topic: string }) => item.topic === 'exclusive')).toBe(false);
  });

  it('відхиляє небезпечні адреси файлів', async () => {
    const editor = await login('editor');
    const bad = { title: 'Т', lead: 'Л', coverUrl: 'javascript:alert(1)', categoryId: 1, content: [] };
    await editor.post('/api/admin/articles').send(bad).expect(422);
  });

  it('директор збирає «Журнал місяця», а вихід номера сповіщає читачів', async () => {
    const editor = await login('editor');
    const { body: issue } = await editor.post('/api/admin/issues/monthly').expect(201);
    expect(issue.sections[0].title).toBe('Тема номера');
    await request(app).get(`/api/issues/${issue.slug}`).expect(404);
    await editor.post(`/api/admin/issues/${issue.id}/release`).expect(200);
    await request(app).get(`/api/issues/${issue.slug}`).expect(200);
    const { body } = await (await login('reader')).get('/api/me/notifications');
    expect(body.items[0].title).toContain('Журнал місяця');
  });

  it('чернетку випуску можна змінити, а випуск із чужими чи неопублікованими матеріалами зібрати не можна', async () => {
    const editor = await login('editor');
    const { body: issue } = await editor.post('/api/admin/issues/monthly').expect(201);
    const { number, period, coverUrl, sections } = issue;
    const revised = { number, period, coverUrl, sections, title: 'Зимовий номер', editorNote: 'Нове слово' };
    const path = `/api/admin/issues/${issue.id}`;
    const { body: saved } = await editor.put(path).send(revised).expect(200);
    expect(saved).toMatchObject({ id: issue.id, title: 'Зимовий номер', sections });

    const missing = [{ title: 'Розділ', items: [{ kind: 'article', refId: 99999 }] }];
    await editor
      .put(path)
      .send({ ...revised, sections: missing })
      .expect(409);
    await editor.post(`${path}/release`).expect(200);
    await editor.put(path).send(revised).expect(409);
  });

  it('публікація акції сповіщає читачів і потрапляє у вихідну пошту', async () => {
    const admin = await login('admin');
    const { body: offers } = await admin.get('/api/admin/offers');
    const draft = offers.find((item: { publishedAt: string | null }) => item.publishedAt === null);
    const update = (validUntil: string) =>
      admin
        .put(`/api/admin/offers/${draft.id}`)
        .send({ ...draft, validUntil })
        .expect(200);
    await update('2020-01-01T00:00:00.000Z');
    await admin.post(`/api/admin/offers/${draft.id}/publish`).expect(409);
    await update(draft.validUntil);
    await admin.post(`/api/admin/offers/${draft.id}/publish`).expect(200);
    await admin.post(`/api/admin/offers/${draft.id}/publish`).expect(409);
    const { body: emails } = await admin.get('/api/admin/emails');
    expect(emails[0].subject).toContain('Акція від партнера');
  });

  it.each(['content', 'revenue', 'campaigns', 'audience'])(
    'звіт %s формується у JSON та CSV',
    async (code) => {
      const admin = await login('admin');
      const { body } = await admin
        .get(`/api/admin/reports/${code}`)
        .query({ from: '2020-01-01', to: '2099-12-31' })
        .expect(200);
      expect(body.rows.length).toBeGreaterThan(0);
      const csv = await admin
        .get(`/api/admin/reports/${code}`)
        .query({ from: '2020-01-01', to: '2099-12-31', format: 'csv' });
      expect(csv.headers['content-type']).toContain('text/csv');
      expect(csv.text.split('\r\n')).toHaveLength(body.rows.length + 1);
    },
  );

  it('рубрику зі статтями та партнера з кампаніями видалити не можна', async () => {
    const admin = await login('admin');
    const { body } = await admin.delete('/api/admin/categories/1').expect(409);
    expect(body.error.code).toBe('conflict');
    await admin.delete('/api/admin/partners/1').expect(409);
    await admin.delete('/api/admin/polls/99999').expect(404);
  });

  it('опублікований матеріал не можна спорожнити', async () => {
    const editor = await login('editor');
    const slug = await publish(editor, { title: 'Майже порожня' });
    const { body: list } = await editor.get('/api/admin/articles');
    const { id } = list.find((item: { slug: string }) => item.slug === slug);
    const { body: article } = await editor.get(`/api/admin/articles/${id}`);
    await editor
      .put(`/api/admin/articles/${id}`)
      .send({ ...article, content: [] })
      .expect(400);
  });

  it('приймає фото від редактора й відхиляє решту', async () => {
    const editor = await login('editor');
    const png = Buffer.from('iVBORw0KGgo=', 'base64');
    const ok = await editor
      .post('/api/admin/media')
      .attach('file', png, { filename: 'x.png', contentType: 'image/png' });
    expect(ok.status).toBe(201);
    expect(ok.body.url).toMatch(/^\/uploads\/[\w-]+\.png$/);
    const html = { filename: 'x.html', contentType: 'text/html' };
    await editor.post('/api/admin/media').attach('file', Buffer.from('<script>'), html).expect(415);
    await request(app).post('/api/admin/media').attach('file', png, 'x.png').expect(401);
  });
});

describe('Помилки та сторінки', () => {
  it('пояснює, де саме помилка, і не видає внутрішніх кодів', async () => {
    const editor = await login('editor');
    const draft = { title: 'Т', lead: 'Л', coverUrl: '/media/fjord.jpg', categoryId: 1 };
    const { body } = await editor
      .post('/api/admin/articles')
      .send({ ...draft, content: [{ type: 'paragraph', text: '' }] })
      .expect(422);
    expect(body.error).toMatchObject({ message: 'Блок 1: Заповніть поле', field: 'content.0.text' });
  });

  it('хибні адреси й завеликі запити не спричиняють помилку сервера', async () => {
    await request(app).get('/api/articles/%E0%A4%A').expect(400);
    await request(app).get('/media/missing.jpg').expect(404);
    await request(app)
      .post('/api/auth/login')
      .send({ email: 'a@b.ua', password: 'x'.repeat(2_000_000) })
      .expect(413);
  });

  it('посилання на статтю має картку для соцмереж', async () => {
    const page = await request(app)
      .get(`/article/${await slugOf('Сто куль')}`)
      .expect(200);
    expect(page.text).toContain('<meta property="og:title" content="Сто куль над долиною');
    expect(page.text).toMatch(/og:image" content="http:\/\/localhost:4000\/media\//);
    expect((await request(app).get('/issues').expect(200)).text).not.toContain('og:title');
  });
});

describe('OpenAPI', () => {
  it('описує всі маршрути', async () => {
    const { body } = await request(app).get('/api/openapi.json').expect(200);
    expect(body.paths['/articles/{slug}'].get.summary).toContain('Прочитати статтю');
    expect(body.paths['/polls/{id}/votes'].post.requestBody).toBeDefined();
  });
});
