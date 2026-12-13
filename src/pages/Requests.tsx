import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Icon } from '../components/Icon';
import { TermStrip } from '../components/Term';
import {
  Alert,
  Button,
  Card,
  ConfirmDialog,
  describedBy,
  EmptyState,
  Field,
  PageHeader,
  StatusBadge,
  useToast,
} from '../components/ui';
import { requestCategories } from '../data/mockData';
import { formatDate, formatDateTime, wait } from '../lib/format';
import { useStore } from '../state/store';
import type { AdminRequest, RequestCategory, RequestStatus } from '../types';

const MAX_FILES = 3;
const MAX_SIZE = 5 * 1024 * 1024;
const ACCEPT = ['application/pdf', 'image/jpeg', 'image/png'];
const SUBJECT_MAX = 100;
const DESC_MIN = 20;
const DESC_MAX = 1000;

interface FormErrors {
  category?: string;
  subject?: string;
  description?: string;
  files?: string;
}

interface Attachment {
  name: string;
  size: number;
}

const fmtSize = (b: number) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

/* ---------- New request form ---------- */

function NewRequest({ onTrack }: { onTrack: (ref: string) => void }) {
  const { submitRequest } = useStore();
  const toast = useToast();
  const [category, setCategory] = useState<RequestCategory | ''>('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [files, setFiles] = useState<Attachment[]>([]);
  const [errors, setErrors] = useState<FormErrors>({});
  const [showSummary, setShowSummary] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<AdminRequest | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const lock = useRef(false);

  const dirty = Boolean(category || subject || description || files.length);
  const cat = requestCategories.find((c) => c.value === category);

  const validate = (): FormErrors => {
    const e: FormErrors = {};
    if (!category) e.category = 'Choose a request type.';
    if (!subject.trim()) e.subject = 'Enter a subject.';
    else if (subject.length > SUBJECT_MAX) e.subject = `Max ${SUBJECT_MAX} characters.`;
    if (!description.trim()) e.description = 'Enter a description.';
    else if (description.trim().length < DESC_MIN)
      e.description = `At least ${DESC_MIN} characters (now ${description.trim().length}).`;
    return e;
  };

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const next = [...files];
    let err = '';
    for (const f of Array.from(list)) {
      if (next.length >= MAX_FILES) {
        err = `Max ${MAX_FILES} files.`;
        break;
      }
      if (!ACCEPT.includes(f.type)) {
        err = `“${f.name}”: use PDF, JPG or PNG.`;
        continue;
      }
      if (f.size > MAX_SIZE) {
        err = `“${f.name}” is over 5 MB.`;
        continue;
      }
      if (next.some((x) => x.name === f.name)) continue;
      next.push({ name: f.name, size: f.size });
    }
    setFiles(next);
    setErrors((e) => ({ ...e, files: err || undefined }));
    if (fileInput.current) fileInput.current.value = '';
  };

  const onSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (lock.current) return;
    const e = validate();
    setErrors((prev) => ({ ...e, files: prev.files }));
    if (Object.keys(e).length) {
      setShowSummary(true);
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    lock.current = true;
    setShowSummary(false);
    setSubmitting(true);
    await wait(1600);
    const req = submitRequest({
      category: category as RequestCategory,
      subject: subject.trim(),
      description: description.trim(),
      attachments: files.map((f) => f.name),
    });
    setSubmitting(false);
    setSubmitted(req);
    lock.current = false;
    toast({ tone: 'success', title: 'Request submitted', message: `Reference ${req.reference}` });
    requestAnimationFrame(() => document.getElementById('req-success')?.focus());
  };

  const reset = () => {
    setCategory('');
    setSubject('');
    setDescription('');
    setFiles([]);
    setErrors({});
    setShowSummary(false);
    setSubmitted(null);
  };

  if (submitted) {
    return (
      <div className="success-panel" role="status">
        <span className="success-icon">
          <Icon name="check" size={34} strokeWidth={3} />
        </span>
        <h2 className="success-title" id="req-success" tabIndex={-1}>
          Request submitted
        </h2>
        <p>You'll be notified of updates.</p>
        <dl className="ref-grid">
          <div>
            <dt>Reference</dt>
            <dd className="mono">{submitted.reference}</dd>
          </div>
          <div>
            <dt>Type</dt>
            <dd>{submitted.category}</dd>
          </div>
          <div>
            <dt>Submitted</dt>
            <dd>{formatDateTime(submitted.submittedAt)}</dd>
          </div>
          <div>
            <dt>Expected response</dt>
            <dd>{submitted.expectedResponse}</dd>
          </div>
        </dl>
        <div className="row-gap center-row">
          <Button icon="eye" onClick={() => onTrack(submitted.reference)}>
            Track request
          </Button>
          <Button variant="secondary" icon="plus" onClick={reset}>
            New request
          </Button>
        </div>
      </div>
    );
  }

  // Attachment notices don't block submission, so they are shown inline only.
  const errorList = (Object.entries(errors) as [keyof FormErrors, string | undefined][]).filter(([k, v]) => v && k !== 'files');
  const fieldId: Record<keyof FormErrors, string> = {
    category: 'cat-first',
    subject: 'req-subject',
    description: 'req-desc',
    files: 'req-files',
  };

  return (
    <form onSubmit={onSubmit} noValidate className="narrow">
      {showSummary && errorList.length > 0 && (
        <div className="error-summary" tabIndex={-1} ref={summaryRef} role="alert" aria-labelledby="err-sum-title">
          <h2 id="err-sum-title">
            <Icon name="alertCircle" size={20} /> Fix {errorList.length} problem{errorList.length > 1 ? 's' : ''}
          </h2>
          <ul>
            {errorList.map(([k, v]) => (
              <li key={k}>
                <a
                  href={`#${fieldId[k]}`}
                  onClick={(e) => {
                    e.preventDefault();
                    document.getElementById(fieldId[k])?.focus();
                  }}
                >
                  {v}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      <TermStrip keys={['reference', 'rescrutiny']} />
      <Card title="1. Type">
        <fieldset className={`fieldset${errors.category ? ' field-error' : ''}`} aria-describedby={errors.category ? 'cat-error' : undefined}>
          <legend className="field-label">
            Request type <span className="req">(required)</span>
          </legend>
          <div className="radio-cards radio-cards-2">
            {requestCategories.map((c, i) => (
              <label key={c.value} className={`radio-card${category === c.value ? ' radio-card-on' : ''}`}>
                <input
                  type="radio"
                  name="category"
                  id={i === 0 ? 'cat-first' : undefined}
                  value={c.value}
                  checked={category === c.value}
                  onChange={() => {
                    setCategory(c.value as RequestCategory);
                    setErrors((e) => ({ ...e, category: undefined }));
                  }}
                />
                <span className="radio-card-body">
                  <span className="radio-card-title">{c.label}</span>
                  <span className="muted-sm">{c.hint}</span>
                </span>
              </label>
            ))}
          </div>
          {errors.category && (
            <p className="field-error-text" id="cat-error">
              <Icon name="alertCircle" size={16} /> {errors.category}
            </p>
          )}
        </fieldset>
        {cat && (
          <p className="muted-sm info-line">
            <Icon name="clock" size={15} /> Response: {cat.response}
          </p>
        )}
      </Card>

      <Card title="2. Details">
        <Field label="Subject" htmlFor="req-subject" required error={errors.subject} hint="e.g. “Transcript for job application”">
          <input
            id="req-subject"
            type="text"
            value={subject}
            maxLength={SUBJECT_MAX + 20}
            aria-invalid={errors.subject ? true : undefined}
            aria-describedby={describedBy('req-subject', true, errors.subject)}
            onChange={(e) => {
              setSubject(e.target.value);
              if (errors.subject) setErrors((x) => ({ ...x, subject: undefined }));
            }}
          />
          <p className={`counter${subject.length > SUBJECT_MAX ? ' text-danger' : ''}`} aria-live="polite">
            {subject.length} / {SUBJECT_MAX}
          </p>
        </Field>
        <Field
          label="Description"
          htmlFor="req-desc"
          required
          error={errors.description}
          hint="Include dates and course codes."
        >
          <textarea
            id="req-desc"
            rows={6}
            value={description}
            maxLength={DESC_MAX}
            aria-invalid={errors.description ? true : undefined}
            aria-describedby={describedBy('req-desc', true, errors.description)}
            onChange={(e) => {
              setDescription(e.target.value);
              if (errors.description) setErrors((x) => ({ ...x, description: undefined }));
            }}
          />
          <p className="counter">
            {description.length} / {DESC_MAX}{description.trim().length < DESC_MIN && ` · min ${DESC_MIN}`}
          </p>
        </Field>
      </Card>

      <Card title="3. Attachments (optional)">
        <div
          className={`dropzone${dragOver ? ' dropzone-over' : ''}${errors.files ? ' field-error' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            addFiles(e.dataTransfer.files);
          }}
        >
          <Icon name="upload" size={28} />
          <p>
            <strong>Drag files here</strong> or{' '}
            <button type="button" className="link-btn" id="req-files" onClick={() => fileInput.current?.click()}>
              browse
            </button>
          </p>
          <p className="muted-sm" id="files-hint">
            PDF, JPG, PNG · 5 MB · max {MAX_FILES} · demo: not uploaded
          </p>
          <input
            ref={fileInput}
            type="file"
            multiple
            accept=".pdf,.jpg,.jpeg,.png"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => addFiles(e.target.files)}
          />
        </div>
        {errors.files && (
          <p className="field-error-text" role="alert">
            <Icon name="alertCircle" size={16} /> {errors.files}
          </p>
        )}
        {files.length > 0 && (
          <ul className="file-list" aria-label="Attached files">
            {files.map((f) => (
              <li key={f.name}>
                <Icon name="paperclip" size={16} />
                <span className="file-name">{f.name}</span>
                <span className="muted-sm">{fmtSize(f.size)}</span>
                <ReadyBadge />
                <button
                  type="button"
                  className="icon-btn icon-btn-sm"
                  aria-label={`Remove ${f.name}`}
                  onClick={() => setFiles(files.filter((x) => x.name !== f.name))}
                >
                  <Icon name="trash" size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="step-actions">
        <Button type="button" variant="ghost" onClick={() => (dirty ? setConfirmClear(true) : reset())} disabled={!dirty || submitting}>
          Clear form
        </Button>
        <Button type="submit" size="lg" icon="upload" loading={submitting}>
          {submitting ? 'Submitting…' : 'Submit request'}
        </Button>
      </div>
      {submitting && (
        <p className="sr-only" role="status">
          Submitting your request, please wait.
        </p>
      )}

      <ConfirmDialog
        open={confirmClear}
        title="Clear this form?"
        tone="danger"
        message={<p>All entries and files will be removed.</p>}
        confirmLabel="Clear"
        cancelLabel="Keep editing"
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          setConfirmClear(false);
          reset();
        }}
      />
    </form>
  );
}

function ReadyBadge() {
  return (
    <span className="badge badge-success">
      <Icon name="check" size={12} strokeWidth={3} /> Ready
    </span>
  );
}

/* ---------- Tracking ---------- */

const STATUS_FLOW: RequestStatus[] = ['Submitted', 'Under Review'];

function Timeline({ req }: { req: AdminRequest }) {
  const final = req.status === 'Approved' || req.status === 'Rejected' ? req.status : 'Decision';
  const stages = [...STATUS_FLOW, final];
  const reached = (s: string) => req.history.find((h) => h.status === s);
  return (
    <ol className="timeline" aria-label="Request progress">
      {stages.map((s) => {
        const h = reached(s);
        const state = h ? (s === 'Rejected' ? 'rejected' : 'done') : 'todo';
        return (
          <li key={s} className={`tl-item tl-${state}`}>
            <span className="tl-dot" aria-hidden="true">
              <Icon name={state === 'done' ? 'check' : state === 'rejected' ? 'x' : 'clock'} size={14} strokeWidth={3} />
            </span>
            <div>
              <p className="tl-title">
                {s === 'Decision' ? 'Decision' : s}
                <span className="sr-only">{h ? ' – reached' : ' – not yet reached'}</span>
              </p>
              {h ? (
                <>
                  <p className="muted-sm">{formatDateTime(h.date)}</p>
                  <p className="tl-note">{h.note}</p>
                </>
              ) : (
                <p className="muted-sm">Waiting</p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function RequestItem({ req, open, onToggle, onNew }: { req: AdminRequest; open: boolean; onToggle: () => void; onNew: () => void }) {
  const { advanceRequest } = useStore();
  const toast = useToast();
  const panelId = `req-panel-${req.reference}`;
  const canAdvance = req.status === 'Submitted' || req.status === 'Under Review';
  return (
    <li className={`req-item${open ? ' req-open' : ''}`} id={`req-${req.reference}`}>
      <button className="req-head" aria-expanded={open} aria-controls={panelId} onClick={onToggle}>
        <span className="req-head-main">
          <span className="mono req-ref">{req.reference}</span>
          <span className="req-subject">{req.subject}</span>
          <span className="muted-sm">
            {req.category} · Submitted {formatDate(req.submittedAt)}
          </span>
        </span>
        <span className="req-head-side">
          <StatusBadge status={req.status} />
          <span className="muted-sm req-expected">{req.expectedResponse}</span>
        </span>
        <Icon name="chevronDown" size={20} className="req-chev" />
      </button>
      {open && (
        <div className="req-panel" id={panelId}>
          {req.status === 'Rejected' && req.outcome && (
            <Alert tone="danger" title="Not approved" icon="info">
              <p>{req.outcome.summary}</p>
              <p className="alert-sub">Next:</p>
              <ul className="steps-list">
                {req.outcome.nextSteps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </Alert>
          )}
          {req.status === 'Approved' && req.outcome && (
            <Alert tone="success" title={req.outcome.summary}>
              <ul className="steps-list">
                {req.outcome.nextSteps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </Alert>
          )}
          <div className="req-grid">
            <div>
              <h3 className="h-sm">Progress</h3>
              <Timeline req={req} />
            </div>
            <div>
              <h3 className="h-sm">Details</h3>
              <p className="req-desc">{req.description}</p>
              <dl className="detail-list detail-list-sm">
                <div>
                  <dt>Response</dt>
                  <dd>{req.expectedResponse}</dd>
                </div>
                <div>
                  <dt>Attachments</dt>
                  <dd>{req.attachments.length ? req.attachments.join(', ') : 'None'}</dd>
                </div>
              </dl>
              {req.status === 'Rejected' && (
                <Button variant="secondary" size="sm" icon="plus" onClick={onNew}>
                  New request
                </Button>
              )}
              {canAdvance && (
                <div className="demo-inline">
                  <span className="muted-sm">
                    <Icon name="settings" size={14} /> Demo:
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      advanceRequest(req.reference);
                      toast({
                        tone: 'info',
                        title: `${req.reference} updated`,
                        message: `Now ${req.status === 'Submitted' ? 'Under Review' : 'Approved'}.`,
                      });
                    }}
                  >
                    Next status
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </li>
  );
}

const FILTERS: ('All' | RequestStatus)[] = ['All', 'Submitted', 'Under Review', 'Approved', 'Rejected'];

function Tracking({ focusRef, onNew }: { focusRef?: string; onNew: () => void }) {
  const { state } = useStore();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');
  const [query, setQuery] = useState('');
  const [openRef, setOpenRef] = useState<string | undefined>(focusRef);

  useEffect(() => {
    if (!focusRef) return;
    requestAnimationFrame(() => document.getElementById(`req-${focusRef}`)?.scrollIntoView({ block: 'center' }));
  }, [focusRef]);

  const q = query.trim().toLowerCase();
  const list = state.requests.filter(
    (r) => (filter === 'All' || r.status === filter) && (!q || `${r.reference} ${r.subject} ${r.category}`.toLowerCase().includes(q)),
  );

  return (
    <div>
      <div className="toolbar" role="search">
        <div className="search">
          <Icon name="search" size={18} />
          <label htmlFor="req-search" className="sr-only">
            Search requests
          </label>
          <input id="req-search" type="search" placeholder="Reference or subject" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>
      <div className="chips" role="group" aria-label="Filter by status">
        {FILTERS.map((f) => (
          <button key={f} className={`chip${filter === f ? ' chip-active' : ''}`} aria-pressed={filter === f} onClick={() => setFilter(f)}>
            {filter === f && <Icon name="check" size={14} strokeWidth={3} />}
            {f}
            <span className="chip-count">{f === 'All' ? state.requests.length : state.requests.filter((r) => r.status === f).length}</span>
          </button>
        ))}
      </div>
      <p className="muted-sm" aria-live="polite">
        {list.length} of {state.requests.length} requests
      </p>
      {list.length ? (
        <ul className="req-list">
          {list.map((r) => (
            <RequestItem key={r.reference} req={r} open={openRef === r.reference} onToggle={() => setOpenRef(openRef === r.reference ? undefined : r.reference)} onNew={onNew} />
          ))}
        </ul>
      ) : (
        <EmptyState
          icon="file"
          title={state.requests.length ? 'No requests match' : 'You have no requests yet'}
          action={
            state.requests.length ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setFilter('All');
                  setQuery('');
                }}
              >
                Show all
              </Button>
            ) : (
              <Button onClick={onNew}>Submit a request</Button>
            )
          }
        >
          {state.requests.length ? '' : 'Nothing yet.'}
        </EmptyState>
      )}
    </div>
  );
}

/* ---------- Page ---------- */

export default function Requests({ initialRef }: { initialRef?: string }) {
  const { state } = useStore();
  // The page is re-mounted (keyed by ref in App) when a notification links to a request.
  const [tab, setTab] = useState<'new' | 'track'>(initialRef ? 'track' : 'new');
  const [focusRef, setFocusRef] = useState<string | undefined>(initialRef);
  const active = state.requests.filter((r) => r.status === 'Submitted' || r.status === 'Under Review').length;

  // The top-bar "New Request" button asks this page to show the form.
  useEffect(() => {
    const show = () => setTab('new');
    window.addEventListener('portal:new-request', show);
    return () => window.removeEventListener('portal:new-request', show);
  }, []);

  const tabs: { id: 'new' | 'track'; label: string }[] = [
    { id: 'new', label: 'New request' },
    { id: 'track', label: `Track (${state.requests.length})` },
  ];

  const onKeyTabs = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const next = tab === 'new' ? 'track' : 'new';
      setTab(next);
      document.getElementById(`tab-${next}`)?.focus();
    }
  };

  return (
    <div className="page">
      <PageHeader
        title="Administrative Requests"
        description={`${active} in progress`}
      />
      <div className="tabs" role="tablist" aria-label="Requests" onKeyDown={onKeyTabs}>
        {tabs.map((t) => (
          <button
            key={t.id}
            id={`tab-${t.id}`}
            role="tab"
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            className={`tab${tab === t.id ? ' tab-active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            <Icon name={t.id === 'new' ? 'plus' : 'list'} size={18} />
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="tab-panel">
        {tab === 'new' ? (
          <NewRequest
            onTrack={(ref) => {
              setFocusRef(ref);
              setTab('track');
            }}
          />
        ) : (
          <Tracking key={focusRef ?? 'all'} focusRef={focusRef} onNew={() => setTab('new')} />
        )}
      </div>
    </div>
  );
}
