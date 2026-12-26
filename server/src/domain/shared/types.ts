/** Прості записи предметної області, які не мають власної поведінки. */

export type Role = 'reader' | 'editor' | 'admin';

export interface User {
  id: number;
  email: string;
  passwordHash: string;
  name: string;
  bio: string;
  role: Role;
  notifyIssues: boolean;
  notifyExclusives: boolean;
  notifyOffers: boolean;
  notifyEmail: boolean;
  createdAt: string;
}

export interface Category {
  id: number;
  slug: string;
  name: string;
  description: string;
  skyColor: string;
  landColor: string;
  position: number;
}

export interface Plan {
  id: number;
  code: string;
  name: string;
  description: string;
  /** Ціна в копійках. */
  price: number;
  periodDays: number;
  isActive: boolean;
}

export interface Payment {
  id: number;
  userId: number;
  subscriptionId: number | null;
  planId: number;
  amount: number;
  status: 'succeeded' | 'declined';
  reference: string;
  createdAt: string;
}

export interface Partner {
  id: number;
  name: string;
  description: string;
  website: string;
}

export interface Campaign {
  id: number;
  partnerId: number;
  categoryId: number | null;
  title: string;
  text: string;
  imageUrl: string;
  linkUrl: string;
  isActive: boolean;
  startsAt: string;
  endsAt: string;
}

export interface Offer {
  id: number;
  partnerId: number;
  title: string;
  description: string;
  promoCode: string;
  validUntil: string;
  publishedAt: string | null;
}

export interface Collection {
  id: number;
  userId: number;
  title: string;
  description: string;
  isPublic: boolean;
  shareCode: string;
  createdAt: string;
}

export type CommentStatus = 'approved' | 'pending' | 'rejected';

export interface Comment {
  id: number;
  articleId: number;
  userId: number;
  parentId: number | null;
  body: string;
  status: CommentStatus;
  note: string;
  createdAt: string;
}

export type NotificationTopic = 'issue' | 'exclusive' | 'offer' | 'subscription';

export interface StoredNotification {
  id: number;
  userId: number;
  topic: NotificationTopic;
  title: string;
  body: string;
  link: string;
  isRead: boolean;
  createdAt: string;
}
