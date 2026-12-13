import { useState } from 'react';
import { Icon } from '../components/Icon';
import { TermStrip } from '../components/Term';
import { Badge, Button, Card, EmptyState, Field, PageHeader, SegmentGauge } from '../components/ui';
import { gradePoints, results } from '../data/mockData';
import { classification, cumulativeGpa, gpa, PROGRAMME_CREDITS, totalCreditsEarned } from '../lib/academics';
import { formatDate } from '../lib/format';

const years = [...new Set(results.map((r) => r.academicYear))];
const latest = results[results.length - 1];

function gradeTone(g: string) {
  const p = gradePoints[g] ?? 0;
  if (p >= 3.7) return 'success';
  if (p >= 3.0) return 'info';
  if (p >= 2.0) return 'warning';
  return 'danger';
}

export default function Results() {
  const [year, setYear] = useState(latest.academicYear);
  const [semester, setSemester] = useState<string>(latest.semester);

  const sem = results.find((r) => r.academicYear === year && r.semester === semester);
  const overall = cumulativeGpa();
  const semGpa = sem ? gpa(sem.courses) : 0;
  const cumToHere = sem ? cumulativeGpa(sem) : 0;
  const prev = sem ? results[results.indexOf(sem) - 1] : undefined;
  const prevGpa = prev ? gpa(prev.courses) : undefined;
  const diff = prevGpa !== undefined ? Math.round((semGpa - prevGpa) * 100) / 100 : undefined;

  const groups = ['A', 'B', 'C', 'D', 'F'].map((letter) => ({
    letter,
    count: sem ? sem.courses.filter((c) => c.grade.startsWith(letter)).length : 0,
  }));
  const maxCount = Math.max(1, ...groups.map((g) => g.count));

  return (
    <div className="page">
      <PageHeader
        title="Examination Results"
        description="GPA on a 4.0 scale"
        actions={
          <Button variant="secondary" icon="printer" onClick={() => window.print()}>
            Print
          </Button>
        }
      />
      <TermStrip keys={['gpa', 'cgpa', 'credit']} />

      <Card>
        <form className="filter-row" onSubmit={(e) => e.preventDefault()} aria-label="Choose results to view">
          <Field label="Academic year" htmlFor="year">
            <select id="year" value={year} onChange={(e) => setYear(e.target.value)}>
              {years.map((y) => (
                <option key={y}>{y}</option>
              ))}
            </select>
          </Field>
          <Field label="Semester" htmlFor="semester">
            <select id="semester" value={semester} onChange={(e) => setSemester(e.target.value)}>
              <option>Semester 1</option>
              <option>Semester 2</option>
            </select>
          </Field>
          <div className="filter-note muted-sm" aria-live="polite">
            {sem ? `${sem.courses.length} courses · ${formatDate(sem.published)}` : 'No results'}
          </div>
        </form>
      </Card>

      <ul className="stat-grid" aria-label="GPA summary">
        <li className="stat stat-emph">
          <span className="stat-label">Semester GPA</span>
          <span className="stat-value">{sem ? semGpa.toFixed(2) : '—'}</span>
          <span className="stat-foot muted-sm">
            {sem && diff !== undefined ? (
              <>
                <Icon name={diff >= 0 ? 'arrowRight' : 'arrowLeft'} size={14} /> {diff >= 0 ? 'Up' : 'Down'} {Math.abs(diff).toFixed(2)} from previous
                semester
              </>
            ) : sem ? (
              'First semester on record'
            ) : (
              `${semester}, ${year}`
            )}
          </span>
        </li>
        <li className="stat">
          <span className="stat-label">Cumulative GPA at this point</span>
          <span className="stat-value">{sem ? cumToHere.toFixed(2) : '—'}</span>
        </li>
        <li className="stat">
          <span className="stat-label">Overall GPA</span>
          <span className="stat-value">{overall.toFixed(2)}</span>
          <span className="stat-foot muted-sm">{classification(overall)}</span>
        </li>
        <li className="stat">
          <span className="stat-label">Credits earned</span>
          <span className="stat-value">
            {totalCreditsEarned()}
            <span className="stat-unit"> / {PROGRAMME_CREDITS}</span>
          </span>
        </li>
      </ul>

      {sem ? (
        <div className="dash-grid">
          <Card title={`${sem.semester}, ${sem.academicYear}`} icon="award" className="span-2">
            <div className="table-wrap">
              <table className="table">
                <caption className="sr-only">
                  Results for {sem.semester}, {sem.academicYear}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Code</th>
                    <th scope="col">Course</th>
                    <th scope="col" className="num">
                      Credits
                    </th>
                    <th scope="col">Grade</th>
                    <th scope="col" className="num">
                      Grade points
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {sem.courses.map((c) => (
                    <tr key={c.code}>
                      <td className="mono">{c.code}</td>
                      <td>{c.name}</td>
                      <td className="num">{c.credits}</td>
                      <td>
                        <Badge tone={gradeTone(c.grade)} icon={false}>
                          <span className="grade">{c.grade}</span>
                        </Badge>
                      </td>
                      <td className="num">{(gradePoints[c.grade] ?? 0).toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row" colSpan={2}>
                      Semester total
                    </th>
                    <td className="num">
                      <strong>{sem.courses.reduce((s, c) => s + c.credits, 0)}</strong>
                    </td>
                    <td>
                      GPA <strong>{semGpa.toFixed(2)}</strong>
                    </td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          </Card>

          <Card title="Grade breakdown" icon="list">
            <ul className="bars" aria-label="Number of courses by grade band">
              {groups.map((g) => (
                <li key={g.letter} className="bar-row">
                  <span className="bar-label">{g.letter} grades</span>
                  <span className="bar-track" aria-hidden="true">
                    <span className={`bar-fill bar-${g.letter}`} style={{ width: `${(g.count / maxCount) * 100}%` }} />
                  </span>
                  <span className="bar-value">
                    {g.count} <span className="sr-only">courses</span>
                  </span>
                </li>
              ))}
            </ul>
          </Card>

          <Card title="Performance" icon="graduation" className="span-3">
            <div className="perf-grid">
              <div>
                <p className="perf-label">Standing</p>
                <p className="perf-value">{classification(overall)}</p>
                <p className="muted-sm">GPA {overall.toFixed(2)} · First Class ≥ 3.70</p>
              </div>
              <div>
                <p className="perf-label">GPA by semester</p>
                <ol className="trend" aria-label="GPA by semester">
                  {results.map((r) => {
                    const g = gpa(r.courses);
                    const active = r === sem;
                    return (
                      <li key={r.academicYear + r.semester} className={active ? 'trend-active' : ''}>
                        <span className="trend-bar" style={{ height: `${(g / 4) * 100}%` }} aria-hidden="true" />
                        <span className="trend-val">{g.toFixed(2)}</span>
                        <span className="trend-lbl">
                          {r.academicYear.slice(2, 4)}/{r.academicYear.slice(7)} S{r.semester.slice(-1)}
                          <span className="sr-only">
                            {' '}
                            ({r.semester}, {r.academicYear}){active ? ', currently selected' : ''}
                          </span>
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </div>
              <div>
                <p className="perf-label">Progress to degree</p>
                <SegmentGauge value={totalCreditsEarned()} max={PROGRAMME_CREDITS} caption="credits earned" label="Progress to degree" />
                <p className="muted-sm">{PROGRAMME_CREDITS - totalCreditsEarned()} credits to go</p>
              </div>
            </div>
          </Card>
        </div>
      ) : (
        <Card>
          <EmptyState
            icon="clock"
            title={`${semester}, ${year} not published yet`}
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setYear(latest.academicYear);
                  setSemester(latest.semester);
                }}
              >
                Latest results
              </Button>
            }
          >
          </EmptyState>
        </Card>
      )}
    </div>
  );
}
