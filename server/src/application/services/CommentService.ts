import type { ModerationHandler } from '../../domain/comments/CommentModeration.js';
import { DomainError, ForbiddenError, NotFoundError } from '../../domain/shared/errors.js';
import type { Comment } from '../../domain/shared/types.js';
import type { Viewer } from '../../domain/shared/Viewer.js';
import type { ArticleRepository, Clock, CommentRepository } from '../ports.js';

export class CommentService {
  constructor(
    private readonly comments: CommentRepository,
    private readonly articles: ArticleRepository,
    private readonly moderation: ModerationHandler,
    private readonly clock: Clock,
  ) {}

  add(articleId: number, viewer: Viewer & { id: number }, body: string, parentId: number | null): Comment {
    if (!this.articles.findById(articleId)?.isPublished) throw new NotFoundError('Статтю не знайдено');
    if (parentId !== null) {
      const parent = this.comments.findById(parentId);
      if (parent?.articleId !== articleId || parent.status !== 'approved') {
        throw new NotFoundError('Коментар, на який ви відповідаєте, не знайдено');
      }
    }

    const now = this.clock.now();
    const minuteAgo = new Date(now.getTime() - 60_000).toISOString();
    const verdict = this.moderation.handle({
      body,
      recentCount: this.comments.countSince(viewer.id, minuteAgo),
      byStaff: viewer.isStaff,
    });
    if (verdict.status === 'rejected') {
      throw new DomainError(`Коментар не додано: ${verdict.note.toLowerCase()}`, 429, 'comment_rejected');
    }

    return this.comments.insert({
      articleId,
      userId: viewer.id,
      parentId,
      body,
      status: verdict.status,
      note: verdict.note,
      createdAt: now.toISOString(),
    });
  }

  remove(id: number, viewer: Viewer): void {
    const comment = this.comments.findById(id);
    if (!comment) throw new NotFoundError('Коментар не знайдено');
    if (comment.userId !== viewer.id && !viewer.isStaff) {
      throw new ForbiddenError('Можна видаляти лише власні коментарі');
    }
    this.comments.delete(id);
  }
}
