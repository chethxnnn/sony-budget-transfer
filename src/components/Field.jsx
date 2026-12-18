// Boxed field from the HTML design: label row on top, input below, message underneath.
export default function Field({ id, label, required, auto, note, error, readOnly, wide, className = '', children }) {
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
