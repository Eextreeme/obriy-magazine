import type {
  CollectionRepository,
  CommentRepository,
  CommentView,
  New,
  NotificationRepository,
  OutboxEmail,
  OutboxRepository,
  ReaderActivityRepository,
  UserListItem,
  UserRepository,
} from '../../../application/ports.js';
import type {
  Collection,
  Comment,
  CommentStatus,
  NotificationTopic,
  StoredNotification,
  User,
} from '../../../domain/shared/types.js';
import type { Connection } from '../Database.js';
import { fromRow, TableRepository } from '../TableRepository.js';

/** Репозиторії, пов'язані з читачами: профілі, активність, коментарі, підбірки, сповіщення. */

const NOTIFY_COLUMN: Record<NotificationTopic, string | null> = {
  issue: 'notify_issues',
  exclusive: 'notify_exclusives',
  offer: 'notify_offers',
  subscription: null, // службові повідомлення отримують усі
};

const HAS_SUBSCRIPTION = `EXISTS (
  SELECT 1 FROM subscriptions s
  WHERE s.user_id = u.id AND s.status <> 'expired' AND s.expires_at > @now)`;

export class SqliteUserRepository extends TableRepository<User> implements UserRepository {
  constructor(db: Connection) {
    super(db, 'users');
  }

  findByEmail(email: string): User | null {
    const row = this.db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    return row ? fromRow<User>(row) : null;
  }

  register(user: New<User>, interests: number[]): User {
    return this.db.transaction(() => {
      const saved = this.insert(user);
      this.setInterests(saved.id, interests);
      return saved;
    })();
  }

  interestsOf(userId: number): number[] {
    return this.db
      .prepare('SELECT category_id FROM user_interests WHERE user_id = ?')
      .pluck()
      .all(userId) as number[];
  }

  setInterests(userId: number, categoryIds: number[]): void {
    const insert = this.db.prepare(
      'INSERT OR IGNORE INTO user_interests (user_id, category_id) VALUES (?, ?)',
    );
    this.db.transaction(() => {
      this.db.prepare('DELETE FROM user_interests WHERE user_id = ?').run(userId);
      categoryIds.forEach((categoryId) => insert.run(userId, categoryId));
    })();
  }

  findRecipients(topic: NotificationTopic, onlySubscribers: boolean, now: string): User[] {
    const conditions = ['1 = 1'];
    const column = NOTIFY_COLUMN[topic];
    if (column) conditions.push(`u.${column} = 1`);
    if (onlySubscribers) conditions.push(HAS_SUBSCRIPTION);
    return this.db
      .prepare(`SELECT u.* FROM users u WHERE ${conditions.join(' AND ')}`)
      .all(onlySubscribers ? { now } : {})
      .map((row) => fromRow<User>(row));
  }

  list(now: string): UserListItem[] {
    return this.db
      .prepare(
        `SELECT u.id, u.email, u.name, u.role, u.created_at, ${HAS_SUBSCRIPTION} AS has_subscription
         FROM users u ORDER BY u.created_at DESC`,
      )
      .all({ now })
      .map((row) => {
        const user = fromRow<UserListItem>(row);
        return { ...user, hasSubscription: Boolean(user.hasSubscription) };
      });
  }
}

export class SqliteReaderActivityRepository implements ReaderActivityRepository {
  constructor(private readonly db: Connection) {}

  addView(articleId: number, userId: number | null, at: string): void {
    this.db
      .prepare('INSERT INTO article_views (article_id, user_id, viewed_at) VALUES (?, ?, ?)')
      .run(articleId, userId, at);
  }

  history(userId: number, limit: number): { articleId: number; viewedAt: string }[] {
    return this.db
      .prepare(
        `SELECT article_id, MAX(viewed_at) AS viewed_at FROM article_views
         WHERE user_id = ? GROUP BY article_id ORDER BY viewed_at DESC LIMIT ?`,
      )
      .all(userId, limit)
      .map((row) => fromRow(row));
  }

  favouriteCategories(userId: number, limit: number): number[] {
    return this.db
      .prepare(
        `SELECT a.category_id FROM article_views v JOIN articles a ON a.id = v.article_id
         WHERE v.user_id = ? GROUP BY a.category_id ORDER BY COUNT(*) DESC LIMIT ?`,
      )
      .pluck()
      .all(userId, limit) as number[];
  }

  setLike(articleId: number, userId: number, liked: boolean, at: string): void {
    this.toggle('article_likes', articleId, userId, liked, at);
  }

  isLiked(articleId: number, userId: number): boolean {
    return this.exists('article_likes', articleId, userId);
  }

  likesOf(articleId: number): number {
    return this.count('article_likes', articleId);
  }

  setSaved(articleId: number, userId: number, saved: boolean, at: string): void {
    this.toggle('saved_articles', articleId, userId, saved, at);
  }

  isSaved(articleId: number, userId: number): boolean {
    return this.exists('saved_articles', articleId, userId);
  }

  savedIds(userId: number): number[] {
    return this.db
      .prepare('SELECT article_id FROM saved_articles WHERE user_id = ? ORDER BY created_at DESC')
      .pluck()
      .all(userId) as number[];
  }

  addShare(articleId: number, network: string, at: string): void {
    this.db
      .prepare('INSERT INTO article_shares (article_id, network, created_at) VALUES (?, ?, ?)')
      .run(articleId, network, at);
  }

  sharesOf(articleId: number): number {
    return this.count('article_shares', articleId);
  }

  private toggle(table: string, articleId: number, userId: number, on: boolean, at: string): void {
    if (on) {
      this.db
        .prepare(`INSERT OR IGNORE INTO ${table} (article_id, user_id, created_at) VALUES (?, ?, ?)`)
        .run(articleId, userId, at);
    } else {
      this.db.prepare(`DELETE FROM ${table} WHERE article_id = ? AND user_id = ?`).run(articleId, userId);
    }
  }

  private exists(table: string, articleId: number, userId: number): boolean {
    const row = this.db
      .prepare(`SELECT 1 FROM ${table} WHERE article_id = ? AND user_id = ?`)
      .get(articleId, userId);
    return row !== undefined;
  }

  private count(table: string, articleId: number): number {
    return this.db
      .prepare(`SELECT COUNT(*) FROM ${table} WHERE article_id = ?`)
      .pluck()
      .get(articleId) as number;
  }
}

const COMMENT_SELECT = `
  SELECT m.*, u.name AS author_name, a.title AS article_title, a.slug AS article_slug
  FROM comments m JOIN users u ON u.id = m.user_id JOIN articles a ON a.id = m.article_id`;

export class SqliteCommentRepository extends TableRepository<Comment> implements CommentRepository {
  constructor(db: Connection) {
    super(db, 'comments');
  }

  setStatus(id: number, status: CommentStatus): void {
    this.update(id, { status });
  }

  approvedFor(articleId: number): CommentView[] {
    return this.db
      .prepare(
        `${COMMENT_SELECT} LEFT JOIN comments parent ON parent.id = m.parent_id
         WHERE m.article_id = ? AND m.status = 'approved'
           AND (m.parent_id IS NULL OR parent.status = 'approved')
         ORDER BY m.created_at`,
      )
      .all(articleId)
      .map((row) => fromRow<CommentView>(row));
  }

  byStatus(status: CommentStatus): CommentView[] {
    return this.db
      .prepare(`${COMMENT_SELECT} WHERE m.status = ? ORDER BY m.created_at DESC LIMIT 200`)
      .all(status)
      .map((row) => fromRow<CommentView>(row));
  }

  countSince(userId: number, since: string): number {
    return this.db
      .prepare('SELECT COUNT(*) FROM comments WHERE user_id = ? AND created_at >= ?')
      .pluck()
      .get(userId, since) as number;
  }
}

export class SqliteCollectionRepository extends TableRepository<Collection> implements CollectionRepository {
  constructor(db: Connection) {
    super(db, 'collections');
  }

  findByShareCode(code: string): Collection | null {
    const row = this.db.prepare('SELECT * FROM collections WHERE share_code = ?').get(code);
    return row ? fromRow<Collection>(row) : null;
  }

  listOf(userId: number): (Collection & { articleIds: number[] })[] {
    return this.db
      .prepare('SELECT * FROM collections WHERE user_id = ? ORDER BY created_at DESC')
      .all(userId)
      .map((row) => {
        const collection = fromRow<Collection>(row);
        return { ...collection, articleIds: this.articleIds(collection.id) };
      });
  }

  articleIds(id: number): number[] {
    return this.db
      .prepare('SELECT article_id FROM collection_items WHERE collection_id = ? ORDER BY added_at DESC')
      .pluck()
      .all(id) as number[];
  }

  addArticle(id: number, articleId: number, at: string): void {
    this.db
      .prepare(
        'INSERT OR IGNORE INTO collection_items (collection_id, article_id, added_at) VALUES (?, ?, ?)',
      )
      .run(id, articleId, at);
  }

  removeArticle(id: number, articleId: number): void {
    this.db
      .prepare('DELETE FROM collection_items WHERE collection_id = ? AND article_id = ?')
      .run(id, articleId);
  }
}

export class SqliteNotificationRepository
  extends TableRepository<StoredNotification>
  implements NotificationRepository
{
  constructor(db: Connection) {
    super(db, 'notifications');
  }

  listOf(userId: number, limit: number): StoredNotification[] {
    return this.db
      .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT ?')
      .all(userId, limit)
      .map((row) => fromRow<StoredNotification>(row));
  }

  unreadCount(userId: number): number {
    return this.db
      .prepare('SELECT COUNT(*) FROM notifications WHERE user_id = ? AND is_read = 0')
      .pluck()
      .get(userId) as number;
  }

  markRead(userId: number, id: number): void {
    this.db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(id, userId);
  }

  markAllRead(userId: number): void {
    this.db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(userId);
  }
}

export class SqliteOutboxRepository implements OutboxRepository {
  constructor(private readonly db: Connection) {}

  insert(email: Omit<OutboxEmail, 'id'>): void {
    this.db
      .prepare(
        `INSERT INTO email_outbox (recipient, subject, body, created_at)
         VALUES (@recipient, @subject, @body, @createdAt)`,
      )
      .run(email);
  }

  list(limit: number): OutboxEmail[] {
    return this.db
      .prepare('SELECT * FROM email_outbox ORDER BY id DESC LIMIT ?')
      .all(limit)
      .map((row) => fromRow<OutboxEmail>(row));
  }
}
