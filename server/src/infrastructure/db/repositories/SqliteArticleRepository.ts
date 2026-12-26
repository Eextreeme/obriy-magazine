import type {
  AdminArticleRow,
  ArticleCard,
  ArticleFilter,
  ArticleRepository,
  New,
  Page,
} from '../../../application/ports.js';
import { Article, type ArticleProps } from '../../../domain/article/Article.js';
import { ArticleBody, type BlockData } from '../../../domain/content/ContentNode.js';
import type { Connection } from '../Database.js';
import { fromRow, toRow } from '../TableRepository.js';

interface CardRow {
  id: number;
  slug: string;
  title: string;
  lead: string;
  cover_url: string;
  is_premium: number;
  reading_minutes: number;
  published_at: string | null;
  author_name: string;
  category_id: number;
  category_slug: string;
  category_name: string;
  sky_color: string;
  land_color: string;
  views: number;
  likes: number;
  comments: number;
}

const CARD_SELECT = `
  SELECT a.id, a.slug, a.title, a.lead, a.cover_url, a.is_premium, a.reading_minutes, a.published_at,
         u.name AS author_name,
         c.id AS category_id, c.slug AS category_slug, c.name AS category_name, c.sky_color, c.land_color,
         (SELECT COUNT(*) FROM article_views v WHERE v.article_id = a.id) AS views,
         (SELECT COUNT(*) FROM article_likes l WHERE l.article_id = a.id) AS likes,
         (SELECT COUNT(*) FROM comments m LEFT JOIN comments parent ON parent.id = m.parent_id
          WHERE m.article_id = a.id AND m.status = 'approved'
            AND (m.parent_id IS NULL OR parent.status = 'approved')) AS comments
  FROM articles a
  JOIN users u ON u.id = a.author_id
  JOIN categories c ON c.id = a.category_id`;

export class SqliteArticleRepository implements ArticleRepository {
  constructor(private readonly db: Connection) {
    // LOWER() у SQLite не знає кирилиці, тому пошук спирається на власну функцію.
    db.function('contains_text', { deterministic: true }, (text, needle) =>
      Number(String(text).toLowerCase().includes(String(needle).toLowerCase())),
    );
  }

  findById(id: number): Article | null {
    return this.toArticle(this.db.prepare('SELECT * FROM articles WHERE id = ?').get(id));
  }

  findBySlug(slug: string): Article | null {
    return this.toArticle(this.db.prepare('SELECT * FROM articles WHERE slug = ?').get(slug));
  }

  slugExists(slug: string): boolean {
    return this.db.prepare('SELECT 1 FROM articles WHERE slug = ?').get(slug) !== undefined;
  }

  insert(props: New<ArticleProps>): Article {
    const row = this.toArticleRow(props);
    const columns = Object.keys(row);
    const { lastInsertRowid } = this.db
      .prepare(
        `INSERT INTO articles (${columns.join(', ')}) VALUES (${columns.map((c) => `@${c}`).join(', ')})`,
      )
      .run(row);
    return this.findById(Number(lastInsertRowid))!;
  }

  save(article: Article): Article {
    const { id, ...props } = article.toProps();
    const row = this.toArticleRow(props);
    const assignments = Object.keys(row).map((column) => `${column} = @${column}`);
    this.db.prepare(`UPDATE articles SET ${assignments.join(', ')} WHERE id = @id`).run({ ...row, id });
    return this.findById(id)!;
  }

  delete(id: number): void {
    this.db.prepare('DELETE FROM articles WHERE id = ?').run(id);
    this.db.prepare("DELETE FROM issue_items WHERE kind = 'article' AND ref_id = ?").run(id);
  }

  card(id: number): ArticleCard | null {
    const row = this.db.prepare(`${CARD_SELECT} WHERE a.id = ?`).get(id) as CardRow | undefined;
    return row ? toCard(row) : null;
  }

  /** Лише опубліковані картки, у порядку переданих id. */
  cards(ids: number[]): ArticleCard[] {
    if (ids.length === 0) return [];
    const rows = this.db
      .prepare(`${CARD_SELECT} WHERE a.status = 'published' AND a.id IN (${placeholders(ids)})`)
      .all(...ids) as CardRow[];
    const byId = new Map(rows.map((row) => [row.id, toCard(row)]));
    return ids.flatMap((id) => byId.get(id) ?? []);
  }

  search({ categorySlug, search, premium, sort = 'newest', page, limit }: ArticleFilter): Page<ArticleCard> {
    const conditions = ["a.status = 'published'"];
    const params: Record<string, unknown> = {};
    if (categorySlug) {
      conditions.push('c.slug = @categorySlug');
      params.categorySlug = categorySlug;
    }
    if (search) {
      conditions.push(
        '(contains_text(a.title, @search) OR contains_text(a.lead, @search) OR contains_text(u.name, @search))',
      );
      params.search = search;
    }
    if (premium !== undefined) {
      conditions.push('a.is_premium = @premium');
      params.premium = Number(premium);
    }
    const where = `WHERE ${conditions.join(' AND ')}`;

    const { total } = this.db
      .prepare(
        `SELECT COUNT(*) AS total FROM articles a
         JOIN users u ON u.id = a.author_id JOIN categories c ON c.id = a.category_id ${where}`,
      )
      .get(params) as { total: number };

    const order = sort === 'popular' ? 'views DESC, a.published_at DESC' : 'a.published_at DESC';
    const rows = this.db
      .prepare(`${CARD_SELECT} ${where} ORDER BY ${order} LIMIT @limit OFFSET @offset`)
      .all({ ...params, limit, offset: (page - 1) * limit }) as CardRow[];

    return { items: rows.map(toCard), total, page, pages: Math.max(1, Math.ceil(total / limit)) };
  }

  adminList(): AdminArticleRow[] {
    return this.db
      .prepare(
        `SELECT a.id, a.slug, a.title, a.status, a.is_premium, a.updated_at,
                c.name AS category_name, u.name AS author_name,
                (SELECT COUNT(*) FROM article_views v WHERE v.article_id = a.id) AS views
         FROM articles a
         JOIN categories c ON c.id = a.category_id
         JOIN users u ON u.id = a.author_id
         ORDER BY a.updated_at DESC`,
      )
      .all()
      .map((row) => fromRow<AdminArticleRow>(row));
  }

  popularSince(since: string, limit: number): ArticleCard[] {
    const rows = this.db
      .prepare(
        `${CARD_SELECT} WHERE a.status = 'published'
         ORDER BY (SELECT COUNT(*) FROM article_views v WHERE v.article_id = a.id AND v.viewed_at >= ?) DESC,
                  a.published_at DESC
         LIMIT ?`,
      )
      .all(since, limit) as CardRow[];
    return rows.map(toCard);
  }

  inCategories(categoryIds: number[], excludeIds: number[], limit: number): ArticleCard[] {
    if (categoryIds.length === 0) return [];
    const rows = this.db
      .prepare(
        `${CARD_SELECT}
         WHERE a.status = 'published'
           AND a.category_id IN (${placeholders(categoryIds)})
           AND a.id NOT IN (${placeholders(excludeIds)})
         ORDER BY a.published_at DESC LIMIT ?`,
      )
      .all(...categoryIds, ...excludeIds, limit) as CardRow[];
    return rows.map(toCard);
  }

  publishedBodies(): { slug: string; title: string; content: BlockData[]; isPremium: boolean }[] {
    const rows = this.db
      .prepare(
        `SELECT slug, title, content, is_premium FROM articles
         WHERE status = 'published' ORDER BY published_at DESC`,
      )
      .all() as { slug: string; title: string; content: string; is_premium: number }[];
    return rows.map((row) => ({
      slug: row.slug,
      title: row.title,
      content: JSON.parse(row.content) as BlockData[],
      isPremium: Boolean(row.is_premium),
    }));
  }

  private toArticle(row: unknown): Article | null {
    if (!row) return null;
    const record = fromRow<Omit<ArticleProps, 'content'> & { content: string; readingMinutes?: number }>(row);
    delete record.readingMinutes; // похідне поле: перераховується під час збереження
    return new Article({ ...record, content: JSON.parse(record.content) as BlockData[] });
  }

  private toArticleRow(props: New<ArticleProps>): Record<string, unknown> {
    return toRow({
      ...props,
      content: JSON.stringify(props.content),
      readingMinutes: ArticleBody.from(props.content).readingMinutes(),
    });
  }
}

function toCard(row: CardRow): ArticleCard {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    lead: row.lead,
    coverUrl: row.cover_url,
    isPremium: Boolean(row.is_premium),
    readingMinutes: row.reading_minutes,
    publishedAt: row.published_at,
    authorName: row.author_name,
    category: {
      id: row.category_id,
      slug: row.category_slug,
      name: row.category_name,
      skyColor: row.sky_color,
      landColor: row.land_color,
    },
    views: row.views,
    likes: row.likes,
    comments: row.comments,
  };
}

function placeholders(values: unknown[]): string {
  return values.map(() => '?').join(', ');
}
