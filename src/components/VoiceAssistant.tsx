import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { navigate } from '../lib/router';
import {
  collectBlocks,
  createRecognition,
  describeElement,
  findTargets,
  isTextField,
  matchPage,
  pageHeadings,
  parseCommand,
  recognitionSupported,
  setFieldValue,
  speechLang,
  synthesisSupported,
  VOICE_COMMANDS,
  VOICE_SHORTCUTS,
  type Command,
  type SpeechRecognitionLike,
  type TargetMatch,
} from '../lib/voice';
import { FONT_SCALES, useStore, VOICE_RATES } from '../state/store';
import type { Settings } from '../types';
import { Icon } from './Icon';
import { Toggle } from './ui';

/*
 * Voice assistant for students with low vision or blindness.
 * Standards followed (WCAG 2.2 AA):
 *  - 1.4.2 Audio Control / 2.2.2 Pause, Stop, Hide: nothing speaks on its own unless the student turns it on;
 *    all speech can be paused, resumed and stopped (buttons, shortcuts, voice, or Ctrl).
 *  - 2.1.1 Keyboard: every voice feature also works with the keyboard and mouse.
 *  - 2.1.4 Character Key Shortcuts: shortcuts use Alt + Shift and can be turned off.
 *  - 2.5.3 Label in Name: "click …" matches the words shown on buttons and links.
 *  - 4.1.3 Status Messages: results are announced in a polite live region without moving focus.
 *  - 3.2.1 / 3.2.2: reading and focus announcements never change page or focus by themselves.
 *  - The microphone only runs after the student asks (press-to-talk by default) and shows a clear listening state.
 */

type ReadingState = 'idle' | 'reading' | 'paused';

interface QueueItem {
  el: Element | null;
  text: string;
}

interface VoiceApi {
  speechSupported: boolean;
  recognitionSupported: boolean;
  reading: ReadingState;
  listening: boolean;
  position: { index: number; total: number } | null;
  interim: string;
  heard: string;
  status: string;
  voices: SpeechSynthesisVoice[];
  readPage: () => void;
  readFocused: () => void;
  togglePause: () => void;
  next: () => void;
  previous: () => void;
  stop: () => void;
  toggleListening: () => void;
  stopListening: () => void;
  sample: () => void;
}

const VoiceContext = createContext<VoiceApi | null>(null);

export function useVoice(): VoiceApi {
  const ctx = useContext(VoiceContext);
  if (!ctx) throw new Error('useVoice must be used inside VoiceProvider');
  return ctx;
}

const RATE_LABELS: Record<number, string> = { 0.75: 'Slow', 1: 'Normal', 1.25: 'Fast', 1.5: 'Faster' };

function recognitionError(code: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'The microphone is blocked. Allow microphone access for this site in your browser settings, then try again.';
    case 'audio-capture':
      return 'No microphone was found. Check that one is connected.';
    case 'network':
      return 'Voice commands need an internet connection in this browser.';
    case 'no-speech':
      return 'I didn’t hear anything. Press the listen button and try again.';
    default:
      return 'Voice commands stopped working. Please try again.';
  }
}

export function VoiceProvider({ children }: { children: ReactNode }) {
  const { state, updateSettings } = useStore();
  const [reading, setReading] = useState<ReadingState>('idle');
  const [listening, setListening] = useState(false);
  const [position, setPosition] = useState<{ index: number; total: number } | null>(null);
  const [interim, setInterim] = useState('');
  const [heard, setHeard] = useState('');
  const [status, setStatusState] = useState({ text: '', n: 0 });
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  // Latest values for the engine below, which is created once and must not go stale.
  const settingsRef = useRef<Settings>(state.settings);
  const stateRef = useRef(state);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  useEffect(() => {
    settingsRef.current = state.settings;
    stateRef.current = state;
  }, [state]);
  useEffect(() => {
    voicesRef.current = voices;
  }, [voices]);

  const engine = useMemo(() => {
    const synth = synthesisSupported() ? window.speechSynthesis : null;
    let token = 0;
    // Keep the live utterance referenced: Chrome can garbage-collect it and never fire its end event.
    const live: { current: SpeechSynthesisUtterance | null } = { current: null };
    let queue: QueueItem[] = [];
    let index = 0;
    let readingState: ReadingState = 'idle';
    let highlighted: Element | null = null;
    let lastSpoken = '';
    let rec: SpeechRecognitionLike | null = null;
    let wantListening = false;
    let suspended = false;
    let audio: AudioContext | null = null;

    const setStatus = (text: string) => setStatusState((s) => ({ text, n: s.n + 1 }));
    const setRead = (r: ReadingState) => {
      readingState = r;
      setReading(r);
    };

    /** Short tone when the microphone opens and closes, so blind students know when to speak. */
    const beep = (kind: 'start' | 'end') => {
      try {
        audio ??= new AudioContext();
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        const t = audio.currentTime;
        osc.frequency.setValueAtTime(kind === 'start' ? 660 : 880, t);
        osc.frequency.linearRampToValueAtTime(kind === 'start' ? 880 : 520, t + 0.12);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.08, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
        osc.connect(gain).connect(audio.destination);
        osc.start(t);
        osc.stop(t + 0.16);
      } catch {
        /* audio cue is optional */
      }
    };

    const speakText = (text: string, onDone?: () => void) => {
      if (!synth || !text.trim()) {
        onDone?.();
        return;
      }
      const my = ++token;
      synth.cancel();
      const s = settingsRef.current;
      const u = new SpeechSynthesisUtterance(text);
      u.rate = s.voiceRate;
      u.lang = speechLang();
      const voice = voicesRef.current.find((v) => v.name === s.voiceName);
      if (voice) {
        u.voice = voice;
        u.lang = voice.lang;
      }
      u.onend = () => {
        if (token === my) onDone?.();
      };
      u.onerror = (e) => {
        if (token === my && e.error !== 'interrupted' && e.error !== 'canceled') onDone?.();
      };
      live.current = u;
      synth.speak(u);
      synth.resume(); // Chrome can get stuck paused after a cancel
    };

    const silence = () => {
      token++;
      synth?.cancel();
      live.current = null;
    };

    const highlight = (el: Element | null) => {
      highlighted?.removeAttribute('data-voice-current');
      highlighted = el;
      if (!el) return;
      el.setAttribute('data-voice-current', '');
      const r = el.getBoundingClientRect();
      if (r.top < 90 || r.bottom > window.innerHeight - 110) {
        const reduce = document.documentElement.hasAttribute('data-reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
        el.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
      }
    };

    const finish = (message = 'Finished reading.') => {
      highlight(null);
      queue = [];
      setRead('idle');
      setPosition(null);
      setStatus(message);
    };

    const readAt = (i: number) => {
      const item = queue[i];
      if (!item) {
        finish();
        return;
      }
      index = i;
      setRead('reading');
      setPosition({ index: i, total: queue.length });
      highlight(item.el && item.el.isConnected ? item.el : null);
      lastSpoken = item.text;
      speakText(item.text, () => readAt(i + 1));
    };

    const startQueue = (items: QueueItem[], what: string) => {
      if (!synth) {
        setStatus('This browser can’t read text aloud. Try Chrome, Edge or Safari.');
        return;
      }
      if (!items.length) {
        say(`There is nothing to read ${what === 'page' ? 'on this page' : 'here'}.`, true);
        return;
      }
      queue = items;
      setStatus(`Reading ${what}. ${items.length} items. Press Alt Shift P to pause, or Control to stop.`);
      readAt(0);
    };

    /** Short spoken reply + live-region status. `force` = the student asked to hear it (always spoken). */
    const say = (text: string, force = false) => {
      setStatus(text);
      if (!synth) return;
      if (!force && !settingsRef.current.voiceReplies) return;
      if (readingState === 'reading') return; // don't talk over the page being read
      lastSpoken = text;
      if (wantListening && rec && settingsRef.current.voiceContinuous) {
        // Turn the microphone off while replying so it doesn't hear itself, then listen again.
        suspended = true;
        rec.abort();
        speakText(text, () => {
          suspended = false;
          if (wantListening) beginRecognition();
        });
        return;
      }
      speakText(text);
    };

    const selectedText = () => {
      const sel = window.getSelection();
      const text = sel && !sel.isCollapsed ? sel.toString().trim() : '';
      return text;
    };

    const sentences = (text: string): QueueItem[] =>
      (text.match(/[^.!?\n]+[.!?]*\s*/g) ?? [text]).map((t) => ({ el: null, text: t.trim() })).filter((t) => t.text);

    const readRoot = (): Element | null => {
      const dialogs = Array.from(document.querySelectorAll('[role="dialog"][aria-modal="true"], [role="alertdialog"]'));
      return dialogs[dialogs.length - 1] ?? document.getElementById('main-content');
    };

    const readPage = () => {
      if (readingState === 'paused') {
        readAt(index);
        return;
      }
      const sel = selectedText();
      if (sel) {
        startQueue(sentences(sel), 'the selected text');
        return;
      }
      const root = readRoot();
      startQueue(root ? collectBlocks(root) : [], root?.id === 'main-content' ? 'page' : 'dialog');
    };

    const readSelection = () => {
      const sel = selectedText();
      if (!sel) say('No text is selected. Highlight some text first, or say read page.', true);
      else startQueue(sentences(sel), 'the selected text');
    };

    const readFocused = () => {
      const el = document.activeElement;
      if (!el || el === document.body) {
        say('Nothing is focused yet. Press Tab to move to the first item.', true);
        return;
      }
      say(describeElement(el) || 'This item has no name.', true);
    };

    const pause = () => {
      if (readingState !== 'reading') return;
      silence();
      setRead('paused');
      setStatus('Paused. Say resume, or press Alt Shift P.');
    };
    const resume = () => {
      if (readingState === 'paused') readAt(index);
      else if (readingState === 'idle') say('Nothing is paused. Say read page to start reading.');
    };
    const togglePause = () => (readingState === 'reading' ? pause() : resume());
    const step = (d: 1 | -1) => {
      if (readingState === 'idle') {
        say('Nothing is being read. Say read page to start.');
        return;
      }
      readAt(Math.min(queue.length - 1, Math.max(0, index + d)));
    };
    const stop = () => {
      const wasActive = readingState !== 'idle' || Boolean(synth?.speaking);
      silence();
      if (readingState !== 'idle') finish('Stopped reading.');
      else if (wasActive) setStatus('Stopped.');
    };

    /* ----- Listening ----- */

    const beginRecognition = () => {
      const r = createRecognition();
      if (!r) return;
      const continuous = settingsRef.current.voiceContinuous;
      r.lang = speechLang();
      r.continuous = continuous;
      r.interimResults = true;
      r.maxAlternatives = 1;
      let failed = false;
      r.onstart = () => {
        setListening(true);
        beep('start');
        setStatus(continuous ? 'Listening. Say a command, or say stop listening.' : 'Listening. Say a command.');
      };
      r.onresult = (e) => {
        let partial = '';
        let final = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const res = e.results[i];
          if (res.isFinal) final += res[0].transcript;
          else partial += res[0].transcript;
        }
        setInterim(partial);
        if (final.trim()) handleHeard(final.trim());
      };
      r.onerror = (e) => {
        if (e.error === 'aborted') return;
        if (e.error === 'no-speech' && continuous) return; // keep listening quietly
        failed = true;
        wantListening = false;
        say(recognitionError(e.error), true);
      };
      r.onend = () => {
        if (rec === r) rec = null;
        setInterim('');
        if (suspended) return;
        if (wantListening && continuous && !failed) {
          beginRecognition(); // browsers end a session after a silence; carry on
          return;
        }
        wantListening = false;
        setListening(false);
        beep('end');
      };
      rec = r;
      try {
        r.start();
      } catch {
        rec = null;
      }
    };

    const startListening = () => {
      if (!recognitionSupported()) {
        say('Voice commands aren’t available in this browser. Use Chrome, Edge or Safari. Read aloud still works.', true);
        return;
      }
      if (readingState === 'reading' && !settingsRef.current.voiceContinuous) pause();
      else if (readingState !== 'reading') silence();
      wantListening = true;
      suspended = false;
      setHeard('');
      beginRecognition();
    };

    const stopListening = () => {
      const was = wantListening || rec !== null;
      wantListening = false;
      suspended = false;
      rec?.abort();
      rec = null;
      setListening(false);
      setInterim('');
      if (was) {
        beep('end');
        setStatus('Stopped listening.');
      }
    };

    const toggleListening = () => (wantListening || rec ? stopListening() : startListening());

    /* ----- Commands ----- */

    const resolve = (matches: TargetMatch[], name: string, kind: string, act: (m: TargetMatch) => void) => {
      if (!matches.length) {
        say(`I couldn’t find a ${kind} called “${name}” on this page.`, true);
        return;
      }
      if (matches.length > 1) {
        const names = [...new Set(matches.map((m) => m.name))].slice(0, 4);
        say(`I found ${matches.length} matches: ${names.join(', ')}. Please say more of the name.`, true);
        return;
      }
      act(matches[0]);
    };

    const isStaff = () => window.location.hash.startsWith('#/staff');

    const goToPage = (path: string, label: string) => {
      navigate(path);
      if (!settingsRef.current.voiceAnnouncePages) say(`Opening ${label}.`);
    };

    const clickMatch = (m: TargetMatch) => {
      m.el.focus({ preventScroll: true });
      m.el.scrollIntoView({ block: 'nearest' });
      m.el.click();
      say(`Clicked ${m.name}.`);
    };

    const focusMatch = (m: TargetMatch) => {
      m.el.focus();
      m.el.scrollIntoView({ block: 'nearest' });
      say(describeElement(m.el), true);
    };

    const handleHeard = (text: string) => {
      setHeard(text);
      const cmd = parseCommand(text);
      // While reading with an open microphone, ignore stray sounds (often the speech itself).
      if (cmd.type === 'unknown' && readingState === 'reading') return;
      run(cmd);
    };

    const run = (cmd: Command) => {
      const s = settingsRef.current;
      switch (cmd.type) {
        case 'stop':
          stop();
          return;
        case 'stopListening':
          stopListening();
          return;
        case 'pause':
          pause();
          return;
        case 'resume':
          resume();
          return;
        case 'next':
          step(1);
          return;
        case 'previous':
          step(-1);
          return;
        case 'repeat':
          if (readingState !== 'idle') readAt(index);
          else say(lastSpoken || 'There is nothing to repeat yet.', true);
          return;
        case 'readPage':
          readPage();
          return;
        case 'readSelection':
          readSelection();
          return;
        case 'readFocus':
          readFocused();
          return;
        case 'whereAmI': {
          const title = document.getElementById('page-title')?.textContent?.trim();
          say(title ? `You are on the ${title} page${isStaff() ? ' in the staff console' : ''}.` : 'I can’t tell which page this is.', true);
          return;
        }
        case 'listHeadings': {
          const root = document.getElementById('main-content');
          const hs = root ? pageHeadings(root) : [];
          if (!hs.length) say('This page has no headings.', true);
          else startQueue([{ el: null, text: `This page has ${hs.length} headings.` }, ...hs.map((h) => ({ el: h, text: h.textContent?.trim() ?? '' }))], 'the headings');
          return;
        }
        case 'heading': {
          const root = document.getElementById('main-content');
          const hs = root ? pageHeadings(root) : [];
          if (!hs.length) {
            say('This page has no headings.', true);
            return;
          }
          const active = document.activeElement;
          let target: HTMLElement | undefined;
          if (cmd.dir === 1) target = hs.find((h) => active && active !== h && Boolean(active.compareDocumentPosition(h) & Node.DOCUMENT_POSITION_FOLLOWING)) ?? (active === document.body ? hs[0] : undefined);
          else target = [...hs].reverse().find((h) => active && active !== h && Boolean(active.compareDocumentPosition(h) & Node.DOCUMENT_POSITION_PRECEDING));
          if (!target) {
            say(cmd.dir === 1 ? 'There are no more headings below.' : 'There are no more headings above.', true);
            return;
          }
          if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
          target.focus();
          target.scrollIntoView({ block: 'center' });
          say(describeElement(target), true);
          return;
        }
        case 'readNotifications': {
          const unread = stateRef.current.notifications.filter((n) => !n.read);
          if (!unread.length) say('You have no unread notifications.', true);
          else
            startQueue(
              [
                { el: null, text: `You have ${unread.length} unread notification${unread.length === 1 ? '' : 's'}.` },
                ...unread.map((n, i) => ({ el: null, text: `${i + 1}. ${n.title}. ${n.message}` })),
              ],
              'your notifications',
            );
          return;
        }
        case 'help':
          say(
            'You can say: read page, pause, resume, next, stop. Go to, followed by a page, such as go to fees. Click, followed by a button label. Focus, followed by a field name, then type, followed by your text. Where am I. List headings. Read notifications. And stop listening. The full list is on the Help page.',
            true,
          );
          return;
        case 'back':
          window.history.back();
          say('Going back.');
          return;
        case 'scroll': {
          const behavior: ScrollBehavior = document.documentElement.hasAttribute('data-reduce-motion') ? 'auto' : 'smooth';
          if (cmd.to === 'top') window.scrollTo({ top: 0, behavior });
          else if (cmd.to === 'bottom') window.scrollTo({ top: document.body.scrollHeight, behavior });
          else window.scrollBy({ top: (cmd.to === 'down' ? 1 : -1) * window.innerHeight * 0.8, behavior });
          say(cmd.to === 'top' || cmd.to === 'bottom' ? `Moved to the ${cmd.to} of the page.` : `Scrolled ${cmd.to}.`);
          return;
        }
        case 'rate': {
          const i = Math.max(0, VOICE_RATES.indexOf(s.voiceRate));
          const nextRate = VOICE_RATES[Math.min(VOICE_RATES.length - 1, Math.max(0, i + cmd.dir))];
          if (nextRate === s.voiceRate) {
            say(cmd.dir === 1 ? 'This is already the fastest speed.' : 'This is already the slowest speed.');
            return;
          }
          settingsRef.current = { ...s, voiceRate: nextRate };
          updateSettings({ voiceRate: nextRate });
          if (readingState === 'reading') readAt(index);
          else say(`Speed set to ${RATE_LABELS[nextRate].toLowerCase()}.`);
          return;
        }
        case 'textSize': {
          const i = Math.max(0, FONT_SCALES.indexOf(stateRef.current.settings.fontScale));
          const n = Math.min(FONT_SCALES.length - 1, Math.max(0, i + cmd.dir));
          if (n === i) say(cmd.dir === 1 ? 'Text is already at the largest size.' : 'Text is already at the smallest size.');
          else {
            updateSettings({ fontScale: FONT_SCALES[n] });
            say(`Text size ${Math.round(FONT_SCALES[n] * 100)} percent.`);
          }
          return;
        }
        case 'theme':
          updateSettings({ theme: cmd.value });
          say(`${cmd.value === 'dark' ? 'Dark' : 'Light'} mode on.`);
          return;
        case 'contrast':
          updateSettings({ highContrast: cmd.on });
          say(`High contrast ${cmd.on ? 'on' : 'off'}.`);
          return;
        case 'close':
          (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
          say('Closed.');
          return;
        case 'submit': {
          const focusedForm = document.activeElement?.closest('form');
          const forms = Array.from(document.querySelectorAll<HTMLFormElement>('#main-content form, [role="dialog"] form')).filter(
            (f) => f.getClientRects().length > 0,
          );
          const form = focusedForm ?? (forms.length === 1 ? forms[0] : null);
          if (!form) say('Move to a field in the form first, or say click and the button name.', true);
          else {
            form.requestSubmit();
            say('Form submitted.');
          }
          return;
        }
        case 'type':
        case 'clearField': {
          const el = document.activeElement as HTMLElement | null;
          if (!isTextField(el)) {
            say('First move to a text field. For example, say focus subject.', true);
            return;
          }
          if (cmd.type === 'clearField') {
            setFieldValue(el, '');
            say('Field cleared.');
          } else {
            const result = setFieldValue(el, cmd.text, !(el instanceof HTMLSelectElement));
            if (result === null) say(`“${cmd.text}” isn’t one of the options.`, true);
            else say(el instanceof HTMLSelectElement ? `Selected ${result}.` : `Typed ${cmd.text}.`);
          }
          return;
        }
        case 'focusField':
          resolve(findTargets(cmd.name, 'field'), cmd.name, 'field', focusMatch);
          return;
        case 'setToggle':
          resolve(findTargets(cmd.name, 'toggle'), cmd.name, 'switch or check box', (m) => {
            const state = m.el.getAttribute('aria-checked') ?? String((m.el as HTMLInputElement).checked);
            if ((state === 'true') === cmd.on) say(`${m.name} is already ${cmd.on ? 'on' : 'off'}.`, true);
            else {
              m.el.focus({ preventScroll: true });
              m.el.click();
              say(`${m.name} turned ${cmd.on ? 'on' : 'off'}.`);
            }
          });
          return;
        case 'click': {
          const focused = document.activeElement;
          if (focused instanceof HTMLSelectElement) {
            const picked = setFieldValue(focused, cmd.name);
            if (picked) {
              say(`Selected ${picked}.`);
              return;
            }
          }
          const clicks = findTargets(cmd.name, 'click');
          if (clicks.length) resolve(clicks, cmd.name, 'button or link', clickMatch);
          else {
            const fields = findTargets(cmd.name, 'field');
            if (fields.length) resolve(fields, cmd.name, 'field', focusMatch);
            else {
              const page = matchPage(cmd.name, isStaff());
              if (page) goToPage(page.path, page.label);
              else say(`I couldn’t find a button or link called “${cmd.name}” on this page.`, true);
            }
          }
          return;
        }
        case 'go': {
          const page = matchPage(cmd.name, isStaff());
          if (page) {
            goToPage(page.path, page.label);
            return;
          }
          const clicks = findTargets(cmd.name, 'click');
          if (clicks.length) resolve(clicks, cmd.name, 'button or link', clickMatch);
          else say(`I couldn’t find a page or button called “${cmd.name}”. Say what can I say to hear the commands.`, true);
          return;
        }
        case 'unknown':
          say(`Sorry, I didn’t understand “${cmd.text}”. Say what can I say to hear the commands.`, true);
          return;
      }
    };

    const sample = () => say(`This is how I sound at ${RATE_LABELS[settingsRef.current.voiceRate]?.toLowerCase() ?? 'normal'} speed.`, true);

    const teardown = () => {
      wantListening = false;
      rec?.abort();
      silence();
      highlight(null);
    };

    /** Called when the page changes: the old page's blocks are gone. */
    const pageChanged = () => {
      if (readingState !== 'idle') {
        silence();
        finish('Stopped reading because the page changed.');
      }
    };

    const isBusy = () => readingState === 'reading' || Boolean(synth?.speaking);

    return {
      speakText,
      readPage,
      readFocused,
      togglePause,
      next: () => step(1),
      previous: () => step(-1),
      stop,
      toggleListening,
      stopListening,
      sample,
      teardown,
      pageChanged,
      isBusy,
      isReading: () => readingState === 'reading',
      setStatus,
    };
  }, [updateSettings]);

  useEffect(() => engine.teardown, [engine]);

  // Load the installed English voices (they arrive asynchronously in Chrome).
  useEffect(() => {
    if (!synthesisSupported()) return;
    const synth = window.speechSynthesis;
    const load = () => setVoices(synth.getVoices().filter((v) => /^en\b/i.test(v.lang)));
    load();
    synth.addEventListener('voiceschanged', load);
    return () => synth.removeEventListener('voiceschanged', load);
  }, []);

  // Page changes: stop reading the old page; optionally say the new page's name.
  useEffect(() => {
    let last = window.location.hash.split('?')[0];
    let timer = 0;
    const onChange = () => {
      const path = window.location.hash.split('?')[0];
      if (path === last) return;
      last = path;
      engine.pageChanged();
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const s = settingsRef.current;
        if (!s.voiceAnnouncePages) return;
        const title = document.getElementById('page-title');
        // "Read items on focus" already says the heading when focus moves to it.
        if (s.voiceSpeakFocus && document.activeElement === title) return;
        const text = title?.textContent?.trim();
        if (text) engine.speakText(`${text} page`);
      }, 250);
    };
    window.addEventListener('hashchange', onChange);
    return () => {
      window.removeEventListener('hashchange', onChange);
      window.clearTimeout(timer);
    };
  }, [engine]);

  // Optional: say each item as it receives keyboard focus.
  const speakFocus = state.settings.voiceSpeakFocus;
  useEffect(() => {
    if (!speakFocus) return;
    const onFocus = (e: FocusEvent) => {
      const el = e.target as Element | null;
      if (!el || el === document.body || engine.isReading()) return;
      const text = describeElement(el);
      if (text) engine.speakText(text);
    };
    document.addEventListener('focusin', onFocus);
    return () => document.removeEventListener('focusin', onFocus);
  }, [speakFocus, engine]);

  // Keyboard shortcuts (Alt + Shift + letter; uses the physical key so it works with macOS Option).
  const shortcuts = state.settings.voiceShortcuts;
  useEffect(() => {
    let ctrlAlone = false;
    const onDown = (e: KeyboardEvent) => {
      ctrlAlone = e.key === 'Control' && !e.repeat && !e.altKey && !e.shiftKey && !e.metaKey;
      if (!shortcuts || !e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey) return;
      const actions: Record<string, () => void> = {
        KeyV: engine.toggleListening,
        KeyR: engine.readPage,
        KeyP: engine.togglePause,
        KeyN: engine.next,
        KeyB: engine.previous,
        KeyF: engine.readFocused,
        KeyS: () => {
          engine.stop();
          engine.stopListening();
        },
      };
      const action = actions[e.code];
      if (action) {
        e.preventDefault();
        action();
      }
    };
    // Pressing and releasing Ctrl on its own stops speech, as in NVDA, JAWS and VoiceOver.
    const onUp = (e: KeyboardEvent) => {
      if (e.key === 'Control' && ctrlAlone && engine.isBusy()) engine.stop();
      ctrlAlone = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [shortcuts, engine]);

  const api = useMemo<VoiceApi>(
    () => ({
      speechSupported: synthesisSupported(),
      recognitionSupported: recognitionSupported(),
      reading,
      listening,
      position,
      interim,
      heard,
      status: status.text,
      voices,
      readPage: engine.readPage,
      readFocused: engine.readFocused,
      togglePause: engine.togglePause,
      next: engine.next,
      previous: engine.previous,
      stop: engine.stop,
      toggleListening: engine.toggleListening,
      stopListening: engine.stopListening,
      sample: engine.sample,
    }),
    [reading, listening, position, interim, heard, status.text, voices, engine],
  );

  return (
    <VoiceContext.Provider value={api}>
      {children}
      <VoiceBar />
      {/* One polite live region for every voice status (4.1.3). The alternating space makes repeats announce again. */}
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {status.text}
        {status.n % 2 ? ' ' : ''}
      </div>
    </VoiceContext.Provider>
  );
}

/** Floating controls shown only while reading or listening, so speech can always be paused or stopped. */
function VoiceBar() {
  const v = useVoice();
  if (v.reading === 'idle' && !v.listening) return null;
  const readingActive = v.reading !== 'idle';
  return (
    <div className="voice-bar" role="region" aria-label="Voice assistant controls">
      <span className={`voice-bar-icon${v.listening ? ' voice-bar-listening' : ''}`} aria-hidden="true">
        <Icon name={v.listening ? 'mic' : v.reading === 'paused' ? 'pause' : 'volume'} size={20} />
      </span>
      <div className="voice-bar-text">
        <strong>{v.listening ? 'Listening…' : v.reading === 'paused' ? 'Paused' : 'Reading aloud'}</strong>
        <span className="voice-bar-detail">
          {v.listening
            ? v.interim || (v.heard ? `Heard: “${v.heard}”` : 'Say a command, e.g. “go to fees”')
            : v.position
              ? `Item ${v.position.index + 1} of ${v.position.total}`
              : ''}
        </span>
      </div>
      <div className="voice-bar-actions">
        {readingActive && (
          <>
            <button type="button" className="icon-btn" onClick={v.previous} aria-label="Previous item" title="Previous item (Alt+Shift+B)">
              <Icon name="skipBack" size={18} />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={v.togglePause}
              aria-label={v.reading === 'paused' ? 'Resume reading' : 'Pause reading'}
              title={`${v.reading === 'paused' ? 'Resume' : 'Pause'} (Alt+Shift+P)`}
            >
              <Icon name={v.reading === 'paused' ? 'play' : 'pause'} size={18} />
            </button>
            <button type="button" className="icon-btn" onClick={v.next} aria-label="Next item" title="Next item (Alt+Shift+N)">
              <Icon name="skipForward" size={18} />
            </button>
            <button type="button" className="icon-btn" onClick={v.stop} aria-label="Stop reading" title="Stop (Ctrl)">
              <Icon name="stop" size={18} />
            </button>
          </>
        )}
        {v.listening && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={v.stopListening}>
            <Icon name="micOff" size={16} /> Stop listening
          </button>
        )}
      </div>
    </div>
  );
}

/** Top-bar button and panel: read aloud and voice commands in one place. */
export function VoiceAssistantButton() {
  const v = useVoice();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector<HTMLElement>('.voice-panel-body button:not(:disabled)')?.focus();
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

  const close = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };
  const label = v.listening ? 'Voice assistant, listening' : v.reading === 'reading' ? 'Voice assistant, reading aloud' : 'Voice assistant';

  return (
    <div className="popover-wrap" ref={wrapRef}>
      <button
        ref={triggerRef}
        type="button"
        className={`icon-btn topbar-btn${v.listening ? ' voice-trigger-live' : ''}`}
        aria-label={label}
        title="Voice assistant (Alt+Shift+V to speak a command)"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls="voice-panel"
        onClick={() => setOpen(!open)}
      >
        <Icon name="mic" size={22} />
        {(v.listening || v.reading === 'reading') && <span className="voice-dot" aria-hidden="true" />}
      </button>
      {open && (
        <div className="popover popover-voice" id="voice-panel" role="dialog" aria-labelledby="voice-title" ref={panelRef}>
          <div className="popover-header">
            <h2 className="popover-title" id="voice-title">
              Voice assistant
            </h2>
            <button type="button" className="icon-btn icon-btn-sm" aria-label="Close voice assistant" onClick={close}>
              <Icon name="x" size={18} />
            </button>
          </div>
          <div className="popover-body voice-panel-body">
            <section aria-labelledby="voice-read-h" className="voice-section">
              <h3 id="voice-read-h" className="voice-h">
                Read aloud
              </h3>
              {v.speechSupported ? (
                <div className="voice-actions">
                  <button type="button" className="btn btn-secondary btn-md" onClick={v.readPage}>
                    <Icon name="volume" size={18} />
                    <span>{v.reading === 'paused' ? 'Resume reading' : 'Read this page'}</span>
                  </button>
                  <button type="button" className="btn btn-secondary btn-md" onClick={v.togglePause} disabled={v.reading === 'idle'}>
                    <Icon name={v.reading === 'paused' ? 'play' : 'pause'} size={18} />
                    <span>{v.reading === 'paused' ? 'Resume' : 'Pause'}</span>
                  </button>
                  <button type="button" className="btn btn-secondary btn-md" onClick={v.stop} disabled={v.reading === 'idle'}>
                    <Icon name="stop" size={18} />
                    <span>Stop</span>
                  </button>
                </div>
              ) : (
                <p className="voice-note">This browser can’t read text aloud. Try Chrome, Edge or Safari.</p>
              )}
              <p className="muted-sm">Select text first to read only that part.</p>
            </section>

            <section aria-labelledby="voice-cmd-h" className="voice-section">
              <h3 id="voice-cmd-h" className="voice-h">
                Voice commands
              </h3>
              {v.recognitionSupported ? (
                <>
                  <button type="button" className={`btn btn-md btn-block ${v.listening ? 'btn-secondary' : 'btn-primary'}`} onClick={v.toggleListening}>
                    <Icon name={v.listening ? 'micOff' : 'mic'} size={18} />
                    <span>{v.listening ? 'Stop listening' : 'Start listening'}</span>
                  </button>
                  <p className="muted-sm">
                    Try “Go to fees”, “Read page”, “Click pay now” or “What can I say?”. Shortcut: <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>V</kbd>.
                  </p>
                </>
              ) : (
                <p className="voice-note">Voice commands aren’t available in this browser. Use Chrome, Edge or Safari. Read aloud still works.</p>
              )}
              {(v.status || v.heard) && (
                <div className="voice-status">
                  {v.heard && (
                    <p>
                      <span className="muted-sm">Heard:</span> “{v.heard}”
                    </p>
                  )}
                  {v.status && <p>{v.status}</p>}
                </div>
              )}
            </section>

            <p className="voice-privacy">
              <Icon name="lock" size={14} /> The microphone is only on while “Listening” shows. Your browser may send what you say to its speech
              service to turn it into text. The portal doesn’t record or keep audio.
            </p>
          </div>
          <div className="popover-footer voice-footer">
            <a href="#/help?section=voice" className="link-btn" onClick={() => setOpen(false)}>
              All commands
            </a>
            <a href="#/profile?tab=voice" className="link-btn" onClick={() => setOpen(false)}>
              <Icon name="settings" size={15} /> Voice settings
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

const VOICE_TOGGLES: { key: 'voiceReplies' | 'voiceAnnouncePages' | 'voiceSpeakFocus' | 'voiceContinuous' | 'voiceShortcuts'; label: string; description: string }[] = [
  { key: 'voiceReplies', label: 'Spoken replies', description: 'Say what happened after each command. Turn off if your screen reader already reads them.' },
  { key: 'voiceAnnouncePages', label: 'Announce page changes', description: 'Say the page name when a new page opens.' },
  { key: 'voiceSpeakFocus', label: 'Read items on focus', description: 'Say each button, link or field as you Tab to it. Not needed with a screen reader.' },
  { key: 'voiceContinuous', label: 'Keep listening', description: 'Stay ready for more commands until you say “stop listening”. Off: press to talk, one command at a time.' },
  { key: 'voiceShortcuts', label: 'Keyboard shortcuts', description: 'Alt + Shift + V, R, P, N, B, F and S. Turn off if they clash with other software.' },
];

/** Voice preferences. Used on the Profile page. */
export function VoiceOptions({ idPrefix }: { idPrefix: string }) {
  const { state, updateSettings } = useStore();
  const v = useVoice();
  const s = state.settings;

  return (
    <div className="voice-options">
      {!v.speechSupported && <p className="voice-note">This browser can’t read text aloud. Try Chrome, Edge or Safari.</p>}
      <div className="voice-top">
        <fieldset className="theme-field">
          <legend className="toggle-label">Speaking speed</legend>
          <div className="segmented">
            {VOICE_RATES.map((r) => (
              <label key={r} className={`segment${s.voiceRate === r ? ' segment-on' : ''}`}>
                <input type="radio" name={`${idPrefix}-rate`} value={r} checked={s.voiceRate === r} onChange={() => updateSettings({ voiceRate: r })} />
                {RATE_LABELS[r]}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="field voice-field">
          <label htmlFor={`${idPrefix}-voice`} className="toggle-label">
            Voice
          </label>
          <div className="voice-pick">
            <select id={`${idPrefix}-voice`} value={s.voiceName} onChange={(e) => updateSettings({ voiceName: e.target.value })} disabled={!v.speechSupported}>
              <option value="">Browser default</option>
              {v.voices.map((voice) => (
                <option key={voice.name} value={voice.name}>
                  {voice.name} ({voice.lang})
                </option>
              ))}
            </select>
            <button type="button" className="btn btn-secondary btn-md" onClick={v.sample} disabled={!v.speechSupported}>
              <Icon name="play" size={16} />
              <span>Test voice</span>
            </button>
          </div>
        </div>
      </div>
      <div className="settings-list">
        {VOICE_TOGGLES.map((t) => (
          <Toggle
            key={t.key}
            id={`${idPrefix}-${t.key}`}
            label={t.label}
            description={t.description}
            checked={s[t.key]}
            onChange={(value) => updateSettings({ [t.key]: value })}
          />
        ))}
      </div>
    </div>
  );
}

/** Compact entry point inside the Accessibility panel. */
export function VoiceQuickActions({ onNavigate }: { onNavigate: () => void }) {
  const v = useVoice();
  return (
    <div className="a11y-voice">
      <h3 className="toggle-label">Voice assistant</h3>
      <p className="field-hint">Reads pages aloud and takes spoken commands. Also on the microphone button in the top bar.</p>
      <div className="row-gap">
        {v.speechSupported && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={v.readPage}>
            <Icon name="volume" size={16} />
            <span>Read this page</span>
          </button>
        )}
        <a href="#/profile?tab=voice" className="link-btn" onClick={onNavigate}>
          <Icon name="settings" size={15} /> Voice settings
        </a>
      </div>
    </div>
  );
}

/** Full list of spoken commands and keyboard shortcuts (Help page and Profile). */
export function VoiceCommandReference() {
  return (
    <div className="voice-ref">
      {VOICE_COMMANDS.map((g) => (
        <div key={g.group} className="voice-ref-group">
          <h3 className="voice-h">{g.group}</h3>
          <dl className="voice-ref-list">
            {g.items.map(([say, does]) => (
              <div key={say}>
                <dt>{say}</dt>
                <dd>{does}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
      <div className="voice-ref-group">
        <h3 className="voice-h">Keyboard shortcuts</h3>
        <dl className="voice-ref-list">
          {VOICE_SHORTCUTS.map(([keys, does]) => (
            <div key={keys}>
              <dt>
                <kbd>{keys}</kbd>
              </dt>
              <dd>{does}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
