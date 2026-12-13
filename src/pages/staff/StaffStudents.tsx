import { useState } from 'react';
import { Icon } from '../../components/Icon';
import { Card, EmptyState, PageHeader, StatusBadge } from '../../components/ui';
import { mockStudents } from '../../data/staffData';
import { formatDate, formatMoney } from '../../lib/format';
import { StudentChip, useAllRequests, useAllTransactions } from './common';
import { useAllRegistrations } from './StaffRegistrations';

/** Find a student by name, registration number or any reference they quote in an enquiry. */
export default function StaffStudents({ initialQuery = '' }: { initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);
  const requests = useAllRequests();
  const txns = useAllTransactions();
  const regs = useAllRegistrations();
  const q = query.trim().toLowerCase();

  const matches = q
    ? mockStudents.filter((s) => {
        const refs = [
          ...requests.filter((r) => r.student.regNo === s.regNo).map((r) => r.reference),
          ...txns.filter((t) => t.student.regNo === s.regNo).map((t) => t.ref),
          ...regs.filter((r) => r.student.regNo === s.regNo).map((r) => r.reference ?? ''),
        ];
        return `${s.name} ${s.regNo} ${refs.join(' ')}`.toLowerCase().includes(q);
      })
    : [];

  return (
    <div className="page">
      <PageHeader title="Student lookup" description="Search by name, registration number or any reference" />
      <div className="toolbar" role="search">
        <div className="search">
          <Icon name="search" size={18} />
          <label htmlFor="s-search" className="sr-only">
            Search students
          </label>
          <input
            id="s-search"
            type="search"
            placeholder="e.g. Amaya, USJ/2024/CS/0417, TXN-…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>
      <p className="muted-sm" aria-live="polite">
        {q ? `${matches.length} student${matches.length === 1 ? '' : 's'} found` : `${mockStudents.length} students in this demo`}
      </p>

      {!q && (
        <ul className="student-grid">
          {mockStudents.map((s) => (
            <li key={s.regNo}>
              <button type="button" className="student-pick" onClick={() => setQuery(s.regNo)}>
                <StudentChip name={s.name} regNo={s.regNo} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {q && !matches.length && <EmptyState icon="search" title="No student matches" />}

      {matches.map((s) => {
        const reqs = requests.filter((r) => r.student.regNo === s.regNo);
        const pays = txns.filter((t) => t.student.regNo === s.regNo);
        const reg = regs.find((r) => r.student.regNo === s.regNo);
        return (
          <Card key={s.regNo} title={<StudentChip name={s.name} regNo={s.regNo} />}>
            <p className="muted-sm">{s.programme}</p>
            <div className="lookup-grid">
              <section aria-label="Registration">
                <h3 className="h-sm">Registration</h3>
                {reg ? (
                  <p>
                    <StatusBadge status={reg.status === 'Submitted' ? 'submitted' : reg.status === 'Draft' ? 'draft' : 'neutral'} label={reg.status} />{' '}
                    {reg.courses} courses · {reg.credits} credits
                    {reg.reference && <span className="muted-sm block mono">{reg.reference}</span>}
                  </p>
                ) : (
                  <p className="muted-sm">No record</p>
                )}
              </section>
              <section aria-label="Requests">
                <h3 className="h-sm">Requests ({reqs.length})</h3>
                <ul className="lookup-list">
                  {reqs.map((r) => (
                    <li key={r.reference}>
                      <a href={`#/staff/requests?ref=${r.reference}`} className="mono">
                        {r.reference}
                      </a>{' '}
                      <StatusBadge status={r.status} />
                      <span className="muted-sm block">{r.subject}</span>
                    </li>
                  ))}
                  {!reqs.length && <li className="muted-sm">None</li>}
                </ul>
              </section>
              <section aria-label="Payments">
                <h3 className="h-sm">Payments ({pays.length})</h3>
                <ul className="lookup-list">
                  {pays.map((t) => (
                    <li key={t.ref}>
                      <span className="mono">{t.ref}</span> <StatusBadge status={t.status} />
                      <span className="muted-sm block">
                        {formatMoney(t.amount)} · {formatDate(t.date)}
                      </span>
                    </li>
                  ))}
                  {!pays.length && <li className="muted-sm">None</li>}
                </ul>
              </section>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
