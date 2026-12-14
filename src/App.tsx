import { useEffect, useState } from 'react';
import { NAV, Shell, SignedOutScreen, STAFF_NAV } from './components/Layout';
import { ConfirmDialog, ToastProvider } from './components/ui';
import { VoiceProvider } from './components/VoiceAssistant';
import { UNIVERSITY } from './data/mockData';
import { useRoute } from './lib/router';
import Dashboard from './pages/Dashboard';
import Fees from './pages/Fees';
import Help from './pages/Help';
import Notifications from './pages/Notifications';
import Profile from './pages/Profile';
import Registration from './pages/Registration';
import Requests from './pages/Requests';
import Results from './pages/Results';
import StaffOverview from './pages/staff/StaffOverview';
import StaffPayments from './pages/staff/StaffPayments';
import StaffRegistrations from './pages/staff/StaffRegistrations';
import StaffRequests from './pages/staff/StaffRequests';
import StaffStudents from './pages/staff/StaffStudents';
import { StoreProvider, useStore } from './state/store';

const TITLES: Record<string, string> = {
  ...Object.fromEntries(NAV.map((n) => [n.path, n.label])),
  ...Object.fromEntries(STAFF_NAV.map((n) => [n.path, n.label])),
  '/profile': 'My Profile',
};

function Portal() {
  const route = useRoute();
  const { state, signOut } = useStore();
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const path = TITLES[route.path] ? route.path : route.path.startsWith('/staff') ? '/staff' : '/dashboard';
  const mode = path.startsWith('/staff') ? 'staff' : 'student';

  // Announce page changes: update document title, scroll to top, and move focus to the page heading.
  useEffect(() => {
    document.title = `${TITLES[path]} · ${UNIVERSITY.name} ${path.startsWith('/staff') ? 'Staff Console' : UNIVERSITY.portal}`;
    window.scrollTo(0, 0);
    const h = document.getElementById('page-title');
    if (h && document.activeElement !== document.body) h.focus({ preventScroll: true });
  }, [path]);

  if (state.signedOut) return <SignedOutScreen />;

  let page;
  switch (path) {
    case '/registration':
      page = <Registration />;
      break;
    case '/fees':
      page = <Fees />;
      break;
    case '/results':
      page = <Results />;
      break;
    case '/requests':
      page = <Requests key={route.query.get('ref') ?? 'requests'} initialRef={route.query.get('ref') ?? undefined} />;
      break;
    case '/notifications':
      page = <Notifications />;
      break;
    case '/help':
      page = <Help key={route.query.get('section') ?? 'help'} section={route.query.get('section') ?? undefined} />;
      break;
    case '/staff':
      page = <StaffOverview />;
      break;
    case '/staff/requests':
      page = <StaffRequests key={route.query.get('status') ?? 'queue'} selectedRef={route.query.get('ref') ?? undefined} initialStatus={route.query.get('status') ?? undefined} />;
      break;
    case '/staff/payments':
      page = <StaffPayments />;
      break;
    case '/staff/registrations':
      page = <StaffRegistrations />;
      break;
    case '/staff/students':
      page = <StaffStudents key={route.query.get('q') ?? ''} initialQuery={route.query.get('q') ?? ''} />;
      break;
    case '/profile':
      page = <Profile key={route.query.get('tab') ?? 'details'} tab={(['settings', 'voice'] as const).find((t) => t === route.query.get('tab')) ?? 'details'} />;
      break;
    default:
      page = <Dashboard />;
  }

  return (
    <>
      <Shell current={path} mode={mode} onSignOut={() => setConfirmSignOut(true)}>
        {page}
      </Shell>
      <ConfirmDialog
        open={confirmSignOut}
        title="Sign out of the portal?"
        message={
          <p>
            Your progress in this demo is saved on this device, so nothing will be lost. Any unsaved form text on the
            current page will be cleared.
          </p>
        }
        confirmLabel="Sign out"
        cancelLabel="Stay signed in"
        onCancel={() => setConfirmSignOut(false)}
        onConfirm={() => {
          setConfirmSignOut(false);
          signOut();
        }}
      />
    </>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <ToastProvider>
        <VoiceProvider>
          <Portal />
        </VoiceProvider>
      </ToastProvider>
    </StoreProvider>
  );
}
