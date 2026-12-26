import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

interface Photo {
  url: string;
  caption?: string;
}

/** Мозаїка фотографій. Натискання відкриває перегляд на весь екран. */
export function Gallery({ title, photos }: { title?: string; photos: Photo[] }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <section className="gallery" aria-label={title || 'Фотогалерея'}>
      {title && <h3 className="gallery__title">{title}</h3>}
      <div className={`gallery__grid gallery__grid--${Math.min(photos.length, 5)}`}>
        {photos.map((photo, index) => (
          <button
            key={photo.url + index}
            type="button"
            className="gallery__item"
            onClick={() => setOpen(index)}
          >
            <img src={photo.url} alt={photo.caption || `Фото ${index + 1}`} loading="lazy" />
          </button>
        ))}
      </div>
      {open !== null && <Lightbox photos={photos} start={open} onClose={() => setOpen(null)} />}
    </section>
  );
}

function Lightbox({ photos, start, onClose }: { photos: Photo[]; start: number; onClose: () => void }) {
  const [index, setIndex] = useState(start);
  const ref = useRef<HTMLDialogElement>(null);
  const move = useCallback(
    (step: number) => setIndex((current) => (current + step + photos.length) % photos.length),
    [photos.length],
  );

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') move(1);
      if (event.key === 'ArrowLeft') move(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [move]);

  const photo = photos[index]!;
  return (
    <dialog
      ref={ref}
      className="lightbox"
      aria-label="Перегляд фото"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <figure>
        <img src={photo.url} alt={photo.caption ?? ''} />
        <figcaption>
          {photo.caption} <span>{`${index + 1} з ${photos.length}`}</span>
        </figcaption>
      </figure>
      <button type="button" className="lightbox__close" onClick={onClose} aria-label="Закрити">
        <X />
      </button>
      {photos.length > 1 && (
        <>
          <button
            type="button"
            className="lightbox__prev"
            onClick={() => move(-1)}
            aria-label="Попереднє фото"
          >
            <ChevronLeft />
          </button>
          <button type="button" className="lightbox__next" onClick={() => move(1)} aria-label="Наступне фото">
            <ChevronRight />
          </button>
        </>
      )}
    </dialog>
  );
}
