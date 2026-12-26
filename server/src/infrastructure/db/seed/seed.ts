import type { PasswordHasher } from '../../../application/ports.js';
import { IssueBuilder } from '../../../domain/issue/IssueBuilder.js';
import { slugify } from '../../../domain/shared/slugify.js';
import type { Category, Partner, Plan, Role } from '../../../domain/shared/types.js';
import type { Connection } from '../Database.js';
import {
  SqliteCampaignRepository,
  SqliteOfferRepository,
  SqlitePaymentRepository,
} from '../repositories/commerce.js';
import {
  SqliteIssueRepository,
  SqlitePollRepository,
  SqliteQuizRepository,
} from '../repositories/interactive.js';
import {
  SqliteCollectionRepository,
  SqliteCommentRepository,
  SqliteNotificationRepository,
  SqliteReaderActivityRepository,
  SqliteUserRepository,
} from '../repositories/readers.js';
import { SqliteArticleRepository } from '../repositories/SqliteArticleRepository.js';
import { TableRepository } from '../TableRepository.js';
import { photo, SEED_ARTICLES } from './articles.js';
import { SEED_CATEGORIES, SEED_PARTNERS, SEED_PLANS, SEED_POLLS, SEED_QUIZZES } from './interactive.js';

/** Пароль усіх демонстраційних облікових записів. */
export const DEMO_PASSWORD = 'obriy2026';

const DAY_MS = 24 * 60 * 60 * 1000;

const STAFF: { key: string; name: string; email: string; role: Role; bio: string }[] = [
  { key: 'admin', name: 'Редакція «Обрію»', email: 'admin@obriy.example', role: 'admin', bio: '' },
  { key: 'olena', name: 'Олена Мороз', email: 'editor@obriy.example', role: 'editor', bio: 'Пише про дороги й повільні ранки' },
  { key: 'danylo', name: 'Данило Гнатюк', email: 'danylo@obriy.example', role: 'editor', bio: 'Рахує, порівнює, розпитує' },
  { key: 'sofiia', name: 'Софія Левицька', email: 'sofiia@obriy.example', role: 'editor', bio: 'Мода, дім і корисні звички' },
]; // prettier-ignore

const READERS = [
  'Ірина Савчук', 'Максим Дорош', 'Юлія Кравець', 'Тарас Бондар', 'Христина Лис', 'Олег Панчук',
  'Анна Ткач', 'Богдан Рибак', 'Соломія Гриценко', 'Віктор Мельничук', 'Дарина Шевчук', 'Назар Коваль',
  'Марія Олійник', 'Павло Вовк', 'Леся Романюк', 'Ігор Стець',
]; // prettier-ignore

const COMMENTS: [article: string, reader: number, text: string, replyFrom?: number, reply?: string][] = [
  [
    'Сто куль над долиною',
    0,
    'Була там навесні. Підтверджую: з майданчика краще, ніж із кошика!',
    4,
    'А о котрій туди краще приходити?',
  ],
  ['Сто куль над долиною', 5, 'Порада про запасний день золота. Нам двічі скасували політ через вітер.'],
  ['Поїздом через пів Європи', 2, 'Їхала нічним минулого літа. Найкраща частина відпустки, без жартів.'],
  ['Містечко на скелі', 7, 'Дякую за попередження про сандалі. Дізналася б на власному досвіді.'],
  ['Шоста доріжка', 1, 'Ходжу на сьому, але після статті спробую на шосту.', 8, 'Тримайте мені доріжку!'],
  ['Крижана коробка у дворі', 3, 'У нас такий самий двір. Показав статтю сусідам, купуємо шланг.'],
  ['Десять речей і тридцять образів', 10, 'Білий светр і кава: історія мого життя.'],
  [
    'Десять речей і тридцять образів',
    6,
    'Чи вистачить такої капсули для відрядження на тиждень?',
    12,
    'Мені вистачило навіть на два.',
  ],
  ['Кава з характером', 9, 'Кавомолка справді змінила все. Дорога машина стоїть без діла.'],
  ['«Плівка вчить чекати»', 11, 'Тиждень із порожньою камерою звучить як тортури. Хочу спробувати.'],
  ['Як знімати телефоном увечері', 13, 'Про ліхтар замість налаштувань записав собі в нотатки.'],
  ['Місто після шостої', 14, 'Цікаво було б повторити влітку й порівняти.'],
  ['Велосипед проти авто', 15, 'Двадцять один раз із тридцяти! Перешлю керівнику.'],
  ['Вікно, плед і нічого термінового', 4, 'Прочитала під пледом. Усе як в інструкції.'],
];

const PENDING: [article: string, reader: number, text: string, note: string][] = [
  [
    'Кава з характером',
    8,
    'Замовляю зерно ось тут: https://example.com/beans, раджу всім',
    'Містить посилання',
  ],
  [
    'Велосипед проти авто',
    3,
    'ВЕЛОСИПЕДИСТИ ТЕЖ ПОВИННІ ДОТРИМУВАТИСЯ ПРАВИЛ',
    'Написано лише великими літерами',
  ],
];

/** Наповнює порожню базу. Дати рахуються від сьогодні, тому журнал завжди виглядає живим. */
export function seed(db: Connection, hasher: PasswordHasher, now = new Date()): void {
  const random = createRandom(2026);
  const daysAgo = (days: number): string => new Date(now.getTime() - days * DAY_MS).toISOString();

  db.transaction(() => {
    const users = new SqliteUserRepository(db);
    const articles = new SqliteArticleRepository(db);
    const activity = new SqliteReaderActivityRepository(db);
    const categories = new TableRepository<Category>(db, 'categories');

    // Рубрики
    const categoryId = new Map<string, number>();
    SEED_CATEGORIES.forEach((category, position) => {
      categoryId.set(category.slug, categories.insert({ ...category, position }).id);
    });

    // Користувачі. Один хеш на всіх: scrypt навмисно повільний, а пароль однаковий.
    const passwordHash = hasher.hash(DEMO_PASSWORD);
    const addUser = (name: string, email: string, role: Role, joined: number, bio = ''): number =>
      users.insert({
        name, email, role, bio, passwordHash,
        notifyIssues: true, notifyExclusives: true, notifyOffers: true, notifyEmail: role === 'reader',
        createdAt: daysAgo(joined),
      }).id; // prettier-ignore

    const staff = new Map(
      STAFF.map(({ key, name, email, role, bio }) => [key, addUser(name, email, role, 180, bio)]),
    );
    const demoReader = addUser(
      'Марко Зоряний',
      'reader@obriy.example',
      'reader',
      95,
      'Люблю гори та довгі статті',
    );
    const premiumReader = addUser(
      'Вікторія Ясна',
      'premium@obriy.example',
      'reader',
      110,
      'Читаю щоранку за кавою',
    );
    const readers = READERS.map((name, index) =>
      addUser(name, `reader${index + 1}@obriy.example`, 'reader', 90 + index * 4),
    );
    users.setInterests(demoReader, [categoryId.get('travel')!, categoryId.get('tips')!]);
    users.setInterests(premiumReader, [categoryId.get('interview')!, categoryId.get('fashion')!]);
    const audience = [demoReader, premiumReader, ...readers];

    // Статті та активність читачів
    const articleIds = new Map<string, number>();
    for (const item of SEED_ARTICLES) {
      const status = item.status ?? 'published';
      const publishedAt = status === 'published' ? daysAgo(item.daysAgo + 0.2) : null;
      const { id } = articles
        .insert({
          slug: slugify(item.title),
          title: item.title,
          lead: item.lead,
          coverUrl: photo(item.cover),
          categoryId: categoryId.get(item.category)!,
          authorId: staff.get(item.author)!,
          content: item.content,
          status,
          isPremium: item.isPremium ?? false,
          publishedAt,
          createdAt: daysAgo(item.daysAgo + 2),
          updatedAt: publishedAt ?? daysAgo(0.1),
        })
        .toProps();
      articleIds.set(item.title, id);
      if (status !== 'published') continue;

      for (let index = 0; index < item.weight * 14; index += 1) {
        // Більшість переглядів припадає на перші дні після публікації.
        const age = item.daysAgo * random() ** 0.6;
        const reader = random() < 0.45 ? pick(readers, random) : null;
        activity.addView(id, reader, daysAgo(age));
      }
      for (const reader of audience) {
        if (random() < item.weight / 14) activity.setLike(id, reader, true, daysAgo(item.daysAgo * random()));
      }
      for (let index = 0; index < item.weight; index += 1) {
        const network = pick(['telegram', 'telegram', 'facebook', 'copy', 'x', 'whatsapp'], random);
        activity.addShare(id, network, daysAgo(item.daysAgo * random()));
      }
    }
    const findArticle = (start: string): number =>
      [...articleIds].find(([title]) => title.startsWith(start))![1];

    // У демочитачів коротка історія, щоб рекомендаціям було що порадити
    for (const [reader, titles] of [
      [
        demoReader,
        ['Поїздом через пів Європи', 'Велосипед проти авто', 'Як знімати телефоном', 'Сто куль над долиною'],
      ],
      [premiumReader, ['Голка, нитка', 'Скрипка, що мовчала', 'Північ, де сонце', '«Плівка вчить чекати»']],
    ] as const) {
      titles.forEach((title, index) => activity.addView(findArticle(title), reader, daysAgo(0.5 + index)));
    }

    // Коментарі
    const comments = new SqliteCommentRepository(db);
    for (const [title, reader, body, replyFrom, reply] of COMMENTS) {
      const articleId = findArticle(title);
      const age = SEED_ARTICLES.find((item) => item.title.startsWith(title))!.daysAgo;
      const base = { articleId, status: 'approved' as const, note: '' };
      const first = comments.insert({
        ...base,
        userId: readers[reader]!,
        parentId: null,
        body,
        createdAt: daysAgo(age * 0.7),
      });
      if (replyFrom !== undefined && reply) {
        comments.insert({
          ...base,
          userId: readers[replyFrom]!,
          parentId: first.id,
          body: reply,
          createdAt: daysAgo(age * 0.5),
        });
      }
    }
    PENDING.forEach(([title, reader, body, note], index) =>
      comments.insert({
        articleId: findArticle(title), userId: readers[reader]!, parentId: null,
        body, note, status: 'pending', createdAt: daysAgo(0.1 + index * 0.2),
      }),
    ); // prettier-ignore

    // Кабінети демонстраційних читачів
    const collections = new SqliteCollectionRepository(db);
    ['Поїздом через пів Європи', 'Як знімати телефоном', 'Велосипед проти авто'].forEach((title, index) =>
      activity.setSaved(findArticle(title), demoReader, true, daysAgo(index + 1)),
    );
    const travels = collections.insert({
      userId: demoReader,
      title: 'Мої улюблені подорожі',
      description: 'Маршрути, які хочу проїхати цього року',
      isPublic: true,
      shareCode: 'podorozhi',
      createdAt: daysAgo(12),
    });
    ['Сто куль над долиною', 'Містечко на скелі', 'Поїздом через пів Європи'].forEach((title, index) =>
      collections.addArticle(travels.id, findArticle(title), daysAgo(10 - index)),
    );

    // Опитування
    const polls = new SqlitePollRepository(db);
    const pollIds = SEED_POLLS.map((item) => {
      const closesAt = item.closedDaysAgo ? daysAgo(item.closedDaysAgo) : null;
      const poll = polls.insert({ ...item, closesAt }, daysAgo(item.daysAgo));
      const until = item.closedDaysAgo ?? 0;
      // Демочитач ще не голосував, щоб голосування можна було показати на захисті.
      for (const reader of readers) {
        const option = pickWeighted(poll.props.options, item.weights, random);
        polls.addVotes(
          poll.props.id,
          [option.id],
          reader,
          daysAgo(until + (item.daysAgo - until) * random()),
        );
      }
      return poll.props.id;
    });

    // Тести
    const quizzes = new SqliteQuizRepository(db);
    const quizIds = SEED_QUIZZES.map((item, index) => {
      const outcomes = item.outcomes.map(({ category, ...outcome }) => ({
        ...outcome,
        categoryId: category ? categoryId.get(category)! : null,
      }));
      return quizzes.insert(slugify(item.title), { ...item, outcomes }, daysAgo(20 - index * 5)).props.id;
    });

    // Випуски збирає той самий будівельник, що й в адмін-панелі
    const issues = new SqliteIssueRepository(db);
    const issueFor = (
      number: number,
      title: string,
      monthsAgo: number,
      cover: string,
      note: string,
    ): IssueBuilder =>
      new IssueBuilder()
        .numbered(number)
        .titled(title, monthLabel(now, monthsAgo))
        .withCover(photo(cover))
        .withEditorNote(note);

    const released = [
      {
        age: 58,
        builder: issueFor(1, 'Дорога додому', 2, 'autumn-road', 'Перший номер «Обрію» про повернення: до речей, які служать довго, до людей і до себе.')
          .addSection('Тема номера').addArticle(findArticle('Кросівки та осінь'))
          .addSection('Повільне життя').addArticle(findArticle('Щоденник для тих')).addArticle(findArticle('Білий простір'))
          .addPoll(pollIds[2]!),
      },
      {
        age: 28,
        builder: issueFor(2, 'Місця з характером', 1, 'evening-river', 'У листопаді ми шукали місця й людей, яких неможливо сплутати з іншими.')
          .addSection('Тема номера').addArticle(findArticle('Північ, де сонце')).addArticle(findArticle('Одна валіза'))
          .addSection('Люди').addArticle(findArticle('Вулична сцена')).addArticle(findArticle('Скрипка, що мовчала'))
          .addSection('Тест номера').addQuiz(quizIds[1]!),
      },
      {
        age: 1,
        builder: issueFor(3, 'Зимове світло', 0, 'frost-trees', 'Найтемніший місяць року вчить помічати світло: у вікнах сусідів, у ранковому басейні, на гірському схилі. Цей номер можна гортати повільно.')
          .addSection('Тема номера').addArticle(findArticle('Сто куль над долиною')).addArticle(findArticle('Вікно, плед'))
          .addSection('Запитуємо читачів').addPoll(pollIds[0]!)
          .addSection('Рух').addArticle(findArticle('Шоста доріжка')).addArticle(findArticle('Крижана коробка'))
          .addSection('Стиль').addArticle(findArticle('Десять речей')).addQuiz(quizIds[0]!)
          .addSection('Розмова').addArticle(findArticle('«Плівка вчить чекати»')),
      },
    ]; // prettier-ignore
    const lastIssue = released
      .map(({ age, builder }) => {
        const issue = builder.build(daysAgo(age + 3));
        const draft = issues.save(issue);
        draft.release(daysAgo(age));
        return issues.save(draft);
      })
      .at(-1)!;

    // Тарифи, підписки й платежі
    const planTable = new TableRepository<Plan>(db, 'plans');
    const payments = new SqlitePaymentRepository(db);
    const plans = SEED_PLANS.map((plan) => planTable.insert({ ...plan, isActive: true }));
    const subscribe = (userId: number, plan: Plan, startedDaysAgo: number): void => {
      const endsIn = plan.periodDays - startedDaysAgo;
      const { lastInsertRowid } = db
        .prepare(
          'INSERT INTO subscriptions (user_id, plan_id, status, started_at, expires_at) VALUES (?, ?, ?, ?, ?)',
        )
        .run(userId, plan.id, endsIn > 0 ? 'active' : 'expired', daysAgo(startedDaysAgo), daysAgo(-endsIn));
      payments.insert({
        userId, planId: plan.id, subscriptionId: Number(lastInsertRowid), amount: plan.price,
        status: 'succeeded', reference: `DEMO${String(Number(lastInsertRowid)).padStart(8, '0')}`,
        createdAt: daysAgo(startedDaysAgo),
      }); // prettier-ignore
    };
    const [month, student, year] = plans as [Plan, Plan, Plan];
    subscribe(premiumReader, year, 70);
    [[0, month, 82], [0, month, 51], [0, month, 20], [2, student, 66], [4, month, 44], [4, month, 13], [6, year, 35],
      [7, month, 9], [9, student, 24], [11, month, 57], [12, student, 5], [14, year, 16], [15, month, 3],
    ].forEach(([reader, plan, started]) => subscribe(readers[reader as number]!, plan as Plan, started as number)); // prettier-ignore

    // Партнери: кампанії, статистика показів та акції
    const partners = new TableRepository<Partner>(db, 'partners');
    const campaigns = new SqliteCampaignRepository(db);
    const offers = new SqliteOfferRepository(db);
    for (const { campaigns: partnerCampaigns, offers: partnerOffers, ...partner } of SEED_PARTNERS) {
      const { id: partnerId } = partners.insert(partner);
      for (const { image, category, weight, title, text } of partnerCampaigns) {
        const campaign = campaigns.insert({
          partnerId,
          categoryId: category ? categoryId.get(category)! : null,
          title,
          text,
          imageUrl: photo(image),
          linkUrl: partner.website,
          isActive: true,
          startsAt: daysAgo(45),
          endsAt: daysAgo(-120),
        });
        for (let index = 0; index < weight * 70; index += 1) {
          const at = 45 * random();
          campaigns.addEvent(campaign.id, 'impression', daysAgo(at));
          if (random() < 0.02 + weight * 0.006) campaigns.addEvent(campaign.id, 'click', daysAgo(at));
        }
      }
      for (const { validDays, daysAgo: published, ...offer } of partnerOffers) {
        offers.insert({
          ...offer,
          partnerId,
          validUntil: daysAgo(-validDays),
          publishedAt: published === null ? null : daysAgo(published),
        });
      }
    }

    // Перші сповіщення в кабінетах
    const notifications = new SqliteNotificationRepository(db);
    const issueProps = lastIssue.toProps();
    for (const userId of audience) {
      notifications.insert({
        userId, topic: 'offer', title: 'Акція від партнера: Північ Outdoor',
        body: 'Знижка 20 % на зимове спорядження. Промокод: OBRIY20',
        link: '/partners', isRead: true, createdAt: daysAgo(4),
      });
      notifications.insert({
        userId, topic: 'issue', title: `Вийшов новий випуск: «${issueProps.title}»`,
        body: `${issueProps.period}. Гортайте статті, голосуйте й проходьте тест номера.`,
        link: `/issue/${issueProps.slug}`, isRead: false, createdAt: daysAgo(1),
      });
    } // prettier-ignore
  })();
}

function monthLabel(now: Date, monthsAgo: number): string {
  const date = new Date(now.getFullYear(), now.getMonth() - monthsAgo, 1);
  const month = date.toLocaleDateString('uk-UA', { month: 'long' });
  return `${month.charAt(0).toUpperCase()}${month.slice(1)} ${date.getFullYear()}`;
}

/** Відтворюваний генератор (mulberry32): після кожного наповнення база однакова. */
function createRandom(seedValue: number): () => number {
  let state = seedValue;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(items: T[], random: () => number): T {
  return items[Math.floor(random() * items.length)]!;
}

function pickWeighted<T>(items: T[], weights: number[], random: () => number): T {
  let rest = random() * weights.reduce((sum, weight) => sum + weight, 0);
  const index = weights.findIndex((weight) => (rest -= weight) < 0);
  return items[index === -1 ? 0 : index]!;
}
