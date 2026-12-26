import { useEffect } from 'react';

/** Назва вкладки браузера. */
export function useTitle(title?: string): void {
  useEffect(() => {
    document.title = title ? `${title} | Обрій` : 'Обрій';
  }, [title]);
}
