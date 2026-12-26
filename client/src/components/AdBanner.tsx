import { Link } from 'react-router';
import { api } from '../api/client';
import type { Ad } from '../api/types';

/** Рекламна інтеграція. Перехід спершу фіксує сервер, потім відкривається сайт партнера. */
export function AdBanner({ ad }: { ad: Ad | null | undefined }) {
  if (!ad) return null;

  const open = async () => {
    const tab = window.open('', '_blank');
    try {
      const { url } = await api.post<{ url: string }>(`/campaigns/${ad.campaignId}/clicks`);
      if (tab) {
        tab.opener = null;
        tab.location.href = url;
      }
    } catch {
      tab?.close();
    }
  };

  return (
    <aside className="ad" aria-label="Реклама">
      <button type="button" className="ad__main" onClick={open}>
        <img src={ad.imageUrl} alt="" loading="lazy" />
        <span className="ad__text">
          <span className="ad__partner">Реклама партнера: {ad.partnerName}</span>
          <strong>{ad.title}</strong>
          <span>{ad.text}</span>
        </span>
      </button>
      <Link className="ad__remove" to="/subscribe">
        Читати без реклами
      </Link>
    </aside>
  );
}
