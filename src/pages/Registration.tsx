import { useMemo, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { TermStrip } from '../components/Term';
import {
  Alert,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  LinkButton,
  PageHeader,
  Spinner,
  Stepper,
  useToast,
} from '../components/ui';
import { courses, REGISTRATION_RULES, student, UNIVERSITY } from '../data/mockData';
import {
  completedCodes,
  courseById,
  courseLabel,
  formatSlot,
  missingPrerequisites,
  prereqName,
  totalCredits,
  validateSelection,
  type ValidationIssue,
} from '../lib/academics';
import { formatDateTime, wait } from '../lib/format';
import { useStore } from '../state/store';
import type { Course, CourseCategory, Day } from '../types';

const STEPS = ['Choose courses', 'Check selection', 'Review', 'Confirmation'];
const CATEGORIES: ('All' | CourseCategory)[] = ['All', 'Core', 'Elective', 'Mathematics', 'University-wide'];
const DAYS: Day[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

function focusTop() {
  window.scrollTo({ top: 0 });
  requestAnimationFrame(() => document.getElementById('step-heading')?.focus());
}

/* ---------- Credit meter (shared) ---------- */

function CreditMeter({ credits }: { credits: number }) {
  const { minCredits, maxCredits } = REGISTRATION_RULES;
  const over = credits > maxCredits;
  const under = credits < minCredits;
  const pct = Math.min(100, (credits / maxCredits) * 100);
  return (
    <div className="credit-meter">
      <div className="credit-meter-top">
        <span>
          <strong className={over ? 'text-danger' : ''}>{credits}</strong> of {maxCredits} credits
        </span>
        <span className={`credit-state ${over ? 'text-danger' : under ? 'text-warning' : 'text-success'}`}>
          <Icon name={over ? 'xCircle' : under ? 'alert' : 'checkCircle'} size={15} />
          {over ? `${credits - maxCredits} over limit` : under ? `${minCredits - credits} more needed (min ${minCredits})` : 'Within limits'}
        </span>
      </div>
      <div
        className="meter"
        role="meter"
        aria-label="Selected credits"
        aria-valuemin={0}
        aria-valuemax={maxCredits}
        aria-valuenow={credits}
        aria-valuetext={`${credits} of ${maxCredits} credits`}
      >
        <div className={`meter-fill${over ? ' meter-over' : under ? ' meter-under' : ''}`} style={{ width: `${pct}%` }} />
        <div className="meter-min" style={{ left: `${(minCredits / maxCredits) * 100}%` }} aria-hidden="true" />
      </div>
    </div>
  );
}

/* ---------- Step 1: course catalogue ---------- */

function CourseCard({ course, selected, onToggle }: { course: Course; selected: boolean; onToggle: () => void }) {
  const missing = missingPrerequisites(course);
  const id = `course-${course.id}`;
  return (
    <li className={`course${selected ? ' course-selected' : ''}`}>
      <div className="course-check">
        <input
          type="checkbox"
          id={id}
          checked={selected}
          onChange={onToggle}
          aria-describedby={`${id}-meta ${missing.length ? `${id}-warn` : ''}`}
        />
      </div>
      <div className="course-body">
        <div className="course-head">
          <label htmlFor={id} className="course-title">
            <span className="course-code">{course.code}</span> {course.name}
            {course.section && <span className="course-section"> · {course.section}</span>}
          </label>
          <span className="course-credits">{course.credits} credits</span>
        </div>
        <div className="course-tags">
          <Badge tone={course.category === 'Core' ? 'primary' : 'neutral'} icon={false}>
            {course.category}
          </Badge>
          {course.compulsory && (
            <Badge tone="info" icon="info">
              Compulsory
            </Badge>
          )}
          {course.seatsLeft <= 10 && (
            <Badge tone="warning" icon="alert">
              Only {course.seatsLeft} seats left
            </Badge>
          )}
        </div>
        <dl className="course-meta" id={`${id}-meta`}>
          <div>
            <dt>
              <Icon name="clock" size={15} /> Schedule
            </dt>
            <dd>{course.schedule.map((s) => `${formatSlot(s)} · ${s.venue}`).join('; ')}</dd>
          </div>
          <div>
            <dt>
              <Icon name="layers" size={15} /> Prerequisites
            </dt>
            <dd>
              {course.prerequisites.length === 0
                ? 'None'
                : course.prerequisites.map((p) => (
                    <span key={p} className={`prereq ${completedCodes.has(p) ? 'prereq-ok' : 'prereq-missing'}`}>
                      <Icon name={completedCodes.has(p) ? 'check' : 'x'} size={13} strokeWidth={3} />
                      {p}
                      <span className="sr-only"> {prereqName(p)} – {completedCodes.has(p) ? 'completed' : 'not completed'}</span>
                    </span>
                  ))}
            </dd>
          </div>
        </dl>
        {missing.length > 0 && (
          <p className="course-warn" id={`${id}-warn`}>
            <Icon name="alert" size={16} /> Not eligible – needs {missing.join(', ')}
          </p>
        )}
        <details className="course-more">
          <summary>More info</summary>
          <p className="course-desc">{course.description}</p>
          <p className="muted-sm">
            {course.lecturer} · {course.schedule.map((s) => s.type).join(', ')}
            {course.prerequisites.length > 0 && <> · Needs {course.prerequisites.map(prereqName).join(', ')}</>}
          </p>
        </details>
      </div>
    </li>
  );
}

function SelectionPanel({ ids, onRemove, onContinue }: { ids: string[]; onRemove: (id: string) => void; onContinue: () => void }) {
  const credits = totalCredits(ids);
  return (
    <aside className="selection-panel" aria-labelledby="sel-title">
      <h2 id="sel-title" className="card-title">
        Your selection
      </h2>
      <p className="muted-sm" aria-live="polite">
        {ids.length} course{ids.length === 1 ? '' : 's'} selected · {credits} credits
      </p>
      <CreditMeter credits={credits} />
      {ids.length ? (
        <ul className="sel-list">
          {ids.map((id) => {
            const c = courseById(id)!;
            return (
              <li key={id}>
                <span>
                  <span className="course-code">{c.code}</span> {c.name}
                  {c.section && <span className="muted-sm"> ({c.section})</span>}
                  <span className="muted-sm block">{c.credits} credits</span>
                </span>
                <button className="icon-btn icon-btn-sm" onClick={() => onRemove(id)} aria-label={`Remove ${courseLabel(c)}`}>
                  <Icon name="x" size={16} />
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="sel-empty">Nothing selected yet.</p>
      )}
      <Button block onClick={onContinue} disabled={!ids.length} iconRight="arrowRight">
        Check my selection
      </Button>
      <p className="muted-sm center">Saved automatically.</p>
    </aside>
  );
}

function ChooseStep({ onNext }: { onNext: () => void }) {
  const { state, toggleCourse, removeCourse } = useStore();
  const ids = state.registration.selectedIds;
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const [eligibleOnly, setEligibleOnly] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return courses.filter(
      (c) =>
        (category === 'All' || c.category === category) &&
        (!eligibleOnly || missingPrerequisites(c).length === 0) &&
        (!q || `${c.code} ${c.name} ${c.description} ${c.lecturer}`.toLowerCase().includes(q)),
    );
  }, [query, category, eligibleOnly]);

  return (
    <div className="reg-layout">
      <div className="reg-main">
        <h2 className="step-heading" id="step-heading" tabIndex={-1}>
          Step 1: Choose your courses
        </h2>
        <p className="muted">
          Pick {REGISTRATION_RULES.minCredits}–{REGISTRATION_RULES.maxCredits} credits.
        </p>
        <TermStrip keys={['credit', 'prerequisite', 'core', 'elective', 'group']} />
        <div className="toolbar" role="search">
          <div className="search">
            <Icon name="search" size={18} />
            <label htmlFor="course-search" className="sr-only">
              Search courses
            </label>
            <input
              id="course-search"
              type="search"
              placeholder="Code, name or lecturer"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <label className="check-inline">
            <input type="checkbox" checked={eligibleOnly} onChange={(e) => setEligibleOnly(e.target.checked)} />
            Only courses I can take
          </label>
        </div>
        <div className="chips" role="group" aria-label="Filter by category">
          {CATEGORIES.map((c) => (
            <button key={c} className={`chip${category === c ? ' chip-active' : ''}`} aria-pressed={category === c} onClick={() => setCategory(c)}>
              {category === c && <Icon name="check" size={14} strokeWidth={3} />}
              {c}
              <span className="chip-count">{c === 'All' ? courses.length : courses.filter((x) => x.category === c).length}</span>
            </button>
          ))}
        </div>
        <p className="muted-sm" aria-live="polite">
          {filtered.length} of {courses.length} courses
        </p>
        {filtered.length ? (
          <ul className="course-list">
            {filtered.map((c) => (
              <CourseCard key={c.id} course={c} selected={ids.includes(c.id)} onToggle={() => toggleCourse(c.id)} />
            ))}
          </ul>
        ) : (
          <EmptyState
            icon="search"
            title="No courses match your search"
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setQuery('');
                  setCategory('All');
                  setEligibleOnly(false);
                }}
              >
                Clear filters
              </Button>
            }
          >
          </EmptyState>
        )}
      </div>
      <SelectionPanel ids={ids} onRemove={removeCourse} onContinue={onNext} />
      <div className="mobile-sticky">
        <span>
          <strong>{ids.length}</strong> selected · <strong>{totalCredits(ids)}</strong> credits
        </span>
        <Button size="sm" onClick={onNext} disabled={!ids.length} iconRight="arrowRight">
          Check selection
        </Button>
      </div>
    </div>
  );
}

/* ---------- Step 2: validation ---------- */

function IssueList({ issues, onRemove }: { issues: ValidationIssue[]; onRemove: (id: string) => void }) {
  return (
    <ul className="issue-list">
      {issues.map((i) => (
        <li key={i.id} className={`issue issue-${i.severity}`}>
          <Icon name={i.severity === 'error' ? 'xCircle' : 'alert'} size={22} className="issue-icon" />
          <div className="issue-body">
            <p className="issue-kind">{i.severity === 'error' ? 'Must fix' : 'Warning'} · {kindLabel[i.kind]}</p>
            <p className="issue-title">{i.title}</p>
            <p className="issue-fix">
              {i.message} <strong>{i.fix}</strong>
            </p>
            {i.courseIds.length > 0 && (
              <div className="row-gap">
                {i.courseIds.map((id) => {
                  const c = courseById(id)!;
                  return (
                    <Button key={id} variant="secondary" size="sm" icon="trash" onClick={() => onRemove(id)}>
                      Remove {c.code}
                      {c.section ? ` (${c.section})` : ''}
                    </Button>
                  );
                })}
              </div>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

const kindLabel: Record<ValidationIssue['kind'], string> = {
  credits: 'Credit limit',
  prerequisite: 'Prerequisite',
  clash: 'Timetable clash',
  duplicate: 'Duplicate course',
  compulsory: 'Compulsory course',
};

function CheckStep({ onBack, onNext }: { onBack: () => void; onNext: () => void }) {
  const { state, removeCourse } = useStore();
  const toast = useToast();
  const ids = state.registration.selectedIds;
  const issues = validateSelection(ids);
  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');
  const remove = (id: string) => {
    const c = courseById(id)!;
    removeCourse(id);
    toast({ tone: 'info', title: `Removed ${c.code}` });
  };

  const checks: { label: string; ok: boolean }[] = [
    { label: `Credits between ${REGISTRATION_RULES.minCredits} and ${REGISTRATION_RULES.maxCredits}`, ok: !issues.some((i) => i.kind === 'credits') },
    { label: 'All prerequisites completed', ok: !issues.some((i) => i.kind === 'prerequisite') },
    { label: 'No timetable clashes', ok: !issues.some((i) => i.kind === 'clash') },
    { label: 'No course selected twice', ok: !issues.some((i) => i.kind === 'duplicate') },
  ];

  return (
    <div className="narrow">
      <h2 className="step-heading" id="step-heading" tabIndex={-1}>
        Step 2: Check your selection
      </h2>
      <p className="muted">
        {ids.length} courses · {totalCredits(ids)} credits
      </p>
      <TermStrip keys={['creditLimit', 'prerequisite', 'clash', 'group']} />

      <Card>
        <ul className="checklist" aria-label="Registration rule checks">
          {checks.map((c) => (
            <li key={c.label} className={c.ok ? 'ok' : 'fail'}>
              <Icon name={c.ok ? 'checkCircle' : 'xCircle'} size={20} />
              <span>
                {c.label}
                <span className="check-status">{c.ok ? 'Passed' : 'Failed'}</span>
              </span>
            </li>
          ))}
        </ul>
        <CreditMeter credits={totalCredits(ids)} />
      </Card>

      <div aria-live="polite">
        {ids.length === 0 ? (
          <EmptyState icon="book" title="Your selection is empty" action={<Button onClick={onBack}>Choose courses</Button>}>
          </EmptyState>
        ) : errors.length ? (
          <Alert tone="danger" title={`Fix ${errors.length} problem${errors.length > 1 ? 's' : ''} to continue`} />
        ) : (
          <Alert tone="success" title="All rules passed" />
        )}
      </div>

      {issues.length > 0 && <IssueList issues={[...errors, ...warnings]} onRemove={remove} />}

      <div className="step-actions">
        <Button variant="secondary" icon="arrowLeft" onClick={onBack}>
          Back to courses
        </Button>
        <div className="step-actions-right">
          {errors.length > 0 && (
            <p className="muted-sm" id="continue-blocked">
              Fix problems first
            </p>
          )}
          <Button onClick={onNext} disabled={errors.length > 0 || !ids.length} iconRight="arrowRight" aria-describedby={errors.length ? 'continue-blocked' : undefined}>
            Continue to review
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ---------- Timetable ---------- */

function WeeklyTimetable({ ids }: { ids: string[] }) {
  const slots = ids.flatMap((id) => {
    const c = courseById(id)!;
    return c.schedule.map((s) => ({ ...s, course: c }));
  });
  return (
    <div className="timetable" role="table" aria-label="Weekly timetable">
      <div role="rowgroup" className="tt-grid">
        {DAYS.map((d) => {
          const daySlots = slots.filter((s) => s.day === d).sort((a, b) => a.start.localeCompare(b.start));
          return (
            <div role="row" key={d} className="tt-day">
              <div role="rowheader" className="tt-day-name">
                {d}
              </div>
              <div role="cell" className="tt-slots">
                {daySlots.length ? (
                  daySlots.map((s, i) => (
                    <div key={i} className="tt-slot">
                      <span className="tt-time">
                        {s.start}–{s.end}
                      </span>
                      <span className="tt-code">{s.course.code}</span>
                      <span className="tt-meta">
                        {s.type} · {s.venue}
                      </span>
                    </div>
                  ))
                ) : (
                  <span className="tt-free">No classes</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CourseTable({ ids, onRemove }: { ids: string[]; onRemove?: (id: string) => void }) {
  return (
    <div className="table-wrap">
      <table className="table">
        <caption className="sr-only">Selected courses</caption>
        <thead>
          <tr>
            <th scope="col">Code</th>
            <th scope="col">Course</th>
            <th scope="col" className="num">
              Credits
            </th>
            <th scope="col">Timetable</th>
            {onRemove && (
              <th scope="col">
                <span className="sr-only">Actions</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {ids.map((id) => {
            const c = courseById(id)!;
            return (
              <tr key={id}>
                <td className="mono">{c.code}</td>
                <td>
                  {c.name}
                  {c.section && <span className="muted-sm"> ({c.section})</span>}
                  <span className="muted-sm block">{c.category}</span>
                </td>
                <td className="num">{c.credits}</td>
                <td>
                  {c.schedule.map((s) => (
                    <span key={s.day + s.start} className="block">
                      {formatSlot(s)} <span className="muted-sm">· {s.venue}</span>
                    </span>
                  ))}
                </td>
                {onRemove && (
                  <td className="num">
                    <Button variant="ghost" size="sm" icon="trash" onClick={() => onRemove(id)} aria-label={`Remove ${courseLabel(c)}`}>
                      Remove
                    </Button>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" colSpan={2}>
              Total ({ids.length} courses)
            </th>
            <td className="num">
              <strong>{totalCredits(ids)}</strong>
            </td>
            <td colSpan={onRemove ? 2 : 1} />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

/* ---------- Step 3: review ---------- */

function ReviewStep({ onEdit, onSubmitted }: { onEdit: () => void; onSubmitted: () => void }) {
  const { state, removeCourse, submitRegistration } = useStore();
  const toast = useToast();
  const ids = state.registration.selectedIds;
  const issues = validateSelection(ids);
  const errors = issues.filter((i) => i.severity === 'error');
  const [declared, setDeclared] = useState(false);
  const [declError, setDeclError] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [removeId, setRemoveId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const lock = useRef(false);

  const startSubmit = () => {
    if (!declared) {
      setDeclError(true);
      document.getElementById('declaration')?.focus();
      return;
    }
    setConfirmOpen(true);
  };

  const submit = async () => {
    if (lock.current) return; // guard against double submission
    lock.current = true;
    setConfirmOpen(false);
    setSubmitting(true);
    await wait(2000);
    const { reference } = submitRegistration();
    toast({ tone: 'success', title: 'Registration submitted', message: `Reference ${reference}` });
    setSubmitting(false);
    onSubmitted();
  };

  const toRemove = removeId ? courseById(removeId) : undefined;

  if (submitting) {
    return (
      <div className="narrow">
        <div className="processing" role="status" aria-live="assertive">
          <Spinner size={44} />
          <h2 className="processing-title">Submitting your registration…</h2>
          <p className="processing-warn">
            <Icon name="alert" size={18} /> Don't close this page.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="narrow">
      <h2 className="step-heading" id="step-heading" tabIndex={-1}>
        Step 3: Review your registration
      </h2>
      <p className="muted">Nothing is sent until you submit.</p>

      <Card
        title="Selected courses"
        icon="book"
        action={
          <Button variant="secondary" size="sm" icon="edit" onClick={onEdit}>
            Edit selection
          </Button>
        }
      >
        {ids.length ? (
          <CourseTable ids={ids} onRemove={(id) => setRemoveId(id)} />
        ) : (
          <EmptyState icon="book" title="No courses selected" action={<Button onClick={onEdit}>Choose courses</Button>} />
        )}
      </Card>

      <Card title="Validation results" icon="shield">
        {errors.length ? (
          <>
            <Alert tone="danger" title={`${errors.length} problem${errors.length > 1 ? 's' : ''} – go back to fix`} />
            <ul className="issue-mini">
              {errors.map((e) => (
                <li key={e.id}>
                  <Icon name="xCircle" size={16} /> {e.title}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <ul className="checklist">
            <li className="ok">
              <Icon name="checkCircle" size={20} />
              <span>
                {totalCredits(ids)} credits ({REGISTRATION_RULES.minCredits}–{REGISTRATION_RULES.maxCredits} allowed)
              </span>
            </li>
            <li className="ok">
              <Icon name="checkCircle" size={20} />
              <span>Prerequisites, clashes, duplicates OK</span>
            </li>
            {issues
              .filter((i) => i.severity === 'warning')
              .map((w) => (
                <li key={w.id} className="warn">
                  <Icon name="alert" size={20} />
                  <span>
                    {w.title}. <span className="muted-sm">{w.fix}</span>
                  </span>
                </li>
              ))}
          </ul>
        )}
      </Card>

      <Card title="Weekly timetable" icon="calendar">
        <WeeklyTimetable ids={ids} />
      </Card>

      <Card title="Declaration" icon="checkCircle">
        <div className={`declaration${declError && !declared ? ' field-error' : ''}`}>
          <input
            type="checkbox"
            id="declaration"
            checked={declared}
            onChange={(e) => {
              setDeclared(e.target.checked);
              setDeclError(false);
            }}
            aria-describedby={declError && !declared ? 'declaration-error' : undefined}
            aria-invalid={declError && !declared}
          />
          <label htmlFor="declaration">
            I confirm this is my course selection ({student.regNo}).
          </label>
        </div>
        {declError && !declared && (
          <p className="field-error-text" id="declaration-error" role="alert">
            <Icon name="alertCircle" size={16} /> Tick to confirm.
          </p>
        )}
      </Card>

      <div className="step-actions">
        <Button variant="secondary" icon="arrowLeft" onClick={onEdit}>
          Back to edit
        </Button>
        <Button size="lg" icon="check" onClick={startSubmit} disabled={errors.length > 0 || !ids.length}>
          Submit registration
        </Button>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Submit your registration?"
        message={
          <>
            <p>
              <strong>{ids.length} courses</strong> · <strong>{totalCredits(ids)} credits</strong>. You can edit until the deadline.
            </p>
          </>
        }
        confirmLabel="Submit"
        cancelLabel="Go back"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={submit}
      />
      <ConfirmDialog
        open={Boolean(toRemove)}
        title={`Remove ${toRemove?.code ?? ''}?`}
        tone="danger"
        message={
          <p>
            <strong>{toRemove && courseLabel(toRemove)}</strong> ({toRemove?.credits} credits)
          </p>
        }
        confirmLabel="Remove"
        cancelLabel="Keep"
        onCancel={() => setRemoveId(null)}
        onConfirm={() => {
          if (toRemove) {
            removeCourse(toRemove.id);
            toast({ tone: 'info', title: `Removed ${toRemove.code}`, message: `${totalCredits(ids) - toRemove.credits} credits selected.` });
          }
          setRemoveId(null);
        }}
      />
    </div>
  );
}

/* ---------- Change history (audit trail) ---------- */

function ChangeHistory() {
  const { state } = useStore();
  if (!state.registrationLog.length) return null;
  return (
    <Card title="Change history" icon="activity">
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
    </Card>
  );
}

/* ---------- Step 4: confirmation / summary ---------- */

function Summary({ justSubmitted }: { justSubmitted: boolean }) {
  const { state, reopenRegistration } = useStore();
  const toast = useToast();
  const reg = state.registration;
  const [confirmEdit, setConfirmEdit] = useState(false);
  const [showSummary, setShowSummary] = useState(!justSubmitted);
  const summaryRef = useRef<HTMLDivElement>(null);

  const openSummary = () => {
    setShowSummary(true);
    requestAnimationFrame(() => summaryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  return (
    <div className="narrow">
      <div className="success-panel" role="status">
        <span className="success-icon">
          <Icon name="check" size={34} strokeWidth={3} />
        </span>
        <h2 className="success-title" id="step-heading" tabIndex={-1}>
          {justSubmitted ? 'Registration successful' : 'You are registered for Semester 2'}
        </h2>
        <p>
          {reg.submittedIds.length} courses · {totalCredits(reg.submittedIds)} credits · {UNIVERSITY.semester}, {UNIVERSITY.academicYear}
        </p>
        <dl className="ref-grid">
          <div>
            <dt>Registration reference</dt>
            <dd className="mono">{reg.reference}</dd>
          </div>
          <div>
            <dt>Submitted on</dt>
            <dd>{reg.submittedAt && formatDateTime(reg.submittedAt)}</dd>
          </div>
          <div>
            <dt>Status</dt>
            <dd>
              <Badge tone="success">Confirmed</Badge>
            </dd>
          </div>
        </dl>

        <div className="row-gap center-row">
          {!showSummary && (
            <Button icon="list" onClick={openSummary}>
              View summary
            </Button>
          )}
          <Button variant="secondary" icon="printer" onClick={() => window.print()}>
            Print
          </Button>
          <LinkButton to="/dashboard" variant="ghost" icon="home">
            Dashboard
          </LinkButton>
        </div>
      </div>

      {showSummary && (
        <div ref={summaryRef} className="stack">
          <Card
            title="Registration summary"
            icon="list"
            action={
              <Button variant="secondary" size="sm" icon="edit" onClick={() => setConfirmEdit(true)}>
                Make changes
              </Button>
            }
          >
            <CourseTable ids={reg.submittedIds} />
          </Card>
          <Card title="Weekly timetable" icon="calendar">
            <WeeklyTimetable ids={reg.submittedIds} />
          </Card>
          <ChangeHistory />
          <Alert tone="info" title="Lectures start 18 Jan 2027">
            Changes allowed until {formatDateTime(REGISTRATION_RULES.deadline)}.
          </Alert>
        </div>
      )}

      <ConfirmDialog
        open={confirmEdit}
        title="Make changes to your registration?"
        message={
          <>
            <p>
              It returns to draft. <strong>Resubmit before {formatDateTime(REGISTRATION_RULES.deadline)}.</strong>
            </p>
          </>
        }
        confirmLabel="Make changes"
        cancelLabel="Cancel"
        onCancel={() => setConfirmEdit(false)}
        onConfirm={() => {
          setConfirmEdit(false);
          reopenRegistration();
          toast({ tone: 'warning', title: 'Registration reopened', message: 'Submit again before the deadline.' });
          focusTop();
        }}
      />
    </div>
  );
}

/* ---------- Page ---------- */

export default function Registration() {
  const { state } = useStore();
  const submitted = state.registration.status === 'submitted';
  const [step, setStep] = useState(0);
  const [justSubmitted, setJustSubmitted] = useState(false);

  const go = (n: number) => {
    setStep(n);
    focusTop();
  };

  const current = submitted ? 3 : step;

  return (
    <div className="page">
      <PageHeader
        eyebrow={`${UNIVERSITY.semester} · ${UNIVERSITY.academicYear}`}
        title="Course Registration"
        description={
          <>
            Closes <strong>{formatDateTime(REGISTRATION_RULES.deadline)}</strong>
          </>
        }
        actions={
          submitted ? (
            <Badge tone="success">Registered</Badge>
          ) : state.registration.status === 'draft' ? (
            <Badge tone="warning" icon="edit">
              Draft
            </Badge>
          ) : (
            <Badge tone="neutral" icon="clock">
              Not started
            </Badge>
          )
        }
      />
      <Stepper steps={STEPS} current={current} label="Registration progress" />
      {submitted ? (
        <Summary justSubmitted={justSubmitted} />
      ) : step === 0 ? (
        <ChooseStep onNext={() => go(1)} />
      ) : step === 1 ? (
        <CheckStep onBack={() => go(0)} onNext={() => go(2)} />
      ) : (
        <ReviewStep
          onEdit={() => go(0)}
          onSubmitted={() => {
            setJustSubmitted(true);
            setStep(0);
            focusTop();
          }}
        />
      )}
    </div>
  );
}
