import type { RequestHandler, Response } from 'express';

/**
 * Порти HTTP-шару: контролери знають лише ці інтерфейси, а класи інфраструктури
 * (SseHub, MediaLibrary) підставляє composition-root.
 */

export interface LiveConnections {
  /** Лишає відповідь відкритою, щоб надсилати в неї події. */
  connect(userId: number, response: Response): void;
}

export interface MediaFile {
  url: string;
  kind: 'image' | 'video';
}

export interface MediaStorage {
  list(): MediaFile[];
  receiveFile(): RequestHandler;
  describe(file: Express.Multer.File | undefined): MediaFile;
}
