import { Badge } from '../../components/ui';
import { requestCategories } from '../../data/mockData';
import { amaya } from '../../data/staffData';
import { daysUntil } from '../../lib/format';
import { useStore } from '../../state/store';
import type { StaffRequest, StaffTransaction } from '../../types';

export type QueueItem = StaffRequest & { own: boolean };
export type LedgerItem = StaffTransaction & { own: boolean };

/** Every request in the system: the live student's own requests plus the mock students'. */
export function useAllRequests(): QueueItem[] {
  const { state } = useStore();
  return [
    ...state.requests.map((r) => ({ ...r, student: amaya, own: true })),
    ...state.otherRequests.map((r) => ({ ...r, own: false })),
  ].sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
}

export function useAllTransactions(): LedgerItem[] {
  const { state } = useStore();
  return [
    ...state.transactions.map((t) => ({ ...t, student: amaya, own: true })),
    ...state.otherTransactions.map((t) => ({ ...t, own: false })),
  ].sort((a, b) => b.date.localeCompare(a.date));
}

function addWorkingDays(iso: string, n: number): string {
  const d = new Date(iso);
  let added = 0;
  while (added < n) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0 && d.getDay() !== 6) added++;
  }
  return d.toISOString();
}

/** Response target for a request, from the published service time of its category (e.g. "5–7 working days" → 7). */
export function dueDate(r: QueueItem): string {
  const text = requestCategories.find((c) => c.value === r.category)?.response ?? '5 working days';
  const nums = text.match(/\d+/g)?.map(Number) ?? [5];
  return addWorkingDays(r.submittedAt, Math.max(...nums));
}

export function isOpen(r: { status: string }) {
  return r.status === 'Submitted' || r.status === 'Under Review';
}

/** Service-level badge: text + icon, never colour alone. */
export function DueBadge({ r }: { r: QueueItem }) {
  if (!isOpen(r)) return null;
  const d = daysUntil(dueDate(r).slice(0, 10));
  if (d < 0)
    return (
      <Badge tone="danger" icon="alertCircle">
        Overdue {-d}d
      </Badge>
    );
  if (d <= 1)
    return (
      <Badge tone="warning" icon="clock">
        {d === 0 ? 'Due today' : 'Due tomorrow'}
      </Badge>
    );
  return (
    <Badge tone="neutral" icon="clock">
      Due in {d}d
    </Badge>
  );
}

export function overdueCount(items: QueueItem[]) {
  return items.filter((r) => isOpen(r) && daysUntil(dueDate(r).slice(0, 10)) < 0).length;
}

/**
 * Possible duplicate payments: the same student paying the same fee more than once while a payment is
 * still unconfirmed. Staff should confirm only one with the bank (report: duplicate-payment prevention).
 */
export function duplicateRefs(items: LedgerItem[]): Set<string> {
  const groups = new Map<string, LedgerItem[]>();
  for (const t of items) {
    if (t.status === 'Failed') continue;
    const k = `${t.student.regNo}|${t.feeId}`;
    groups.set(k, [...(groups.get(k) ?? []), t]);
  }
  const out = new Set<string>();
  for (const g of groups.values()) if (g.length > 1 && g.some((t) => t.status === 'Pending')) g.forEach((t) => out.add(t.ref));
  return out;
}

export function StudentChip({ name, regNo }: { name: string; regNo: string }) {
  return (
    <span className="student-chip">
      <span className="avatar avatar-sm" aria-hidden="true">
        {name
          .split(' ')
          .map((p) => p[0])
          .join('')
          .slice(0, 2)}
      </span>
      <span>
        <span className="student-chip-name">{name}</span>
        <span className="muted-sm block mono">{regNo}</span>
      </span>
    </span>
  );
}
