import { useState } from 'react';
import { Icon } from '../../components/Icon';
import { Alert, Button, Card, ConfirmDialog, DemoNotice, EmptyState, PageHeader, StatusBadge, useToast } from '../../components/ui';
import { formatDateTime, formatMoney } from '../../lib/format';
import { downloadReceipt } from '../../lib/receipt';
import { useStore } from '../../state/store';
import type { TransactionStatus } from '../../types';
import { duplicateRefs, StudentChip, useAllTransactions, type LedgerItem } from './common';

const FILTERS: ('All' | TransactionStatus)[] = ['All', 'Pending', 'Paid', 'Failed'];

export default function StaffPayments() {
  const { staffVerifyPayment } = useStore();
  const toast = useToast();
  const txns = useAllTransactions();
  const dups = duplicateRefs(txns);
  const pending = txns.filter((t) => t.status === 'Pending').sort((a, b) => a.date.localeCompare(b.date));
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');
  const [query, setQuery] = useState('');
  const [action, setAction] = useState<{ t: LedgerItem; result: 'Paid' | 'Failed' } | null>(null);
  const q = query.trim().toLowerCase();
  const list = txns.filter(
    (t) => (filter === 'All' || t.status === filter) && (!q || `${t.ref} ${t.student.name} ${t.student.regNo} ${t.description}`.toLowerCase().includes(q)),
  );
  const paidTotal = txns.filter((t) => t.status === 'Paid').reduce((s, t) => s + t.amount, 0);
  const pendingTotal = pending.reduce((s, t) => s + t.amount, 0);

  return (
    <div className="page">
      <PageHeader title="Payment checks" description="Confirm pending payments with the bank before students pay again" />
      <DemoNotice>Bank checks are simulated. No real money moves.</DemoNotice>

      <ul className="stat-grid stat-grid-3" aria-label="Payment summary">
        <li className="stat">
          <span className="stat-label">Waiting for bank</span>
          <span className="stat-value">{pending.length}</span>
          <span className="stat-foot muted-sm">{formatMoney(pendingTotal)}</span>
        </li>
        <li className="stat">
          <span className="stat-label">Possible duplicates</span>
          <span className="stat-value">{dups.size}</span>
          <span className="stat-foot muted-sm">Same student, same fee</span>
        </li>
        <li className="stat">
          <span className="stat-label">Confirmed paid</span>
          <span className="stat-value stat-value-money">{formatMoney(paidTotal)}</span>
        </li>
      </ul>

      <Card title="Waiting for bank confirmation" icon="hourglass">
        {dups.size > 0 && (
          <Alert tone="danger" title="Possible duplicate payment">
            Confirm only one payment per fee. Mark the other as not received so the student is not charged twice.
          </Alert>
        )}
        {pending.length ? (
          <ul className="verify-list">
            {pending.map((t) => (
              <li key={t.ref} className={dups.has(t.ref) ? 'verify-dup' : ''}>
                <StudentChip name={t.student.name} regNo={t.student.regNo} />
                <span className="verify-main">
                  <span>{t.description}</span>
                  <span className="muted-sm">
                    <span className="mono">{t.ref}</span> · {t.methodDetail} · {formatDateTime(t.date)}
                  </span>
                  {dups.has(t.ref) && (
                    <span className="verify-flag">
                      <Icon name="alert" size={14} /> Possible duplicate
                    </span>
                  )}
                </span>
                <strong className="verify-amt">{formatMoney(t.amount)}</strong>
                <span className="row-gap">
                  <Button size="sm" icon="check" onClick={() => setAction({ t, result: 'Paid' })} aria-label={`Confirm ${t.ref} received`}>
                    Received
                  </Button>
                  <Button size="sm" variant="secondary" icon="x" onClick={() => setAction({ t, result: 'Failed' })} aria-label={`Mark ${t.ref} not received`}>
                    Not received
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="all-clear">
            <Icon name="checkCircle" /> Nothing waiting.
          </p>
        )}
      </Card>

      <Card title="All transactions" icon="list">
        <div className="toolbar" role="search">
          <div className="search">
            <Icon name="search" size={18} />
            <label htmlFor="t-search" className="sr-only">
              Search transactions
            </label>
            <input id="t-search" type="search" placeholder="Reference, student, fee" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
        </div>
        <div className="chips" role="group" aria-label="Filter by status">
          {FILTERS.map((f) => (
            <button key={f} className={`chip${filter === f ? ' chip-active' : ''}`} aria-pressed={filter === f} onClick={() => setFilter(f)}>
              {filter === f && <Icon name="check" size={14} strokeWidth={3} />}
              {f}
            </button>
          ))}
        </div>
        {list.length ? (
          <div className="table-wrap">
            <table className="table">
              <caption className="sr-only">Transactions</caption>
              <thead>
                <tr>
                  <th scope="col">Reference</th>
                  <th scope="col">Student</th>
                  <th scope="col">Fee</th>
                  <th scope="col" className="num">
                    Amount
                  </th>
                  <th scope="col">Status</th>
                  <th scope="col">
                    <span className="sr-only">Receipt</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.map((t) => (
                  <tr key={t.ref}>
                    <td className="mono">
                      {t.ref}
                      <span className="muted-sm block">{formatDateTime(t.date)}</span>
                    </td>
                    <td>
                      {t.student.name}
                      <span className="muted-sm block mono">{t.student.regNo}</span>
                    </td>
                    <td>{t.description}</td>
                    <td className="num">{formatMoney(t.amount)}</td>
                    <td>
                      <StatusBadge status={t.status} />
                    </td>
                    <td className="num">
                      {t.status === 'Paid' && (
                        <Button variant="ghost" size="sm" icon="download" onClick={() => downloadReceipt(t)} aria-label={`Download receipt for ${t.ref}`}>
                          Receipt
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon="wallet" title="No transactions match" />
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(action)}
        tone={action?.result === 'Failed' ? 'danger' : undefined}
        title={action?.result === 'Paid' ? `Confirm ${action?.t.ref} received?` : `Mark ${action?.t.ref} not received?`}
        message={
          <p>
            {action?.t.student.name} · {action && formatMoney(action.t.amount)}.{' '}
            {action?.result === 'Paid' ? 'The fee will show as Paid.' : 'The fee returns to outstanding and the student is told no money was taken.'}
          </p>
        }
        confirmLabel={action?.result === 'Paid' ? 'Confirm received' : 'Not received'}
        cancelLabel="Cancel"
        onCancel={() => setAction(null)}
        onConfirm={() => {
          if (action) {
            staffVerifyPayment(action.t.ref, action.result);
            toast({
              tone: action.result === 'Paid' ? 'success' : 'info',
              title: `${action.t.ref} ${action.result === 'Paid' ? 'confirmed' : 'marked not received'}`,
              message: `${action.t.student.name} notified.`,
            });
          }
          setAction(null);
        }}
      />
    </div>
  );
}
