import { ReportTemplate, sumOf, type Period, type Report, type ReportColumn } from './ReportTemplate.js';

// Рядки звітів. Самі запити виконує інфраструктура через порт ReportQueries.

export interface ContentRow {
  category: string;
  articles: number;
  views: number;
  likes: number;
  comments: number;
  shares: number;
}

export interface RevenueRow {
  month: string;
  plan: string;
  payments: number;
  revenue: number;
}

export interface CampaignRow {
  partner: string;
  campaign: string;
  impressions: number;
  clicks: number;
  ctr: number;
}

export interface AudienceRow {
  day: string;
  views: number;
  readers: number;
  comments: number;
  votes: number;
}

export interface ReportQueries {
  content(period: Period): ContentRow[];
  revenue(period: Period): RevenueRow[];
  campaigns(period: Period): Omit<CampaignRow, 'ctr'>[];
  audience(period: Period): AudienceRow[];
  /** Лічильники для головної сторінки адмін-панелі. */
  totals(now: string): Record<string, number>;
}

export class ContentReport extends ReportTemplate<ContentRow> {
  readonly code = 'content';
  readonly title = 'Популярність рубрик';
  protected readonly chart = { label: 'category', value: 'views' } as const;
  protected readonly columns: ReportColumn<ContentRow>[] = [
    { key: 'category', title: 'Рубрика', kind: 'text' },
    { key: 'articles', title: 'Статей', kind: 'number' },
    { key: 'views', title: 'Переглядів', kind: 'number' },
    { key: 'likes', title: 'Вподобань', kind: 'number' },
    { key: 'comments', title: 'Коментарів', kind: 'number' },
    { key: 'shares', title: 'Поширень', kind: 'number' },
  ];

  constructor(private readonly queries: ReportQueries) {
    super();
  }

  protected collect(bounds: Period): ContentRow[] {
    return this.queries.content(bounds);
  }

  protected summarize(rows: ContentRow[]): Report<ContentRow>['summary'] {
    return [
      { label: 'Переглядів', value: sumOf(rows, (row) => row.views), kind: 'number' },
      { label: 'Вподобань', value: sumOf(rows, (row) => row.likes), kind: 'number' },
      { label: 'Коментарів', value: sumOf(rows, (row) => row.comments), kind: 'number' },
      { label: 'Поширень', value: sumOf(rows, (row) => row.shares), kind: 'number' },
    ];
  }
}

export class RevenueReport extends ReportTemplate<RevenueRow> {
  readonly code = 'revenue';
  readonly title = 'Доходи від підписок';
  protected readonly chart = { label: 'plan', value: 'revenue' } as const;
  protected readonly columns: ReportColumn<RevenueRow>[] = [
    { key: 'month', title: 'Місяць', kind: 'month' },
    { key: 'plan', title: 'Тариф', kind: 'text' },
    { key: 'payments', title: 'Оплат', kind: 'number' },
    { key: 'revenue', title: 'Сума, грн', kind: 'money' },
  ];

  constructor(private readonly queries: ReportQueries) {
    super();
  }

  protected collect(bounds: Period): RevenueRow[] {
    return this.queries.revenue(bounds);
  }

  protected summarize(rows: RevenueRow[]): Report<RevenueRow>['summary'] {
    const revenue = sumOf(rows, (row) => row.revenue);
    const payments = sumOf(rows, (row) => row.payments);
    return [
      { label: 'Дохід', value: revenue, kind: 'money' },
      { label: 'Оплат', value: payments, kind: 'number' },
      { label: 'Середній платіж', value: payments ? Math.round(revenue / payments) : 0, kind: 'money' },
    ];
  }

  /** Excel перетворив би «2026-12» на дату, тому місяць записуємо словами. */
  protected override formatCell(value: unknown, kind: ReportColumn<RevenueRow>['kind']): string {
    if (kind !== 'month') return super.formatCell(value, kind);
    const month = new Date(`${String(value)}-01T12:00:00Z`);
    return month.toLocaleDateString('uk-UA', { month: 'long', year: 'numeric' }).replace(' р.', '');
  }
}

export class CampaignReport extends ReportTemplate<CampaignRow> {
  readonly code = 'campaigns';
  readonly title = 'Ефективність реклами партнерів';
  protected readonly chart = { label: 'campaign', value: 'clicks' } as const;
  protected readonly columns: ReportColumn<CampaignRow>[] = [
    { key: 'partner', title: 'Партнер', kind: 'text' },
    { key: 'campaign', title: 'Кампанія', kind: 'text' },
    { key: 'impressions', title: 'Показів', kind: 'number' },
    { key: 'clicks', title: 'Переходів', kind: 'number' },
    { key: 'ctr', title: 'CTR, %', kind: 'percent' },
  ];

  constructor(private readonly queries: ReportQueries) {
    super();
  }

  protected collect(bounds: Period): CampaignRow[] {
    return this.queries
      .campaigns(bounds)
      .map((row) => ({ ...row, ctr: percent(row.clicks, row.impressions) }));
  }

  protected summarize(rows: CampaignRow[]): Report<CampaignRow>['summary'] {
    const impressions = sumOf(rows, (row) => row.impressions);
    const clicks = sumOf(rows, (row) => row.clicks);
    return [
      { label: 'Показів', value: impressions, kind: 'number' },
      { label: 'Переходів', value: clicks, kind: 'number' },
      { label: 'Середній CTR', value: percent(clicks, impressions), kind: 'percent' },
    ];
  }
}

export class AudienceReport extends ReportTemplate<AudienceRow> {
  readonly code = 'audience';
  readonly title = 'Активність аудиторії';
  protected readonly chart = { label: 'day', value: 'views' } as const;
  protected readonly columns: ReportColumn<AudienceRow>[] = [
    { key: 'day', title: 'День', kind: 'date' },
    { key: 'views', title: 'Переглядів', kind: 'number' },
    { key: 'readers', title: 'Читачів', kind: 'number' },
    { key: 'comments', title: 'Коментарів', kind: 'number' },
    { key: 'votes', title: 'Голосів', kind: 'number' },
  ];

  constructor(private readonly queries: ReportQueries) {
    super();
  }

  protected collect(bounds: Period): AudienceRow[] {
    return this.queries.audience(bounds);
  }

  protected summarize(rows: AudienceRow[]): Report<AudienceRow>['summary'] {
    const views = sumOf(rows, (row) => row.views);
    return [
      { label: 'Переглядів', value: views, kind: 'number' },
      {
        label: 'У середньому за день',
        value: rows.length ? Math.round(views / rows.length) : 0,
        kind: 'number',
      },
      { label: 'Коментарів', value: sumOf(rows, (row) => row.comments), kind: 'number' },
      { label: 'Голосів', value: sumOf(rows, (row) => row.votes), kind: 'number' },
    ];
  }
}

function percent(part: number, whole: number): number {
  return whole === 0 ? 0 : Math.round((part / whole) * 1000) / 10;
}
