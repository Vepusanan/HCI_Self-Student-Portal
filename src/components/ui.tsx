import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from 'react';
import { Icon } from './Icon';

/* ---------------- Button ---------------- */

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: 'sm' | 'md' | 'lg';
  icon?: string;
  iconRight?: string;
  loading?: boolean;
  block?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  loading,
  block,
  className = '',
  children,
  disabled,
  ...rest
}: ButtonProps) {
  return (
    <button
      className={`btn btn-${variant} btn-${size}${block ? ' btn-block' : ''} ${className}`}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <Spinner size={16} /> : icon ? <Icon name={icon} size={size === 'sm' ? 16 : 18} /> : null}
      {children && <span>{children}</span>}
      {iconRight && !loading && <Icon name={iconRight} size={size === 'sm' ? 16 : 18} />}
    </button>
  );
}

export function LinkButton({
  to,
  variant = 'secondary',
  size = 'md',
  icon,
  iconRight,
  children,
  'aria-label': ariaLabel,
}: {
  to: string;
  variant?: Variant;
  size?: 'sm' | 'md' | 'lg';
  icon?: string;
  iconRight?: string;
  children: ReactNode;
  'aria-label'?: string;
}) {
  return (
    <a className={`btn btn-${variant} btn-${size}`} href={`#${to}`} aria-label={ariaLabel}>
      {icon && <Icon name={icon} size={size === 'sm' ? 16 : 18} />}
      <span>{children}</span>
      {iconRight && <Icon name={iconRight} size={size === 'sm' ? 16 : 18} />}
    </a>
  );
}

export function Spinner({ size = 20, label }: { size?: number; label?: string }) {
  return (
    <span className="spinner" style={{ width: size, height: size }} role={label ? 'status' : undefined}>
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
}

/* ---------------- Layout helpers ---------------- */

export function Card({
  title,
  action,
  children,
  className = '',
  icon,
  as: Tag = 'section',
  titleId,
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  icon?: string;
  as?: 'section' | 'div' | 'article';
  titleId?: string;
}) {
  const autoId = useId();
  const id = titleId ?? autoId;
  return (
    <Tag className={`card ${className}`} aria-labelledby={title ? id : undefined}>
      {(title || action) && (
        <header className="card-header">
          {title && (
            <h2 className="card-title" id={id}>
              {icon && <Icon name={icon} size={18} />}
              {title}
            </h2>
          )}
          {action && <div className="card-action">{action}</div>}
        </header>
      )}
      {children}
    </Tag>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  eyebrow?: string;
}) {
  return (
    <div className="page-header">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="page-title" tabIndex={-1} id="page-title">
          {title}
        </h1>
        {description && <p className="page-desc">{description}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}

/* ---------------- Status ---------------- */

export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'primary';

const toneIcon: Record<Tone, string> = {
  success: 'checkCircle',
  warning: 'clock',
  danger: 'xCircle',
  info: 'info',
  neutral: 'info',
  primary: 'info',
};

/** Status badge always shows an icon AND text, so meaning never relies on colour alone. */
export function Badge({ tone = 'neutral', children, icon }: { tone?: Tone; children: ReactNode; icon?: string | false }) {
  return (
    <span className={`badge badge-${tone}`}>
      {icon !== false && <Icon name={icon ?? toneIcon[tone]} size={14} strokeWidth={2.4} />}
      {children}
    </span>
  );
}

export function statusTone(status: string): Tone {
  switch (status) {
    case 'Paid':
    case 'paid':
    case 'Approved':
    case 'submitted':
      return 'success';
    case 'Pending':
    case 'pending':
    case 'Under Review':
    case 'draft':
      return 'warning';
    case 'Failed':
    case 'Rejected':
    case 'overdue':
      return 'danger';
    case 'Submitted':
      return 'info';
    default:
      return 'neutral';
  }
}

export function statusIcon(status: string): string {
  switch (status) {
    case 'Paid':
    case 'paid':
    case 'Approved':
      return 'checkCircle';
    case 'Pending':
    case 'pending':
      return 'hourglass';
    case 'Under Review':
      return 'eye';
    case 'Failed':
    case 'Rejected':
      return 'xCircle';
    case 'Submitted':
      return 'upload';
    case 'outstanding':
      return 'alertCircle';
    default:
      return 'info';
  }
}

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const tone = status === 'outstanding' ? 'warning' : statusTone(status);
  return (
    <Badge tone={tone} icon={statusIcon(status)}>
      {label ?? status.charAt(0).toUpperCase() + status.slice(1)}
    </Badge>
  );
}

export function Alert({
  tone = 'info',
  title,
  children,
  icon,
  action,
  role,
}: {
  tone?: Tone;
  title?: ReactNode;
  children?: ReactNode;
  icon?: string;
  action?: ReactNode;
  role?: 'alert' | 'status';
}) {
  const ic = icon ?? (tone === 'danger' ? 'alertCircle' : tone === 'warning' ? 'alert' : tone === 'success' ? 'checkCircle' : 'info');
  return (
    <div className={`alert alert-${tone}`} role={role}>
      <Icon name={ic} size={20} className="alert-icon" />
      <div className="alert-body">
        {title && <p className="alert-title">{title}</p>}
        {children && <div className="alert-text">{children}</div>}
      </div>
      {action && <div className="alert-action">{action}</div>}
    </div>
  );
}

export function EmptyState({ icon = 'info', title, children, action }: { icon?: string; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Icon name={icon} size={26} />
      </div>
      <p className="empty-title">{title}</p>
      {children && <p className="empty-text">{children}</p>}
      {action && <div className="empty-action">{action}</div>}
    </div>
  );
}

export function DemoNotice({ children }: { children?: ReactNode }) {
  return (
    <div className="demo-notice" role="note">
      <Icon name="shield" size={16} />
      <span>
        <strong>Demonstration only.</strong>{' '}
        {children ?? 'No real money is transferred and no card or bank details are collected.'}
      </span>
    </div>
  );
}

/* ---------------- Stepper ---------------- */

export function Stepper({ steps, current, label }: { steps: string[]; current: number; label: string }) {
  return (
    <nav aria-label={label} className="stepper-wrap">
      <ol className="stepper">
        {steps.map((s, i) => {
          const state = i < current ? 'done' : i === current ? 'current' : 'upcoming';
          return (
            <li key={s} className={`step step-${state}`} aria-current={state === 'current' ? 'step' : undefined}>
              <span className="step-dot">{state === 'done' ? <Icon name="check" size={14} strokeWidth={3} /> : i + 1}</span>
              <span className="step-label">
                <span className="sr-only">{state === 'done' ? 'Completed: ' : state === 'current' ? 'Current step: ' : 'Upcoming: '}</span>
                {s}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="stepper-mobile" aria-hidden="true">
        Step {current + 1} of {steps.length}: <strong>{steps[current]}</strong>
      </p>
    </nav>
  );
}

/* ---------------- Modal ---------------- */

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  size = 'md',
  dismissible = true,
  description,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  dismissible?: boolean;
  description?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descId = useId();
  const closeRef = useRef(onClose);
  const dismissRef = useRef(dismissible);
  useEffect(() => {
    closeRef.current = onClose;
    dismissRef.current = dismissible;
  });

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const node = ref.current;
    const first = node?.querySelector<HTMLElement>('[data-autofocus]') ?? node?.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? node)?.focus();
    document.body.classList.add('modal-open');

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && dismissRef.current) {
        e.stopPropagation();
        closeRef.current();
      }
      if (e.key === 'Tab' && node) {
        const items = Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE));
        if (!items.length) return;
        const firstEl = items[0];
        const lastEl = items[items.length - 1];
        if (e.shiftKey && document.activeElement === firstEl) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault();
          firstEl.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('modal-open');
      previouslyFocused?.focus?.();
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && dismissible && onClose()}>
      <div
        ref={ref}
        className={`modal modal-${size}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
      >
        <header className="modal-header">
          <h2 id={titleId} className="modal-title">
            {title}
          </h2>
          {dismissible && (
            <button className="icon-btn" onClick={onClose} aria-label="Close dialog">
              <Icon name="x" />
            </button>
          )}
        </header>
        <div className="modal-body">
          {description && (
            <p id={descId} className="modal-desc">
              {description}
            </p>
          )}
          {children}
        </div>
        {footer && <footer className="modal-footer">{footer}</footer>}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'primary',
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} data-autofocus>
            {cancelLabel}
          </Button>
          <Button variant={tone} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="confirm-message">{message}</div>
    </Modal>
  );
}

/* ---------------- Toasts ---------------- */

interface Toast {
  id: number;
  tone: Tone;
  title: string;
  message?: string;
}

const ToastContext = createContext<(t: Omit<Toast, 'id'>) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const push = useCallback(
    (t: Omit<Toast, 'id'>) => {
      const id = Date.now() + Math.random();
      setToasts((list) => [...list.slice(-2), { ...t, id }]);
      setTimeout(() => dismiss(id), 6000);
    },
    [dismiss],
  );
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="toast-region" aria-live="polite" aria-atomic="false">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.tone}`} role="status">
            <Icon name={toneIcon[t.tone] === 'clock' ? 'alert' : toneIcon[t.tone]} size={20} className="toast-icon" />
            <div className="toast-body">
              <p className="toast-title">{t.title}</p>
              {t.message && <p className="toast-text">{t.message}</p>}
            </div>
            <button className="icon-btn icon-btn-sm" onClick={() => dismiss(t.id)} aria-label="Dismiss notification">
              <Icon name="x" size={16} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

/* ---------------- Form fields ---------------- */

export function Field({
  label,
  htmlFor,
  hint,
  error,
  required,
  children,
  optional,
}: {
  label: string;
  htmlFor: string;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  optional?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`field${error ? ' field-error' : ''}`}>
      <label htmlFor={htmlFor} className="field-label">
        {label}
        {required && <span className="req"> (required)</span>}
        {optional && <span className="opt"> (optional)</span>}
      </label>
      {hint && (
        <p className="field-hint" id={`${htmlFor}-hint`}>
          {hint}
        </p>
      )}
      {children}
      {error && (
        <p className="field-error-text" id={`${htmlFor}-error`}>
          <Icon name="alertCircle" size={16} /> {error}
        </p>
      )}
    </div>
  );
}

export function describedBy(id: string, hint?: unknown, error?: unknown): string | undefined {
  const ids = [hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ');
  return ids || undefined;
}

export function Toggle({
  id,
  checked,
  onChange,
  label,
  description,
}: {
  id: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <div className="toggle-row">
      <div>
        <label htmlFor={id} className="toggle-label">
          {label}
        </label>
        {description && (
          <p className="field-hint" id={`${id}-desc`}>
            {description}
          </p>
        )}
      </div>
      <button
        id={id}
        role="switch"
        aria-checked={checked}
        aria-describedby={description ? `${id}-desc` : undefined}
        className={`switch${checked ? ' switch-on' : ''}`}
        onClick={() => onChange(!checked)}
      >
        <span className="switch-thumb" />
        <span className="switch-text">{checked ? 'On' : 'Off'}</span>
      </button>
    </div>
  );
}

export function ProgressBar({ value, max = 100, label }: { value: number; max?: number; label: string }) {
  const pct = Math.min(100, Math.round((value / max) * 100));
  return (
    <div className="progress" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} aria-label={label}>
      <div className="progress-fill" style={{ width: `${pct}%` }} />
    </div>
  );
}

/* ---------------- Segmented gauge ---------------- */

/** Semicircular segmented gauge. The percentage is also given as text, so the graphic is never the only cue. */
export function SegmentGauge({ value, max, caption, label }: { value: number; max: number; caption: string; label: string }) {
  const segments = 24;
  const pct = Math.round((value / max) * 100);
  const filled = Math.round((value / max) * segments);
  return (
    <div className="gauge" role="img" aria-label={`${label}: ${pct}% (${caption})`}>
      <svg viewBox="0 0 200 112" aria-hidden="true">
        {Array.from({ length: segments }, (_, i) => {
          const a = Math.PI - ((i + 0.5) * Math.PI) / segments;
          const [c, s] = [Math.cos(a), Math.sin(a)];
          return (
            <line
              key={i}
              className={i < filled ? 'gauge-seg gauge-seg-on' : 'gauge-seg'}
              x1={100 + 62 * c}
              y1={104 - 62 * s}
              x2={100 + 90 * c}
              y2={104 - 90 * s}
            />
          );
        })}
      </svg>
      <div className="gauge-center" aria-hidden="true">
        <span className="gauge-value">{pct}%</span>
        <span className="gauge-caption">{caption}</span>
      </div>
    </div>
  );
}
