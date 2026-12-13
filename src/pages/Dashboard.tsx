import { Icon } from '../components/Icon';
import { Badge, Card, LinkButton, ProgressBar, StatusBadge } from '../components/ui';
import { announcements, deadlines, REGISTRATION_RULES, student, UNIVERSITY } from '../data/mockData';
import { cumulativeGpa, PROGRAMME_CREDITS, totalCredits, totalCreditsEarned } from '../lib/academics';
import { daysUntil, dueLabel, formatDate, formatDateTime, formatMoney, formatRelative } from '../lib/format';
import { useStore } from '../state/store';

const quickActions = [
  { to: '/registration', icon: 'book', title: 'Register courses' },
  { to: '/fees', icon: 'wallet', title: 'Pay fees' },
  { to: '/results', icon: 'award', title: 'View results' },
  { to: '/requests', icon: 'file', title: 'New request' },
];

export default function Dashboard() {
  const { state } = useStore();
  const reg = state.registration;
  const submitted = reg.status === 'submitted';
  // "In progress" only once at least one course is selected.
  const inProgress = reg.status === 'draft' && reg.selectedIds.length > 0;
  const regIds = submitted ? reg.submittedIds : [];
  const regCredits = totalCredits(regIds);
  const outstanding = state.fees.filter((f) => f.status === 'outstanding');
  const pending = state.fees.filter((f) => f.status === 'pending');
  const outstandingTotal = outstanding.reduce((s, f) => s + f.amount, 0);
  const earned = totalCreditsEarned();
  const cgpa = cumulativeGpa();
  const regDays = daysUntil(REGISTRATION_RULES.deadline);
  const nextDue = [...outstanding].sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];

  return (
    <div className="page">
      <section className="welcome" aria-labelledby="page-title">
        <div>
          <p className="eyebrow eyebrow-light">
            {UNIVERSITY.academicYear} · {UNIVERSITY.semester}
          </p>
          <h1 className="welcome-title" id="page-title" tabIndex={-1}>
            Welcome back, {student.firstName}
          </h1>
          <p className="welcome-meta">
            <span>{student.programme}</span>
            <span aria-hidden="true">·</span>
            <span>{student.level}</span>
            <span aria-hidden="true">·</span>
            <span>
              Registration no. <strong>{student.regNo}</strong>
            </span>
          </p>
        </div>
        {!submitted && (
          <div className="welcome-callout">
            <Icon name="alert" size={20} />
            <div>
              <p className="welcome-callout-title">Registration closes in {regDays} days</p>
              <p className="welcome-callout-text">{formatDateTime(REGISTRATION_RULES.deadline)}</p>
            </div>
            <LinkButton to="/registration" variant="primary" size="sm" iconRight="arrowRight">
              {inProgress ? 'Continue' : 'Start'}
            </LinkButton>
          </div>
        )}
      </section>

      <ul className="stat-grid" aria-label="Summary">
        <li>
          <a href="#/registration" className="stat stat-link">
            <span className="stat-top">
              <span className="stat-icon stat-icon-primary">
                <Icon name="book" />
              </span>
              <span className="stat-go" aria-hidden="true">
                <Icon name="arrowUpRight" size={16} strokeWidth={2.4} />
              </span>
            </span>
            <span className="stat-label">Registered Courses</span>
            <span className="stat-value">{regIds.length}</span>
            <span className="stat-foot">
              {submitted ? (
                <Badge tone="success">Registered</Badge>
              ) : (
                <Badge tone="warning" icon="alert">
                  Not registered
                </Badge>
              )}
            </span>
          </a>
        </li>
        <li>
          <a href="#/registration" className="stat stat-link">
            <span className="stat-top">
              <span className="stat-icon stat-icon-info">
                <Icon name="layers" />
              </span>
              <span className="stat-go" aria-hidden="true">
                <Icon name="arrowUpRight" size={16} strokeWidth={2.4} />
              </span>
            </span>
            <span className="stat-label">Total Credits</span>
            <span className="stat-value">
              {regCredits}
              <span className="stat-unit"> / {REGISTRATION_RULES.maxCredits} max</span>
            </span>
            <span className="stat-foot muted-sm">
              {submitted ? 'This semester' : `Min ${REGISTRATION_RULES.minCredits}`}
            </span>
          </a>
        </li>
        <li>
          <a href="#/fees" className="stat stat-link">
            <span className="stat-top">
              <span className="stat-icon stat-icon-warning">
                <Icon name="wallet" />
              </span>
              <span className="stat-go" aria-hidden="true">
                <Icon name="arrowUpRight" size={16} strokeWidth={2.4} />
              </span>
            </span>
            <span className="stat-label">Outstanding Fees</span>
            <span className="stat-value stat-value-money">{formatMoney(outstandingTotal)}</span>
            <span className="stat-foot muted-sm">
              {nextDue ? `Due ${formatDate(nextDue.dueDate)}` : 'All paid'}
              {pending.length > 0 && ` · ${pending.length} pending`}
            </span>
          </a>
        </li>
        <li>
          <a href="#/results" className="stat stat-link">
            <span className="stat-top">
              <span className="stat-icon stat-icon-success">
                <Icon name="graduation" />
              </span>
              <span className="stat-go" aria-hidden="true">
                <Icon name="arrowUpRight" size={16} strokeWidth={2.4} />
              </span>
            </span>
            <span className="stat-label">Academic Progress</span>
            <span className="stat-value">
              {earned}
              <span className="stat-unit"> / {PROGRAMME_CREDITS} credits</span>
            </span>
            <ProgressBar value={earned} max={PROGRAMME_CREDITS} label="Credits earned towards degree" />
            <span className="stat-foot muted-sm">CGPA {cgpa.toFixed(2)}</span>
          </a>
        </li>
      </ul>

      <section aria-labelledby="qa-title">
        <h2 id="qa-title" className="section-title">
          Quick actions
        </h2>
        <ul className="qa-grid">
          {quickActions.map((a) => (
            <li key={a.to}>
              <a href={`#${a.to}`} className="qa-card">
                <span className="qa-icon">
                  <Icon name={a.icon} size={22} />
                </span>
                <span className="qa-text">
                  <span className="qa-title">{a.title}</span>
                </span>
                <Icon name="arrowRight" size={18} className="qa-arrow" />
              </a>
            </li>
          ))}
        </ul>
      </section>

      <div className="dash-layout">
        <div className="dash-col">
          <Card title="Registration status" icon="book">
            <div className="reg-status">
              <div className="reg-status-top">
                <StatusBadge
                  status={reg.status === 'submitted' ? 'submitted' : inProgress ? 'draft' : 'outstanding'}
                  label={reg.status === 'submitted' ? 'Confirmed' : inProgress ? 'Draft' : 'Not started'}
                />
                {submitted && reg.reference && <span className="mono">Ref {reg.reference}</span>}
              </div>
              {submitted ? (
                <p>
                  <strong>
                    {regIds.length} courses · {regCredits} credits
                  </strong>
                </p>
              ) : inProgress ? (
                <p>
                  <strong>
                    {reg.selectedIds.length} courses · {totalCredits(reg.selectedIds)} credits
                  </strong>{' '}
                  selected, not submitted.
                </p>
              ) : (
                <p>No courses chosen yet.</p>
              )}
              <ol className="mini-steps" aria-label="Registration progress">
                {['Choose', 'Check', 'Review', 'Confirm'].map((s, i) => {
                  const doneUpTo = submitted ? 4 : inProgress ? 1 : 0;
                  return (
                    <li key={s} className={i < doneUpTo ? 'done' : ''}>
                      <Icon name={i < doneUpTo ? 'checkCircle' : 'clock'} size={16} />
                      <span>
                        {s}
                        <span className="sr-only">{i < doneUpTo ? ' – done' : ' – to do'}</span>
                      </span>
                    </li>
                  );
                })}
              </ol>
              <LinkButton to="/registration" variant={submitted ? 'secondary' : 'primary'} iconRight="arrowRight">
                {submitted ? 'View registration' : inProgress ? 'Continue registration' : 'Start registration'}
              </LinkButton>
            </div>
          </Card>

          <Card title="Outstanding payments" icon="wallet" action={<span className="muted-sm">Total {formatMoney(outstandingTotal)}</span>}>
            {outstanding.length || pending.length ? (
              <>
                <ul className="fee-mini">
                  {[...outstanding, ...pending].map((f) => (
                    <li key={f.id}>
                      <span className="fee-mini-desc">
                        <span>{f.description}</span>
                        <span className="muted-sm">
                          Due {formatDate(f.dueDate)} · {dueLabel(f.dueDate)}
                        </span>
                      </span>
                      <span className="fee-mini-amt">{formatMoney(f.amount)}</span>
                      <StatusBadge status={f.status} label={f.status === 'pending' ? 'Pending' : 'Due'} />
                    </li>
                  ))}
                </ul>
                <div className="card-foot">
                  <LinkButton to="/fees" variant="primary" icon="wallet">
                    Pay fees
                  </LinkButton>
                </div>
              </>
            ) : (
              <p className="all-clear">
                <Icon name="checkCircle" /> All fees paid.
              </p>
            )}
          </Card>
        </div>
        <div className="dash-col">
          <Card title="Upcoming deadlines" icon="calendar">
            <ul className="deadline-list">
              {deadlines.map((d) => {
                const days = daysUntil(d.date);
                const soon = days <= 21;
                return (
                  <li key={d.id}>
                    <a href={`#${d.route}`} className="deadline">
                      <span className="deadline-date" aria-hidden="true">
                        <span className="deadline-mon">{new Date(`${d.date}T00:00:00`).toLocaleString('en-GB', { month: 'short' })}</span>
                        <span className="deadline-day">{new Date(`${d.date}T00:00:00`).getDate()}</span>
                      </span>
                      <span className="deadline-text">
                        <span className="deadline-title">{d.title}</span>
                        <span className={`deadline-due${soon ? ' due-soon' : ''}`}>
                          {soon && <Icon name="clock" size={14} />} {formatDate(d.date)} · {dueLabel(d.date)}
                        </span>
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card title="Recent activity" icon="activity">
            <ul className="activity-list">
              {state.activities.slice(0, 5).map((a) => (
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

      <Card title="Announcements" icon="megaphone">
        <ul className="announce-grid">
          {announcements.map((a) => (
            <li key={a.id} className="announce">
              <div className="announce-top">
                <Badge tone="primary" icon={false}>
                  {a.tag}
                </Badge>
                <span className="muted-sm">{formatDate(a.date)}</span>
              </div>
              <h3 className="announce-title">{a.title}</h3>
              <p className="announce-body">{a.body}</p>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
