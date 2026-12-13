import { useState } from 'react';
import { Icon } from '../../components/Icon';
import { Badge, Card, PageHeader, StatusBadge } from '../../components/ui';
import { REGISTRATION_RULES } from '../../data/mockData';
import { amaya, otherRegistrations } from '../../data/staffData';
import { totalCredits, validateSelection } from '../../lib/academics';
import { daysUntil, formatDateTime } from '../../lib/format';
import { useStore } from '../../state/store';
import type { StaffRegistration } from '../../types';
import { StudentChip } from './common';

const FILTERS = ['All', 'Submitted', 'Draft', 'Not started'] as const;

export function useAllRegistrations(): StaffRegistration[] {
  const { state } = useStore();
  const reg = state.registration;
  const ids = reg.status === 'submitted' ? reg.submittedIds : reg.selectedIds;
  const errors = validateSelection(ids).filter((i) => i.severity === 'error');
  const own: StaffRegistration = {
    student: amaya,
    status: reg.status === 'submitted' ? 'Submitted' : reg.status === 'draft' ? 'Draft' : 'Not started',
    courses: ids.length,
    credits: totalCredits(ids),
    reference: reg.reference,
    updatedAt: state.registrationLog[0]?.date ?? reg.submittedAt ?? '2026-12-14T08:00:00',
    flag: reg.status !== 'submitted' && errors.length ? `${errors.length} rule problem${errors.length > 1 ? 's' : ''}` : undefined,
  };
  return [own, ...otherRegistrations];
}

export default function StaffRegistrations() {
  const { state } = useStore();
  const regs = useAllRegistrations();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');
  const list = regs.filter((r) => filter === 'All' || r.status === filter);
  const tone = (s: string) => (s === 'Submitted' ? 'submitted' : s === 'Draft' ? 'draft' : 'neutral');

  return (
    <div className="page">
      <PageHeader title="Registrations" description={`Semester 2 · closes in ${daysUntil(REGISTRATION_RULES.deadline)} days`} />
      <div className="chips" role="group" aria-label="Filter by status">
        {FILTERS.map((f) => (
          <button key={f} className={`chip${filter === f ? ' chip-active' : ''}`} aria-pressed={filter === f} onClick={() => setFilter(f)}>
            {filter === f && <Icon name="check" size={14} strokeWidth={3} />}
            {f}
            <span className="chip-count">{f === 'All' ? regs.length : regs.filter((r) => r.status === f).length}</span>
          </button>
        ))}
      </div>

      <Card>
        <div className="table-wrap">
          <table className="table">
            <caption className="sr-only">Student registrations</caption>
            <thead>
              <tr>
                <th scope="col">Student</th>
                <th scope="col">Status</th>
                <th scope="col" className="num">
                  Courses
                </th>
                <th scope="col" className="num">
                  Credits
                </th>
                <th scope="col">Reference</th>
                <th scope="col">Needs attention</th>
              </tr>
            </thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.student.regNo}>
                  <td>
                    <StudentChip name={r.student.name} regNo={r.student.regNo} />
                  </td>
                  <td>
                    <StatusBadge status={tone(r.status)} label={r.status} />
                    <span className="muted-sm block">{formatDateTime(r.updatedAt)}</span>
                  </td>
                  <td className="num">{r.courses}</td>
                  <td className="num">{r.credits}</td>
                  <td className="mono">{r.reference ?? '—'}</td>
                  <td>
                    {r.flag ? (
                      <Badge tone="warning" icon="alert">
                        {r.flag}
                      </Badge>
                    ) : (
                      <span className="muted-sm">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title={`Change history · ${amaya.name}`} icon="activity">
        {state.registrationLog.length ? (
          <ol className="audit-list">
            {state.registrationLog.map((e) => (
              <li key={e.id}>
                <span className="audit-when">{formatDateTime(e.date)}</span>
                <span>
                  <strong>{e.action}</strong> <span className="muted-sm">by {e.actor}</span>
                  <span className="muted-sm block">{e.detail}</span>
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="muted-sm">No submissions yet.</p>
        )}
      </Card>
    </div>
  );
}
