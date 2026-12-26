/**
 * Патерн COMPOSITE (Компонувальник).
 *
 * Стаття складається з блоків. Прості блоки (абзац, фото, відео) є листками,
 * а галерея та ексклюзивний розділ містять інші блоки. Клієнтський код
 * викликає words(), media() чи toJSON() однаково і для листка, і для групи.
 */

export type BlockData =
  | { type: 'paragraph'; text: string }
  | { type: 'heading'; text: string }
  | { type: 'quote'; text: string; author?: string }
  | { type: 'image'; url: string; caption?: string }
  | { type: 'video'; url: string; poster?: string; caption?: string }
  | { type: 'gallery'; title?: string; children: BlockData[] }
  | { type: 'exclusive'; title?: string; children: BlockData[] };

export interface MediaCount {
  photos: number;
  videos: number;
}

/** Component: спільний інтерфейс листків і груп. */
export abstract class ContentNode {
  abstract words(): number;
  abstract media(): MediaCount;
  abstract toJSON(): BlockData;

  /** Чи доступний блок лише передплатникам. */
  isExclusive(): boolean {
    return false;
  }

  /** Чи є в блоці фото або відео. */
  hasMedia(): boolean {
    const { photos, videos } = this.media();
    return photos + videos > 0;
  }

  /** Галереї в цьому вузлі та його нащадках. */
  galleries(): GalleryBlock[] {
    return [];
  }
}

// ───────────── Листки ─────────────

export class TextBlock extends ContentNode {
  constructor(
    private readonly kind: 'paragraph' | 'heading',
    private readonly text: string,
  ) {
    super();
  }

  words(): number {
    return countWords(this.text);
  }

  media(): MediaCount {
    return { photos: 0, videos: 0 };
  }

  toJSON(): BlockData {
    return { type: this.kind, text: this.text };
  }
}

export class QuoteBlock extends ContentNode {
  constructor(
    private readonly text: string,
    private readonly author?: string,
  ) {
    super();
  }

  words(): number {
    return countWords(this.text);
  }

  media(): MediaCount {
    return { photos: 0, videos: 0 };
  }

  toJSON(): BlockData {
    return { type: 'quote', text: this.text, author: this.author };
  }
}

export class ImageBlock extends ContentNode {
  constructor(
    private readonly url: string,
    private readonly caption?: string,
  ) {
    super();
  }

  words(): number {
    return countWords(this.caption ?? '');
  }

  media(): MediaCount {
    return { photos: 1, videos: 0 };
  }

  toJSON(): BlockData {
    return { type: 'image', url: this.url, caption: this.caption };
  }
}

export class VideoBlock extends ContentNode {
  constructor(
    private readonly url: string,
    private readonly poster?: string,
    private readonly caption?: string,
  ) {
    super();
  }

  words(): number {
    return countWords(this.caption ?? '');
  }

  media(): MediaCount {
    return { photos: 0, videos: 1 };
  }

  toJSON(): BlockData {
    return { type: 'video', url: this.url, poster: this.poster, caption: this.caption };
  }
}

// ───────────── Групи ─────────────

/** Composite: зберігає дочірні вузли й зводить їхні результати. */
export abstract class ContentGroup extends ContentNode {
  constructor(protected readonly children: ContentNode[]) {
    super();
  }

  words(): number {
    return this.children.reduce((sum, child) => sum + child.words(), 0);
  }

  media(): MediaCount {
    return sumMedia(this.children);
  }

  override galleries(): GalleryBlock[] {
    return this.children.flatMap((child) => child.galleries());
  }

  protected childrenData(): BlockData[] {
    return this.children.map((child) => child.toJSON());
  }
}

export class GalleryBlock extends ContentGroup {
  constructor(
    children: ContentNode[],
    readonly title?: string,
  ) {
    super(children);
  }

  override galleries(): GalleryBlock[] {
    return [this];
  }

  photos(): { url: string; caption: string }[] {
    return this.childrenData().flatMap((child) =>
      child.type === 'image' ? [{ url: child.url, caption: child.caption ?? '' }] : [],
    );
  }

  toJSON(): BlockData {
    return { type: 'gallery', title: this.title, children: this.childrenData() };
  }
}

export class ExclusiveSection extends ContentGroup {
  constructor(
    children: ContentNode[],
    private readonly title?: string,
  ) {
    super(children);
  }

  override isExclusive(): boolean {
    return true;
  }

  toJSON(): BlockData {
    return { type: 'exclusive', title: this.title, children: this.childrenData() };
  }
}

/** Корінь дерева: увесь вміст статті. */
export class ArticleBody {
  private static readonly WORDS_PER_MINUTE = 180;

  private constructor(private readonly nodes: ContentNode[]) {}

  static from(blocks: BlockData[]): ArticleBody {
    return new ArticleBody(blocks.map(buildNode));
  }

  /** Час читання: текст + 6 секунд на фото + пів хвилини на відео. */
  readingMinutes(): number {
    const { photos, videos } = this.media();
    const minutes = this.words() / ArticleBody.WORDS_PER_MINUTE + photos * 0.1 + videos * 0.5;
    return Math.max(1, Math.round(minutes));
  }

  words(): number {
    return this.nodes.reduce((sum, node) => sum + node.words(), 0);
  }

  media(): MediaCount {
    return sumMedia(this.nodes);
  }

  /** Вміст без ексклюзивних розділів. */
  publicPart(): ArticleBody {
    return new ArticleBody(this.nodes.filter((node) => !node.isExclusive()));
  }

  hasExclusive(): boolean {
    return this.nodes.some((node) => node.isExclusive());
  }

  /** Скільки фото й відео сховано в ексклюзивних розділах. */
  exclusiveMedia(): MediaCount {
    return sumMedia(this.nodes.filter((node) => node.isExclusive()));
  }

  /** Перші кілька текстових блоків платної статті. Фото й відео до уривка не потрапляють. */
  preview(blocks: number): ArticleBody {
    return new ArticleBody(
      this.publicPart()
        .nodes.filter((node) => !node.hasMedia())
        .slice(0, blocks),
    );
  }

  galleries(): GalleryBlock[] {
    return this.nodes.flatMap((node) => node.galleries());
  }

  toJSON(): BlockData[] {
    return this.nodes.map((node) => node.toJSON());
  }
}

/** Рекурсивно перетворює JSON з бази на дерево об'єктів. */
export function buildNode(data: BlockData): ContentNode {
  switch (data.type) {
    case 'paragraph':
    case 'heading':
      return new TextBlock(data.type, data.text);
    case 'quote':
      return new QuoteBlock(data.text, data.author);
    case 'image':
      return new ImageBlock(data.url, data.caption);
    case 'video':
      return new VideoBlock(data.url, data.poster, data.caption);
    case 'gallery':
      return new GalleryBlock(data.children.map(buildNode), data.title);
    case 'exclusive':
      return new ExclusiveSection(data.children.map(buildNode), data.title);
  }
}

function sumMedia(nodes: ContentNode[]): MediaCount {
  return nodes.reduce<MediaCount>(
    (total, node) => {
      const count = node.media();
      return { photos: total.photos + count.photos, videos: total.videos + count.videos };
    },
    { photos: 0, videos: 0 },
  );
}

function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}
