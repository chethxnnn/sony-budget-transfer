import { useRef } from 'react';
import { X } from 'lucide-react';
import { useDismiss } from './useDismiss.js';

// Right-hand panel used on tablet and mobile for the workflow and the form progress.
export default function Drawer({ open, title, onClose, children }) {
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
