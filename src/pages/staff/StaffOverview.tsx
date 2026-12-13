import { useState } from 'react';
import { Icon } from '../../components/Icon';
import { Alert, Card, DemoNotice, LinkButton, PageHeader, StatusBadge } from '../../components/ui';
import { otherRegistrations, staffUser } from '../../data/staffData';
import { daysUntil, formatDateTime, formatMoney, formatRelative } from '../../lib/format';
import { useStore } from '../../state/store';
import { dueDate, DueBadge, duplicateRefs, isOpen, overdueCount, StudentChip, useAllRequests, useAllTransactions } from './common';

function useGreeting() {
  const [hour] = useState(() => new Date().getHours());
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
}

export default function StaffOverview() {
  const { state } = useStore();
  const requests = useAllRequests();
  const txns = useAllTransactions();
  const open = requests.filter(isOpen).sort((a, b) => dueDate(a).localeCompare(dueDate(b)));
  const pending = txns.filter((t) => t.status === 'Pending');
  const dups = duplicateRefs(txns);
  const overdue = overdueCount(requests);
  const regs = [{ status: state.registration.status === 'submitted' ? 'Submitted' : state.registration.status === 'draft' ? 'Draft' : 'Not started' }, ...otherRegistrations];
  const regCount = (s: string) => regs.filter((r) => r.status === s).length;
  const greeting = useGreeting();

  const stats = [
    { label: 'New requests', value: requests.filter((r) => r.status === 'Submitted').length, icon: 'file', tone: 'info', to: '/staff/requests?status=Submitted' },
    { label: 'Under review', value: requests.filter((r) => r.status === 'Under Review').length, icon: 'clock', tone: 'warning', to: '/staff/requests?status=Under%20Review' },
    { label: 'Overdue', value: overdue, icon: 'alertCircle', tone: overdue ? 'danger' : 'success', to: '/staff/requests' },
    { label: 'Payments to verify', value: pending.length, icon: 'wallet', tone: 'warning', to: '/staff/payments' },
  ];

  return (
    <div className="page">
      <PageHeader eyebrow={`${staffUser.role} · ${staffUser.office}`} title={`${greeting}, ${staffUser.name.split(' ')[0]}`} />
      <DemoNotice>Staff view is a demo. Actions here update the student portal in this browser only.</DemoNotice>

      <ul className="stat-grid" aria-label="Work summary">
        {stats.map((s) => (
          <li key={s.label}>
            <a href={`#${s.to}`} className="stat stat-link">
              <span className="stat-top">
                <span className={`stat-icon stat-icon-${s.tone === 'danger' ? 'warning' : s.tone}`}>
                  <Icon name={s.icon} />
                </span>
                <span className="stat-go" aria-hidden="true">
                  <Icon name="arrowUpRight" size={16} strokeWidth={2.4} />
                </span>
              </span>
              <span className="stat-value">{s.value}</span>
              <span className="stat-label">{s.label}</span>
            </a>
          </li>
        ))}
      </ul>

      {dups.size > 0 && (
        <Alert
          tone="danger"
          role="alert"
          title="Possible duplicate payment"
          action={
            <LinkButton to="/staff/payments" size="sm" variant="secondary">
              Review
            </LinkButton>
          }
        >
          A student paid the same fee twice while the first payment was pending. Confirm only one with the bank.
        </Alert>
      )}

      <div className="dash-layout">
        <div className="dash-col">
          <Card title="Needs a decision" icon="file" action={<a className="link-btn" href="#/staff/requests">All requests</a>}>
            {open.length ? (
              <ul className="queue-mini">
                {open.slice(0, 5).map((r) => (
                  <li key={r.reference}>
                    <StudentChip name={r.student.name} regNo={r.student.regNo} />
                    <span className="queue-mini-main">
                      <span className="queue-mini-subject">{r.subject}</span>
                      <span className="muted-sm">
                        <span className="mono">{r.reference}</span> · {r.category}
                      </span>
                    </span>
                    <span className="queue-mini-side">
                      <StatusBadge status={r.status} />
                      <DueBadge r={r} />
                    </span>
                    <LinkButton to={`/staff/requests?ref=${r.reference}`} size="sm" variant="secondary" aria-label={`Open ${r.reference}`}>
                      Open
                    </LinkButton>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="all-clear">
                <Icon name="checkCircle" /> Queue is clear.
              </p>
            )}
          </Card>

          <Card title="Payments waiting for the bank" icon="wallet" action={<a className="link-btn" href="#/staff/payments">All payments</a>}>
            {pending.length ? (
              <ul className="fee-mini">
                {pending.map((t) => (
                  <li key={t.ref}>
                    <span className="fee-mini-desc">
                      <span>
                        {t.student.name} – {t.description}
                      </span>
                      <span className="muted-sm">
                        <span className="mono">{t.ref}</span> · {formatDateTime(t.date)}
                      </span>
                    </span>
                    <span className="fee-mini-amt">{formatMoney(t.amount)}</span>
                    {dups.has(t.ref) ? (
                      <StatusBadge status="Failed" label="Possible duplicate" />
                    ) : (
                      <StatusBadge status="Pending" />
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="all-clear">
                <Icon name="checkCircle" /> Nothing to verify.
              </p>
            )}
          </Card>
        </div>

        <div className="dash-col">
          <Card title="Semester 2 registration" icon="book" action={<a className="link-btn" href="#/staff/registrations">Details</a>}>
            <dl className="reg-counts">
              {['Submitted', 'Draft', 'Not started'].map((s) => (
                <div key={s}>
                  <dt>{s}</dt>
                  <dd>{regCount(s)}</dd>
                </div>
              ))}
            </dl>
            <p className="muted-sm">Closes in {daysUntil('2027-01-09')} days</p>
          </Card>

          <Card title="Recent staff activity" icon="activity">
            <ul className="activity-list">
              {state.staffLog.slice(0, 6).map((a) => (
                <li key={a.id}>
                  <span className="activity-icon">
                    <Icon name={a.icon} size={16} />
                  </span>
                  <span>
                    <span className="activity-text">{a.text}</span>
                    <span className="muted-sm">{formatRelative(a.date)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
