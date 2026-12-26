import type { ArticleRepository, IssueRepository } from '../ports.js';

export interface LinkPreview {
  title: string;
  description: string;
  imageUrl: string;
}

/** Дані для картки, яку соцмережа показує під посиланням на статтю або випуск. */
export class PreviewService {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly issues: IssueRepository,
  ) {}

  forPath(path: string): LinkPreview | null {
    const [, section, slug = ''] = path.split('/');
    if (section === 'article') return this.ofArticle(slug);
    if (section === 'issue') return this.ofIssue(slug);
    return null;
  }

  private ofArticle(slug: string): LinkPreview | null {
    const article = this.articles.findBySlug(slug);
    if (!article?.isPublished) return null;
    const { title, lead, coverUrl } = article.toProps();
    return { title, description: lead, imageUrl: coverUrl };
  }

  private ofIssue(slug: string): LinkPreview | null {
    const issue = this.issues.findBySlug(slug);
    if (!issue?.isReleased) return null;
    const { title, period, editorNote, coverUrl } = issue.toProps();
    return { title: `${title}, ${period}`, description: editorNote, imageUrl: coverUrl };
  }
}
