/** Форми відповідей API. Повний опис кожного маршруту є на сторінці /docs. */

export interface Category {
  id: number;
  slug: string;
  name: string;
  description: string;
  skyColor: string;
  landColor: string;
  position: number;
}

export type CategoryRef = Pick<Category, 'id' | 'slug' | 'name' | 'skyColor' | 'landColor'>;

export interface CurrentUser {
  id: number;
  email: string;
  name: string;
  bio: string;
  role: 'reader' | 'editor' | 'admin';
  notifyIssues: boolean;
  notifyExclusives: boolean;
  notifyOffers: boolean;
  notifyEmail: boolean;
  interests: number[];
  hasSubscription: boolean;
}

export interface ArticleCard {
  id: number;
  slug: string;
  title: string;
  lead: string;
  coverUrl: string;
  isPremium: boolean;
  readingMinutes: number;
  publishedAt: string | null;
  authorName: string;
  category: CategoryRef;
  views: number;
  likes: number;
  comments: number;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pages: number;
}

export interface ImageBlock {
  type: 'image';
  url: string;
  caption?: string;
}

export type Block =
  | { type: 'paragraph'; text: string }
  | { type: 'heading'; text: string }
  | { type: 'quote'; text: string; author?: string }
  | ImageBlock
  | { type: 'video'; url: string; poster?: string; caption?: string }
  | { type: 'gallery'; title?: string; children: ImageBlock[] }
  | { type: 'exclusive'; title?: string; children: Block[] };

export interface Ad {
  campaignId: number;
  partnerName: string;
  title: string;
  text: string;
  imageUrl: string;
}

export interface ShareLink {
  network: string;
  label: string;
  url: string;
}

export interface ArticleView {
  article: ArticleCard;
  body: Block[];
  access: 'full' | 'partial' | 'preview';
  hiddenMedia: { photos: number; videos: number };
  ad: Ad | null;
  related: ArticleCard[];
  engagement: { liked: boolean; saved: boolean; shares: number; shareLinks: ShareLink[] };
}

export interface Comment {
  id: number;
  articleId: number;
  userId: number;
  parentId: number | null;
  body: string;
  status: 'approved' | 'pending' | 'rejected';
  note: string;
  createdAt: string;
  authorName: string;
  articleTitle: string;
  articleSlug: string;
}

export interface Recommendation {
  article: ArticleCard;
  reason: string;
}

export interface GalleryView {
  title: string;
  articleSlug: string;
  photos: { url: string; caption: string; articleSlug: string; articleTitle: string }[];
}

export interface IssueCard {
  id: number;
  slug: string;
  number: number;
  title: string;
  period: string;
  coverUrl: string;
  editorNote: string;
  status: 'draft' | 'released';
  releasedAt: string | null;
  articlesCount: number;
}

export type IssueItem =
  { kind: 'article'; article: ArticleCard } | { kind: 'poll'; poll: Poll } | { kind: 'quiz'; quiz: Quiz };

export interface IssueView extends Omit<IssueCard, 'articlesCount'> {
  sections: { title: string; items: IssueItem[] }[];
}

export interface Poll {
  id: number;
  question: string;
  isMultiple: boolean;
  closesAt: string | null;
  isOpen: boolean;
  totalVotes: number;
  myVotes: number[];
  options: { id: number; text: string; votes: number }[];
}

export interface Quiz {
  id: number;
  slug: string;
  title: string;
  description: string;
  coverUrl: string;
  kind: 'personality' | 'knowledge';
  questions: { id: number; text: string; answers: { id: number; text: string }[] }[];
}

export interface QuizResult {
  title: string;
  description: string;
  score: number;
  maxScore: number;
  kind: Quiz['kind'];
  articles: ArticleCard[];
}

export interface SavedQuizResult {
  quizSlug: string;
  quizTitle: string;
  outcomeTitle: string;
  outcomeDescription: string;
  createdAt: string;
}

export interface Plan {
  id: number;
  code: string;
  name: string;
  description: string;
  price: number;
  periodDays: number;
  isActive: boolean;
}

export interface SubscriptionOverview {
  current: {
    status: 'active' | 'cancelled' | 'expired';
    planName: string;
    expiresAt: string;
    isValid: boolean;
  } | null;
  payments: {
    id: number;
    planName: string;
    amount: number;
    status: 'succeeded' | 'declined';
    reference: string;
    createdAt: string;
  }[];
}

export interface Collection {
  id: number;
  title: string;
  description: string;
  isPublic: boolean;
  shareCode: string;
  articleIds: number[];
}

export interface CollectionView extends Omit<Collection, 'articleIds'> {
  ownerName: string;
  articles: ArticleCard[];
}

export interface Notification {
  id: number;
  topic: 'issue' | 'exclusive' | 'offer' | 'subscription';
  title: string;
  body: string;
  link: string;
  isRead: boolean;
  createdAt: string;
}

export interface Offer {
  id: number;
  partnerId: number;
  partnerName: string;
  title: string;
  description: string;
  promoCode: string;
  validUntil: string;
  publishedAt: string | null;
}

// ───────────── Адмін-панель ─────────────

export type ArticleStatus = 'draft' | 'review' | 'published' | 'archived';
export type ArticleAction = 'submit' | 'publish' | 'reject' | 'archive' | 'restore';

export interface AdminArticleRow {
  id: number;
  slug: string;
  title: string;
  status: ArticleStatus;
  isPremium: boolean;
  categoryName: string;
  authorName: string;
  views: number;
  updatedAt: string;
}

export interface ArticleDraft {
  title: string;
  lead: string;
  coverUrl: string;
  categoryId: number;
  isPremium: boolean;
  content: Block[];
}

export interface EditableArticle extends ArticleDraft {
  id: number;
  slug: string;
  status: ArticleStatus;
  actions: ArticleAction[];
}

export interface MediaFile {
  url: string;
  kind: 'image' | 'video';
}

export interface UserRow {
  id: number;
  email: string;
  name: string;
  role: CurrentUser['role'];
  createdAt: string;
  hasSubscription: boolean;
}

export interface Email {
  id: number;
  recipient: string;
  subject: string;
  body: string;
  createdAt: string;
}

export type ValueKind = 'text' | 'date' | 'month' | 'number' | 'money' | 'percent';

export interface Report {
  code: string;
  title: string;
  columns: { key: string; title: string; kind: ValueKind }[];
  rows: Record<string, string | number>[];
  summary: { label: string; value: number; kind: ValueKind }[];
  chart: { label: string; value: string };
}

export interface EditableIssue {
  id: number;
  number: number;
  title: string;
  period: string;
  coverUrl: string;
  editorNote: string;
  sections: { title: string; items: { kind: 'article' | 'poll' | 'quiz'; refId: number }[] }[];
}
