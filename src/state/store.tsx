import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  defaultSettings,
  initialActivities,
  initialFees,
  initialNotifications,
  initialRequests,
  initialTransactions,
  requestCategories,
} from '../data/mockData';
import { formatMoney, makeReference, uid } from '../lib/format';
import type {
  Activity,
  AdminRequest,
  AppNotification,
  AppState,
  PaymentMethod,
  RequestCategory,
  Settings,
  Transaction,
} from '../types';

export const STORAGE_KEY = 'usj-portal-demo-state-v1';

const prefersDark = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;

function initialState(): AppState {
  return {
    registration: { selectedIds: [], status: 'not-started', submittedIds: [] },
    fees: initialFees,
    transactions: initialTransactions,
    requests: initialRequests,
    notifications: initialNotifications,
    activities: initialActivities,
    settings: { ...defaultSettings, theme: prefersDark() ? 'dark' : 'light' },
    sidebarCollapsed: false,
    signedOut: false,
  };
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return initialState();
    const saved = JSON.parse(raw) as Partial<AppState>;
    const base = initialState();
    const merged: AppState = { ...base, ...saved, settings: { ...base.settings, ...saved.settings } };
    // Older saved data could be "draft" with nothing selected; treat that as not started.
    if (merged.registration.status === 'draft' && !merged.registration.selectedIds.length) {
      merged.registration = { ...merged.registration, status: 'not-started' };
    }
    return merged;
  } catch {
    return initialState();
  }
}

export type PaymentOutcome = 'success' | 'failed' | 'pending';

interface PaymentInput {
  feeId: string;
  method: PaymentMethod;
  methodDetail: string;
  outcome: PaymentOutcome;
}

interface RequestInput {
  category: RequestCategory;
  subject: string;
  description: string;
  attachments: string[];
}

interface Store {
  state: AppState;
  // registration
  toggleCourse: (id: string) => void;
  removeCourse: (id: string) => void;
  submitRegistration: () => { reference: string; submittedAt: string };
  reopenRegistration: () => void;
  // payments
  recordPayment: (input: PaymentInput) => Transaction;
  resolvePending: (ref: string) => Transaction | undefined;
  // requests
  submitRequest: (input: RequestInput) => AdminRequest;
  advanceRequest: (ref: string) => void;
  // notifications
  markRead: (id: string) => void;
  markAllRead: () => void;
  // misc
  updateSettings: (patch: Partial<Settings>) => void;
  toggleSidebar: () => void;
  signOut: () => void;
  signIn: () => void;
  resetDemo: () => void;
}

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(load);
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // Apply the colour theme to the whole document (also styles native controls via color-scheme).
  useEffect(() => {
    document.documentElement.dataset.theme = state.settings.theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', state.settings.theme === 'dark' ? '#0a0a0b' : '#f4f2f0');
  }, [state.settings.theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* storage may be unavailable (private mode); the demo still works in memory */
    }
  }, [state]);

  // Apply the colour theme to the whole document (also styles native controls via color-scheme).
  useEffect(() => {
    document.documentElement.dataset.theme = state.settings.theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', state.settings.theme === 'dark' ? '#0a0a0b' : '#f4f2f0');
  }, [state.settings.theme]);

  const notify = (s: AppState, n: Omit<AppNotification, 'id' | 'read' | 'date'>): AppNotification[] => [
    { ...n, id: uid(), read: false, date: new Date().toISOString() },
    ...s.notifications,
  ];
  const log = (s: AppState, icon: string, text: string): Activity[] =>
    [{ id: uid(), icon, text, date: new Date().toISOString() }, ...s.activities].slice(0, 12);

  const toggleCourse = useCallback((id: string) => {
    setState((s) => {
      const has = s.registration.selectedIds.includes(id);
      const selectedIds = has ? s.registration.selectedIds.filter((x) => x !== id) : [...s.registration.selectedIds, id];
      return {
        ...s,
        registration: {
          ...s.registration,
          selectedIds,
          status: s.registration.status === 'submitted' ? 'submitted' : selectedIds.length ? 'draft' : 'not-started',
        },
      };
    });
  }, []);

  const removeCourse = useCallback((id: string) => {
    setState((s) => {
      const selectedIds = s.registration.selectedIds.filter((x) => x !== id);
      const status = s.registration.status === 'submitted' ? 'submitted' : selectedIds.length ? 'draft' : 'not-started';
      return { ...s, registration: { ...s.registration, selectedIds, status } };
    });
  }, []);

  const submitRegistration = useCallback(() => {
    const reference = makeReference('REG');
    const submittedAt = new Date().toISOString();
    setState((s) => {
      const count = s.registration.selectedIds.length;
      return {
        ...s,
        registration: {
          ...s.registration,
          status: 'submitted',
          reference,
          submittedAt,
          submittedIds: [...s.registration.selectedIds],
        },
        notifications: notify(s, {
          type: 'registration',
          title: 'Course registration confirmed',
          message: `${count} courses registered for Semester 2. Reference ${reference}.`,
          route: '/registration',
        }),
        activities: log(s, 'book', `Registered for ${count} Semester 2 courses (${reference})`),
      };
    });
    return { reference, submittedAt };
  }, []);

  const reopenRegistration = useCallback(() => {
    setState((s) => ({
      ...s,
      registration: { ...s.registration, status: 'draft', selectedIds: [...s.registration.submittedIds] },
      activities: log(s, 'edit', 'Reopened Semester 2 registration to make changes'),
    }));
  }, []);

  const recordPayment = useCallback((input: PaymentInput) => {
    const fee = stateRef.current.fees.find((f) => f.id === input.feeId)!;
    const now = new Date().toISOString();
    const status = input.outcome === 'success' ? 'Paid' : input.outcome === 'failed' ? 'Failed' : 'Pending';
    const txn: Transaction = {
      ref: makeReference('TXN', 7),
      feeId: fee.id,
      description: fee.description,
      amount: fee.amount,
      method: input.method,
      methodDetail: input.methodDetail,
      status,
      date: now,
      simulated: true,
    };
    setState((s) => {
      const fees = s.fees.map((f) =>
        f.id !== fee.id
          ? f
          : input.outcome === 'success'
            ? { ...f, status: 'paid' as const, paidOn: now, transactionRef: txn.ref }
            : input.outcome === 'pending'
              ? { ...f, status: 'pending' as const, transactionRef: txn.ref }
              : f,
      );
      let notifications = s.notifications;
      if (input.outcome === 'success') {
        notifications = notify(s, {
          type: 'payment-confirmation',
          title: 'Payment received (simulated)',
          message: `${fee.description} – ${formatMoney(fee.amount)}. Ref ${txn.ref}.`,
          route: '/fees',
        });
      } else if (input.outcome === 'pending') {
        notifications = notify(s, {
          type: 'payment',
          title: 'Payment pending confirmation',
          message: `We are waiting for the bank to confirm ${txn.ref}. Please do not pay again.`,
          route: '/fees',
        });
      }
      const verb = status === 'Paid' ? 'Paid' : status === 'Failed' ? 'Payment failed for' : 'Payment pending for';
      return {
        ...s,
        fees,
        notifications,
        transactions: [txn, ...s.transactions],
        activities: log(s, 'wallet', `${verb} ${fee.description} (${formatMoney(fee.amount)})`),
      };
    });
    return txn;
  }, []);

  const resolvePending = useCallback((ref: string) => {
    const t = stateRef.current.transactions.find((x) => x.ref === ref);
    if (!t || t.status !== 'Pending') return t;
    const now = new Date().toISOString();
    const resolved: Transaction = { ...t, status: 'Paid', date: now };
    setState((s) => ({
      ...s,
      transactions: s.transactions.map((x) => (x.ref === ref ? resolved : x)),
      fees: s.fees.map((f) => (f.id === t.feeId ? { ...f, status: 'paid', paidOn: now, transactionRef: ref } : f)),
      notifications: notify(s, {
        type: 'payment-confirmation',
        title: 'Pending payment confirmed (simulated)',
        message: `${t.description} – ${formatMoney(t.amount)} is now marked as Paid. Ref ${ref}.`,
        route: '/fees',
      }),
      activities: log(s, 'checkCircle', `Payment ${ref} confirmed`),
    }));
    return resolved;
  }, []);

  const submitRequest = useCallback((input: RequestInput) => {
    const now = new Date().toISOString();
    const cat = requestCategories.find((c) => c.value === input.category);
    const req: AdminRequest = {
      reference: makeReference('REQ', 5),
      ...input,
      submittedAt: now,
      status: 'Submitted',
      expectedResponse: cat?.response ?? 'Usually 5 working days',
      history: [{ status: 'Submitted', date: now, note: 'Request received by Student Services.' }],
    };
    setState((s) => ({
      ...s,
      requests: [req, ...s.requests],
      notifications: notify(s, {
        type: 'request',
        title: `Request ${req.reference} submitted`,
        message: `${req.category}: “${req.subject}”. We'll notify you when the status changes.`,
        route: `/requests?ref=${req.reference}`,
      }),
      activities: log(s, 'file', `Submitted request ${req.reference} (${req.category})`),
    }));
    return req;
  }, []);

  const advanceRequest = useCallback((ref: string) => {
    setState((s) => {
      const r = s.requests.find((x) => x.reference === ref);
      if (!r || r.status === 'Approved' || r.status === 'Rejected') return s;
      const now = new Date().toISOString();
      const next = r.status === 'Submitted' ? 'Under Review' : 'Approved';
      const updated: AdminRequest = {
        ...r,
        status: next,
        expectedResponse: next === 'Approved' ? 'Completed' : 'Decision expected within 3 working days',
        history: [
          ...r.history,
          {
            status: next,
            date: now,
            note: next === 'Under Review' ? 'A staff member is reviewing your request.' : 'Your request has been approved.',
          },
        ],
        outcome:
          next === 'Approved'
            ? {
                summary: 'Your request has been approved.',
                nextSteps: [
                  'Any documents will be emailed to you or available at the Student Services Centre, Counter 3.',
                  'Bring your student ID card if collecting in person.',
                ],
              }
            : r.outcome,
      };
      return {
        ...s,
        requests: s.requests.map((x) => (x.reference === ref ? updated : x)),
        notifications: notify(s, {
          type: 'request',
          title: `Request ${ref} is now ${next.toLowerCase()}`,
          message: updated.history[updated.history.length - 1].note,
          route: `/requests?ref=${ref}`,
        }),
        activities: log(s, next === 'Approved' ? 'checkCircle' : 'clock', `Request ${ref} moved to ${next}`),
      };
    });
  }, []);

  const markRead = useCallback((id: string) => {
    setState((s) => ({ ...s, notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) }));
  }, []);

  const markAllRead = useCallback(() => {
    setState((s) => ({ ...s, notifications: s.notifications.map((n) => ({ ...n, read: true })) }));
  }, []);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
  }, []);

  const toggleSidebar = useCallback(() => setState((s) => ({ ...s, sidebarCollapsed: !s.sidebarCollapsed })), []);
  const signOut = useCallback(() => setState((s) => ({ ...s, signedOut: true })), []);
  const signIn = useCallback(() => setState((s) => ({ ...s, signedOut: false })), []);
  const resetDemo = useCallback(
    () => setState((s) => ({ ...initialState(), settings: { ...initialState().settings, theme: s.settings.theme } })),
    [],
  );

  const value = useMemo<Store>(
    () => ({
      state,
      toggleCourse,
      removeCourse,
      submitRegistration,
      reopenRegistration,
      recordPayment,
      resolvePending,
      submitRequest,
      advanceRequest,
      markRead,
      markAllRead,
      updateSettings,
      toggleSidebar,
      signOut,
      signIn,
      resetDemo,
    }),
    [
      state,
      toggleCourse,
      removeCourse,
      submitRegistration,
      reopenRegistration,
      recordPayment,
      resolvePending,
      submitRequest,
      advanceRequest,
      markRead,
      markAllRead,
      updateSettings,
      toggleSidebar,
      signOut,
      signIn,
      resetDemo,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
