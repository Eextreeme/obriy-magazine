import { randomBytes } from 'node:crypto';
import { NotFoundError } from '../../domain/shared/errors.js';
import type { Collection } from '../../domain/shared/types.js';
import type {
  ArticleCard,
  ArticleRepository,
  Clock,
  CollectionRepository,
  UserRepository,
} from '../ports.js';

export interface CollectionInput {
  title: string;
  description: string;
  isPublic: boolean;
}

export interface CollectionView extends Collection {
  articles: ArticleCard[];
  ownerName: string;
}

/** Власні підбірки читача, наприклад «Мої улюблені подорожі». */
export class CollectionService {
  constructor(
    private readonly collections: CollectionRepository,
    private readonly articles: ArticleRepository,
    private readonly users: UserRepository,
    private readonly clock: Clock,
  ) {}

  create(userId: number, input: CollectionInput): Collection {
    return this.collections.insert({
      ...input,
      userId,
      shareCode: randomBytes(6).toString('base64url'),
      createdAt: this.clock.now().toISOString(),
    });
  }

  update(id: number, userId: number, input: Partial<CollectionInput>): Collection {
    this.requireOwn(id, userId);
    return this.collections.update(id, input);
  }

  delete(id: number, userId: number): void {
    this.requireOwn(id, userId);
    this.collections.delete(id);
  }

  addArticle(id: number, userId: number, articleId: number): void {
    this.requireOwn(id, userId);
    if (!this.articles.findById(articleId)?.isPublished) throw new NotFoundError('Статтю не знайдено');
    this.collections.addArticle(id, articleId, this.clock.now().toISOString());
  }

  removeArticle(id: number, userId: number, articleId: number): void {
    this.requireOwn(id, userId);
    this.collections.removeArticle(id, articleId);
  }

  openOwn(id: number, userId: number): CollectionView {
    return this.toView(this.requireOwn(id, userId));
  }

  /** Відкриває чужу підбірку за посиланням, якщо власник зробив її публічною. */
  openShared(shareCode: string): CollectionView {
    const collection = this.collections.findByShareCode(shareCode);
    if (!collection?.isPublic) throw new NotFoundError('Такої підбірки немає або власник закрив доступ');
    return this.toView(collection);
  }

  private requireOwn(id: number, userId: number): Collection {
    const collection = this.collections.findById(id);
    if (!collection || collection.userId !== userId) throw new NotFoundError('Підбірку не знайдено');
    return collection;
  }

  private toView(collection: Collection): CollectionView {
    return {
      ...collection,
      articles: this.articles.cards(this.collections.articleIds(collection.id)),
      ownerName: this.users.findById(collection.userId)?.name ?? '',
    };
  }
}
