import { useEffect, useState } from 'react';
import { NAV, Shell, SignedOutScreen } from './components/Layout';
import { ConfirmDialog, ToastProvider } from './components/ui';
import { UNIVERSITY } from './data/mockData';
import { useRoute } from './lib/router';
import Dashboard from './pages/Dashboard';
import Fees from './pages/Fees';
import Notifications from './pages/Notifications';
import Profile from './pages/Profile';
import Registration from './pages/Registration';
import Requests from './pages/Requests';
import Results from './pages/Results';
import { StoreProvider, useStore } from './state/store';

const TITLES: Record<string, string> = {
  ...Object.fromEntries(NAV.map((n) => [n.path, n.label])),
  '/profile': 'My Profile',
};

function Portal() {
  const route = useRoute();
  const { state, signOut } = useStore();
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const path = TITLES[route.path] ? route.path : '/dashboard';

  // Announce page changes: update document title, scroll to top, and move focus to the page heading.
  useEffect(() => {
    document.title = `${TITLES[path]} · ${UNIVERSITY.name} ${UNIVERSITY.portal}`;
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
    case '/profile':
      page = <Profile tab={route.query.get('tab') === 'settings' ? 'settings' : 'details'} />;
      break;
    default:
      page = <Dashboard />;
  }

  return (
    <>
      <Shell current={path} onSignOut={() => setConfirmSignOut(true)}>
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
        <Portal />
      </ToastProvider>
    </StoreProvider>
  );
}
