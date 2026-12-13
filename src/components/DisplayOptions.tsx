import { FONT_SCALES, useStore } from '../state/store';
import type { Settings } from '../types';
import { Icon } from './Icon';
import { Toggle } from './ui';

type BoolKey = 'highContrast' | 'readableFont' | 'textSpacing' | 'underlineLinks' | 'reduceMotion';

const OPTIONS: { key: BoolKey; label: string; description: string }[] = [
  { key: 'highContrast', label: 'High contrast', description: 'Stronger colours and borders.' },
  { key: 'readableFont', label: 'Readable font', description: 'Plain, wide letter shapes.' },
  { key: 'textSpacing', label: 'Wider spacing', description: 'More space between lines, words and letters.' },
  { key: 'underlineLinks', label: 'Underline links', description: 'Makes links easier to spot.' },
  { key: 'reduceMotion', label: 'Reduce motion', description: 'Turns off animations.' },
];

const DISPLAY_DEFAULTS: Pick<Settings, 'fontScale' | BoolKey> = {
  fontScale: 1,
  highContrast: false,
  readableFont: false,
  textSpacing: false,
  underlineLinks: false,
  reduceMotion: false,
};

/** Text size: smaller / larger buttons with the current size announced politely. */
export function TextSizeControl({ idPrefix }: { idPrefix: string }) {
  const { state, updateSettings } = useStore();
  const scale = state.settings.fontScale;
  const i = Math.max(0, FONT_SCALES.indexOf(scale));
  const atMin = i === 0;
  const atMax = i === FONT_SCALES.length - 1;
  const set = (n: number) => updateSettings({ fontScale: FONT_SCALES[Math.min(FONT_SCALES.length - 1, Math.max(0, n))] });

  // aria-disabled (not disabled) keeps keyboard focus on the button at the limits.
  return (
    <div className="ts-group" role="group" aria-labelledby={`${idPrefix}-ts-label`}>
      <span className="toggle-label" id={`${idPrefix}-ts-label`}>
        Text size
      </span>
      <div className="ts-controls">
        <button
          type="button"
          className="btn btn-secondary btn-sm ts-btn"
          aria-disabled={atMin}
          onClick={() => !atMin && set(i - 1)}
        >
          <span className="ts-a ts-a-sm" aria-hidden="true">
            A
          </span>
          Smaller
        </button>
        <output className="ts-value" aria-live="polite" aria-label={`Text size ${Math.round(scale * 100)} percent`}>
          {Math.round(scale * 100)}%
        </output>
        <button
          type="button"
          className="btn btn-secondary btn-sm ts-btn"
          aria-disabled={atMax}
          onClick={() => !atMax && set(i + 1)}
        >
          <span className="ts-a ts-a-lg" aria-hidden="true">
            A
          </span>
          Larger
        </button>
      </div>
      <div className="ts-steps" aria-hidden="true">
        {FONT_SCALES.map((s, n) => (
          <span key={s} className={n <= i ? 'on' : ''} />
        ))}
      </div>
    </div>
  );
}

/** All display and accessibility preferences. Used in the top-bar panel and on the Profile page. */
export function DisplayOptions({ idPrefix }: { idPrefix: string }) {
  const { state, updateSettings } = useStore();
  const s = state.settings;
  const changed = (Object.keys(DISPLAY_DEFAULTS) as (keyof typeof DISPLAY_DEFAULTS)[]).some((k) => s[k] !== DISPLAY_DEFAULTS[k]);

  return (
    <div className="display-options">
      <div className="display-top">
        <TextSizeControl idPrefix={idPrefix} />
        <fieldset className="theme-field">
          <legend className="toggle-label">Theme</legend>
          <div className="segmented">
            {(['light', 'dark'] as const).map((t) => (
              <label key={t} className={`segment${s.theme === t ? ' segment-on' : ''}`}>
                <input type="radio" name={`${idPrefix}-theme`} value={t} checked={s.theme === t} onChange={() => updateSettings({ theme: t })} />
                <Icon name={t === 'light' ? 'sun' : 'moon'} size={18} />
                {t === 'light' ? 'Light' : 'Dark'}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      <div className="settings-list">
        {OPTIONS.map((o) => (
          <Toggle
            key={o.key}
            id={`${idPrefix}-${o.key}`}
            label={o.label}
            description={o.description}
            checked={s[o.key]}
            onChange={(v) => updateSettings({ [o.key]: v })}
          />
        ))}
      </div>
      {changed && (
        <button type="button" className="link-btn" onClick={() => updateSettings(DISPLAY_DEFAULTS)}>
          <Icon name="refresh" size={15} /> Reset display settings
        </button>
      )}
    </div>
  );
}
