import { ArticleBody } from '../../domain/content/ContentNode.js';
import type { Viewer } from '../../domain/shared/Viewer.js';
import type { ArticleRepository } from '../ports.js';

export interface GalleryView {
  title: string;
  articleSlug: string;
  photos: { url: string; caption: string; articleSlug: string; articleTitle: string }[];
}

/** Збирає фотогалереї з усіх опублікованих статей. Ексклюзивні бачать лише передплатники. */
export class GalleryService {
  constructor(private readonly articles: ArticleRepository) {}

  list(viewer: Viewer): GalleryView[] {
    return this.articles
      .publishedBodies()
      .filter((article) => viewer.canReadExclusive || !article.isPremium)
      .flatMap(({ slug, title, content }) => {
        const body = ArticleBody.from(content);
        const visible = viewer.canReadExclusive ? body : body.publicPart();
        return visible.galleries().map((gallery) => ({
          title: gallery.title || title,
          articleSlug: slug,
          photos: gallery.photos().map((photo) => ({ ...photo, articleSlug: slug, articleTitle: title })),
        }));
      });
  }
}
