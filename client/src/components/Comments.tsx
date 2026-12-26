import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router';
import { api } from '../api/client';
import { useAction, useApi, useMe } from '../api/hooks';
import type { Comment } from '../api/types';
import { formatDate } from '../format';
import { useToast } from './Toast';

export function Comments({ articleId }: { articleId: number }) {
  const path = `/articles/${articleId}/comments`;
  const { data: comments = [] } = useApi<Comment[]>(path);
  const { user } = useMe();
  const location = useLocation();
  const [replyTo, setReplyTo] = useState<number | null>(null);
  const remove = useAction((id: number) => api.delete(`/comments/${id}`), {
    refresh: [['articles', String(articleId), 'comments']],
    success: 'Коментар видалено',
  });

  const roots = comments.filter((comment) => comment.parentId === null);
  const repliesTo = (id: number) => comments.filter((comment) => comment.parentId === id);

  const renderComment = (comment: Comment, canReply: boolean) => (
    <>
      <p className="comment__author">
        {comment.authorName} <time dateTime={comment.createdAt}>{formatDate(comment.createdAt)}</time>
      </p>
      <p>{comment.body}</p>
      <p className="comment__actions">
        {user && canReply && (
          <button
            type="button"
            className="link-button"
            onClick={() => setReplyTo(replyTo === comment.id ? null : comment.id)}
          >
            {replyTo === comment.id ? 'Скасувати' : 'Відповісти'}
          </button>
        )}
        {user && (user.id === comment.userId || user.role !== 'reader') && (
          <button type="button" className="link-button" onClick={() => remove.mutate(comment.id)}>
            Видалити
          </button>
        )}
      </p>
    </>
  );

  return (
    <section className="comments" id="comments">
      <h2 className="section-title">Коментарі{comments.length > 0 && `: ${comments.length}`}</h2>
      {user ? (
        <CommentForm articleId={articleId} parentId={null} />
      ) : (
        <p>
          <Link to="/login" state={{ from: location.pathname }}>
            Увійдіть
          </Link>
          , щоб долучитися до розмови.
        </p>
      )}
      {roots.length === 0 && <p className="muted">Поки що тихо. Ваш коментар може бути першим.</p>}
      <ul className="comments__list">
        {roots.map((comment) => (
          <li key={comment.id} className="comment">
            {renderComment(comment, true)}
            {replyTo === comment.id && (
              <CommentForm articleId={articleId} parentId={comment.id} onDone={() => setReplyTo(null)} />
            )}
            {repliesTo(comment.id).length > 0 && (
              <ul>
                {repliesTo(comment.id).map((reply) => (
                  <li key={reply.id} className="comment">
                    {renderComment(reply, false)}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function CommentForm({
  articleId,
  parentId,
  onDone,
}: {
  articleId: number;
  parentId: number | null;
  onDone?: () => void;
}) {
  const [body, setBody] = useState('');
  const toast = useToast();
  const add = useAction(() => api.post<Comment>(`/articles/${articleId}/comments`, { body, parentId }), {
    refresh: [['articles', String(articleId), 'comments']],
    onSuccess: (comment) => {
      toast(
        comment.status === 'approved' ? 'Коментар додано' : "Коментар з'явиться після перевірки модератором",
      );
      setBody('');
      onDone?.();
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    add.mutate();
  };

  return (
    <form className="comment-form" onSubmit={submit}>
      <textarea
        value={body}
        onChange={(event) => setBody(event.target.value)}
        rows={parentId ? 2 : 3}
        maxLength={2000}
        placeholder={parentId ? 'Ваша відповідь' : 'Що ви про це думаєте?'}
        aria-label={parentId ? 'Відповідь' : 'Коментар'}
      />
      <button className="button" disabled={!body.trim() || add.isPending}>
        {parentId ? 'Відповісти' : 'Додати коментар'}
      </button>
    </form>
  );
}
