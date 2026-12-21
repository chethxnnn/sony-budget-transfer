import {
  createContext, useCallback, useContext, useEffect, useRef, useState,
} from 'react';
import { Check, ChevronDown, X } from 'lucide-react';
import { MY_STATUS, STATUS } from '../services/rules.js';

// Small shared UI pieces used across the pages.

// ---- useDismiss ----

// Closes a popup on Escape or on a click outside the given element.
export function useDismiss(ref, active, onDismiss) {
  useEffect(() => {
    if (!active) return undefined;
    const onMouseDown = (e) => { if (ref.current && !ref.current.contains(e.target)) onDismiss(); };
    const onKeyDown = (e) => { if (e.key === 'Escape') onDismiss(); };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [ref, active, onDismiss]);
}

// ---- Badges ----

export const Dash = () => <span className="text-muted">—</span>;

const TONES = { ok: 'pill-ok', bad: 'pill-bad', warn: 'pill-warn', brand: 'pill-brand', teal: 'pill-teal' };

export function Pill({ tone, className = '', children, ...rest }) {
  return <span className={`pill ${TONES[tone] || ''} ${className}`} {...rest}>{children}</span>;
}

const STATUS_TONE = {
  [STATUS.approved]: 'ok',
  [STATUS.rejected]: 'bad',
  [MY_STATUS.done]: 'ok',
  [MY_STATUS.rejectedByMe]: 'bad',
};

export const StatusPill = ({ status }) => <Pill tone={STATUS_TONE[status] || 'warn'}>{status}</Pill>;

export const TypePill = ({ type }) => (type
  ? <Pill tone={type === 'Inter' ? 'brand' : 'teal'}>{type}-department</Pill>
  : <Dash />);

// ---- Collapse ----

// Smooth open/close for any block. Once open it stops clipping so dropdowns inside can overflow.
// mobileOnly: always open from tablet up; only folds on mobile.
export function Collapse({ open, mobileOnly = false, id, className = '', children }) {
  const [settled, setSettled] = useState(open);

  useEffect(() => {
    setSettled(false);
    const timer = setTimeout(() => setSettled(true), 320);
    return () => clearTimeout(timer);
  }, [open]);

  const closed = mobileOnly
    ? 'grid-rows-[1fr] max-md:invisible max-md:grid-rows-[0fr] max-md:opacity-0'
    : 'invisible grid-rows-[0fr] opacity-0';
  const clip = open && settled ? 'overflow-visible' : mobileOnly ? 'max-md:overflow-hidden' : 'overflow-hidden';

  return (
    <div
      id={id}
      className={`grid transition-[grid-template-rows,opacity,visibility] duration-300 ease-out ${open ? 'visible grid-rows-[1fr] opacity-100' : closed}`}
    >
      <div className={`min-h-0 ${clip} ${className}`}>{children}</div>
    </div>
  );
}

// ---- Field ----

// Boxed field from the HTML design: label row on top, input below, message underneath.
export function Field({ id, label, required, auto, note, error, readOnly, wide, className = '', children }) {
  const tone = error
    ? 'border-bad bg-bad-bg'
    : readOnly
      ? 'border-line bg-readonly'
      : 'border-line bg-white hover:border-line-hover focus-within:border-brand focus-within:ring-[3px] focus-within:ring-brand-tint';
  const hint = (required && 'Required') || (auto && 'Auto') || note;

  return (
    <div className={`relative rounded border-[1.5px] px-3.5 py-2.5 transition-colors ${tone} ${wide ? 'col-span-full' : ''} ${className}`}>
      <label htmlFor={readOnly ? undefined : id} className="flex justify-between text-xs font-semibold text-sub">
        {label}
        {hint && <em className={`not-italic font-medium ${auto ? 'text-muted' : 'text-brand'}`}>{hint}</em>}
      </label>
      {children}
      {!readOnly && (
        <div id={`${id}-msg`} role={error ? 'alert' : undefined} className={`min-h-4 text-xs ${error ? 'text-bad' : 'text-muted'}`}>{error || ''}</div>
      )}
    </div>
  );
}

export const inputClass = 'w-full border-0 bg-transparent py-0.5 text-sm font-semibold outline-none placeholder:font-medium placeholder:text-muted disabled:cursor-not-allowed';

export const ReadValue = ({ value, placeholder = '—' }) => <div className="py-0.5 font-semibold">{value || placeholder}</div>;

// FM area, company code and currency of the sending fund center.
export function PostingInfo({ info }) {
  if (!info) return null;
  return (
    <div className="col-span-full text-xs text-muted">
      FM area: <b className="text-ink">{info.fmArea}</b> &nbsp;|&nbsp; Company code: <b className="text-ink">{info.companyCode}</b> &nbsp;|&nbsp; Currency: <b className="text-ink">{info.currency}</b>
    </div>
  );
}

// ---- FilterButtons ----

// Row of filter buttons (All, Draft, Under approval…) used in the list toolbars instead of a dropdown.
export function FilterButtons({ label, options, value, onChange }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex max-w-full gap-1 overflow-x-auto rounded border border-line bg-line-soft p-1 max-md:w-full max-md:flex-wrap">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={`h-8 shrink-0 whitespace-nowrap rounded-[6px] px-3.5 text-sm max-md:flex-auto max-md:px-2.5 font-semibold transition-all duration-200 ${active ? 'bg-white text-brand shadow-card' : 'text-muted hover:bg-white/60 hover:text-ink'}`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

// ---- EmptyState ----

export function EmptyState({ title, text, action }) {
  return (
    <div className="px-6 py-8 text-center text-muted">
      <b className="mb-1 block text-base font-semibold text-ink">{title}</b>
      {text && <div className="text-xs">{text}</div>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

// ---- Section ----

// Numbered, collapsible section card (Format A: 8px corners, grey border, 40px tile, 18/600 title).
export function Section({ id, number, title, done, status, statusTone, open, onToggle, actions, children }) {
  const toggle = () => onToggle(!open);

  return (
    <section id={id} className="card mb-4 scroll-mt-20 transition-shadow duration-200 hover:shadow-bar">
      <div
        className={`flex items-center gap-3 px-6 py-4 transition-colors duration-200 max-md:px-4 ${open ? 'border-b border-line' : ''} ${onToggle ? 'cursor-pointer' : ''}`}
        onClick={onToggle ? (e) => { if (!e.target.closest('button')) toggle(); } : undefined}
      >
        {number !== undefined && (
          <span className={`icon-tile bg-tile text-sm font-bold text-white transition-transform duration-300 ${done ? 'scale-105' : ''}`}>{done ? '✓' : number}</span>
        )}
        <h2 className="text-lg font-semibold">{title}</h2>
        <span className="flex-1" />
        {actions}
        {status && <Pill tone={statusTone ?? (done ? 'brand' : 'warn')}>{status}</Pill>}
        {onToggle && (
          <button
            type="button"
            className="btn btn-icon btn-ghost text-muted no-print"
            aria-expanded={open}
            aria-controls={`${id}-body`}
            aria-label={`${open ? 'Collapse' : 'Expand'} ${title}`}
            onClick={toggle}
          >
            <ChevronDown size={18} className={`transition-transform duration-300 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
        )}
      </div>
      <Collapse id={`${id}-body`} open={open}>{children}</Collapse>
    </section>
  );
}

// ---- Toast ----

const ToastContext = createContext(() => {});

// notify(text, 'success' | 'error'); success hides after 4s, errors after 6s.
export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const timer = useRef();

  const notify = useCallback((text, tone = 'error') => {
    clearTimeout(timer.current);
    setToast(text ? { text, tone, key: Date.now() } : null);
    if (text) timer.current = setTimeout(() => setToast(null), tone === 'success' ? 4000 : 6000);
  }, []);

  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-[70] flex justify-center px-3">
        {toast && (
          <button
            key={toast.key}
            type="button"
            role="status"
            title="Click to dismiss"
            onClick={() => notify(null)}
            className={`pointer-events-auto max-w-[680px] animate-rise rounded bg-ink px-[18px] py-3 text-left font-semibold text-white shadow-pop ${toast.tone === 'success' ? 'shadow-[inset_4px_0_#34d399,0_12px_30px_#0b1b3f55]' : 'shadow-[inset_4px_0_#fb7185,0_12px_30px_#0b1b3f55]'}`}
          >
            {toast.text}
          </button>
        )}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

// ---- ConfirmDialog ----

export function ConfirmDialog({ title, message, confirmLabel, onConfirm, onCancel }) {
  const [busy, setBusy] = useState(false);
  const box = useRef(null);
  useDismiss(box, true, onCancel);

  return (
    <div className="fixed inset-0 z-[60] grid animate-fade place-items-center bg-ink/40 p-4">
      <div ref={box} className="card w-full max-w-[440px] animate-pop p-6 max-md:p-4" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-text">
        <h2 id="confirm-title" className="mb-1.5 text-lg font-semibold">{title}</h2>
        <p id="confirm-text" className="text-muted">{message}</p>
        <div className="mt-6 flex justify-end gap-2.5">
          <button type="button" className="btn" onClick={onCancel} autoFocus>Cancel</button>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={async () => { setBusy(true); await onConfirm(); }}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}

// ---- Drawer ----

// Right-hand panel used on tablet and mobile for the workflow and the form progress.
export function Drawer({ open, title, onClose, children }) {
  const panel = useRef(null);
  useDismiss(panel, open, onClose);
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex animate-fade justify-end bg-ink/40">
      <div ref={panel} className="h-full w-full max-w-[400px] animate-slide-in overflow-auto bg-page" role="dialog" aria-modal="true" aria-label={title}>
        <div className="sticky top-0 z-[2] flex h-14 items-center justify-between bg-navy px-6 font-semibold text-white">
          {title}
          <button type="button" className="grid h-10 w-10 place-items-center rounded transition-colors duration-200 hover:bg-white/10" onClick={onClose} aria-label="Close">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="flex flex-col gap-3 p-4">{children}</div>
      </div>
    </div>
  );
}

const RADIUS = 24;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

// Format A: on tablet and mobile the workflow opens from this round button on the right.
export function ProgressButton({ done, total, label, onClick }) {
  const offset = CIRCUMFERENCE * (1 - (total ? done / total : 0));
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={`${label}: ${done} of ${total}`}
      className="no-print fixed bottom-24 right-4 z-[25] grid h-14 w-14 place-items-center rounded-full bg-white shadow-pop transition-transform duration-200 hover:scale-105 active:scale-95 lg:hidden"
    >
      <svg width="56" height="56" viewBox="0 0 56 56" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="28" cy="28" r={RADIUS} fill="none" stroke="#dfe6f3" strokeWidth="4" />
        <circle cx="28" cy="28" r={RADIUS} fill="none" stroke="#1E40AF" strokeWidth="4" strokeLinecap="round" strokeDasharray={CIRCUMFERENCE} strokeDashoffset={offset} className="transition-[stroke-dashoffset] duration-500" />
      </svg>
      <b className="relative text-xs">{done}/{total}</b>
    </button>
  );
}

// ---- Workflow ----

const STEP_MARK = {
  c0: 'bg-brand text-white border-brand',
  w: 'bg-line-soft text-muted border-line',
  d: 'bg-ok text-white border-ok',
  c: 'bg-warn-mark text-white border-warn-mark',
  r: 'bg-bad text-white border-bad',
};
const CONNECTOR = { d: 'bg-ok', c: 'bg-ok', r: 'bg-bad' };

// Horizontal approval steps. States come from services/approvalRules.js.
export function Stepper({ steps, compact = false, onStep }) {
  return (
    <ol className={`flex overflow-x-auto ${compact ? 'px-6 py-3' : 'p-6'}`}>
      {steps.map((step, i) => {
        const Tag = onStep ? 'button' : 'div';
        return (
          <li key={step.label} className={`relative flex-1 px-1.5 text-center ${compact ? 'min-w-[110px]' : 'min-w-[150px]'}`}>
            {i > 0 && <span aria-hidden="true" className={`absolute -left-1/2 top-3 h-0.5 w-full ${CONNECTOR[step.state] || 'bg-line'}`} />}
            <Tag type={onStep ? 'button' : undefined} onClick={onStep ? () => onStep(i) : undefined} className="group relative flex w-full flex-col items-center">
              <span className={`relative z-[1] mb-1.5 grid h-[26px] w-[26px] place-items-center rounded-full border text-xs font-bold ${STEP_MARK[step.state]} ${onStep ? 'group-hover:ring-4 group-hover:ring-brand-tint' : ''}`}>
                {step.state === 'd' ? <Check size={14} strokeWidth={3} aria-hidden="true" /> : step.state === 'r' ? <X size={14} strokeWidth={3} aria-hidden="true" /> : i + 1}
              </span>
              <span className="text-xs font-semibold">{step.label}</span>
              <span className="text-xs">{step.name}</span>
              {step.note && <span className="text-xs text-muted">{step.note}</span>}
              {step.role && <span className="mt-1.5 inline-block max-w-[170px] truncate rounded-full border border-line bg-line-soft px-2.5 text-xs text-sub">{step.role}</span>}
            </Tag>
          </li>
        );
      })}
    </ol>
  );
}

const HISTORY_MARK = { d: ['bg-ok text-white', '✓'], r: ['bg-bad text-white', '✕'], c: ['bg-warn-mark text-white', '●'] };
const TONE = { d: 'ok', r: 'bad', c: 'warn' };

export function HistoryList({ entries, highlightKey }) {
  return (
    <ol className="max-h-[calc(100vh-180px)] overflow-auto px-6 pb-2 pt-6">
      {entries.map((entry, i) => {
        const [markClass, mark] = HISTORY_MARK[entry.state] || ['bg-line-soft text-muted', '○'];
        return (
          <li key={entry.key} id={`history-${entry.key}`} className={`relative flex gap-3 rounded pb-4 ${highlightKey === entry.key ? 'animate-flash' : ''}`}>
            {i < entries.length - 1 && <span aria-hidden="true" className="absolute bottom-0 left-[11px] top-[26px] w-0.5 bg-line" />}
            <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold ${markClass}`}>{mark}</span>
            <div className="min-w-0">
              <div className="font-semibold">{entry.name}</div>
              <div className="text-xs text-muted">{entry.when}</div>
              <div className="mt-1 text-xs font-semibold">{entry.step}</div>
              {entry.role && <div className="text-xs">{entry.role}</div>}
              {entry.detail && <div className="text-xs text-muted">{entry.detail}</div>}
              <div className="mt-1.5"><Pill tone={TONE[entry.state]}>{entry.status}</Pill></div>
              {entry.comment && <div className="mt-1.5 border-l-[3px] border-line px-2.5 py-1.5 text-xs italic text-sub">“{entry.comment}”</div>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

// Format A workflow panel: white card with a navy header strip on desktop,
// a round progress button that opens a drawer on tablet and mobile.
export function WorkflowPanel({ title, badge, progress, drawerOpen, onDrawerChange, children }) {
  return (
    <>
      <aside className="card sticky top-20 self-start overflow-hidden max-lg:hidden" aria-label={title}>
        <div className="flex items-center justify-between bg-navy px-6 py-4 text-white">
          <h2 className="text-lg font-semibold">{title}</h2>
          <Pill className="border-white/25 bg-white/15 text-white">{badge}</Pill>
        </div>
        {children}
      </aside>
      <ProgressButton done={progress.done} total={progress.total} label={title} onClick={() => onDrawerChange(true)} />
      <Drawer open={drawerOpen} title={title} onClose={() => onDrawerChange(false)}>
        <div className="card">{children}</div>
      </Drawer>
    </>
  );
}

// ---- PageLayout ----

// Every page sits in this frame: the Format A title band (breadcrumb, title, subtitle, status, actions)
// and the page body at the standard width. Content after the body (dialogs, drawers) goes in `after`.
export function PageLayout({ crumbs, title, subtitle, meta, actions, bodyClassName = '', after, children }) {
  return (
    <div className="animate-fade">
      <div className="mb-6 border-b border-line bg-white max-md:mb-4">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-end justify-between gap-4 px-6 pb-5 pt-4 max-md:gap-3 max-md:px-4 max-md:pb-4">
          <div className="min-w-0">
            <nav aria-label="Breadcrumb">
              <ol className="mb-2 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                {crumbs.map((crumb, i) => (
                  <li key={crumb.label} className="flex items-center gap-1.5">
                    {i > 0 && <span aria-hidden="true">›</span>}
                    {crumb.onClick
                      ? <button type="button" onClick={crumb.onClick} className="font-semibold text-brand transition-colors hover:text-brand-dark hover:underline">{crumb.label}</button>
                      : <span aria-current="page" className="font-semibold text-ink">{crumb.label}</span>}
                  </li>
                ))}
              </ol>
            </nav>
            <h1 className="text-2xl font-semibold">{title}</h1>
            {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
            {meta && <div className="mt-2.5 flex flex-wrap items-center gap-2">{meta}</div>}
          </div>
          {actions && <div className="no-print flex flex-wrap items-center gap-2 max-md:w-full">{actions}</div>}
        </div>
      </div>
      <div className={`mx-auto max-w-[1440px] px-6 max-md:px-3 ${bodyClassName}`}>{children}</div>
      {after}
    </div>
  );
}
