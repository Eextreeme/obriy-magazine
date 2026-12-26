import { Trash2 } from 'lucide-react';

/** Кнопка-кошик для повторюваних частин форми: розділів, запитань, відповідей. */
export function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="icon-button remove-button" aria-label={label} onClick={onClick}>
      <Trash2 size={18} />
    </button>
  );
}
