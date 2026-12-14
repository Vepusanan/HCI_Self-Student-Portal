import { useEffect, useState, type FormEvent } from 'react';
import { DisplayOptions } from '../components/DisplayOptions';
import { VoiceOptions } from '../components/VoiceAssistant';
import { Button, Card, ConfirmDialog, describedBy, Field, PageHeader, Toggle, useToast } from '../components/ui';
import { student, UNIVERSITY } from '../data/mockData';
import { navigate } from '../lib/router';
import { useStore } from '../state/store';

export default function Profile({ tab }: { tab: 'details' | 'settings' | 'voice' }) {
  const { state, updateSettings, resetDemo } = useStore();
  const toast = useToast();
  const [email, setEmail] = useState(state.settings.contactEmail);
  const [phone, setPhone] = useState(state.settings.phone);
  const [errors, setErrors] = useState<{ email?: string; phone?: string }>({});
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (tab === 'details') return;
    // Wait a frame: the app scrolls to the top on every page change, after this effect.
    const id = requestAnimationFrame(() => document.getElementById(tab === 'voice' ? 'voice-settings' : 'settings')?.scrollIntoView({ block: 'start' }));
    return () => cancelAnimationFrame(id);
  }, [tab]);

  const save = (e: FormEvent) => {
    e.preventDefault();
    const errs: typeof errors = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errs.email = 'Use the format name@example.com.';
    if (!/^\+?[\d\s-]{9,16}$/.test(phone.trim())) errs.phone = '9–15 digits, e.g. +94 77 123 4567.';
    setErrors(errs);
    if (Object.keys(errs).length) {
      document.getElementById(errs.email ? 'p-email' : 'p-phone')?.focus();
      return;
    }
    updateSettings({ contactEmail: email.trim(), phone: phone.trim() });
    toast({ tone: 'success', title: 'Contact details saved', message: 'Saved on this device.' });
  };

  const details: [string, string][] = [
    ['Full name', `${student.firstName} ${student.lastName}`],
    ['Registration number', student.regNo],
    ['Programme', student.programme],
    ['Faculty', student.faculty],
    ['Department', student.department],
    ['Academic year', `${UNIVERSITY.academicYear} · ${student.level}`],
    ['University email', student.email],
    ['Intake', student.intake],
    ['Academic advisor', student.advisor],
  ];

  return (
    <div className="page">
      <PageHeader title="My Profile" />
      <div className="dash-grid">
        <Card title="Student details" icon="user" className="span-2">
          <dl className="detail-list detail-list-2">
            {details.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <Button variant="secondary" size="sm" onClick={() => navigate('/requests')}>
            Request a correction
          </Button>
        </Card>

        <Card title="Contact details" icon="mail">
          <form onSubmit={save} noValidate>
            <Field label="Contact email" htmlFor="p-email" error={errors.email}>
              <input
                id="p-email"
                type="email"
                autoComplete="email"
                value={email}
                aria-invalid={errors.email ? true : undefined}
                aria-describedby={describedBy('p-email', false, errors.email)}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
            <Field label="Mobile number" htmlFor="p-phone" error={errors.phone}>
              <input
                id="p-phone"
                type="tel"
                autoComplete="tel"
                value={phone}
                aria-invalid={errors.phone ? true : undefined}
                aria-describedby={describedBy('p-phone', false, errors.phone)}
                onChange={(e) => setPhone(e.target.value)}
              />
            </Field>
            <Button type="submit">Save</Button>
          </form>
        </Card>

        <div id="settings" className="span-3">
          <Card title="Display & accessibility" icon="accessibility">
            <DisplayOptions idPrefix="profile" />
          </Card>
        </div>

        <div id="voice-settings" className="span-3">
          <Card
            title="Voice assistant"
            icon="mic"
            action={
              <a href="#/help?section=voice" className="link-btn">
                All voice commands
              </a>
            }
          >
            <VoiceOptions idPrefix="profile" />
          </Card>
        </div>

        <Card title="Notifications" icon="bell" className="span-3">
          <div className="settings-list">
            <Toggle
              id="s-email"
              label="Email notifications"
              description="Payment, request and registration updates."
              checked={state.settings.emailNotifications}
              onChange={(v) => {
                updateSettings({ emailNotifications: v });
                toast({ tone: 'info', title: `Email notifications turned ${v ? 'on' : 'off'}` });
              }}
            />
            <Toggle
              id="s-sms"
              label="SMS deadline reminders"
              description="3 days before each deadline."
              checked={state.settings.smsNotifications}
              onChange={(v) => {
                updateSettings({ smsNotifications: v });
                toast({ tone: 'info', title: `SMS reminders turned ${v ? 'on' : 'off'}` });
              }}
            />
          </div>
        </Card>

        <Card title="Accessibility standards" icon="shield" className="span-2">
          <dl className="std-list">
            <div>
              <dt>WCAG 2.2</dt>
              <dd>Target: Level AA.</dd>
            </div>
            <div>
              <dt>ISO 9241-210</dt>
              <dd>Human-centred design process.</dd>
            </div>
            <div>
              <dt>Section 508</dt>
              <dd>US federal ICT requirement – used as a reference only, not Sri Lankan law.</dd>
            </div>
          </dl>
        </Card>

        <Card title="Demo data" icon="refresh">
          <p className="muted-sm demo-note">Saved in this browser only.</p>
          <Button variant="danger" icon="refresh" onClick={() => setConfirmReset(true)}>
            Reset demo data
          </Button>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmReset}
        title="Reset all demo data?"
        tone="danger"
        message={<p>All demo changes will be cleared. This can't be undone.</p>}
        confirmLabel="Reset"
        cancelLabel="Cancel"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          setConfirmReset(false);
          resetDemo();
          setEmail(student.email);
          setPhone(student.phone);
          toast({ tone: 'success', title: 'Demo data reset', message: 'Sample data restored.' });
          navigate('/dashboard');
        }}
      />
    </div>
  );
}
