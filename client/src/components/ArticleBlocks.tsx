import { Sun } from 'lucide-react';
import { Fragment, type ReactNode } from 'react';
import type { Block } from '../api/types';
import { Gallery } from './Gallery';

interface Props {
  blocks: Block[];
  /** Вставка посередині тексту (реклама). */
  middle?: ReactNode;
}

/** Показує дерево блоків статті. Групи (галерея, ексклюзив) рекурсивно містять інші блоки. */
export function ArticleBlocks({ blocks, middle }: Props) {
  const middleIndex = Math.floor(blocks.length / 2);
  return (
    <>
      {blocks.map((block, index) => (
        <Fragment key={index}>
          {index === middleIndex && middle}
          <BlockView block={block} />
        </Fragment>
      ))}
    </>
  );
}

function BlockView({ block }: { block: Block }) {
  switch (block.type) {
    case 'paragraph':
      return <p>{block.text}</p>;
    case 'heading':
      return <h2>{block.text}</h2>;
    case 'quote':
      return (
        <blockquote>
          <p>{block.text}</p>
          {block.author && <cite>{block.author}</cite>}
        </blockquote>
      );
    case 'image':
      return (
        <figure className="wide">
          <img src={block.url} alt={block.caption ?? ''} loading="lazy" />
          {block.caption && <figcaption>{block.caption}</figcaption>}
        </figure>
      );
    case 'video':
      return (
        <figure className="wide">
          <video src={block.url} poster={block.poster} controls preload="metadata" playsInline />
          {block.caption && <figcaption>{block.caption}</figcaption>}
        </figure>
      );
    case 'gallery':
      return (
        <div className="wide">
          <Gallery title={block.title} photos={block.children} />
        </div>
      );
    case 'exclusive':
      return (
        <section className="exclusive">
          <p className="exclusive__mark">
            <Sun size={16} aria-hidden="true" /> Лише для передплатників
          </p>
          {block.title && <h2>{block.title}</h2>}
          <ArticleBlocks blocks={block.children} />
        </section>
      );
  }
}
