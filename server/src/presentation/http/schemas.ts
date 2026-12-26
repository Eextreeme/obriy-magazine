import { z } from 'zod';
import type { BlockData } from '../../domain/content/ContentNode.js';

// Стандартні повідомлення zod теж українською.
z.config(z.locales.uk());

/** Схеми вхідних даних. Невідомі поля zod відкидає, тож до бази вони не потрапляють. */

const text = (max: number, message = 'Заповніть поле') =>
  z.string({ error: message }).trim().min(1, message).max(max, `Не більше ніж ${max} символів`);
const optionalText = (max: number) => z.string().trim().max(max, `Не більше ніж ${max} символів`).default('');
const id = z.number().int().positive();
const date = z.iso.datetime({ message: 'Вкажіть дату' });

/** Файл журналу або зовнішня адреса https. Схеми на кшталт javascript: не проходять. */
const mediaUrl = z
  .string({ error: 'Додайте файл' })
  .regex(
    /^(\/(media|uploads)\/[\w./-]+|https:\/\/\S+)$/,
    'Вкажіть адресу файлу журналу або посилання https://',
  );
const linkUrl = z.string().regex(/^https?:\/\/\S+$/, 'Посилання має починатися з https://');
const color = z.string().regex(/^#[0-9a-f]{6}$/i, 'Колір у форматі #RRGGBB');

// ───────────── Блоки статті ─────────────

const imageBlock = z.object({ type: z.literal('image'), url: mediaUrl, caption: optionalText(300) });
const simpleBlocks = [
  z.object({ type: z.literal('paragraph'), text: text(5000) }),
  z.object({ type: z.literal('heading'), text: text(200) }),
  z.object({ type: z.literal('quote'), text: text(1000), author: optionalText(120) }),
  imageBlock,
  z.object({
    type: z.literal('video'),
    url: mediaUrl,
    poster: mediaUrl.optional(),
    caption: optionalText(300),
  }),
  z.object({
    type: z.literal('gallery'),
    title: optionalText(200),
    children: z.array(imageBlock).min(1, 'Додайте фото до галереї'),
  }),
] as const;

const block = z.discriminatedUnion('type', [
  ...simpleBlocks,
  z.object({
    type: z.literal('exclusive'),
    title: optionalText(200),
    children: z.array(z.discriminatedUnion('type', [...simpleBlocks])).min(1, 'Ексклюзивний розділ порожній'),
  }),
]);

export const articleSchema = z.object({
  title: text(200, 'Вкажіть заголовок'),
  lead: text(600, 'Додайте вступ'),
  coverUrl: mediaUrl,
  categoryId: id,
  isPremium: z.boolean().default(false),
  content: z.array(block) as unknown as z.ZodType<BlockData[]>,
});

export const articleActionSchema = z.object({
  action: z.enum(['submit', 'publish', 'reject', 'archive', 'restore']),
});

// ───────────── Користувачі ─────────────

export const registerSchema = z.object({
  name: text(80, "Вкажіть ім'я"),
  email: z.email('Перевірте адресу пошти').max(200),
  password: z.string().min(8, 'Пароль має містити щонайменше 8 символів').max(200),
  interests: z.array(id).max(20).default([]),
});

export const loginSchema = z.object({
  email: z.email('Перевірте адресу пошти'),
  password: z.string().min(1, 'Введіть пароль'),
});

export const profileSchema = z.object({
  name: text(80, "Вкажіть ім'я").optional(),
  bio: z.string().trim().max(500).optional(),
  notifyIssues: z.boolean().optional(),
  notifyExclusives: z.boolean().optional(),
  notifyOffers: z.boolean().optional(),
  notifyEmail: z.boolean().optional(),
});

export const interestsSchema = z.object({ categoryIds: z.array(id).max(20) });
export const roleSchema = z.object({ role: z.enum(['reader', 'editor', 'admin']) });

// ───────────── Читання ─────────────

export const articleQuerySchema = z.object({
  category: z.string().max(100).optional(),
  q: z.string().trim().max(100).optional(),
  premium: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  sort: z.enum(['newest', 'popular']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export const commentSchema = z.object({
  body: text(2000, 'Напишіть коментар'),
  parentId: id.nullable().default(null),
});
export const commentStatusSchema = z.object({ status: z.enum(['approved', 'rejected']) });
export const commentQuerySchema = z.object({
  status: z.enum(['approved', 'pending', 'rejected']).default('pending'),
});

export const shareSchema = z.object({
  network: z.enum(['copy', 'telegram', 'facebook', 'x', 'linkedin', 'whatsapp']),
});

export const collectionSchema = z.object({
  title: text(120, 'Назвіть підбірку'),
  description: optionalText(500),
  isPublic: z.boolean().default(false),
});
export const collectionPatchSchema = z.object({
  title: text(120, 'Назвіть підбірку').optional(),
  description: z.string().trim().max(500).optional(),
  isPublic: z.boolean().optional(),
});

// ───────────── Інтерактив ─────────────

export const voteSchema = z.object({ optionIds: z.array(id).min(1, 'Оберіть варіант відповіді') });
export const quizAnswersSchema = z.object({ answerIds: z.array(id).min(1, 'Дайте відповіді на запитання') });

export const pollSchema = z.object({
  question: text(300, 'Вкажіть запитання'),
  isMultiple: z.boolean().default(false),
  closesAt: date.nullable().default(null),
  options: z.array(text(200)).min(2, 'Потрібно щонайменше два варіанти').max(10),
});

export const quizSchema = z
  .object({
    title: text(200, 'Вкажіть назву тесту'),
    description: optionalText(500),
    coverUrl: mediaUrl,
    kind: z.enum(['personality', 'knowledge']),
    outcomes: z
      .array(
        z.object({
          code: text(40, 'Вкажіть код результату'),
          minScore: z.number().int().min(0).default(0),
          title: text(120, 'Назвіть результат'),
          description: text(600, 'Опишіть результат'),
          categoryId: id.nullable().default(null),
        }),
      )
      .min(2, 'Потрібно щонайменше два результати'),
    questions: z
      .array(
        z.object({
          text: text(300, 'Вкажіть запитання'),
          answers: z
            .array(
              z.object({
                text: text(200, 'Вкажіть відповідь'),
                outcomeCode: optionalText(40),
                points: z.number().int().min(0).max(100).default(0),
              }),
            )
            .min(2, 'Потрібно щонайменше дві відповіді'),
        }),
      )
      .min(1, 'Додайте запитання'),
  })
  .refine(
    ({ kind, outcomes, questions }) =>
      kind === 'knowledge' ||
      questions.every(({ answers }) =>
        answers.every((answer) => outcomes.some((outcome) => outcome.code === answer.outcomeCode)),
      ),
    { path: ['questions'], message: 'Кожна відповідь має вказувати на один із результатів тесту' },
  );

export const issueSchema = z.object({
  number: z.number().int().positive('Вкажіть номер випуску'),
  title: text(120, 'Назвіть випуск'),
  period: text(60, 'Вкажіть період'),
  coverUrl: mediaUrl,
  editorNote: optionalText(1500),
  sections: z
    .array(
      z.object({
        title: text(120, 'Назвіть розділ'),
        items: z.array(z.object({ kind: z.enum(['article', 'poll', 'quiz']), refId: id })),
      }),
    )
    .min(1, 'Додайте розділ'),
});

// ───────────── Довідники адмін-панелі ─────────────

export const categorySchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]{2,60}$/, 'Лише латинські літери, цифри та дефіс'),
  name: text(60, 'Вкажіть назву'),
  description: optionalText(300),
  skyColor: color,
  landColor: color,
  position: z.number().int().min(0).default(0),
});

export const planSchema = z.object({
  code: z.string().regex(/^[a-z0-9-]{2,40}$/, 'Лише латинські літери, цифри та дефіс'),
  name: text(80, 'Вкажіть назву'),
  description: optionalText(300),
  price: z.number().int().min(100, 'Мінімальна ціна 1 грн'),
  periodDays: z.number().int().min(1).max(1000),
  isActive: z.boolean().default(true),
});

export const partnerSchema = z.object({
  name: text(120, 'Вкажіть назву'),
  description: optionalText(500),
  website: linkUrl,
});

export const campaignSchema = z
  .object({
    partnerId: id,
    categoryId: id.nullable().default(null),
    title: text(120, 'Вкажіть заголовок'),
    text: text(300, 'Додайте текст'),
    imageUrl: mediaUrl,
    linkUrl,
    isActive: z.boolean().default(true),
    startsAt: date,
    endsAt: date,
  })
  .refine(({ startsAt, endsAt }) => startsAt < endsAt, {
    path: ['endsAt'],
    message: 'Кампанія має завершуватися пізніше, ніж починається',
  });

export const offerSchema = z.object({
  partnerId: id,
  title: text(160, 'Вкажіть назву акції'),
  description: text(600, 'Опишіть акцію'),
  promoCode: text(40, 'Вкажіть промокод'),
  validUntil: date,
});

export const subscribeSchema = z.object({
  planCode: text(40, 'Оберіть тариф'),
  methodToken: text(100, 'Оберіть спосіб оплати'),
});

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Дата у форматі РРРР-ММ-ДД');
export const reportQuerySchema = z.object({
  from: day,
  to: day,
  format: z.enum(['json', 'csv']).default('json'),
});
