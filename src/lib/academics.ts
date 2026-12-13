import { courseNames, courses, gradePoints, REGISTRATION_RULES, results } from '../data/mockData';
import type { ClassSlot, Course, ResultRecord, SemesterResult } from '../types';

/* ---------- Results & GPA ---------- */

export const completedCodes = new Set(
  results.flatMap((s) => s.courses.filter((c) => (gradePoints[c.grade] ?? 0) >= 1).map((c) => c.code)),
);

export function gpa(records: ResultRecord[]): number {
  const credits = records.reduce((s, r) => s + r.credits, 0);
  if (!credits) return 0;
  const points = records.reduce((s, r) => s + r.credits * (gradePoints[r.grade] ?? 0), 0);
  return Math.round((points / credits) * 100) / 100;
}

export function cumulativeGpa(upTo?: SemesterResult): number {
  const idx = upTo ? results.indexOf(upTo) : results.length - 1;
  return gpa(results.slice(0, idx + 1).flatMap((s) => s.courses));
}

export function totalCreditsEarned(): number {
  return results.flatMap((s) => s.courses).reduce((s, c) => s + c.credits, 0);
}

export const PROGRAMME_CREDITS = 120;

export function classification(g: number): string {
  if (g >= 3.7) return 'First Class';
  if (g >= 3.3) return 'Second Class (Upper Division)';
  if (g >= 3.0) return 'Second Class (Lower Division)';
  if (g >= 2.0) return 'Pass';
  return 'Below pass standard';
}

/* ---------- Registration validation ---------- */

export type IssueSeverity = 'error' | 'warning';

export interface ValidationIssue {
  id: string;
  severity: IssueSeverity;
  kind: 'credits' | 'prerequisite' | 'clash' | 'duplicate' | 'compulsory';
  title: string;
  message: string;
  fix: string;
  courseIds: string[];
}

export const courseById = (id: string) => courses.find((c) => c.id === id);

export const courseLabel = (c: Course) => `${c.code} ${c.name}${c.section ? ` (${c.section})` : ''}`;

const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

export function slotsOverlap(a: ClassSlot, b: ClassSlot): boolean {
  return a.day === b.day && toMin(a.start) < toMin(b.end) && toMin(b.start) < toMin(a.end);
}

export function missingPrerequisites(c: Course): string[] {
  return c.prerequisites.filter((p) => !completedCodes.has(p));
}

export const prereqName = (code: string) => `${code} ${courseNames[code] ?? ''}`.trim();

export function formatSlot(s: ClassSlot): string {
  return `${s.day} ${s.start}–${s.end}`;
}

export function validateSelection(ids: string[]): ValidationIssue[] {
  const selected = ids.map(courseById).filter((c): c is Course => Boolean(c));
  const issues: ValidationIssue[] = [];
  const credits = selected.reduce((s, c) => s + c.credits, 0);

  // Duplicate course (same course code selected more than once, e.g. two groups)
  const byCode = new Map<string, Course[]>();
  selected.forEach((c) => byCode.set(c.code, [...(byCode.get(c.code) ?? []), c]));
  byCode.forEach((list, code) => {
    if (list.length > 1) {
      issues.push({
        id: `dup-${code}`,
        severity: 'error',
        kind: 'duplicate',
        title: `${code} selected twice`,
        message: `${list.map((c) => c.section).join(' and ')} chosen.`,
        fix: 'Keep one group.',
        courseIds: list.map((c) => c.id),
      });
    }
  });

  // Missing prerequisites
  selected.forEach((c) => {
    const missing = missingPrerequisites(c);
    if (missing.length) {
      issues.push({
        id: `pre-${c.id}`,
        severity: 'error',
        kind: 'prerequisite',
        title: `${c.code} needs a prerequisite`,
        message: `Requires ${missing.map(prereqName).join(' and ')}.`,
        fix: 'Remove it or ask your advisor.',
        courseIds: [c.id],
      });
    }
  });

  // Timetable clashes
  for (let i = 0; i < selected.length; i++) {
    for (let j = i + 1; j < selected.length; j++) {
      const a = selected[i];
      const b = selected[j];
      if (a.code === b.code) continue; // already reported as duplicate
      for (const sa of a.schedule) {
        const sb = b.schedule.find((x) => slotsOverlap(sa, x));
        if (sb) {
          issues.push({
            id: `clash-${a.id}-${b.id}`,
            severity: 'error',
            kind: 'clash',
            title: `${a.code} clashes with ${b.code}`,
            message: `${formatSlot(sa)} overlaps ${formatSlot(sb)}.`,
            fix: 'Remove one, or pick another group.',
            courseIds: [a.id, b.id],
          });
          break;
        }
      }
    }
  }

  // Credit limits
  if (credits > REGISTRATION_RULES.maxCredits) {
    issues.push({
      id: 'credits-max',
      severity: 'error',
      kind: 'credits',
      title: `${credits} credits – limit is ${REGISTRATION_RULES.maxCredits}`,
      message: `${credits - REGISTRATION_RULES.maxCredits} over.`,
      fix: 'Remove an elective.',
      courseIds: [],
    });
  } else if (selected.length && credits < REGISTRATION_RULES.minCredits) {
    issues.push({
      id: 'credits-min',
      severity: 'error',
      kind: 'credits',
      title: `${credits} credits – minimum is ${REGISTRATION_RULES.minCredits}`,
      message: `${REGISTRATION_RULES.minCredits - credits} more needed.`,
      fix: 'Add courses.',
      courseIds: [],
    });
  }

  // Compulsory core courses not selected (warning only)
  const compulsoryCodes = [...new Set(courses.filter((c) => c.compulsory).map((c) => c.code))];
  const missingCore = compulsoryCodes.filter((code) => !byCode.has(code));
  if (selected.length && missingCore.length) {
    issues.push({
      id: 'core-missing',
      severity: 'warning',
      kind: 'compulsory',
      title: `Compulsory not selected`,
      message: `${missingCore
        .map((code) => {
          const c = courses.find((x) => x.code === code)!;
          return `${code} ${c.name}`;
        })
        .join(', ')}.`,
      fix: 'You can still submit.',
      courseIds: [],
    });
  }

  return issues;
}

export function totalCredits(ids: string[]): number {
  return ids.reduce((s, id) => s + (courseById(id)?.credits ?? 0), 0);
}
