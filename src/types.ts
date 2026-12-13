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
  largerText: boolean;
  theme: 'light' | 'dark';
}

export interface AppState {
  registration: RegistrationState;
  fees: Fee[];
  transactions: Transaction[];
  requests: AdminRequest[];
  notifications: AppNotification[];
  activities: Activity[];
  settings: Settings;
  sidebarCollapsed: boolean;
  signedOut: boolean;
}
