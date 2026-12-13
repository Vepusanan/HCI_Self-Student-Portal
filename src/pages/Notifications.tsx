import { useState } from 'react';
import { Icon } from '../components/Icon';
import { NotificationList } from '../components/Layout';
import { Button, Card, EmptyState, PageHeader, useToast } from '../components/ui';
import { navigate } from '../lib/router';
import { useStore } from '../state/store';
import type { AppNotification } from '../types';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'registration', label: 'Registration' },
  { id: 'payments', label: 'Payments' },
  { id: 'request', label: 'Requests' },
  { id: 'results', label: 'Results' },
] as const;

type FilterId = (typeof FILTERS)[number]['id'];

function matches(n: AppNotification, f: FilterId) {
  switch (f) {
    case 'all':
      return true;
    case 'unread':
      return !n.read;
    case 'registration':
      return n.type === 'registration' || n.type === 'deadline';
    case 'payments':
      return n.type === 'payment' || n.type === 'payment-confirmation';
    default:
      return n.type === f;
  }
}

export default function Notifications() {
  const { state, markRead, markAllRead } = useStore();
  const toast = useToast();
  const [filter, setFilter] = useState<FilterId>('all');
  const unread = state.notifications.filter((n) => !n.read).length;
  const list = state.notifications.filter((n) => matches(n, filter));

  return (
    <div className="page">
      <PageHeader
        title="Notifications"
        description={unread ? `${unread} unread` : 'All caught up'}
        actions={
          <Button
            variant="secondary"
            icon="check"
            disabled={!unread}
            onClick={() => {
              markAllRead();
              toast({ tone: 'success', title: 'All notifications marked as read' });
            }}
          >
            Mark all as read
          </Button>
        }
      />
      <div className="chips" role="group" aria-label="Filter notifications">
        {FILTERS.map((f) => (
          <button key={f.id} className={`chip${filter === f.id ? ' chip-active' : ''}`} aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
            {filter === f.id && <Icon name="check" size={14} strokeWidth={3} />}
            {f.label}
            <span className="chip-count">{state.notifications.filter((n) => matches(n, f.id)).length}</span>
          </button>
        ))}
      </div>
      <Card>
        {list.length ? (
          <NotificationList
            items={list}
            onSelect={(n) => {
              markRead(n.id);
              navigate(n.route);
            }}
          />
        ) : (
          <EmptyState icon="bell" title={filter === 'unread' ? 'No unread notifications' : 'Nothing here yet'}>
            {filter === 'unread' ? 'All read.' : ''}
          </EmptyState>
        )}
      </Card>
    </div>
  );
}
