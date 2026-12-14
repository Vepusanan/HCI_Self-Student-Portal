export type Day = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri';

export interface ClassSlot {
  day: Day;
  start: string; // "09:00"
  end: string; // "11:00"
  venue: string;
  type: 'Lecture' | 'Lab' | 'Tutorial';
}

export type CourseCategory = 'Core' | 'Elective' | 'Mathematics' | 'University-wide';

export interface Course {
  id: string; // unique offering id, e.g. "CS3202-A"
  code: string; // course code shared across sections, e.g. "CS3202"
  name: string;
  section?: string;
  credits: number;
  category: CourseCategory;
  semester: string;
  description: string;
  prerequisites: string[]; // course codes
  lecturer: string;
  schedule: ClassSlot[];
  seatsLeft: number;
  compulsory?: boolean;
}

export interface Student {
  firstName: string;
  lastName: string;
  regNo: string;
  programme: string;
  faculty: string;
  department: string;
  level: string;
  email: string;
  phone: string;
  advisor: string;
  intake: string;
}

export type FeeStatus = 'outstanding' | 'paid' | 'pending';

export interface Fee {
  id: string;
  description: string;
  category: string;
  amount: number;
  dueDate: string;
  status: FeeStatus;
  paidOn?: string;
  transactionRef?: string;
}

export type PaymentMethod = 'card' | 'bank-transfer' | 'online-banking';
export type TransactionStatus = 'Paid' | 'Failed' | 'Pending';

export interface Transaction {
  ref: string;
  feeId: string;
  description: string;
  amount: number;
  method: PaymentMethod;
  methodDetail: string;
  status: TransactionStatus;
  date: string;
  simulated: boolean;
}

export type RequestStatus = 'Submitted' | 'Under Review' | 'Approved' | 'Rejected';

export type RequestCategory =
  | 'Transcript Request'
  | 'Course Change Request'
  | 'Examination-related Request'
  | 'Student Document Request'
  | 'General Enquiry';

export interface RequestHistoryItem {
  status: RequestStatus;
  date: string;
  note: string;
}

export interface AdminRequest {
  reference: string;
  category: RequestCategory;
  subject: string;
  description: string;
  submittedAt: string;
  status: RequestStatus;
  expectedResponse: string;
  attachments: string[];
  history: RequestHistoryItem[];
  outcome?: { summary: string; nextSteps: string[] };
}

export type NotificationType = 'registration' | 'deadline' | 'payment' | 'payment-confirmation' | 'request' | 'results';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  date: string;
  read: boolean;
  route: string;
}

export interface Activity {
  id: string;
  icon: string;
  text: string;
  date: string;
}

export interface ResultRecord {
  code: string;
  name: string;
  credits: number;
  grade: string;
}

export interface SemesterResult {
  academicYear: string;
  semester: 'Semester 1' | 'Semester 2';
  published: string;
  courses: ResultRecord[];
}

export interface RegistrationState {
  selectedIds: string[];
  status: 'not-started' | 'draft' | 'submitted';
  reference?: string;
  submittedAt?: string;
  submittedIds: string[];
}

export interface Settings {
  contactEmail: string;
  phone: string;
  emailNotifications: boolean;
  smsNotifications: boolean;
  /** Text size multiplier, 0.875–1.5 (100% = 1). */
  fontScale: number;
  highContrast: boolean;
  reduceMotion: boolean;
  underlineLinks: boolean;
  textSpacing: boolean;
  readableFont: boolean;
  theme: 'light' | 'dark';
  /** Voice assistant: speaking rate, 0.75–1.5 (1 = normal). */
  voiceRate: number;
  /** Voice assistant: name of the chosen speech-synthesis voice ('' = browser default). */
  voiceName: string;
  /** Speak short replies to voice commands (turn off if a screen reader already reads status messages). */
  voiceReplies: boolean;
  /** Say the page name after moving to a new page. */
  voiceAnnouncePages: boolean;
  /** Read out each item as it receives keyboard focus. */
  voiceSpeakFocus: boolean;
  /** Keep listening for more commands after each one (otherwise press-to-talk). */
  voiceContinuous: boolean;
  /** Alt + Shift keyboard shortcuts for the voice assistant (WCAG 2.1.4: can be turned off). */
  voiceShortcuts: boolean;
}

/** A row in the registration change history (Challenge D – audit trail for academic records). */
export interface AuditEntry {
  id: string;
  date: string;
  actor: 'Student' | 'Staff';
  action: string;
  detail: string;
}

/** Minimal student identity used in the staff console. */
export interface StudentRef {
  name: string;
  regNo: string;
  programme: string;
}

/** Records belonging to other (mock) students, visible only in the staff console. */
export interface StaffRequest extends AdminRequest {
  student: StudentRef;
}
export interface StaffTransaction extends Transaction {
  student: StudentRef;
}
export interface StaffRegistration {
  student: StudentRef;
  status: 'Not started' | 'Draft' | 'Submitted';
  courses: number;
  credits: number;
  reference?: string;
  updatedAt: string;
  flag?: string;
}

export interface StaffActivity {
  id: string;
  date: string;
  icon: string;
  text: string;
}

export interface AppState {
  registration: RegistrationState;
  registrationLog: AuditEntry[];
  otherRequests: StaffRequest[];
  otherTransactions: StaffTransaction[];
  staffLog: StaffActivity[];
  fees: Fee[];
  transactions: Transaction[];
  requests: AdminRequest[];
  notifications: AppNotification[];
  activities: Activity[];
  settings: Settings;
  sidebarCollapsed: boolean;
  signedOut: boolean;
}
