import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { extname } from 'node:path';
import type { RequestHandler } from 'express';
import multer from 'multer';
import { DomainError } from '../../domain/shared/errors.js';
import type { MediaFile, MediaStorage } from '../../presentation/http/ports.js';

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'video/mp4': '.mp4',
};

/** Бібліотека файлів: стандартні фото журналу та завантаження редакції. */
export class MediaLibrary implements MediaStorage {
  private static readonly MAX_BYTES = 20 * 1024 * 1024;

  constructor(
    private readonly mediaDir: string,
    private readonly uploadsDir: string,
  ) {
    mkdirSync(uploadsDir, { recursive: true });
  }

  /**
   * Приймає лише дозволені типи й дає файлу випадкову назву: назва від користувача
   * не потрапляє у файлову систему. Перевірка ролі виконується до запису файлу.
   */
  receiveFile(): RequestHandler {
    const upload = multer({
      storage: multer.diskStorage({
        destination: this.uploadsDir,
        filename: (_req, file, done) => done(null, `${randomUUID()}${EXTENSIONS[file.mimetype]}`),
      }),
      limits: { fileSize: MediaLibrary.MAX_BYTES, files: 1 },
      fileFilter: (_req, file, done) => {
        if (file.mimetype in EXTENSIONS) done(null, true);
        else done(new DomainError('Підтримуються JPG, PNG, WebP та MP4', 415, 'unsupported_media'));
      },
    }).single('file');

    return (req, res, next) => {
      if (!res.locals.viewer.isStaff) next();
      else upload(req, res, next);
    };
  }

  describe(file: Express.Multer.File | undefined): MediaFile {
    if (!file) throw new DomainError('Оберіть файл для завантаження');
    return toMedia('/uploads', file.filename);
  }

  list(): MediaFile[] {
    return [
      ...this.filesOf(this.uploadsDir).map((name) => toMedia('/uploads', name)),
      ...this.filesOf(this.mediaDir).map((name) => toMedia('/media', name)),
    ];
  }

  private filesOf(directory: string): string[] {
    if (!existsSync(directory)) return [];
    const allowed = Object.values(EXTENSIONS);
    return readdirSync(directory).filter((name) => allowed.includes(extname(name)));
  }
}

function toMedia(prefix: string, name: string): MediaFile {
  return { url: `${prefix}/${name}`, kind: name.endsWith('.mp4') ? 'video' : 'image' };
}
