import { Check, X } from 'lucide-react';
import { Pill } from './Badges.jsx';
import Drawer, { ProgressButton } from './Drawer.jsx';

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
