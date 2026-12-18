import { useMemo, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { useDismiss } from './useDismiss.js';
import { inputClass } from './Field.jsx';

// One dropdown for the whole app.
// mode="select": pick from a fixed list (typing filters when the list is long).
// mode="combo": free typing with suggestions, used for fund centers and commitment items.
// toolbar: compact bordered version for filter bars.
export default function Picker({
  id, options, value, onChange, mode = 'select', placeholder = 'Select…', error, toolbar = false, ariaLabel, disabled = false,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(-1);
  const wrapper = useRef(null);
  const list = useRef(null);
  useDismiss(wrapper, open, () => setOpen(false));

  const isSelect = mode === 'select';
  const items = useMemo(() => options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o)), [options]);
  const typingDisabled = isSelect && items.length <= 7;
  const selected = items.find((o) => o.value === value);

  const shown = useMemo(() => {
    const q = (isSelect ? query : value || '').toLowerCase();
    if (!q || (!isSelect && selected)) return items;
    return items.filter((o) => `${o.label} ${o.sub || ''}`.toLowerCase().includes(q));
  }, [items, query, value, isSelect, selected]);

  const show = () => {
    if (disabled) return;
    setQuery('');
    setActive(Math.max(0, items.findIndex((o) => o.value === value)));
    setOpen(true);
  };

  const choose = (option) => {
    onChange(option.value);
    setOpen(false);
    setQuery('');
  };

  const moveActive = (step) => {
    const next = (active + step + shown.length) % shown.length;
    setActive(next);
    list.current?.children[next]?.scrollIntoView({ block: 'nearest' });
  };

  const onKeyDown = (e) => {
    const { key } = e;
    if (key === 'Escape' || key === 'Tab') { setOpen(false); return; }
    if (key === 'ArrowDown' || key === 'ArrowUp' || (key === 'Enter' && !open && isSelect) || (key === ' ' && typingDisabled)) {
      e.preventDefault();
      if (!open) show();
      else if (shown.length) moveActive(key === 'ArrowUp' ? -1 : 1);
    } else if (key === 'Enter' && open && shown[active]) {
      e.preventDefault();
      choose(shown[active]);
    }
  };

  const onType = (e) => {
    if (isSelect) setQuery(e.target.value);
    else onChange(e.target.value);
    setActive(0);
    setOpen(true);
  };

  const shownText = isSelect ? (open && !typingDisabled ? query : selected?.label || '') : value || '';
  const toolbarWidth = toolbar ? `${Math.min(Math.max(...items.map((o) => o.label.length), 6) + 1, 24)}ch` : undefined;

  return (
    <div ref={wrapper} className={toolbar ? 'relative inline-block max-md:block' : ''}>
      <div
        className={`flex items-center gap-2 ${isSelect ? 'cursor-pointer' : ''} ${toolbar
          ? `h-10 justify-between rounded border bg-white px-3 transition-colors duration-200 ${open ? 'border-brand ring-[3px] ring-brand-tint' : 'border-line hover:border-line-hover hover:bg-hover'}`
          : ''}`}
      >
        <input
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-label={ariaLabel}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-msg` : undefined}
          autoComplete="off"
          readOnly={typingDisabled}
          disabled={disabled}
          value={shownText}
          placeholder={toolbar && selected ? selected.label : placeholder}
          onChange={onType}
          onKeyDown={onKeyDown}
          onClick={() => (open && isSelect ? setOpen(false) : show())}
          onFocus={() => { if (!isSelect && !open) show(); }}
          className={toolbar ? 'cursor-pointer border-0 bg-transparent text-sm font-semibold text-sub outline-none' : `${inputClass} ${isSelect ? 'cursor-pointer' : ''}`}
          style={toolbarWidth ? { width: toolbarWidth } : undefined}
        />
        {isSelect && <ChevronDown size={14} strokeWidth={2.4} aria-hidden="true" className={`shrink-0 transition-transform ${open ? 'rotate-180 text-brand' : 'text-muted'}`} />}
      </div>

      {open && (
        <div
          ref={list}
          id={`${id}-list`}
          role="listbox"
          className={`card absolute z-40 mt-1.5 max-h-64 animate-rise overflow-auto py-1 shadow-pop ${toolbar ? 'left-0 w-max min-w-full max-w-[340px]' : 'inset-x-0 top-full'}`}
        >
          {shown.length ? shown.map((option, i) => {
            const isOn = isSelect && option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={isOn}
                tabIndex={-1}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(option)}
                onMouseEnter={() => setActive(i)}
                className={`flex min-h-10 w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm transition-colors duration-150 ${i === active ? 'bg-brand-tint' : 'bg-white'} ${isOn ? 'font-semibold text-brand' : 'text-ink'}`}
              >
                <span className="flex-1">
                  <span className={isSelect ? '' : 'font-semibold'}>{option.label}</span>
                  {option.sub && option.sub !== option.label && <span className="block text-xs font-normal text-muted">{option.sub}</span>}
                </span>
                {isOn && <Check size={14} strokeWidth={2.6} aria-hidden="true" />}
              </button>
            );
          }) : <div className="px-3.5 py-2.5 text-sm text-muted">No matches</div>}
        </div>
      )}
    </div>
  );
}
