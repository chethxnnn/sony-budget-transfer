export default function EmptyState({ title, text, action }) {
  return (
    <div className="px-6 py-8 text-center text-muted">
      <b className="mb-1 block text-base font-semibold text-ink">{title}</b>
      {text && <div className="text-xs">{text}</div>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
