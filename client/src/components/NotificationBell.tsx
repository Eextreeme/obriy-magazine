import { useQueryClient } from '@tanstack/react-query';
import { Bell } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router';
import { useApi } from '../api/hooks';
import type { Notification } from '../api/types';
import { useToast } from './Toast';

export interface Inbox {
  unread: number;
  items: Notification[];
}

/** Дзвіночок. Нові сповіщення надходять без перезавантаження через Server-Sent Events. */
export function NotificationBell() {
  const { data } = useApi<Inbox>('/me/notifications');
  const queryClient = useQueryClient();
  const toast = useToast();

  useEffect(() => {
    const stream = new EventSource('/api/me/notifications/stream');
    stream.addEventListener('notification', (event) => {
      const notification = JSON.parse(event.data) as Notification;
      toast(notification.title);
      void queryClient.invalidateQueries({ queryKey: ['me', 'notifications'] });
    });
    return () => stream.close();
  }, [queryClient, toast]);

  const unread = data?.unread ?? 0;
  return (
    <Link
      to="/me/notifications"
      className="icon-button bell"
      aria-label={unread ? `Сповіщення: ${unread} нових` : 'Сповіщення'}
    >
      <Bell size={20} />
      {unread > 0 && <span className="bell__count">{unread}</span>}
    </Link>
  );
}
