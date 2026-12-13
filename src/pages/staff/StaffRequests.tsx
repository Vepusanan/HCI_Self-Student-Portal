import { useEffect, useState, type FormEvent } from 'react';
import { Icon } from '../../components/Icon';
import { Alert, Button, Card, ConfirmDialog, describedBy, EmptyState, Field, PageHeader, StatusBadge, useToast } from '../../components/ui';
import { requestCategories } from '../../data/mockData';
import { approvalTemplate, rejectionTemplates } from '../../data/staffData';
import { formatDate, formatDateTime } from '../../lib/format';
import { navigate } from '../../lib/router';
import { useStore } from '../../state/store';
import type { RequestStatus } from '../../types';
import { dueDate, DueBadge, isOpen, StudentChip, useAllRequests, type QueueItem } from './common';

const FILTERS: ('Open' | RequestStatus | 'All')[] = ['Open', 'Submitted', 'Under Review', 'Approved', 'Rejected', 'All'];
const MIN_REASON = 20;

/* ---------- Decision form ---------- */

function DecisionForm({ req, kind, onCancel }: { req: QueueItem; kind: 'approve' | 'reject'; onCancel: () => void }) {
  const { staffSetRequestStatus } = useStore();
  const toast = useToast();
  const [template, setTemplate] = useState(kind === 'approve' ? 'approve' : '');
  const [summary, setSummary] = useState(kind === 'approve' ? approvalTemplate.summary : '');
  const [next, setNext] = useState(kind === 'approve' ? approvalTemplate.nextSteps[0] : '');
  const [errors, setErrors] = useState<{ template?: string; summary?: string; next?: string }>({});
  const [confirm, setConfirm] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const reject = kind === 'reject';

  // After a failed submit, move focus to the first field that needs fixing (WCAG 3.3.1).
  useEffect(() => {
    if (attempt) document.querySelector<HTMLElement>('.decision [aria-invalid="true"]')?.focus();
  }, [attempt]);

  const pick = (id: string) => {
    setTemplate(id);
    const t = rejectionTemplates.find((x) => x.id === id);
    if (t) {
      setSummary(t.summary);
      setNext(t.nextSteps[0]);
    }
    setErrors({});
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const er: typeof errors = {};
    if (reject && !template) er.template = 'Choose a reason.';
    if (summary.trim().length < MIN_REASON) er.summary = `Explain in plain words – at least ${MIN_REASON} characters.`;
    if (reject && !next.trim()) er.next = 'Tell the student what they can do next.';
    setErrors(er);
    if (Object.keys(er).length) {
      setAttempt((n) => n + 1);
      return;
    }
    setConfirm(true);
  };

  return (
    <form className={`decision decision-${kind}`} onSubmit={submit} noValidate aria-labelledby="decision-title">
      <h3 className="h-sm" id="decision-title">
        {reject ? 'Decline request' : 'Approve request'}
      </h3>
      {reject && (
        <Field label="Reason" htmlFor="dec-template" required error={errors.template}>
          <select
            id="dec-template"
            value={template}
            onChange={(e) => pick(e.target.value)}
            aria-invalid={errors.template ? true : undefined}
            aria-describedby={describedBy('dec-template', false, errors.template)}
          >
            <option value="">Choose a reason</option>
            {rejectionTemplates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </Field>
      )}
      <Field
        label="Message to the student"
        htmlFor="dec-summary"
        required
        error={errors.summary}
        hint="Plain language. No codes like “Error 104”."
      >
        <textarea
          id="dec-summary"
          rows={3}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          aria-invalid={errors.summary ? true : undefined}
          aria-describedby={describedBy('dec-summary', true, errors.summary)}
        />
      </Field>
      <Field label="What the student can do next" htmlFor="dec-next" required={reject} optional={!reject} error={errors.next}>
        <input
          id="dec-next"
          type="text"
          value={next}
          onChange={(e) => setNext(e.target.value)}
          aria-invalid={errors.next ? true : undefined}
          aria-describedby={describedBy('dec-next', false, errors.next)}
        />
      </Field>

      <div className="preview" aria-label="Preview of what the student will see" role="group">
        <p className="preview-label">
          <Icon name="eye" size={15} /> Student will see
        </p>
        <p className="preview-title">{reject ? 'Not approved' : summary || 'Approved'}</p>
        {reject && <p>{summary || '…'}</p>}
        {next && <p className="muted-sm">Next: {next}</p>}
      </div>

      <div className="row-gap">
        <Button type="submit" variant={reject ? 'danger' : 'primary'} icon={reject ? 'x' : 'check'}>
          {reject ? 'Decline' : 'Approve'}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>

      <ConfirmDialog
        open={confirm}
        tone={reject ? 'danger' : undefined}
        title={`${reject ? 'Decline' : 'Approve'} ${req.reference}?`}
        message={
          <p>
            {req.student.name} will be notified. {reject ? 'They can submit a new request.' : ''}
          </p>
        }
        confirmLabel={reject ? 'Decline' : 'Approve'}
        cancelLabel="Back"
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false);
          staffSetRequestStatus(req.reference, reject ? 'Rejected' : 'Approved', {
            summary: summary.trim(),
            nextSteps: next.trim() ? [next.trim()] : [],
          });
          toast({ tone: reject ? 'info' : 'success', title: `${req.reference} ${reject ? 'declined' : 'approved'}`, message: `${req.student.name} notified.` });
          onCancel();
        }}
      />
    </form>
  );
}

/* ---------- Detail panel ---------- */

function RequestDetail({ req }: { req: QueueItem }) {
  const { staffSetRequestStatus } = useStore();
  const toast = useToast();
  const [decision, setDecision] = useState<'approve' | 'reject' | null>(null);
  const cat = requestCategories.find((c) => c.value === req.category);

  return (
    <article className="req-detail" aria-labelledby="req-detail-title">
      <div className="req-detail-head">
        <div>
          <p className="mono muted-sm">{req.reference}</p>
          <h2 className="req-detail-title" id="req-detail-title" tabIndex={-1}>
            {req.subject}
          </h2>
          <p className="muted-sm">
            {req.category} · Submitted {formatDateTime(req.submittedAt)}
          </p>
        </div>
        <div className="row-gap">
          <StatusBadge status={req.status} />
          <DueBadge r={req} />
        </div>
      </div>

      <div className="req-detail-student">
        <StudentChip name={req.student.name} regNo={req.student.regNo} />
        <span className="muted-sm">{req.student.programme}</span>
        <a className="link-btn" href={`#/staff/students?q=${encodeURIComponent(req.student.regNo)}`}>
          Student record
        </a>
      </div>

      <p className="req-desc">{req.description}</p>
      <dl className="detail-list detail-list-sm">
        <div>
          <dt>Attachments</dt>
          <dd>{req.attachments.length ? req.attachments.join(', ') : 'None'}</dd>
        </div>
        <div>
          <dt>Target</dt>
          <dd>
            {isOpen(req) ? formatDate(dueDate(req)) : '—'} <span className="muted-sm">({cat?.response})</span>
          </dd>
        </div>
      </dl>

      <h3 className="h-sm">History</h3>
      <ol className="audit-list">
        {req.history.map((h, i) => (
          <li key={i}>
            <span className="audit-when">{formatDateTime(h.date)}</span>
            <span>
              <strong>{h.status}</strong>
              <span className="muted-sm block">{h.note}</span>
            </span>
          </li>
        ))}
      </ol>

      {!isOpen(req) && req.outcome && (
        <Alert tone={req.status === 'Approved' ? 'success' : 'danger'} title={req.status === 'Approved' ? 'Approved' : 'Declined'}>
          <p>{req.outcome.summary}</p>
          {req.outcome.nextSteps.map((s) => (
            <p key={s} className="muted-sm">
              Next: {s}
            </p>
          ))}
        </Alert>
      )}

      {isOpen(req) &&
        (decision ? (
          <DecisionForm key={decision} req={req} kind={decision} onCancel={() => setDecision(null)} />
        ) : (
          <div className="row-gap decision-actions">
            {req.status === 'Submitted' && (
              <Button
                variant="secondary"
                icon="clock"
                onClick={() => {
                  staffSetRequestStatus(req.reference, 'Under Review');
                  toast({ tone: 'info', title: `${req.reference} under review`, message: `${req.student.name} notified.` });
                }}
              >
                Start review
              </Button>
            )}
            <Button icon="check" onClick={() => setDecision('approve')}>
              Approve
            </Button>
            <Button variant="danger" icon="x" onClick={() => setDecision('reject')}>
              Decline
            </Button>
          </div>
        ))}
    </article>
  );
}

/* ---------- Page ---------- */

export default function StaffRequests({ selectedRef, initialStatus }: { selectedRef?: string; initialStatus?: string }) {
  const all = useAllRequests();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>((FILTERS as string[]).includes(initialStatus ?? '') ? (initialStatus as RequestStatus) : 'Open');
  const [category, setCategory] = useState('');
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();

  const list = all
    .filter((r) => (filter === 'All' ? true : filter === 'Open' ? isOpen(r) : r.status === filter))
    .filter((r) => !category || r.category === category)
    .filter((r) => !q || `${r.reference} ${r.subject} ${r.student.name} ${r.student.regNo}`.toLowerCase().includes(q))
    .sort((a, b) => (isOpen(a) && isOpen(b) ? dueDate(a).localeCompare(dueDate(b)) : b.submittedAt.localeCompare(a.submittedAt)));
  const selected = all.find((r) => r.reference === selectedRef);

  useEffect(() => {
    if (selectedRef) requestAnimationFrame(() => document.getElementById('req-detail-title')?.focus({ preventScroll: false }));
  }, [selectedRef]);

  const count = (f: (typeof FILTERS)[number]) => all.filter((r) => (f === 'All' ? true : f === 'Open' ? isOpen(r) : r.status === f)).length;

  return (
    <div className="page">
      <PageHeader title="Request queue" description="Oldest deadline first" />
      <div className="toolbar" role="search">
        <div className="search">
          <Icon name="search" size={18} />
          <label htmlFor="q-search" className="sr-only">
            Search requests
          </label>
          <input id="q-search" type="search" placeholder="Reference, subject, student" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <label className="sr-only" htmlFor="q-cat">
          Category
        </label>
        <select id="q-cat" className="select-inline" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {requestCategories.map((c) => (
            <option key={c.value}>{c.value}</option>
          ))}
        </select>
      </div>
      <div className="chips" role="group" aria-label="Filter by status">
        {FILTERS.map((f) => (
          <button key={f} className={`chip${filter === f ? ' chip-active' : ''}`} aria-pressed={filter === f} onClick={() => setFilter(f)}>
            {filter === f && <Icon name="check" size={14} strokeWidth={3} />}
            {f}
            <span className="chip-count">{count(f)}</span>
          </button>
        ))}
      </div>

      <div className="queue-layout">
        <Card className="queue-list-card">
          <p className="muted-sm" aria-live="polite">
            {list.length} request{list.length === 1 ? '' : 's'}
          </p>
          {list.length ? (
            <ul className="queue-list">
              {list.map((r) => {
                const active = r.reference === selectedRef;
                return (
                  <li key={r.reference}>
                    <a
                      href={`#/staff/requests?ref=${r.reference}`}
                      className={`queue-item${active ? ' queue-item-active' : ''}`}
                      aria-current={active ? 'true' : undefined}
                    >
                      <span className="queue-item-top">
                        <span className="mono muted-sm">{r.reference}</span>
                        <StatusBadge status={r.status} />
                      </span>
                      <span className="queue-item-subject">{r.subject}</span>
                      <span className="queue-item-bottom">
                        <span className="muted-sm">
                          {r.student.name} · {r.category}
                        </span>
                        <DueBadge r={r} />
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState icon="file" title="No requests match" />
          )}
        </Card>

        <Card className="queue-detail-card">
          {selected ? (
            <RequestDetail key={selected.reference} req={selected} />
          ) : (
            <EmptyState
              icon="file"
              title="Select a request"
              action={
                list[0] ? (
                  <Button variant="secondary" onClick={() => navigate(`/staff/requests?ref=${list[0].reference}`)}>
                    Open the most urgent
                  </Button>
                ) : undefined
              }
            />
          )}
        </Card>
      </div>
    </div>
  );
}
