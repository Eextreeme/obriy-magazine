import { Bookmark, FolderPlus, Heart, Link2, Share2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { api } from '../api/client';
import { useAction, useApi, useMe } from '../api/hooks';
import type { ArticleView, Collection } from '../api/types';
import { formatNumber } from '../format';
import { useToast } from './Toast';
import { Loading, Modal } from './ui';

/** Вподобання, збереження, підбірки та поширення. */
export function ArticleActions({ view }: { view: ArticleView }) {
  const { article, engagement } = view;
  const { user } = useMe();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [dialog, setDialog] = useState<'share' | 'collections' | null>(null);
  const [liked, setLiked] = useState(engagement.liked);
  const [likes, setLikes] = useState(article.likes);
  const [saved, setSaved] = useState(engagement.saved);
  const [shares, setShares] = useState(engagement.shares);

  const like = useAction(
    () =>
      liked
        ? api.delete<{ liked: boolean; likes: number }>(`/articles/${article.id}/like`)
        : api.put<{ liked: boolean; likes: number }>(`/articles/${article.id}/like`),
    {
      onSuccess: (result) => {
        setLiked(result.liked);
        setLikes(result.likes);
      },
    },
  );
  const save = useAction(
    () => (saved ? api.delete(`/me/saved/${article.id}`) : api.put(`/me/saved/${article.id}`)),
    {
      refresh: [['me', 'saved']],
      onSuccess: () => {
        setSaved(!saved);
        toast(saved ? 'Статтю прибрано зі збережених' : 'Статтю збережено');
      },
    },
  );
  const share = useAction(
    (network: string) => api.post<{ shares: number }>(`/articles/${article.id}/shares`, { network }),
    { onSuccess: (result) => setShares(result.shares) },
  );

  const signedIn = (action: () => void) => () =>
    user ? action() : navigate('/login', { state: { from: location.pathname } });

  const copyLink = async () => {
    await navigator.clipboard.writeText(`${window.location.origin}/article/${article.slug}`);
    share.mutate('copy');
    toast('Посилання скопійовано');
  };

  return (
    <div className="actions">
      <button type="button" aria-pressed={liked} onClick={signedIn(() => like.mutate())}>
        <Heart size={18} fill={liked ? 'currentColor' : 'none'} /> {formatNumber(likes)}
        <span className="visually-hidden">вподобань</span>
      </button>
      <button type="button" aria-pressed={saved} onClick={signedIn(() => save.mutate())}>
        <Bookmark size={18} fill={saved ? 'currentColor' : 'none'} /> {saved ? 'Збережено' : 'Зберегти'}
      </button>
      <button type="button" onClick={signedIn(() => setDialog('collections'))}>
        <FolderPlus size={18} /> У підбірку
      </button>
      <button type="button" onClick={() => setDialog('share')}>
        <Share2 size={18} /> Поділитися{shares > 0 && ` (${formatNumber(shares)})`}
      </button>

      {dialog === 'share' && (
        <Modal title="Поділитися статтею" onClose={() => setDialog(null)}>
          <ul className="share-list">
            {engagement.shareLinks.map((link) => (
              <li key={link.network}>
                <a
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => share.mutate(link.network)}
                >
                  {link.label}
                </a>
              </li>
            ))}
            <li>
              <button type="button" onClick={copyLink}>
                <Link2 size={18} /> Скопіювати посилання
              </button>
            </li>
          </ul>
        </Modal>
      )}
      {dialog === 'collections' && (
        <CollectionPicker articleId={article.id} onClose={() => setDialog(null)} />
      )}
    </div>
  );
}

function CollectionPicker({ articleId, onClose }: { articleId: number; onClose: () => void }) {
  const { data: collections, isPending } = useApi<Collection[]>('/me/collections');
  const [title, setTitle] = useState('');
  const refresh = [['me', 'collections']];

  const toggle = useAction(
    ({ id, included }: { id: number; included: boolean }) => {
      const path = `/me/collections/${id}/articles/${articleId}`;
      return included ? api.delete(path) : api.put(path);
    },
    { refresh },
  );
  const create = useAction(
    async () => {
      const collection = await api.post<Collection>('/me/collections', { title });
      await api.put(`/me/collections/${collection.id}/articles/${articleId}`);
    },
    { refresh, success: 'Підбірку створено, статтю додано', onSuccess: () => setTitle('') },
  );

  return (
    <Modal title="Додати до підбірки" onClose={onClose}>
      {isPending && <Loading />}
      <ul className="check-list">
        {collections?.map(({ id, title: name, articleIds }) => (
          <li key={id}>
            <label>
              <input
                type="checkbox"
                checked={articleIds.includes(articleId)}
                onChange={() => toggle.mutate({ id, included: articleIds.includes(articleId) })}
              />
              {name}
            </label>
          </li>
        ))}
      </ul>
      <form
        className="inline-form"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          create.mutate();
        }}
      >
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Наприклад, «Мої улюблені подорожі»"
          aria-label="Назва нової підбірки"
          maxLength={120}
        />
        <button className="button" disabled={!title.trim() || create.isPending}>
          Створити
        </button>
      </form>
    </Modal>
  );
}
