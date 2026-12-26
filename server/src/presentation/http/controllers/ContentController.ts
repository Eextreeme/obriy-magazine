import type {
  ArticleRepository,
  CategoryRepository,
  Clock,
  CommentRepository,
  GalleryPhoto,
  OfferRepository,
  ReaderActivityRepository,
} from '../../../application/ports.js';
import type { ArticleReader } from '../../../application/reading/ArticleReader.js';
import type { RecommendationService } from '../../../application/recommendations/RecommendationService.js';
import type { AdService } from '../../../application/services/AdService.js';
import type { CollectionService } from '../../../application/services/CollectionService.js';
import type { CommentService } from '../../../application/services/CommentService.js';
import type { BlockData } from '../../../domain/content/ContentNode.js';
import { NotFoundError } from '../../../domain/shared/errors.js';
import { route, type Controller, type RouteSpec } from '../route.js';
import { articleQuerySchema, commentSchema, shareSchema } from '../schemas.js';

/** Публічна частина: рубрики, статті, галереї, коментарі, поширення, партнери. */
export class ContentController implements Controller {
  constructor(
    private readonly reader: ArticleReader,
    private readonly articles: ArticleRepository,
    private readonly categories: CategoryRepository,
    private readonly activity: ReaderActivityRepository,
    private readonly comments: CommentRepository,
    private readonly commentService: CommentService,
    private readonly collections: CollectionService,
    private readonly recommendations: RecommendationService,
    private readonly ads: AdService,
    private readonly offers: OfferRepository,
    private readonly clock: Clock,
  ) {}

  routes(): RouteSpec[] {
    return [
      route({
        method: 'get',
        path: '/categories',
        tag: 'Контент',
        summary: 'Рубрики журналу',
        access: 'public',
        handler: () => this.categories.findAll(),
      }),
      route({
        method: 'get',
        path: '/articles',
        tag: 'Контент',
        summary: 'Стрічка статей: пошук, фільтри, сторінки',
        access: 'public',
        query: articleQuerySchema,
        handler: ({ query }) =>
          this.articles.search({
            categorySlug: query.category,
            search: query.q,
            premium: query.premium,
            sort: query.sort,
            page: query.page,
            limit: query.limit,
          }),
      }),
      route({
        method: 'get',
        path: '/articles/:slug',
        tag: 'Контент',
        summary: 'Прочитати статтю. Платний вміст повертається лише передплатникам',
        access: 'public',
        handler: ({ viewer, param }) => this.reader.read(param('slug'), viewer),
      }),
      route({
        method: 'get',
        path: '/recommendations',
        tag: 'Контент',
        summary: 'Персональні рекомендації',
        access: 'public',
        handler: ({ viewer }) => this.recommendations.recommend(viewer.id),
      }),
      route({
        method: 'get',
        path: '/galleries',
        tag: 'Контент',
        summary: 'Фотогалереї з опублікованих статей',
        access: 'public',
        handler: ({ viewer }) => this.galleries(viewer.canReadExclusive),
      }),
      route({
        method: 'put',
        path: '/articles/:articleId/like',
        tag: 'Взаємодія',
        summary: 'Вподобати статтю',
        access: 'user',
        handler: ({ user, id }) => this.like(id('articleId'), user.id, true),
      }),
      route({
        method: 'delete',
        path: '/articles/:articleId/like',
        tag: 'Взаємодія',
        summary: 'Забрати вподобання',
        access: 'user',
        handler: ({ user, id }) => this.like(id('articleId'), user.id, false),
      }),
      route({
        method: 'post',
        path: '/articles/:articleId/shares',
        tag: 'Взаємодія',
        summary: 'Зафіксувати поширення у соцмережі',
        access: 'public',
        status: 201,
        body: shareSchema,
        handler: ({ id, body }) => {
          this.requirePublished(id('articleId'));
          this.activity.addShare(id('articleId'), body.network, this.now());
          return { shares: this.activity.sharesOf(id('articleId')) };
        },
      }),
      route({
        method: 'get',
        path: '/articles/:articleId/comments',
        tag: 'Взаємодія',
        summary: 'Схвалені коментарі до статті',
        access: 'public',
        handler: ({ id }) => this.comments.approvedFor(id('articleId')),
      }),
      route({
        method: 'post',
        path: '/articles/:articleId/comments',
        tag: 'Взаємодія',
        summary: 'Додати коментар або відповідь',
        access: 'user',
        status: 201,
        body: commentSchema,
        handler: ({ id, user, body }) =>
          this.commentService.add(id('articleId'), user, body.body, body.parentId),
      }),
      route({
        method: 'delete',
        path: '/comments/:id',
        tag: 'Взаємодія',
        summary: 'Видалити власний коментар',
        access: 'user',
        handler: ({ id, user }) => this.commentService.remove(id(), user),
      }),
      route({
        method: 'get',
        path: '/collections/:shareCode',
        tag: 'Взаємодія',
        summary: 'Відкрити публічну підбірку за посиланням',
        access: 'public',
        handler: ({ param }) => this.collections.openShared(param('shareCode')),
      }),
      route({
        method: 'get',
        path: '/offers',
        tag: 'Партнери',
        summary: 'Чинні акції партнерів',
        access: 'public',
        handler: () => this.offers.findPublished(this.now()),
      }),
      route({
        method: 'get',
        path: '/ads/random',
        tag: 'Партнери',
        summary: 'Реклама для стрічки; передплатники отримують null',
        access: 'public',
        handler: ({ viewer }) => ({ ad: this.ads.pick(viewer, null) }),
      }),
      route({
        method: 'post',
        path: '/campaigns/:id/clicks',
        tag: 'Партнери',
        summary: 'Зафіксувати перехід за рекламою',
        access: 'public',
        handler: ({ id }) => this.ads.click(id()),
      }),
    ];
  }

  private like(articleId: number, userId: number, liked: boolean): object {
    this.requirePublished(articleId);
    this.activity.setLike(articleId, userId, liked, this.now());
    return { liked, likes: this.activity.likesOf(articleId) };
  }

  private galleries(
    canReadExclusive: boolean,
  ): { title: string; articleSlug: string; photos: GalleryPhoto[] }[] {
    return this.articles
      .publishedBodies()
      .filter((article) => canReadExclusive || !article.isPremium)
      .flatMap((article) =>
        collectGalleries(article.content, canReadExclusive).map((gallery) => ({
          title: gallery.title || article.title,
          articleSlug: article.slug,
          photos: gallery.children.flatMap((child) =>
            child.type === 'image'
              ? [
                  {
                    url: child.url,
                    caption: child.caption ?? '',
                    articleSlug: article.slug,
                    articleTitle: article.title,
                  },
                ]
              : [],
          ),
        })),
      );
  }

  private requirePublished(articleId: number): void {
    if (!this.articles.findById(articleId)?.isPublished) throw new NotFoundError('Статтю не знайдено');
  }

  private now(): string {
    return this.clock.now().toISOString();
  }
}

type Gallery = Extract<BlockData, { type: 'gallery' }>;

function collectGalleries(blocks: BlockData[], includeExclusive: boolean): Gallery[] {
  return blocks.flatMap((block) => {
    if (block.type === 'gallery') return [block];
    if (block.type === 'exclusive' && includeExclusive) return collectGalleries(block.children, true);
    return [];
  });
}
