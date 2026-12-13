import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { REGISTRATION_RULES, student, UNIVERSITY } from '../data/mockData';
import { daysUntil, formatRelative } from '../lib/format';
import { navigate } from '../lib/router';
import { useStore } from '../state/store';
import type { AppNotification } from '../types';
import { Icon } from './Icon';
import { Button } from './ui';

export const NAV_SECTIONS = [
  {
    title: 'Academics',
    items: [
      { path: '/dashboard', label: 'Dashboard', icon: 'home' },
      { path: '/registration', label: 'Course Registration', icon: 'book' },
      { path: '/results', label: 'Examination Results', icon: 'award' },
    ],
  },
  {
    title: 'Services',
    items: [
      { path: '/fees', label: 'Fees & Payments', icon: 'wallet' },
      { path: '/requests', label: 'Administrative Requests', icon: 'file' },
      { path: '/notifications', label: 'Notifications', icon: 'bell' },
    ],
  },
];

export const NAV = NAV_SECTIONS.flatMap((s) => s.items);

export const notificationIcon: Record<AppNotification['type'], string> = {
  registration: 'book',
  deadline: 'calendar',
  payment: 'wallet',
  'payment-confirmation': 'checkCircle',
  request: 'file',
  results: 'award',
};

/** Close a popover on outside click or Escape, returning focus to its trigger. */
function usePopover() {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return { open, setOpen, wrapRef, triggerRef };
}

function Brand({ compact }: { compact?: boolean }) {
  return (
    <a href="#/dashboard" className="brand" aria-label={`${UNIVERSITY.name} ${UNIVERSITY.portal} – go to dashboard`}>
      <span className="brand-mark" aria-hidden="true">
        <Icon name="graduation" size={20} />
      </span>
      {!compact && (
        <span className="brand-text">
          <span className="brand-name">{UNIVERSITY.name}</span>
          <span className="brand-sub">{UNIVERSITY.portal}</span>
        </span>
      )}
    </a>
  );
}

/** Context-aware call to action, styled like the reference's highlight card. */
function SidebarPromo({ onNavigate }: { onNavigate: () => void }) {
  const { state } = useStore();
  const submitted = state.registration.status === 'submitted';
  const days = daysUntil(REGISTRATION_RULES.deadline);
  return (
    <div className="promo">
      <span className="promo-icon" aria-hidden="true">
        <Icon name={submitted ? 'checkCircle' : 'book'} size={22} />
      </span>
      <p className="promo-title">{submitted ? 'Registered' : `Registration closes in ${days} days`}</p>
      <a href="#/registration" className="btn btn-promo btn-sm" onClick={onNavigate}>
        {submitted ? 'View registration' : 'Register now'}
      </a>
    </div>
  );
}

export function Sidebar({ current, mobileOpen, onCloseMobile }: { current: string; mobileOpen: boolean; onCloseMobile: () => void }) {
  const { state, toggleSidebar } = useStore();
  const collapsed = state.sidebarCollapsed;
  const unread = state.notifications.filter((n) => !n.read).length;
  const drawerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!mobileOpen) return;
    drawerRef.current?.querySelector<HTMLElement>('a, button')?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCloseMobile();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileOpen, onCloseMobile]);

  return (
    <>
      {mobileOpen && <div className="drawer-backdrop" onClick={onCloseMobile} aria-hidden="true" />}
      <aside
        ref={drawerRef}
        className={`sidebar${collapsed ? ' sidebar-collapsed' : ''}${mobileOpen ? ' sidebar-mobile-open' : ''}`}
        aria-label="Sidebar"
        id="main-nav"
      >
        <div className="sidebar-top">
          <Brand compact={collapsed && !mobileOpen} />
          <button className="icon-btn sidebar-close" onClick={onCloseMobile} aria-label="Close navigation menu">
            <Icon name="x" />
          </button>
        </div>
        <nav aria-label="Main navigation">
          {NAV_SECTIONS.map((section) => (
            <div className="nav-section" key={section.title}>
              <h2 className="nav-heading">{section.title}</h2>
              <ul className="nav-list">
                {section.items.map((item) => {
                  const active = current === item.path;
                  return (
                    <li key={item.path}>
                      <a
                        href={`#${item.path}`}
                        className={`nav-link${active ? ' nav-link-active' : ''}`}
                        aria-current={active ? 'page' : undefined}
                        onClick={onCloseMobile}
                        title={collapsed ? item.label : undefined}
                      >
                        <span className="nav-icon">
                          <Icon name={item.icon} size={18} />
                        </span>
                        <span className="nav-label">{item.label}</span>
                        {item.path === '/notifications' && unread > 0 && (
                          <span className="nav-count" aria-label={`${unread} unread`}>
                            {unread}
                          </span>
                        )}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          {!collapsed || mobileOpen ? <SidebarPromo onNavigate={onCloseMobile} /> : null}
          <a className="sidebar-help" href="tel:+94112345678" aria-label="Help: call Student Services, 011 234 5678" title="Help: 011 234 5678">
            <Icon name="phone" size={18} />
            <span className="nav-label">
              Help · 011 234 5678
            </span>
          </a>
          <button
            className="nav-link collapse-btn"
            onClick={toggleSidebar}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            aria-controls="main-nav"
          >
            <span className="nav-icon">
              <Icon name={collapsed ? 'chevronRight' : 'chevronLeft'} size={18} />
            </span>
            <span className="nav-label">Collapse sidebar</span>
          </button>
        </div>
      </aside>
    </>
  );
}

export function NotificationList({
  items,
  onSelect,
  compact,
}: {
  items: AppNotification[];
  onSelect: (n: AppNotification) => void;
  compact?: boolean;
}) {
  const { markRead } = useStore();
  return (
    <ul className={`notif-list${compact ? ' notif-list-compact' : ''}`}>
      {items.map((n) => (
        <li key={n.id} className={`notif-item${n.read ? '' : ' notif-unread'}`}>
          <button className="notif-main" onClick={() => onSelect(n)}>
            <span className={`notif-icon notif-icon-${n.type}`}>
              <Icon name={notificationIcon[n.type]} size={18} />
            </span>
            <span className="notif-content">
              <span className="notif-title">
                {!n.read && <span className="sr-only">Unread: </span>}
                {n.title}
              </span>
              <span className="notif-msg">{n.message}</span>
              <span className="notif-time">{formatRelative(n.date)}</span>
            </span>
            {!n.read && <span className="unread-dot" aria-hidden="true" />}
          </button>
          {!n.read && (
            <button className="link-btn notif-mark" onClick={() => markRead(n.id)} aria-label={`Mark “${n.title}” as read`}>
              Mark as read
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

function NotificationsMenu() {
  const { state, markRead, markAllRead } = useStore();
  const { open, setOpen, wrapRef, triggerRef } = usePopover();
  const unread = state.notifications.filter((n) => !n.read).length;
  const latest = state.notifications.slice(0, 5);

  const select = (n: AppNotification) => {
    markRead(n.id);
    setOpen(false);
    navigate(n.route);
  };

  return (
    <div className="popover-wrap" ref={wrapRef}>
      <button
        ref={triggerRef}
        className="icon-btn topbar-btn"
        aria-label={`Notifications, ${unread} unread`}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls="notif-panel"
        onClick={() => setOpen(!open)}
      >
        <Icon name="bell" size={22} />
        {unread > 0 && (
          <span className="bell-count" aria-hidden="true">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="popover popover-notif" id="notif-panel" role="dialog" aria-label="Notifications">
          <div className="popover-header">
            <h2 className="popover-title">
              Notifications <span className="muted-sm">({unread} unread)</span>
            </h2>
            <button className="link-btn" onClick={markAllRead} disabled={unread === 0}>
              Mark all as read
            </button>
          </div>
          {latest.length ? (
            <NotificationList items={latest} onSelect={select} compact />
          ) : (
            <p className="popover-empty">You have no notifications.</p>
          )}
          <div className="popover-footer">
            <a href="#/notifications" className="link-btn" onClick={() => setOpen(false)}>
              View all notifications <Icon name="arrowRight" size={16} />
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

function ProfileMenu({ onSignOut }: { onSignOut: () => void }) {
  const { open, setOpen, wrapRef, triggerRef } = usePopover();
  const initials = `${student.firstName[0]}${student.lastName[0]}`;
  return (
    <div className="popover-wrap" ref={wrapRef}>
      <button
        ref={triggerRef}
        className="profile-btn"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-controls="profile-menu"
        onClick={() => setOpen(!open)}
      >
        <span className="avatar" aria-hidden="true">
          {initials}
        </span>
        <span className="profile-text">
          <span className="profile-name">
            {student.firstName} {student.lastName}
          </span>
          <span className="profile-reg">{student.regNo}</span>
        </span>
        <Icon name="chevronDown" size={16} className="profile-chev" />
        <span className="sr-only">Open profile menu</span>
      </button>
      {open && (
        <div className="popover popover-profile" id="profile-menu">
          <div className="profile-card">
            <span className="avatar avatar-lg" aria-hidden="true">
              {initials}
            </span>
            <div>
              <p className="profile-name">
                {student.firstName} {student.lastName}
              </p>
              <p className="muted-sm">{student.regNo}</p>
              <p className="muted-sm">{student.programme}</p>
            </div>
          </div>
          <ul className="menu" role="menu" aria-label="Profile">
            <li role="none">
              <a role="menuitem" href="#/profile" className="menu-item" onClick={() => setOpen(false)}>
                <Icon name="user" size={18} /> My profile
              </a>
            </li>
            <li role="none">
              <a role="menuitem" href="#/profile?tab=settings" className="menu-item" onClick={() => setOpen(false)}>
                <Icon name="settings" size={18} /> Settings
              </a>
            </li>
            <li role="none">
              <button
                role="menuitem"
                className="menu-item menu-item-danger"
                onClick={() => {
                  setOpen(false);
                  onSignOut();
                }}
              >
                <Icon name="logout" size={18} /> Sign out
              </button>
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}

export function ThemeToggle() {
  const { state, updateSettings } = useStore();
  const dark = state.settings.theme === 'dark';
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
  return (
    <button
      className="icon-btn topbar-btn theme-btn"
      onClick={() => updateSettings({ theme: dark ? 'light' : 'dark' })}
      aria-label={label}
      title={label}
    >
      <Icon name={dark ? 'sun' : 'moon'} size={20} />
    </button>
  );
}

/** Opens the "Submit a request" form, even if the Requests page is already showing another tab. */
function openNewRequest() {
  if (window.location.hash.startsWith('#/requests')) {
    if (window.location.hash !== '#/requests') navigate('/requests');
    window.dispatchEvent(new Event('portal:new-request'));
  } else {
    navigate('/requests');
  }
}

export function Topbar({ onOpenMobile, onSignOut }: { onOpenMobile: () => void; onSignOut: () => void }) {
  return (
    <header className="topbar">
      <div className="topbar-left">
        <button className="icon-btn menu-btn" onClick={onOpenMobile} aria-label="Open navigation menu" aria-controls="main-nav">
          <Icon name="menu" size={22} />
        </button>
        <div className="topbar-brand-mobile">
          <Brand />
        </div>
        <div className="term-pill">
          <Icon name="calendar" size={16} />
          <span>
            <span className="sr-only">Current term: </span>
            <strong>{UNIVERSITY.academicYear}</strong> · {UNIVERSITY.semester}
          </span>
        </div>
      </div>
      <div className="topbar-right">
        <ThemeToggle />
        <button className="btn btn-primary btn-md topbar-cta" onClick={openNewRequest}>
          <Icon name="plus" size={18} />
          <span>New Request</span>
        </button>
        <NotificationsMenu />
        <ProfileMenu onSignOut={onSignOut} />
      </div>
    </header>
  );
}

export function SignedOutScreen() {
  const { signIn, resetDemo } = useStore();
  return (
    <main className="signed-out">
      <div className="signed-out-card">
        <span className="brand-mark brand-mark-lg" aria-hidden="true">
          <Icon name="graduation" size={30} />
        </span>
        <h1>You have signed out</h1>
        <p>
          Demo session ended. No real account is used.
        </p>
        <div className="row-gap">
          <Button onClick={signIn} icon="arrowRight">
            Return
          </Button>
          <Button
            variant="secondary"
            icon="refresh"
            onClick={() => {
              resetDemo();
            }}
          >
            Reset and return
          </Button>
        </div>
      </div>
    </main>
  );
}

export function SkipLink() {
  return (
    <a
      className="skip-link"
      href="#main-content"
      onClick={(e) => {
        e.preventDefault();
        document.getElementById('main-content')?.focus();
      }}
    >
      Skip to main content
    </a>
  );
}

export function Shell({ current, children, onSignOut }: { current: string; children: ReactNode; onSignOut: () => void }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const closeMobile = useCallback(() => setMobileOpen(false), []);
  const { state } = useStore();
  return (
    <div className={`app${state.sidebarCollapsed ? ' app-collapsed' : ''}${state.settings.largerText ? ' text-lg' : ''}`}>
      <SkipLink />
      <Sidebar current={current} mobileOpen={mobileOpen} onCloseMobile={closeMobile} />
      <div className="main-col">
        <Topbar onOpenMobile={() => setMobileOpen(true)} onSignOut={onSignOut} />
        <main id="main-content" className="content" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}
