import type { Period } from '../../../application/reports/ReportTemplate.js';
import type {
  AudienceRow,
  CampaignRow,
  ContentRow,
  ReportQueries,
  RevenueRow,
} from '../../../application/reports/reports.js';
import type { Connection } from '../Database.js';

/** SQL-запити для звітів адміністратора. */
export class SqliteReportQueries implements ReportQueries {
  constructor(private readonly db: Connection) {}

  content(period: Period): ContentRow[] {
    const countOf = (table: string, dateColumn: string, extra = ''): string => `
      (SELECT COUNT(*) FROM ${table} t JOIN articles a ON a.id = t.article_id
       WHERE a.category_id = c.id AND t.${dateColumn} BETWEEN @from AND @to ${extra})`;
    return this.db
      .prepare(
        `SELECT c.name AS category,
                (SELECT COUNT(*) FROM articles a WHERE a.category_id = c.id AND a.status = 'published') AS articles,
                ${countOf('article_views', 'viewed_at')} AS views,
                ${countOf('article_likes', 'created_at')} AS likes,
                ${countOf('comments', 'created_at', "AND t.status = 'approved'")} AS comments,
                ${countOf('article_shares', 'created_at')} AS shares
         FROM categories c ORDER BY views DESC`,
      )
      .all(period) as ContentRow[];
  }

  revenue(period: Period): RevenueRow[] {
    return this.db
      .prepare(
        `SELECT substr(p.created_at, 1, 7) AS month, t.name AS plan,
                COUNT(*) AS payments, SUM(p.amount) AS revenue
         FROM payments p JOIN plans t ON t.id = p.plan_id
         WHERE p.status = 'succeeded' AND p.created_at BETWEEN @from AND @to
         GROUP BY month, t.id ORDER BY month DESC, revenue DESC`,
      )
      .all(period) as RevenueRow[];
  }

  campaigns(period: Period): Omit<CampaignRow, 'ctr'>[] {
    return this.db
      .prepare(
        `SELECT p.name AS partner, k.title AS campaign,
                COALESCE(SUM(e.kind = 'impression'), 0) AS impressions,
                COALESCE(SUM(e.kind = 'click'), 0) AS clicks
         FROM campaigns k
         JOIN partners p ON p.id = k.partner_id
         LEFT JOIN ad_events e ON e.campaign_id = k.id AND e.created_at BETWEEN @from AND @to
         GROUP BY k.id ORDER BY clicks DESC`,
      )
      .all(period) as Omit<CampaignRow, 'ctr'>[];
  }

  audience(period: Period): AudienceRow[] {
    return this.db
      .prepare(
        `WITH events AS (
           SELECT viewed_at AS at, 1 AS view, user_id AS reader, 0 AS comment, 0 AS vote FROM article_views
           UNION ALL SELECT created_at, 0, NULL, 1, 0 FROM comments WHERE status = 'approved'
           UNION ALL SELECT created_at, 0, NULL, 0, 1 FROM poll_votes
         )
         SELECT substr(at, 1, 10) AS day, SUM(view) AS views, COUNT(DISTINCT reader) AS readers,
                SUM(comment) AS comments, SUM(vote) AS votes
         FROM events WHERE at BETWEEN @from AND @to GROUP BY day ORDER BY day`,
      )
      .all(period) as AudienceRow[];
  }

  totals(now: string): Record<string, number> {
    const count = (sql: string, ...params: unknown[]): number =>
      this.db
        .prepare(sql)
        .pluck()
        .get(...params) as number;
    return {
      published: count("SELECT COUNT(*) FROM articles WHERE status = 'published'"),
      onReview: count("SELECT COUNT(*) FROM articles WHERE status = 'review'"),
      readers: count("SELECT COUNT(*) FROM users WHERE role = 'reader'"),
      subscribers: count(
        "SELECT COUNT(DISTINCT user_id) FROM subscriptions WHERE status <> 'expired' AND expires_at > ?",
        now,
      ),
      pendingComments: count("SELECT COUNT(*) FROM comments WHERE status = 'pending'"),
    };
  }
}
