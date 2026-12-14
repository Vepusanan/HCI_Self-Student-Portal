import { useEffect } from 'react';
import { Icon } from '../components/Icon';
import { Card, PageHeader } from '../components/ui';
import { VoiceCommandReference } from '../components/VoiceAssistant';
import { FAQ, GLOSSARY } from '../data/glossary';

export default function Help({ section }: { section?: string }) {
  useEffect(() => {
    if (section !== 'voice') return;
    // Wait a frame: the app scrolls to the top on every page change, after this effect.
    const id = requestAnimationFrame(() => document.getElementById('voice')?.scrollIntoView({ block: 'start' }));
    return () => cancelAnimationFrame(id);
  }, [section]);

  return (
    <div className="page">
      <PageHeader title="Help & Glossary" description="Plain-language answers and contacts" />

      <ul className="help-contacts" aria-label="Contact options">
        <li>
          <a className="help-contact" href="tel:+94112345678">
            <Icon name="phone" size={22} />
            <span>
              <strong>Call Student Services</strong>
              <span className="muted-sm block">011 234 5678 · Mon–Fri 9–4</span>
            </span>
          </a>
        </li>
        <li>
          <a className="help-contact" href="mailto:studentservices@usj.ac.lk">
            <Icon name="mail" size={22} />
            <span>
              <strong>Email</strong>
              <span className="muted-sm block">studentservices@usj.ac.lk</span>
            </span>
          </a>
        </li>
        <li>
          <a className="help-contact" href="#/requests">
            <Icon name="file" size={22} />
            <span>
              <strong>Submit a request</strong>
              <span className="muted-sm block">Get a reference number and track it</span>
            </span>
          </a>
        </li>
      </ul>

      <div className="dash-grid">
        <Card title="Common questions" icon="info" className="span-2">
          <div className="faq">
            {FAQ.map((f) => (
              <details key={f.q} className="faq-item">
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </Card>
        <Card title="Glossary" icon="book">
          <dl className="glossary">
            {Object.values(GLOSSARY).map((g) => (
              <div key={g.term}>
                <dt>{g.term}</dt>
                <dd>{g.short}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <div id="voice" className="span-3">
          <Card title="Voice assistant: what you can say" icon="mic">
            <p className="voice-intro">
              Open the <strong>microphone button</strong> in the top bar, or press <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>V</kbd>, then say a
              command after the tone. Use the words you can see on buttons and links. Read aloud works in all modern browsers; voice commands
              work in Chrome, Edge and Safari. Change the voice, speed and options in{' '}
              <a href="#/profile?tab=voice">Profile → Voice assistant</a>.
            </p>
            <VoiceCommandReference />
          </Card>
        </div>
      </div>
    </div>
  );
}
