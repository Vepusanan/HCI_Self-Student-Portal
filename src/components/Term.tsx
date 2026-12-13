import { useId, useState } from 'react';
import { GLOSSARY, type GlossaryKey } from '../data/glossary';
import { Icon } from './Icon';

/**
 * "Key terms" strip: each term is a toggle button that reveals a one-line plain-language definition in place,
 * so first-year students never have to leave the task to understand a word (recognition rather than recall).
 */
export function TermStrip({ keys, label = 'Key terms' }: { keys: GlossaryKey[]; label?: string }) {
  const [open, setOpen] = useState<GlossaryKey | null>(null);
  const id = useId();
  const g = open ? GLOSSARY[open] : null;
  return (
    <div className="term-strip">
      <div className="term-row" role="group" aria-label={label}>
        <span className="term-label">
          <Icon name="info" size={15} /> {label}:
        </span>
        {keys.map((k) => (
          <button
            key={k}
            type="button"
            className={`term-btn${open === k ? ' term-btn-on' : ''}`}
            aria-expanded={open === k}
            aria-controls={id}
            onClick={() => setOpen(open === k ? null : k)}
            onKeyDown={(e) => e.key === 'Escape' && setOpen(null)}
          >
            {GLOSSARY[k].term}
          </button>
        ))}
        <a className="term-more" href="#/help">
          All terms
        </a>
      </div>
      <div id={id} aria-live="polite">
        {g && (
          <p className="term-def">
            <strong>{g.term}:</strong> {g.short}
          </p>
        )}
      </div>
    </div>
  );
}
