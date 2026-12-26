import type { QuizDraft } from '../../../application/ports.js';
import { photo } from './articles.js';

/** Демонстраційні опитування, тести, партнери й тарифи. */

export const SEED_CATEGORIES = [
  { slug: 'travel', name: 'Подорожі', description: 'Маршрути, міста й дороги, які варто проїхати повільно', skyColor: '#BFE3F2', landColor: '#1E5B4F' },
  { slug: 'sport', name: 'Спорт', description: 'Рух, команда й характер', skyColor: '#FFD23F', landColor: '#B3262F' },
  { slug: 'fashion', name: 'Мода', description: 'Одяг, який живе довше за сезон', skyColor: '#F7C5D8', landColor: '#4A1D5E' },
  { slug: 'lifestyle', name: 'Стиль життя', description: 'Дім, звички та маленькі радощі', skyColor: '#D3E8B5', landColor: '#2F6B3C' },
  { slug: 'interview', name: 'Інтерв\'ю', description: 'Розмови з людьми, які люблять свою справу', skyColor: '#FFC9A3', landColor: '#7A2E1D' },
  { slug: 'tips', name: 'Поради', description: 'Коротко про те, що можна зробити вже сьогодні', skyColor: '#DAD5F7', landColor: '#2B3FBF' },
  { slug: 'analytics', name: 'Аналітика', description: 'Рахуємо, порівнюємо, пояснюємо', skyColor: '#C9D6E3', landColor: '#16324F' },
]; // prettier-ignore

export const SEED_PLANS = [
  {
    code: 'month',
    name: 'Місячна',
    description: 'Спробувати й скасувати будь-коли',
    price: 9900,
    periodDays: 30,
  },
  {
    code: 'student',
    name: 'Студентська',
    description: 'Семестр читання за ціною двох місяців',
    price: 19900,
    periodDays: 150,
  },
  { code: 'year', name: 'Річна', description: 'Два місяці в подарунок', price: 99000, periodDays: 365 },
];

export const SEED_POLLS = [
  {
    question: 'Куди б ви поїхали просто зараз?',
    isMultiple: false,
    daysAgo: 3,
    options: ['У гори, де сніг', 'До теплого моря', 'У незнайоме місто', 'Залишуся вдома під пледом'],
    weights: [5, 3, 4, 6],
  },
  {
    question: 'Що ви читаєте в журналі насамперед?',
    isMultiple: true,
    daysAgo: 12,
    options: ['Маршрути подорожей', "Інтерв'ю", 'Поради', 'Аналітику', 'Просто дивлюся фото'],
    weights: [6, 5, 3, 2, 4],
  },
  {
    question: 'Чи потрібен вам день без телефона?',
    isMultiple: false,
    daysAgo: 45,
    closedDaysAgo: 15,
    options: ['Так, хоча б раз на місяць', 'Так, щотижня', 'Ні, мені й так добре'],
    weights: [7, 3, 4],
  },
];

export const SEED_QUIZZES: (Omit<QuizDraft, 'outcomes'> & {
  outcomes: (Omit<QuizDraft['outcomes'][number], 'categoryId'> & { category: string | null })[];
})[] = [
  {
    title: 'Який стиль вам підходить?',
    description: 'П\'ять запитань про звички, а не про розміри. Результат підкаже, з чого почати гардероб.',
    coverUrl: photo('field-hat'),
    kind: 'personality',
    outcomes: [
      { code: 'classic', minScore: 0, title: 'Спокійна класика', description: 'Ви цінуєте речі, які не потребують пояснень. Починайте з доброго пальта й шкіряного взуття: вони працюватимуть на вас роками.', category: 'fashion' },
      { code: 'active', minScore: 0, title: 'Місто в русі', description: 'Вам важливо, щоб одяг не заважав жити. Технологічні тканини, зручні кросівки й один яскравий акцент стануть вашою формулою.', category: 'sport' },
      { code: 'free', minScore: 0, title: 'Вільний мандрівник', description: 'Ви збираєте гардероб так само, як маршрути: інтуїтивно. Шари, капелюхи й речі з історією пасують вам найбільше.', category: 'travel' },
    ],
    questions: [
      { text: 'Субота, десята ранку. Ви…', answers: [
        { text: 'снідаєте в улюбленій кав\'ярні', outcomeCode: 'classic', points: 0 },
        { text: 'повертаєтеся з пробіжки', outcomeCode: 'active', points: 0 },
        { text: 'сидите в електричці з рюкзаком', outcomeCode: 'free', points: 0 },
      ] },
      { text: 'Який колір переважає у вашій шафі?', answers: [
        { text: 'темно-синій, сірий, білий', outcomeCode: 'classic', points: 0 },
        { text: 'чорний і щось неонове', outcomeCode: 'active', points: 0 },
        { text: 'земляні відтінки й візерунки', outcomeCode: 'free', points: 0 },
      ] },
      { text: 'Що ви купуєте найдовше?', answers: [
        { text: 'взуття', outcomeCode: 'classic', points: 0 },
        { text: 'куртку', outcomeCode: 'active', points: 0 },
        { text: 'нічого: я або закохуюся, або йду', outcomeCode: 'free', points: 0 },
      ] },
      { text: 'Ідеальна сумка…', answers: [
        { text: 'шкіряна, з одним відділенням', outcomeCode: 'classic', points: 0 },
        { text: 'рюкзак, який не боїться дощу', outcomeCode: 'active', points: 0 },
        { text: 'полотняна, привезена здалеку', outcomeCode: 'free', points: 0 },
      ] },
      { text: 'Комплімент, який вас потішить', answers: [
        { text: '«Дуже елегантно»', outcomeCode: 'classic', points: 0 },
        { text: '«Ти виглядаєш бадьоро»', outcomeCode: 'active', points: 0 },
        { text: '«Де ти це знайшла?»', outcomeCode: 'free', points: 0 },
      ] },
    ],
  },
  {
    title: 'Чи готові ви до подорожі без нервів?',
    description: 'Перевірте, чи знаєте базові правила досвідчених мандрівників.',
    coverUrl: photo('suitcases'),
    kind: 'knowledge',
    outcomes: [
      { code: 'novice', minScore: 0, title: 'Початківець із мрією', description: 'Бажання є, досвід прийде. Почніть із нашої рубрики порад і короткої поїздки на вихідні.', category: 'tips' },
      { code: 'traveller', minScore: 2, title: 'Упевнений мандрівник', description: 'Ви знаєте основне й рідко потрапляєте в халепу. Спробуйте маршрут, складніший за звичний.', category: 'travel' },
      { code: 'expert', minScore: 4, title: 'Людина-маршрут', description: 'До вас телефонують друзі, коли запізнилися на літак. Час писати власний путівник.', category: 'travel' },
    ],
    questions: [
      { text: 'Що варто зробити з копіями документів?', answers: [
        { text: 'Тримати окремо від оригіналів', outcomeCode: '', points: 1 },
        { text: 'Скласти в ту саму кишеню', outcomeCode: '', points: 0 },
        { text: 'Копії не потрібні', outcomeCode: '', points: 0 },
      ] },
      { text: 'Куди у валізі кладуть найважчі речі?', answers: [
        { text: 'Нагору, щоб швидко дістати', outcomeCode: '', points: 0 },
        { text: 'Ближче до коліс', outcomeCode: '', points: 1 },
        { text: 'У бічні кишені', outcomeCode: '', points: 0 },
      ] },
      { text: 'Коли найкраще фотографувати місто ввечері?', answers: [
        { text: 'Опівночі', outcomeCode: '', points: 0 },
        { text: 'Одразу після заходу сонця', outcomeCode: '', points: 1 },
        { text: 'Лише зі спалахом', outcomeCode: '', points: 0 },
      ] },
      { text: 'Мокре взуття сушать…', answers: [
        { text: 'на гарячій батареї', outcomeCode: '', points: 0 },
        { text: 'феном на максимумі', outcomeCode: '', points: 0 },
        { text: 'з папером усередині, подалі від тепла', outcomeCode: '', points: 1 },
      ] },
    ],
  },
]; // prettier-ignore

export const SEED_PARTNERS = [
  {
    name: 'Північ Outdoor',
    description: 'Одяг і спорядження для гір та міста',
    website: 'https://example.com/pivnich',
    campaigns: [
      { title: 'Куртка, яка не боїться прогнозу', text: 'Мембрана, теплий капюшон і довічний ремонт швів. Зимова колекція вже в магазинах.', image: 'snow-hikers', category: null, weight: 5 },
      { title: 'Черевики на п\'ять сезонів', text: 'Безкоштовна заміна підошви після першої тисячі кілометрів.', image: 'mountain-meadow', category: 'travel', weight: 4 },
    ],
    offers: [
      { title: 'Знижка 20 % на зимове спорядження', description: 'Для читачів «Обрію» до кінця січня. Діє в магазинах і на сайті партнера.', promoCode: 'OBRIY20', validDays: 36, daysAgo: 4 },
    ],
  },
  {
    name: 'Обсмажувальня «Ранок»',
    description: 'Кава малими партіями',
    website: 'https://example.com/ranok',
    campaigns: [
      { title: 'Кава, обсмажена у вівторок', text: 'Доставляємо зерно за два дні після обсмаження. Перша пачка з фільтрами в подарунок.', image: 'coffee-beans', category: null, weight: 6 },
    ],
    offers: [
      { title: 'Друга пачка за пів ціни', description: 'Додайте в кошик дві будь-які пачки й введіть промокод.', promoCode: 'RANOK50', validDays: 20, daysAgo: 10 },
      { title: 'Безкоштовна дегустація для передплатників', description: 'Щосуботи об одинадцятій. Потрібен попередній запис.', promoCode: 'DEGUST', validDays: 60, daysAgo: null },
    ],
  },
  {
    name: 'Студія «Лінза»',
    description: 'Курси фотографії та оренда техніки',
    website: 'https://example.com/linza',
    campaigns: [
      { title: 'Перша плівка разом із нами', text: 'Чотири заняття, одна камера й тридцять шість кадрів. Набір на січень відкрито.', image: 'cameras', category: null, weight: 4 },
    ],
    offers: [],
  },
]; // prettier-ignore
