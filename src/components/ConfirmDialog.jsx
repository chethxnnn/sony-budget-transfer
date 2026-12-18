import { useRef, useState } from 'react';
import { useDismiss } from './useDismiss.js';

export default function ConfirmDialog({ title, message, confirmLabel, onConfirm, onCancel }) {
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
