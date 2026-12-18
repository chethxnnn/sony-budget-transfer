// Row of filter buttons (All, Draft, Under approval…) used in the list toolbars instead of a dropdown.
export default function FilterButtons({ label, options, value, onChange }) {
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
