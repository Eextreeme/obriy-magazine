import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { RequestHandler } from 'express';
import type { LinkPreview, PreviewService } from '../../application/services/PreviewService.js';

/**
 * Віддає сторінку React-застосунку. Роботи соцмереж не виконують JavaScript,
 * тому заголовок, опис і фото для картки посилання (Open Graph) додає сервер.
 */
export function servePages(clientDir: string, siteUrl: string, previews: PreviewService): RequestHandler {
  return (req, res) => {
    const page = readFileSync(join(clientDir, 'index.html'), 'utf8');
    const preview = previews.forPath(req.path);
    res.type('html').send(preview ? withPreview(page, preview, siteUrl, req.path) : page);
  };
}

function withPreview(page: string, preview: LinkPreview, siteUrl: string, path: string): string {
  const { title, description, imageUrl } = preview;
  const tags = Object.entries({
    'og:type': 'article',
    'og:site_name': 'Обрій',
    'og:title': title,
    'og:description': description,
    'og:image': new URL(imageUrl, siteUrl).href,
    'og:url': new URL(path, siteUrl).href,
  }).map(([property, content]) => `<meta property="${property}" content="${escapeHtml(content)}" />`);
  const head = [`<title>${escapeHtml(title)} | Обрій</title>`, ...tags].join('\n    ');
  return page.replace(/<title>.*<\/title>/, () => head);
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"]/g, (symbol) => `&#${symbol.charCodeAt(0)};`);
}
