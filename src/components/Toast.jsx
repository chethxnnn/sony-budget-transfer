import { createContext, useCallback, useContext, useRef, useState } from 'react';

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
