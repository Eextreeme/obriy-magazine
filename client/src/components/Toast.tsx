import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

type Kind = 'info' | 'error';
interface Message {
  id: number;
  text: string;
  kind: Kind;
}

const ToastContext = createContext<(text: string, kind?: Kind) => void>(() => {});

export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const ref = useRef<HTMLDivElement>(null);

  const show = useCallback((text: string, kind: Kind = 'info') => {
    const id = Date.now() + Math.random();
    setMessages((list) => [...list.slice(-2), { id, text, kind }]);
    setTimeout(() => setMessages((list) => list.filter((item) => item.id !== id)), 4500);
  }, []);

  // Popover лежить над модальними вікнами. Повторний показ піднімає його над щойно відкритим вікном.
  useEffect(() => {
    if (messages.length === 0) return;
    ref.current?.hidePopover();
    ref.current?.showPopover();
  }, [messages]);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div ref={ref} popover="manual" className="toasts" role="status" aria-live="polite">
        {messages.map(({ id, text, kind }) => (
          <p key={id} className={`toast toast--${kind}`}>
            {text}
          </p>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
