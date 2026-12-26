import { ArticleBody } from '../../domain/content/ContentNode.js';
import type { Viewer } from '../../domain/shared/Viewer.js';
import type { ArticleReader, ArticleView } from './ArticleReader.js';

/**
 * Патерн PROXY (Замісник), захисний варіант.
 *
 * Має той самий інтерфейс, що й справжній читач, але стежить за правами доступу:
 * платну статтю без підписки обрізає до вступу, а з безкоштовної прибирає ексклюзивні розділи.
 * Закритий вміст не залишає сервера, тому його не знайти в інструментах розробника.
 */
export class PremiumAccessProxy implements ArticleReader {
  private static readonly PREVIEW_BLOCKS = 2;

  constructor(private readonly target: ArticleReader) {}

  read(slug: string, viewer: Viewer): ArticleView {
    const view = this.target.read(slug, viewer);
    if (viewer.canReadExclusive) return view;

    const body = ArticleBody.from(view.body);
    if (view.article.isPremium) {
      return {
        ...view,
        access: 'preview',
        body: body.preview(PremiumAccessProxy.PREVIEW_BLOCKS).toJSON(),
        hiddenMedia: body.media(),
      };
    }
    if (!body.hasExclusive()) return view;
    return {
      ...view,
      access: 'partial',
      body: body.publicPart().toJSON(),
      hiddenMedia: body.exclusiveMedia(),
    };
  }
}
