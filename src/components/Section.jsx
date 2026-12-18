import { ChevronDown } from 'lucide-react';
import { Pill } from './Badges.jsx';
import Collapse from './Collapse.jsx';

// Numbered, collapsible section card (Format A: 8px corners, grey border, 40px tile, 18/600 title).
export default function Section({ id, number, title, done, status, statusTone, open, onToggle, actions, children }) {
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
