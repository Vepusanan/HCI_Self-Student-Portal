/** Plain-language explanations of academic and finance terms (report Challenge C – cognitive load). */
export const GLOSSARY = {
  credit: {
    term: 'Credit',
    short: 'How much a course counts towards your degree. A 3-credit course is about 3 hours of class a week.',
  },
  creditLimit: {
    term: 'Credit limit',
    short: 'Full-time students take 12–21 credits each semester. Fewer is below the minimum; more needs Faculty approval.',
  },
  prerequisite: {
    term: 'Prerequisite',
    short: 'A course you must pass before you can take another one. Example: CS2206 before CS3216.',
  },
  core: {
    term: 'Core / compulsory',
    short: 'A course everyone in your programme must take. You can submit without it, but you will need it later.',
  },
  elective: {
    term: 'Elective',
    short: 'A course you choose based on your interests. Electives still count towards your credits.',
  },
  clash: {
    term: 'Timetable clash',
    short: 'Two of your courses meet at the same time. You must keep only one of them.',
  },
  group: {
    term: 'Group',
    short: 'The same course taught at different times. Pick the group that fits your timetable – only one.',
  },
  gpa: {
    term: 'GPA',
    short: 'Grade Point Average for one semester, on a 4.0 scale. A = 4.0, B = 3.0, C = 2.0.',
  },
  cgpa: {
    term: 'CGPA',
    short: 'Cumulative GPA – the average of all your semesters so far.',
  },
  pending: {
    term: 'Pending payment',
    short: 'Your bank has not confirmed the payment yet. Do not pay again – check the status instead.',
  },
  reference: {
    term: 'Reference number',
    short: 'A unique code (e.g. REG-…, TXN-…, REQ-…) that proves your action was recorded. Quote it in any enquiry.',
  },
  rescrutiny: {
    term: 'Re-scrutiny',
    short: 'A request to have an exam script checked again for marking or adding-up mistakes.',
  },
} as const;

export type GlossaryKey = keyof typeof GLOSSARY;

export const FAQ: { q: string; a: string }[] = [
  {
    q: 'I submitted the wrong course. What can I do?',
    a: 'Open Course Registration and choose “Make changes” – you can edit until the deadline. After the deadline, submit a Course Change Request.',
  },
  {
    q: 'My payment says “Pending”. Should I pay again?',
    a: 'No. Pending means the bank has not confirmed it yet. Use “Check status”. Staff verify pending payments with the bank.',
  },
  {
    q: 'My request was not approved. Why?',
    a: 'Open the request in Administrative Requests. The reason and what you can do next are shown in plain language.',
  },
  {
    q: 'How do I make the text bigger or easier to read?',
    a: 'Use the accessibility button (person icon) in the top bar to change text size, contrast, font and spacing.',
  },
];
