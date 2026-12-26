import type { ShareLink } from './ArticleReader.js';

type LinkTemplate = (url: string, title: string) => string;

/** Щоб додати нову соцмережу, достатньо одного рядка в цій таблиці. */
const NETWORKS: { network: string; label: string; link: LinkTemplate }[] = [
  {
    network: 'telegram',
    label: 'Telegram',
    link: (url, title) => `https://t.me/share/url?url=${url}&text=${title}`,
  },
  {
    network: 'facebook',
    label: 'Facebook',
    link: (url) => `https://www.facebook.com/sharer/sharer.php?u=${url}`,
  },
  {
    network: 'x',
    label: 'X',
    link: (url, title) => `https://twitter.com/intent/tweet?url=${url}&text=${title}`,
  },
  {
    network: 'linkedin',
    label: 'LinkedIn',
    link: (url) => `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
  },
  { network: 'whatsapp', label: 'WhatsApp', link: (url, title) => `https://wa.me/?text=${title}%20${url}` },
];

/** copy означає, що читач скопіював адресу статті. */
export const SHARE_CHANNELS = ['copy', ...NETWORKS.map((item) => item.network)];

export function buildShareLinks(pageUrl: string, title: string): ShareLink[] {
  const url = encodeURIComponent(pageUrl);
  const text = encodeURIComponent(title);
  return NETWORKS.map(({ network, label, link }) => ({ network, label, url: link(url, text) }));
}
