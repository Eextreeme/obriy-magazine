import { Upload } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../api/client';
import { useAction, useApi } from '../../api/hooks';
import type { MediaFile } from '../../api/types';
import { Loading, Modal } from '../../components/ui';

interface Props {
  value: string;
  kind?: MediaFile['kind'];
  onChange: (url: string) => void;
}

/** Поле вибору фото або відео з бібліотеки журналу чи з комп'ютера. */
export function MediaPicker({ value, kind = 'image', onChange }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <div className="media-field">
      {value &&
        (kind === 'image' ? <img src={value} alt="" /> : <video src={value} muted preload="metadata" />)}
      <button type="button" className="button button--ghost" onClick={() => setOpen(true)}>
        {value ? 'Замінити' : kind === 'image' ? 'Обрати фото' : 'Обрати відео'}
      </button>
      {open && (
        <Library
          kind={kind}
          onClose={() => setOpen(false)}
          onPick={(url) => {
            onChange(url);
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

function Library({
  kind,
  onPick,
  onClose,
}: {
  kind: MediaFile['kind'];
  onPick: (url: string) => void;
  onClose: () => void;
}) {
  const { data: files, isPending } = useApi<MediaFile[]>('/admin/media');
  const upload = useAction(
    (file: File) => {
      const form = new FormData();
      form.append('file', file);
      return api.post<MediaFile>('/admin/media', form);
    },
    { refresh: [['admin', 'media']], onSuccess: ({ url }) => onPick(url) },
  );
  return (
    <Modal title={kind === 'image' ? 'Бібліотека фото' : 'Бібліотека відео'} onClose={onClose} wide>
      <label className="button">
        <Upload size={18} aria-hidden="true" />{' '}
        {upload.isPending ? 'Завантажуємо…' : "Завантажити з комп'ютера"}
        <input
          type="file"
          className="visually-hidden"
          accept={kind === 'image' ? 'image/jpeg,image/png,image/webp' : 'video/mp4'}
          onChange={(event) => event.target.files?.[0] && upload.mutate(event.target.files[0])}
        />
      </label>
      {isPending && <Loading />}
      <div className="library">
        {files
          ?.filter((file) => file.kind === kind)
          .map(({ url }) => (
            <button key={url} type="button" onClick={() => onPick(url)} aria-label={url.split('/').at(-1)}>
              {kind === 'image' ? (
                <img src={url} alt="" loading="lazy" />
              ) : (
                <video src={url} muted preload="metadata" />
              )}
            </button>
          ))}
      </div>
    </Modal>
  );
}
