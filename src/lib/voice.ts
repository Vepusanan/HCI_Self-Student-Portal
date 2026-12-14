/**
 * Voice assistant engine (no React): reads the page as a list of "blocks", describes controls the way a
 * screen reader would (name, role, state), finds controls by their visible label (WCAG 2.5.3 Label in Name)
 * and turns a spoken phrase into a command.
 *
 * Uses the Web Speech API: speechSynthesis (all modern browsers) and SpeechRecognition
 * (Chrome, Edge and Safari; not Firefox).
 */

/* ---------------- Browser support ---------------- */

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}
export interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: { length: number; [index: number]: SpeechRecognitionResultLike };
}
export interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
}
export interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

export const synthesisSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window;
export const recognitionSupported = () =>
  typeof window !== 'undefined' && Boolean(window.SpeechRecognition ?? window.webkitSpeechRecognition);
export const createRecognition = (): SpeechRecognitionLike | null => {
  const Ctor = typeof window !== 'undefined' ? (window.SpeechRecognition ?? window.webkitSpeechRecognition) : undefined;
  return Ctor ? new Ctor() : null;
};

/** English locale for speech: the browser's own if it is English, otherwise en-GB. */
export function speechLang() {
  const nav = typeof navigator !== 'undefined' ? navigator.language : '';
  return /^en\b/i.test(nav) ? nav : 'en-GB';
}

/* ---------------- Reading the page ---------------- */

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT', 'svg', 'SVG']);

/** True when an element is not presented to users (hidden, aria-hidden, closed <details>, or opted out). */
function isHiddenSelf(el: Element): boolean {
  if (SKIP_TAGS.has(el.tagName)) return true;
  if (el.getAttribute('aria-hidden') === 'true' || el.hasAttribute('hidden') || el.hasAttribute('inert') || el.hasAttribute('data-voice-skip'))
    return true;
  const style = getComputedStyle(el);
  if (style.display === 'contents') return false;
  if (style.display === 'none' || style.visibility === 'hidden') return true;
  // Content of a closed <details> has no box; checkVisibility catches it (and any hidden ancestor).
  if (typeof (el as HTMLElement).checkVisibility === 'function') return !(el as HTMLElement).checkVisibility();
  return el.getClientRects().length === 0;
}

export function isHidden(el: Element): boolean {
  return Boolean(el.closest('[aria-hidden="true"], [hidden], [inert], [data-voice-skip]')) || isHiddenSelf(el);
}

const clean = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Text a sighted user sees, plus visually hidden helper text; aria-label replaces content where set. */
export function readableText(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return node.nodeValue ?? '';
  if (node.nodeType !== Node.ELEMENT_NODE) return '';
  const el = node as Element;
  if (isHiddenSelf(el)) return '';
  const label = el.getAttribute('aria-label');
  if (label && !el.matches('section, nav, aside, main, header, footer, form, [role="region"], [role="group"], ul, ol, table'))
    return ` ${label} `;
  if (el instanceof HTMLImageElement) return ` ${el.alt} `;
  if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')) return el.checked ? ' (selected) ' : '';
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return ` ${el.value} `;
  if (el instanceof HTMLSelectElement) return ` ${el.selectedOptions[0]?.text ?? ''} `;
  let out = '';
  for (const child of Array.from(el.childNodes)) out += readableText(child);
  const display = getComputedStyle(el).display;
  return display.startsWith('inline') && display !== 'inline-block' && display !== 'inline-flex' && display !== 'inline-grid' ? out : ` ${out} `;
}

const textOf = (el: Element) => clean(readableText(el));

/** Accessible name, following the usual order: aria-labelledby, aria-label, <label>, content, title/placeholder. */
export function accessibleName(el: Element): string {
  const labelledby = el.getAttribute('aria-labelledby');
  if (labelledby) {
    const text = labelledby
      .split(/\s+/)
      .map((id) => document.getElementById(id))
      .filter(Boolean)
      .map((n) => clean((n as HTMLElement).textContent ?? ''))
      .join(' ');
    if (text) return text;
  }
  const aria = el.getAttribute('aria-label');
  if (aria) return clean(aria);
  if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement || el instanceof HTMLButtonElement) {
    const labels = el.labels ? Array.from(el.labels) : [];
    // A <label> names the control ahead of its own content (e.g. a switch whose text is only "On"/"Off").
    const fromLabel = labels.map((l) => clean(labelTextWithoutControls(l))).join(' ');
    if (fromLabel) return fromLabel;
  }
  if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement)) {
    const content = textOf(el);
    if (content) return content;
  }
  return clean(el.getAttribute('title') ?? el.getAttribute('placeholder') ?? '');
}

function labelTextWithoutControls(label: HTMLLabelElement): string {
  const copy = label.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('input, select, textarea, [aria-hidden="true"]').forEach((n) => n.remove());
  return copy.textContent ?? '';
}

function roleWord(el: Element): string {
  const role = el.getAttribute('role');
  if (role === 'switch') return 'switch';
  if (role === 'tab') return 'tab';
  if (role === 'menuitem') return 'menu item';
  if (role === 'checkbox') return 'check box';
  if (role === 'radio') return 'radio button';
  if (role === 'link') return 'link';
  if (role === 'button') return 'button';
  if (role === 'dialog' || role === 'alertdialog') return 'dialog';
  const tag = el.tagName;
  if (tag === 'A') return 'link';
  if (tag === 'BUTTON') return 'button';
  if (tag === 'SUMMARY') return 'button';
  if (tag === 'SELECT') return 'drop-down list';
  if (tag === 'TEXTAREA') return 'text area';
  if (/^H[1-6]$/.test(tag)) return `heading level ${tag[1]}`;
  if (el instanceof HTMLInputElement) {
    switch (el.type) {
      case 'checkbox':
        return 'check box';
      case 'radio':
        return 'radio button';
      case 'range':
        return 'slider';
      case 'submit':
      case 'button':
        return 'button';
      case 'file':
        return 'file upload';
      case 'search':
        return 'search field';
      default:
        return 'edit text';
    }
  }
  return '';
}

/** "Contact email, edit text, required, value name@example.com" – name, role, state and any error text. */
export function describeElement(el: Element): string {
  const parts: string[] = [];
  const name = accessibleName(el);
  const role = roleWord(el);
  if (name) parts.push(name);
  if (role) parts.push(role);

  const checked = el.getAttribute('aria-checked') ?? (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio') ? String(el.checked) : null);
  if (checked !== null) parts.push(el.getAttribute('role') === 'switch' ? (checked === 'true' ? 'on' : 'off') : checked === 'true' ? 'checked' : 'not checked');
  const expanded = el.getAttribute('aria-expanded') ?? (el.tagName === 'SUMMARY' ? String((el.parentElement as HTMLDetailsElement | null)?.open ?? false) : null);
  if (expanded !== null) parts.push(expanded === 'true' ? 'expanded' : 'collapsed');
  if (el.getAttribute('aria-pressed') === 'true') parts.push('pressed');
  if (el.getAttribute('aria-selected') === 'true') parts.push('selected');
  if (el.getAttribute('aria-current') === 'page') parts.push('current page');
  if ((el as HTMLButtonElement).disabled || el.getAttribute('aria-disabled') === 'true') parts.push('unavailable');
  if ((el as HTMLInputElement).required || el.getAttribute('aria-required') === 'true') parts.push('required');

  if (el instanceof HTMLSelectElement) parts.push(`selected: ${el.selectedOptions[0]?.text ?? 'none'}`);
  else if (el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !['checkbox', 'radio', 'submit', 'button', 'file', 'range'].includes(el.type))) {
    const value = el instanceof HTMLInputElement && el.type === 'password' ? (el.value ? 'hidden text entered' : '') : el.value;
    parts.push(value ? `value: ${value}` : 'blank');
  } else if (el instanceof HTMLInputElement && el.type === 'range') parts.push(`value ${el.value}`);

  if (el.getAttribute('aria-invalid') === 'true') parts.push('invalid entry');
  const describedby = el.getAttribute('aria-describedby');
  if (describedby) {
    const desc = describedby
      .split(/\s+/)
      .map((id) => document.getElementById(id))
      .filter((n): n is HTMLElement => Boolean(n) && !isHidden(n as Element))
      .map((n) => textOf(n))
      .join('. ');
    if (desc) parts.push(desc);
  }
  return parts.join(', ');
}

export interface ReadBlock {
  el: Element;
  text: string;
}

const TEXT_BLOCK = 'h1, h2, h3, h4, h5, h6, p, li, dt, dd, caption, figcaption, legend, summary, blockquote, label, button, a, output, th, td, [role="status"], [role="alert"], [role="button"], [role="link"], [role="switch"], [role="tab"]';
const INTERACTIVE = 'a[href], button, summary, [role="button"], [role="link"], [role="switch"], [role="tab"], [role="menuitem"], [role="checkbox"], [role="radio"]';
const FORM_CONTROL = 'input:not([type="hidden"]), select, textarea';

function rowText(tr: HTMLTableRowElement): string {
  const table = tr.closest('table');
  const cells = Array.from(tr.cells).filter((c) => !isHiddenSelf(c));
  if (tr.parentElement?.tagName === 'THEAD') return `Table columns: ${cells.map(textOf).filter(Boolean).join(', ')}`;
  const headerRow = table?.tHead?.rows[0];
  const headers = headerRow ? Array.from(headerRow.cells).map(textOf) : [];
  return cells
    .map((cell, i) => {
      const value = textOf(cell);
      const header = headers[cell.cellIndex ?? i];
      return value ? (header && header !== value ? `${header}: ${value}` : value) : '';
    })
    .filter(Boolean)
    .join('; ');
}

function blockText(el: Element): string {
  if (el instanceof HTMLTableRowElement) return rowText(el);
  if (el.matches(FORM_CONTROL) || el.matches(INTERACTIVE)) return describeElement(el);
  if (/^H[1-6]$/.test(el.tagName)) return `${textOf(el)}.`;
  return textOf(el);
}

/** Splits a region into readable blocks in reading order (headings, paragraphs, list items, rows, controls). */
export function collectBlocks(root: Element): ReadBlock[] {
  const blocks: Element[] = [];
  const seen = new Set<Element>();
  const add = (el: Element) => {
    if (!seen.has(el)) {
      seen.add(el);
      blocks.push(el);
    }
  };
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (node.nodeType === Node.TEXT_NODE) return node.nodeValue?.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      return isHiddenSelf(node as Element) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
    },
  });
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as Element;
      if (el.matches(FORM_CONTROL) && !el.closest('tr')) add(el);
      continue;
    }
    const parent = node.parentElement;
    if (!parent) continue;
    const row = parent.closest('tr');
    if (row && root.contains(row)) {
      add(row);
      continue;
    }
    const block = parent.closest(TEXT_BLOCK);
    const target = block && root.contains(block) ? block : parent;
    // A <label> for a control is read together with that control instead.
    if (target instanceof HTMLLabelElement && target.control && !isHidden(target.control)) continue;
    add(target);
  }
  // Drop blocks nested inside another block (e.g. a link inside a paragraph is read with the paragraph).
  const outer = blocks.filter((el) => !blocks.some((other) => other !== el && other.contains(el) && !(other instanceof HTMLLabelElement)));
  return outer.map((el) => ({ el, text: blockText(el) })).filter((b) => b.text);
}

/** Headings in the main content, for "list headings" and next / previous heading. */
export function pageHeadings(root: Element): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>('h1, h2, h3')).filter((h) => !isHidden(h) && textOf(h));
}

/* ---------------- Finding controls by name ---------------- */

export const normalise = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[’'`]/g, '')
    .replace(/[^a-z0-9.\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

function score(name: string, query: string): number {
  if (!name || !query) return 0;
  if (name === query) return 100;
  if (name.startsWith(`${query} `)) return 80;
  if (` ${name} `.includes(` ${query} `)) return 60;
  const words = query.split(' ');
  // Whole words only: "pay" must not match "payments".
  if (words.every((w) => ` ${name} `.includes(` ${w} `))) return 40;
  return 0;
}

/** The open modal dialog, if any: voice commands then only act inside it, like a mouse user would. */
function activeScope(): ParentNode {
  const dialogs = Array.from(document.querySelectorAll('[role="dialog"][aria-modal="true"], [role="alertdialog"], dialog[open]')).filter(
    (d) => !isHidden(d),
  );
  return dialogs[dialogs.length - 1] ?? document;
}

export type TargetKind = 'click' | 'field' | 'toggle';

const SELECTORS: Record<TargetKind, string> = {
  click: `${INTERACTIVE}, input[type="submit"], input[type="button"], input[type="checkbox"], input[type="radio"]`,
  field: 'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="button"]), select, textarea',
  toggle: '[role="switch"], [role="checkbox"], input[type="checkbox"], input[type="radio"]',
};

export interface TargetMatch {
  el: HTMLElement;
  name: string;
}

/** Best matches for a spoken name among visible controls; several only when they tie. */
export function findTargets(spoken: string, kind: TargetKind): TargetMatch[] {
  const query = normalise(spoken);
  const scored = Array.from(activeScope().querySelectorAll<HTMLElement>(SELECTORS[kind]))
    .filter((el) => !isHidden(el) && !(el as HTMLButtonElement).disabled)
    .map((el) => {
      const name = accessibleName(el);
      const visible = normalise(el.innerText ?? '');
      return { el, name, s: Math.max(score(normalise(name), query), score(visible, query)) };
    })
    .filter((m) => m.s > 0);
  if (!scored.length) return [];
  const best = Math.max(...scored.map((m) => m.s));
  const top = scored.filter((m) => m.s === best);
  // Identical names (e.g. two "Pay now" buttons) – prefer the one on screen.
  const distinct = new Set(top.map((m) => normalise(m.name)));
  if (distinct.size === 1 && top.length > 1) {
    const onScreen = top.find((m) => {
      const r = m.el.getBoundingClientRect();
      return r.bottom > 0 && r.top < window.innerHeight;
    });
    return [onScreen ?? top[0]];
  }
  return top;
}

/** Sets a field's value so React's onChange runs, as if the student had typed or picked it. */
export function setFieldValue(el: HTMLElement, text: string, append = false): string | null {
  if (el instanceof HTMLSelectElement) {
    const q = normalise(text);
    const option =
      Array.from(el.options).find((o) => normalise(o.text) === q) ??
      Array.from(el.options).find((o) => normalise(o.text).includes(q) || q.includes(normalise(o.text)));
    if (!option || option.disabled) return null;
    const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
    setter?.call(el, option.value);
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return option.text;
  }
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    const proto = el instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    const value = append && el.value ? `${el.value}${el.value.endsWith(' ') ? '' : ' '}${text}` : text;
    setter?.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return value;
  }
  return null;
}

export const isTextField = (el: Element | null): el is HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement =>
  Boolean(el && el.matches(SELECTORS.field));

/* ---------------- Spoken commands ---------------- */

interface PageEntry {
  path: string;
  label: string;
  words: string[];
}

export const STUDENT_PAGES: PageEntry[] = [
  { path: '/dashboard', label: 'Dashboard', words: ['dashboard', 'home', 'home page', 'main page', 'start'] },
  { path: '/registration', label: 'Course Registration', words: ['course registration', 'registration', 'register', 'courses', 'course', 'enrolment', 'enrollment', 'modules'] },
  { path: '/results', label: 'Examination Results', words: ['examination results', 'exam results', 'results', 'exams', 'grades', 'gpa', 'marks'] },
  { path: '/fees', label: 'Fees & Payments', words: ['fees and payments', 'fees', 'fee', 'payments', 'payment'] },
  { path: '/requests', label: 'Administrative Requests', words: ['administrative requests', 'requests', 'request', 'my requests'] },
  { path: '/notifications', label: 'Notifications', words: ['notifications', 'notification', 'alerts', 'messages', 'inbox'] },
  { path: '/help', label: 'Help & Glossary', words: ['help and glossary', 'help', 'glossary', 'faq', 'questions', 'support'] },
  { path: '/profile', label: 'My Profile', words: ['profile', 'my profile', 'account', 'my account', 'my details'] },
  { path: '/profile?tab=settings', label: 'Settings', words: ['settings', 'preferences', 'accessibility settings', 'display settings'] },
  { path: '/profile?tab=voice', label: 'Voice settings', words: ['voice settings', 'voice assistant settings', 'speech settings'] },
];

export const STAFF_PAGES: PageEntry[] = [
  { path: '/staff', label: 'Staff Overview', words: ['overview', 'staff overview', 'staff view', 'staff console', 'staff dashboard', 'dashboard', 'home'] },
  { path: '/staff/requests', label: 'Request queue', words: ['request queue', 'queue', 'requests'] },
  { path: '/staff/payments', label: 'Payment checks', words: ['payment checks', 'payments', 'payment'] },
  { path: '/staff/registrations', label: 'Registrations', words: ['registrations', 'registration'] },
  { path: '/staff/students', label: 'Student lookup', words: ['student lookup', 'students', 'lookup', 'find a student'] },
  { path: '/dashboard', label: 'Student view', words: ['student view', 'student portal'] },
];

export function matchPage(spoken: string, staff: boolean): PageEntry | undefined {
  const q = normalise(spoken).replace(/^(the|my) /, '').replace(/ (page|screen|section|tab)$/, '');
  // Staff pages first in the staff console; students can still say "staff view" (the demo role switch).
  const lists = staff ? [STAFF_PAGES, STUDENT_PAGES] : [STUDENT_PAGES, STAFF_PAGES.filter((p) => p.path === '/staff')];
  for (const list of lists) {
    const hit = list.find((p) => p.words.includes(q));
    if (hit) return hit;
  }
  return undefined;
}

export type Command =
  | { type: 'stop' }
  | { type: 'stopListening' }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'next' }
  | { type: 'previous' }
  | { type: 'repeat' }
  | { type: 'readPage' }
  | { type: 'readSelection' }
  | { type: 'readFocus' }
  | { type: 'whereAmI' }
  | { type: 'listHeadings' }
  | { type: 'heading'; dir: 1 | -1 }
  | { type: 'readNotifications' }
  | { type: 'help' }
  | { type: 'back' }
  | { type: 'scroll'; to: 'up' | 'down' | 'top' | 'bottom' }
  | { type: 'rate'; dir: 1 | -1 }
  | { type: 'textSize'; dir: 1 | -1 }
  | { type: 'theme'; value: 'light' | 'dark' }
  | { type: 'contrast'; on: boolean }
  | { type: 'close' }
  | { type: 'submit' }
  | { type: 'type'; text: string }
  | { type: 'clearField' }
  | { type: 'focusField'; name: string }
  | { type: 'setToggle'; name: string; on: boolean }
  | { type: 'click'; name: string }
  | { type: 'go'; name: string }
  | { type: 'unknown'; text: string };

/** Turns what was heard into a command. Actions on the page always need a verb ("click", "go to", "type"). */
export function parseCommand(heard: string): Command {
  const raw = heard.trim().replace(/[.!?]+$/, '');
  let t = normalise(raw).replace(/^(please|ok|okay|hey) /, '').replace(/ please$/, '');
  t = t.replace(/^(can you|could you) /, '');

  if (/^(stop|quiet|be quiet|silence|shush|stop (reading|talking|speaking)|cancel reading)$/.test(t)) return { type: 'stop' };
  if (/^(stop listening|stop voice( commands)?|go to sleep|goodbye|turn off (the )?(voice|mic|microphone)|stop (the )?mic(rophone)?)$/.test(t))
    return { type: 'stopListening' };
  if (/^(pause|pause reading|hold on|wait)$/.test(t)) return { type: 'pause' };
  if (/^(resume|continue|carry on|keep reading|resume reading|continue reading|play)$/.test(t)) return { type: 'resume' };
  if (/^(next|skip|skip ahead|next (item|paragraph|block|line))$/.test(t)) return { type: 'next' };
  if (/^(previous|go back one|previous (item|paragraph|block|line)|back one)$/.test(t)) return { type: 'previous' };
  if (/^(repeat|repeat that|say (that|it) again|again|pardon)$/.test(t)) return { type: 'repeat' };
  if (/^(read( out)?( aloud)?|read (the |this |whole |current |)(page|screen)( aloud)?|read (it|all|everything)|read to me)$/.test(t))
    return { type: 'readPage' };
  if (/^read (the )?(selection|selected( text)?|highlighted( text)?)$/.test(t)) return { type: 'readSelection' };
  if (/^(what is this|whats this|what is focused|whats focused|read (the )?(focus|focused( item)?|this|current item)|where is (my )?focus)$/.test(t))
    return { type: 'readFocus' };
  if (/^(where am i|what page (is this|am i on)|which page (is this|am i on)|what page)$/.test(t)) return { type: 'whereAmI' };
  if (/^((list|read|show)( the| all)? headings|headings|page outline|whats on (this|the) page)$/.test(t)) return { type: 'listHeadings' };
  if (/^next heading$/.test(t)) return { type: 'heading', dir: 1 };
  if (/^previous heading$/.test(t)) return { type: 'heading', dir: -1 };
  if (/^(read|check|list|any)( my| new)? (notifications|messages|alerts)$/.test(t)) return { type: 'readNotifications' };
  if (/^(what can i say|help me|commands|voice commands|list (the )?commands|show (the )?commands|what can you do|help)$/.test(t)) return { type: 'help' };
  if (/^(go back|back|previous page|navigate back)$/.test(t)) return { type: 'back' };
  if (/^(scroll|page|move) down$/.test(t)) return { type: 'scroll', to: 'down' };
  if (/^(scroll|page|move) up$/.test(t)) return { type: 'scroll', to: 'up' };
  if (/^(go to |scroll to |jump to )?(the )?top( of (the )?page)?$/.test(t)) return { type: 'scroll', to: 'top' };
  if (/^(go to |scroll to |jump to )?(the )?bottom( of (the )?page)?$/.test(t)) return { type: 'scroll', to: 'bottom' };
  if (/^((speak|read|talk) )?(faster|quicker)$|^speed up$/.test(t)) return { type: 'rate', dir: 1 };
  if (/^((speak|read|talk) )?slower$|^slow down$/.test(t)) return { type: 'rate', dir: -1 };
  if (/^((make )?(the )?text (bigger|larger)|(bigger|larger|increase) text( size)?|zoom in)$/.test(t)) return { type: 'textSize', dir: 1 };
  if (/^((make )?(the )?text smaller|(smaller|decrease|reduce) text( size)?|zoom out)$/.test(t)) return { type: 'textSize', dir: -1 };
  if (/^((switch to|turn on|use) )?dark (mode|theme)( on)?$/.test(t)) return { type: 'theme', value: 'dark' };
  if (/^((switch to|turn on|use) )?light (mode|theme)( on)?$/.test(t)) return { type: 'theme', value: 'light' };
  if (/^((turn|switch) off high contrast|high contrast off|normal contrast)$/.test(t)) return { type: 'contrast', on: false };
  if (/^((turn|switch) on high contrast|high contrast( on)?)$/.test(t)) return { type: 'contrast', on: true };
  if (/^(close|close (this|that|the) (dialog|panel|menu|window|popup)|dismiss|escape|cancel)$/.test(t)) return { type: 'close' };
  if (/^(submit|submit (the |this )?form|send (the |this )?form)$/.test(t)) return { type: 'submit' };
  if (/^(clear|clear (the |this )?(field|text|box)|delete (the |this )?text|erase)$/.test(t)) return { type: 'clearField' };

  // Commands that carry free text keep the original wording (case, @ and digits) for typing.
  let m = raw.match(/^(?:please\s+)?(?:type|enter|write|dictate|input)\s+(.+)$/i);
  if (m) return { type: 'type', text: spokenToText(m[1]) };
  m = t.match(/^(?:focus|focus on|go to field|move to field|field|fill in|fill|jump to field|edit) (?:the )?(.+?)(?: field| box)?$/);
  if (m) return { type: 'focusField', name: m[1] };
  m = t.match(/^(?:check|tick|turn on|switch on|enable|select) (?:the )?(.+?)(?: switch| option| check box| checkbox)?$/);
  if (m && /^(turn on|switch on|enable|check|tick)/.test(t)) return { type: 'setToggle', name: m[1], on: true };
  m = t.match(/^(?:uncheck|untick|turn off|switch off|disable) (?:the )?(.+?)(?: switch| option| check box| checkbox)?$/);
  if (m) return { type: 'setToggle', name: m[1], on: false };
  m = t.match(/^(?:click|press|tap|push|activate|select|choose|pick|hit)(?: on)?(?: the)? (.+?)(?: button| link| tab)?$/);
  if (m) return { type: 'click', name: m[1] };
  m = t.match(/^(?:go to|open|show|show me|take me to|navigate to|switch to|view)(?: the| my)? (.+)$/);
  if (m) return { type: 'go', name: m[1] };
  return { type: 'unknown', text: raw };
}

/** Converts dictated punctuation ("at", "dot") inside an email-like phrase. */
function spokenToText(s: string): string {
  let out = s.trim();
  if (/\b(at|dot)\b/i.test(out) && /\b(com|lk|org|net|edu|ac)\b/i.test(out)) {
    out = out
      .replace(/\s+at\s+/gi, '@')
      .replace(/\s+dot\s+/gi, '.')
      .replace(/\s+/g, '');
  }
  return out
    .replace(/\s+(full stop|period)$/i, '.')
    .replace(/\s+comma\s+/gi, ', ')
    .replace(/\s+question mark$/i, '?');
}

/* ---------------- Reference lists (shown on Help and Profile) ---------------- */

export const VOICE_COMMANDS: { group: string; items: [say: string, does: string][] }[] = [
  {
    group: 'Reading',
    items: [
      ['“Read page”', 'Reads the page from the top, one item at a time, and highlights each item'],
      ['“Pause” · “Resume”', 'Pauses and carries on from the same item'],
      ['“Next” · “Previous” · “Repeat”', 'Skips forward, goes back or says the item again'],
      ['“Stop”', 'Stops speaking'],
      ['“Read selection”', 'Reads only the text you have highlighted'],
      ['“What is this?”', 'Says the name, type and state of the focused item'],
      ['“Faster” · “Slower”', 'Changes the speaking speed'],
    ],
  },
  {
    group: 'Finding your way',
    items: [
      ['“Go to fees” · “Open results”', 'Opens a page: dashboard, registration, results, fees, requests, notifications, help, profile, settings'],
      ['“Where am I?”', 'Says the current page'],
      ['“List headings”', 'Reads the page’s headings'],
      ['“Next heading” · “Previous heading”', 'Moves focus to the next or previous heading'],
      ['“Read notifications”', 'Reads your unread notifications'],
      ['“Go back” · “Scroll down” · “Go to top”', 'Moves back a page or scrolls'],
    ],
  },
  {
    group: 'Using controls and forms',
    items: [
      ['“Click” + a button or link label', 'For example “Click pay now” or “Press continue”. Use the words you see on the button'],
      ['“Turn on” / “Turn off” + a switch label', 'For example “Turn on SMS deadline reminders”'],
      ['“Focus” + a field label', 'For example “Focus subject” moves to that field and reads it'],
      ['“Type” + text', 'Types into the focused field. Say “at” and “dot” in email addresses'],
      ['“Choose” + an option', 'Picks an option in the focused drop-down list'],
      ['“Clear field” · “Submit” · “Close”', 'Clears the field, submits the form, closes a dialog or menu'],
    ],
  },
  {
    group: 'Display',
    items: [
      ['“Bigger text” · “Smaller text”', 'Changes the text size'],
      ['“Dark mode” · “Light mode” · “High contrast”', 'Changes the colours'],
      ['“What can I say?”', 'Lists the main commands'],
      ['“Stop listening”', 'Turns the microphone off'],
    ],
  },
];

export const VOICE_SHORTCUTS: [keys: string, does: string][] = [
  ['Alt + Shift + V', 'Start or stop listening for a voice command'],
  ['Alt + Shift + R', 'Read the page (or resume if paused)'],
  ['Alt + Shift + P', 'Pause or resume reading'],
  ['Alt + Shift + N / B', 'Next or previous item while reading'],
  ['Alt + Shift + F', 'Read the focused item'],
  ['Alt + Shift + S', 'Stop speaking and listening'],
  ['Ctrl (on its own)', 'Stop speaking, as in most screen readers'],
];
