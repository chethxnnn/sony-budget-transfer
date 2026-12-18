import { useEffect } from 'react';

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
