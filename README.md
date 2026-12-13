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
| Profile | Student details, editable contact details, notification and larger-text settings, sign-out and demo reset |

Demo state is saved in `localStorage` (`usj-portal-demo-state-v1`). Use **Profile → Reset demo data** to restore the original sample data.

## Structure

```
src/
  data/mockData.ts     all mock data (student, courses, fees, results, requests…)
  lib/                 router (hash-based), formatting, academic rules & validation, receipts
  state/store.tsx      app state (React context) + localStorage persistence
  components/          Icon set, UI primitives (Button, Modal, Toast, Stepper…), app shell
  pages/               Dashboard, Registration, Fees, Results, Requests, Notifications, Profile
  index.css            design system (tokens, components, responsive, print, reduced motion)
```

## Accessibility notes

Semantic landmarks and a skip link; focus moves to the page heading on navigation; modals trap focus, close with Esc and return focus; all form fields are labelled with inline errors and an error summary; status always uses an icon and text, never colour alone; `aria-live` regions announce progress and toasts; visible focus rings; motion is reduced when `prefers-reduced-motion` is set; colour contrast meets 4.5:1.
