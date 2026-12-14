# USJ – Student Self-Service Portal (HCI prototype)

An interactive, **frontend-only** prototype of a redesigned university student self-service portal, built for an HCI assignment. All data is fictional mock data; there is no backend, API, authentication or real payment processing.

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build
npm run lint
```

## What's included

| Area | Highlights |
| --- | --- |
| Dashboard | Welcome, summary cards, quick actions, registration status, deadlines, outstanding payments, recent activity, announcements |
| Course Registration | 4-step flow: choose (search, category filter, eligibility filter, live credit meter) → check (credit limits, prerequisites, timetable clashes, duplicate groups, compulsory-course warning, one-click fixes) → review (remove/edit, weekly timetable, declaration) → confirm (submitting state, double-submit guard, reference, timestamp, summary, “make changes”) |
| Fees & Payments | Overview and fee breakdown, 5-step payment flow, three demo outcomes (success / failed / pending) via the **Demo controls** on the review step, receipt download and print, pending-payment protection, transaction history |
| Examination Results | Year and semester selectors, semester, cumulative and overall GPA, grade breakdown, GPA trend, standing |
| Administrative Requests | Validated form with error summary, simulated file attachments, reference generation, tracking with filters, timeline, plain-language rejection reasons, and a “Simulate next status update” demo control |
| Notifications | Top-bar panel and full page, filters, mark as read, mark all as read, click-through navigation |
| Profile | Student details, editable contact details, display & accessibility settings, notification settings, standards used, sign-out and demo reset |
| Help & Glossary | Contact options, short FAQ and plain-language glossary; **Key terms** strips on Registration, Fees, Results and Requests explain jargon in place for first-year students |
| Staff console | Dashboard for Student Services staff (see below) |

Demo state is saved in `localStorage` (`usj-portal-demo-state-v1`). Use **Profile → Reset demo data** to restore the original sample data.

## Structure

```
src/
  data/mockData.ts     all mock data (student, courses, fees, results, requests…)
  lib/                 router (hash-based), formatting, academic rules & validation, receipts
  state/store.tsx      app state (React context) + localStorage persistence
  components/          Icon set, UI primitives (Button, Modal, Toast, Stepper…), app shell
  pages/               Dashboard, Registration, Fees, Results, Requests, Notifications, Profile, Help
  pages/staff/         Staff console: Overview, Request queue, Payment checks, Registrations, Student lookup
  data/staffData.ts    mock staff user, other students, their requests and payments, decision templates
  data/glossary.ts     glossary terms and FAQ
  index.css            design system (tokens, components, responsive, print, reduced motion)
```

## Staff console (administrative staff)

Open the profile menu (top right) and choose **Switch to staff view**, or go to `#/staff`. This is a demo role switch, not a login. Anything staff do updates the same demo data, so the student sees the result straight away.

| Page | What staff can do |
| --- | --- |
| Overview `#/staff` | Workload numbers, duplicate-payment warning, requests that need a decision (by due date, overdue flagged), payments waiting for the bank, recent staff activity |
| Request queue `#/staff/requests` | Filter and search requests, view details and history, **Start review**, **Approve** or **Decline**. Declining requires a reason, a plain-language message and a next step, using templates, with a preview of what the student will see |
| Payment checks `#/staff/payments` | Mark pending payments as **Received** or **Not received**. Duplicate pending payments are flagged. The student is notified, and the fee is reopened if the payment was not received |
| Registrations `#/staff/registrations` | Status of every student's registration and the change history (audit trail) |
| Student lookup `#/staff/students` | Find a student by name, registration number or any request/payment reference |

## Wireframes / low-fidelity prototype

- **Clickable low-fi prototype:** `public/wireframes/index.html` (served at `/wireframes/index.html`). Click outlined areas or the screen bar to move between screens. Add `?all` to show every frame on one page.
- **PNG images:** `docs/wireframes/`, with 8 individual screens (`01-dashboard.png` … `08-mobile.png`) and the report figures (`figure-1-dashboard-and-registration.png`, `figure-2-payment-and-messages.png`, `figure-3-staff-dashboard.png`). Each frame has numbered notes linking the design to the usability principles and challenges A–E.

## Accessibility notes

Semantic landmarks and a skip link; focus moves to the page heading on navigation; modals trap focus, close with Esc and return focus; all form fields are labelled with inline errors and an error summary; status always uses an icon and text, never colour alone; `aria-live` regions announce progress and toasts; visible focus rings; motion is reduced when `prefers-reduced-motion` is set; colour contrast meets 4.5:1.

### Display & accessibility options (for low-vision users)

Open the **accessibility button** in the top bar, or go to **Profile → Display & accessibility**. Choices are saved in the browser and applied before the page first renders.

| Option | What it does |
| --- | --- |
| Text size | Smaller / Larger buttons, 87.5 %–150 % (the layout reflows with no sideways scrolling down to 320 px wide) |
| Theme | Light or dark |
| High contrast | Black/white text, strong borders, thicker focus ring (starts on automatically if the OS asks for more contrast) |
| Readable font | Switches to a plain, wide system font (Verdana/Tahoma) |
| Wider spacing | Extra line, word and letter spacing (WCAG 1.4.12) |
| Underline links | Links don't rely on colour alone |
| Reduce motion | Turns off animations (also follows the OS setting) |

### Voice assistant (for blind and low-vision students)

Open the **microphone button** in the top bar. Settings are in **Profile → Voice assistant** (`#/profile?tab=voice`); the full command list is in **Help → Voice assistant** (`#/help?section=voice`). It uses the browser's built-in Web Speech API, with no extra service or library.

| Feature | What it does |
| --- | --- |
| Read aloud | Reads the page (or an open dialog, or selected text) one item at a time: headings, paragraphs, list items, table rows with their column headers, and controls with their name, type and state. The current item gets a two-colour ring and scrolls into view. Pause, resume, next, previous, stop and 4 speeds. Works in all modern browsers |
| Voice commands | Press to talk (or **Keep listening**), with a tone when the microphone opens and closes. “Go to fees”, “Click pay now”, “Turn on SMS deadline reminders”, “Focus subject” → “Type …”, “Where am I?”, “List headings”, “Read notifications”, “Bigger text”, “Dark mode”, “What can I say?”. Chrome, Edge and Safari |
| Shortcuts | <kbd>Alt</kbd>+<kbd>Shift</kbd>+ **V** listen · **R** read · **P** pause · **N**/**B** next/previous · **F** focused item · **S** stop. Pressing <kbd>Ctrl</kbd> on its own stops speech |
| Options | Voice, speed, spoken replies, announce page changes, read items on focus, keep listening, keyboard shortcuts on/off |

How it follows WCAG 2.2 AA: nothing speaks on its own unless the student turns it on, and every sound can be paused or stopped (1.4.2, 2.2.2). Every voice feature also works by keyboard and mouse (2.1.1). Shortcuts need two modifier keys and can be turned off (2.1.4). “Click …” matches the words shown on buttons (2.5.3 Label in Name). Results are announced in a polite live region without moving focus (4.1.3). The highlight uses a ring with at least 3:1 contrast and never changes text colour (1.4.11). Inside an open dialog, commands act only on that dialog. The microphone runs only after the student asks, and a privacy note explains that the browser's speech service may process the audio.
