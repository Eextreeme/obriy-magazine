import { Sun } from 'lucide-react';
import { Link } from 'react-router';
import type { ArticleCard as Article } from '../api/types';
import { formatDate } from '../format';
import { CategoryTag, horizonColors } from './ui';

type Size = 'hero' | 'regular' | 'row';

interface Props {
  article: Article;
  size?: Size;
  /** Чому статтю радять саме цьому читачеві. */
  reason?: string;
}

export function PremiumMark() {
  return (
    <span className="premium-mark" title="Для передплатників">
      <Sun size={14} aria-hidden="true" /> Преміум
    </span>
  );
}

export function ArticleCard({ article, size = 'regular', reason }: Props) {
  return (
    <article className={`story story--${size}`} style={horizonColors(article.category)}>
      <Link to={`/article/${article.slug}`} className="story__cover" tabIndex={-1} aria-hidden="true">
        <img src={article.coverUrl} alt="" loading="lazy" />
      </Link>
      <div className="story__text">
        <div className="story__meta">
          <CategoryTag category={article.category} />
          {article.isPremium && <PremiumMark />}
        </div>
        <h3 className="story__title">
          <Link to={`/article/${article.slug}`}>{article.title}</Link>
        </h3>
        {size !== 'row' && <p className="story__lead">{article.lead}</p>}
        <p className="story__byline">
          {reason ?? `${article.authorName}, ${formatDate(article.publishedAt)}`}
        </p>
      </div>
    </article>
  );
}
