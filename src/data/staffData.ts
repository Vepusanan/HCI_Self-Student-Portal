import type { StaffRegistration, StaffRequest, StaffTransaction, StudentRef } from '../types';
import { student } from './mockData';

/** The signed-in staff member for the staff console (mock – there is no real authentication). */
export const staffUser = {
  name: 'Kumari Silva',
  role: 'Student Services Officer',
  staffId: 'STF-0042',
  office: 'Student Services Centre',
};

export const amaya: StudentRef = {
  name: `${student.firstName} ${student.lastName}`,
  regNo: student.regNo,
  programme: student.programme,
};

const kavindu: StudentRef = { name: 'Kavindu Jayawardena', regNo: 'USJ/2024/CS/0233', programme: 'BSc (Hons) in Computer Science' };
const fathima: StudentRef = { name: 'Fathima Rizna', regNo: 'USJ/2026/CS/0102', programme: 'BSc (Hons) in Computer Science' };
const tharindu: StudentRef = { name: 'Tharindu Silva', regNo: 'USJ/2023/SE/0418', programme: 'BSc (Hons) in Software Engineering' };
const nadeesha: StudentRef = { name: 'Nadeesha Wickramasinghe', regNo: 'USJ/2024/IS/0057', programme: 'BSc (Hons) in Information Systems' };
const arun: StudentRef = { name: 'Arun Kumar', regNo: 'USJ/2026/CS/0311', programme: 'BSc (Hons) in Computer Science' };

export const mockStudents: StudentRef[] = [amaya, kavindu, fathima, tharindu, nadeesha, arun];

export const initialOtherRequests: StaffRequest[] = [
  {
    student: fathima,
    reference: 'REQ-2026-11590',
    category: 'General Enquiry',
    subject: 'What does “prerequisite” mean for my registration?',
    description: 'I am a first-year student. The registration page says I am missing a prerequisite for CS1205. What should I do?',
    submittedAt: '2026-12-13T16:20:00',
    status: 'Submitted',
    expectedResponse: '2–3 working days',
    attachments: [],
    history: [{ status: 'Submitted', date: '2026-12-13T16:20:00', note: 'Request received by Student Services.' }],
  },
  {
    student: tharindu,
    reference: 'REQ-2026-11488',
    category: 'Course Change Request',
    subject: 'Swap CS4101 Group A to Group B',
    description: 'Group A clashes with my industrial training day on Wednesdays. Please move me to Group B (Thursday).',
    submittedAt: '2026-12-11T10:05:00',
    status: 'Submitted',
    expectedResponse: '3–5 working days',
    attachments: ['training-letter.pdf'],
    history: [{ status: 'Submitted', date: '2026-12-11T10:05:00', note: 'Request received by the Faculty Office.' }],
  },
  {
    student: kavindu,
    reference: 'REQ-2026-11302',
    category: 'Examination-related Request',
    subject: 'Medical submission – CS3105 final exam',
    description: 'I was admitted to hospital on the exam date. Medical certificate attached. Requesting a repeat attempt as a first attempt.',
    submittedAt: '2026-12-02T09:30:00',
    status: 'Under Review',
    expectedResponse: '10–15 working days',
    attachments: ['medical-certificate.pdf'],
    history: [
      { status: 'Submitted', date: '2026-12-02T09:30:00', note: 'Request received by the Examinations Division.' },
      { status: 'Under Review', date: '2026-12-04T11:00:00', note: 'Medical certificate is being verified.' },
    ],
  },
  {
    student: nadeesha,
    reference: 'REQ-2026-10950',
    category: 'Student Document Request',
    subject: 'Student status letter for visa application',
    description: 'Please provide a letter confirming my full-time student status for an embassy visa application.',
    submittedAt: '2026-11-24T14:45:00',
    status: 'Under Review',
    expectedResponse: '5 working days',
    attachments: [],
    history: [
      { status: 'Submitted', date: '2026-11-24T14:45:00', note: 'Request received by Student Services.' },
      { status: 'Under Review', date: '2026-11-26T09:10:00', note: 'Letter is being prepared.' },
    ],
  },
  {
    student: arun,
    reference: 'REQ-2026-10611',
    category: 'Transcript Request',
    subject: 'Unofficial transcript',
    description: 'Unofficial transcript for a scholarship application.',
    submittedAt: '2026-11-15T08:55:00',
    status: 'Approved',
    expectedResponse: 'Completed',
    attachments: [],
    history: [
      { status: 'Submitted', date: '2026-11-15T08:55:00', note: 'Request received by Student Services.' },
      { status: 'Under Review', date: '2026-11-17T10:00:00', note: 'Transcript is being prepared.' },
      { status: 'Approved', date: '2026-11-19T15:30:00', note: 'Transcript emailed to the student.' },
    ],
    outcome: { summary: 'Your unofficial transcript has been emailed to you.', nextSteps: ['Check your university email inbox.'] },
  },
];

export const initialOtherTransactions: StaffTransaction[] = [
  {
    student: arun,
    ref: 'TXN-2026-4418302',
    feeId: 'FEE-TUI-S2',
    description: 'Tuition Fee – Semester 2, 2026/2027',
    amount: 145000,
    method: 'online-banking',
    methodDetail: 'Online banking – Ceylon Commercial Bank',
    status: 'Pending',
    date: '2026-12-13T21:42:00',
    simulated: true,
  },
  {
    student: arun,
    ref: 'TXN-2026-4418377',
    feeId: 'FEE-TUI-S2',
    description: 'Tuition Fee – Semester 2, 2026/2027',
    amount: 145000,
    method: 'online-banking',
    methodDetail: 'Online banking – Ceylon Commercial Bank',
    status: 'Pending',
    date: '2026-12-13T21:44:00',
    simulated: true,
  },
  {
    student: nadeesha,
    ref: 'TXN-2026-4402915',
    feeId: 'FEE-LIB-27',
    description: 'Library and IT Services Fee 2026/2027',
    amount: 12000,
    method: 'bank-transfer',
    methodDetail: 'Bank transfer (simulated)',
    status: 'Pending',
    date: '2026-12-12T11:03:00',
    simulated: true,
  },
  {
    student: kavindu,
    ref: 'TXN-2026-4390021',
    feeId: 'FEE-EXM-S2',
    description: 'Examination Fee – Semester 2, 2026/2027',
    amount: 7500,
    method: 'card',
    methodDetail: 'Demo Visa card ending 4242',
    status: 'Failed',
    date: '2026-12-10T19:20:00',
    simulated: true,
  },
  {
    student: tharindu,
    ref: 'TXN-2026-4388740',
    feeId: 'FEE-TUI-S2',
    description: 'Tuition Fee – Semester 2, 2026/2027',
    amount: 145000,
    method: 'card',
    methodDetail: 'Demo Mastercard ending 5100',
    status: 'Paid',
    date: '2026-12-09T09:12:00',
    simulated: true,
  },
  {
    student: fathima,
    ref: 'TXN-2026-4371154',
    feeId: 'FEE-LIB-27',
    description: 'Library and IT Services Fee 2026/2027',
    amount: 12000,
    method: 'online-banking',
    methodDetail: 'Online banking – Lanka National Bank',
    status: 'Paid',
    date: '2026-12-05T13:37:00',
    simulated: true,
  },
];

export const otherRegistrations: StaffRegistration[] = [
  { student: kavindu, status: 'Submitted', courses: 6, credits: 18, reference: 'REG-2026-551204', updatedAt: '2026-12-08T10:15:00' },
  { student: tharindu, status: 'Submitted', courses: 5, credits: 17, reference: 'REG-2026-548877', updatedAt: '2026-12-07T15:02:00', flag: 'Change request open' },
  { student: nadeesha, status: 'Draft', courses: 4, credits: 12, updatedAt: '2026-12-12T20:48:00' },
  { student: fathima, status: 'Draft', courses: 3, credits: 9, updatedAt: '2026-12-13T16:02:00', flag: 'Missing prerequisite' },
  { student: arun, status: 'Not started', courses: 0, credits: 0, updatedAt: '2026-12-01T00:00:00' },
];

/** Plain-language rejection templates – replaces codes such as “Error 104”. */
export const rejectionTemplates: { id: string; label: string; summary: string; nextSteps: string[] }[] = [
  {
    id: 'missing-doc',
    label: 'Supporting document missing',
    summary: 'We could not approve this because a required supporting document was not attached.',
    nextSteps: ['Submit a new request with the document attached (PDF, JPG or PNG).'],
  },
  {
    id: 'deadline',
    label: 'Received after the deadline',
    summary: 'This request was received after the deadline, so it could not be processed this semester.',
    nextSteps: ['If you had exceptional circumstances, submit a General Enquiry with evidence.'],
  },
  {
    id: 'eligibility',
    label: 'Eligibility rule not met',
    summary: 'This request does not meet an academic eligibility rule (for example, a prerequisite).',
    nextSteps: ['Talk to your academic advisor about other options.'],
  },
  {
    id: 'duplicate',
    label: 'Duplicate request',
    summary: 'You already have an open request for the same thing, so this one was closed.',
    nextSteps: ['Track your original request in Administrative Requests.'],
  },
];

export const approvalTemplate = {
  summary: 'Your request has been approved.',
  nextSteps: ['Any documents will be emailed to you or available at Student Services, Counter 3.'],
};
