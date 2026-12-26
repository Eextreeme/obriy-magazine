# «Обрій»: тематичний онлайн-журнал

Курсовий проєкт з дисципліни «Документування програмного забезпечення та шаблони проектування», варіант 15.
Автор: Пилипців Роман, група ІР-45, Національний університет «Львівська політехніка».

Веб-додаток імітує роботу журналу: читачі відкривають статті з фото й відео, гортають спеціальні випуски, голосують, проходять тести, складають власні підбірки та оформлюють підписку. Редакція працює в адмін-панелі.

![Головна сторінка](docs/screenshots/01-home.png)

## Швидкий запуск

Потрібен [Node.js](https://nodejs.org) версії 22.13 або новішої. Окремий сервер бази даних не потрібен.

```bash
git clone https://github.com/Eextreeme/obriy-magazine.git
cd obriy-magazine
npm install
npm run dev
```

Відкрийте http://localhost:5173. Під час першого запуску сервер сам створить базу `server/data/obriy.db` і наповнить її демонстраційними статтями.

### Демонстраційні облікові записи

Пароль для всіх: `obriy2026`

| Пошта | Роль | Що можна показати |
|---|---|---|
| `reader@obriy.example` | Читач без підписки | реклама, закриті матеріали, голосування, оформлення підписки |
| `premium@obriy.example` | Передплатник | ексклюзивні розділи, статті без реклами, скасування підписки |
| `editor@obriy.example` | Редактор | статті, випуски, опитування, тести, модерація |
| `admin@obriy.example` | Адміністратор | усе вище, а також звіти, тарифи, партнери, користувачі |

Оплата тестова. У вікні оплати можна обрати картку, для якої оплата пройде, або картку без коштів.

## Команди

| Команда | Що робить |
|---|---|
| `npm run dev` | запускає сервер (порт 4000) та інтерфейс (порт 5173) з автоматичним оновленням |
| `npm run build` і `npm start` | збирає проєкт і запускає його на одному порту: http://localhost:4000 |
| `npm test` | запускає модульні тести й тести API |
| `npm run seed` | видаляє локальну базу та створює її заново |
| `npm run lint`, `npm run typecheck` | перевіряє стиль коду й типи |

Перед `npm run seed` зупиніть сервер.

### Запуск у VS Code

1. Відкрийте папку проєкту й погодьтеся встановити рекомендовані розширення.
2. Виконайте `npm install` у терміналі.
3. Натисніть `Cmd+Shift+B` (`Ctrl+Shift+B` у Windows), щоб запустити журнал.
4. Щоб зупинятися на точках зупину в серверному коді, запустіть конфігурацію «Сервер із точками зупину» клавішею `F5`.

Базу зручно переглядати розширенням SQLite Viewer: відкрийте файл `server/data/obriy.db`.

## Розгортання на сервері

```bash
npm ci
cp server/.env.example server/.env     # задайте JWT_SECRET, SITE_URL і PORT
npm run build
NODE_ENV=production npm start
```

`JWT_SECRET` для `NODE_ENV=production` обов'язковий: без нього сервер не запуститься. Якщо `SITE_URL` починається з `https://`, cookie сесії передаватиметься лише захищеним з'єднанням. Дані зберігаються в `server/data` та `server/uploads`, тому ці папки потрібно копіювати для резервної копії.

## Технології

| Частина | Засоби |
|---|---|
| Сервер | Node.js, TypeScript, Express 5, zod, JSON Web Token |
| База даних | SQLite (better-sqlite3), 31 таблиця |
| Інтерфейс | React 19, React Router, TanStack Query, Vite |
| Сповіщення | Server-Sent Events |
| Документація API | OpenAPI 3.0 та Swagger UI: http://localhost:4000/docs |
| Якість | Vitest, Supertest, ESLint, Prettier |

## Архітектура

Залежності спрямовані лише всередину: зовнішні шари знають про внутрішні, але не навпаки.

```
server/src
├── domain           правила журналу без бази й мережі: стаття, випуск, підписка, тест, модерація
├── application      сценарії використання та порти (інтерфейси), яких вони потребують
├── infrastructure   реалізація портів: SQLite, тестовий банк, сесії, файли, SSE
├── presentation     REST API: контролери, перевірка даних, OpenAPI
├── composition-root.ts   єдине місце, де створюються об'єкти
└── main.ts          запуск сервера

client/src
├── api              запити до сервера та типи відповідей
├── components       спільні компоненти
├── pages            сторінки читача, кабінет (me) та адмін-панель (admin)
└── styles           стилі
```

## Шаблони проектування

| Шаблон GoF | Навіщо в журналі | Де шукати |
|---|---|---|
| Singleton | одне з'єднання з базою на процес | `infrastructure/db/Database.ts` |
| Factory Method | своє сповіщення для кожної події | `application/notifications/creators.ts` |
| Builder | покрокове складання випуску, «Журнал місяця» | `domain/issue/IssueBuilder.ts` |
| Adapter | інтерфейс банку приведено до потреб журналу | `infrastructure/payments/SandboxPaymentAdapter.ts` |
| Composite | стаття як дерево блоків | `domain/content/ContentNode.ts` |
| Decorator | реклама, схожі статті, вподобання, статистика | `application/reading/decorators.ts` |
| Proxy | доступ до платного вмісту | `application/reading/PremiumAccessProxy.ts` |
| Facade | підписка одним викликом | `application/subscriptions/SubscriptionFacade.ts` |
| Observer | реакція системи на події | `application/events/` |
| State | шлях статті та стан підписки | `domain/article/ArticleState.ts`, `domain/subscription/SubscriptionState.ts` |
| Strategy | рекомендації та підрахунок тестів | `application/recommendations/`, `domain/engagement/Quiz.ts` |
| Chain of Responsibility | модерація коментарів | `domain/comments/CommentModeration.ts` |
| Template Method | звіти адміністратора | `application/reports/ReportTemplate.ts` |

Діаграми лежать у [`docs/diagrams`](docs/diagrams): вихідний код PlantUML і готові зображення. Повний опис є у звіті до курсової роботи в папці [`docs`](docs).

## Можливі труднощі

- **Порт зайнятий.** Задайте інший: `PORT=4001 npm run dev`. Щоб інтерфейс знайшов сервер, додайте `API_URL=http://localhost:4001`.
- **Помилка `better-sqlite3` під час встановлення.** Оновіть Node.js до версії 22.13 або новішої та повторіть `npm install`.
- **Потрібні початкові дані.** Зупиніть сервер і виконайте `npm run seed`.

## Походження матеріалів

Тексти написано для проєкту, герої інтерв'ю та бренди вигадані. Фотографії взято зі збірки [sample-images](https://github.com/yavuzceliker/sample-images) (джерело знімків: Pixabay, Pixabay Content License) та очищено від шуму. Відео змонтовано з цих фотографій. Шрифти Fira Sans і Literata поширюються за ліцензією SIL Open Font License.
