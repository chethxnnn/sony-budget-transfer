import { useEffect, useState } from 'react';

// Smooth open/close for any block. Once open it stops clipping so dropdowns inside can overflow.
// mobileOnly: always open from tablet up; only folds on mobile.
export default function Collapse({ open, mobileOnly = false, id, className = '', children }) {
  const [settled, setSettled] = useState(open);

  useEffect(() => {
    setSettled(false);
    const timer = setTimeout(() => setSettled(true), 320);
    return () => clearTimeout(timer);
  }, [open]);

  const closed = mobileOnly
    ? 'grid-rows-[1fr] max-md:invisible max-md:grid-rows-[0fr] max-md:opacity-0'
    : 'invisible grid-rows-[0fr] opacity-0';
  const clip = open && settled ? 'overflow-visible' : mobileOnly ? 'max-md:overflow-hidden' : 'overflow-hidden';

  return (
    <div
      id={id}
      className={`grid transition-[grid-template-rows,opacity,visibility] duration-300 ease-out ${open ? 'visible grid-rows-[1fr] opacity-100' : closed}`}
    >
      <div className={`min-h-0 ${clip} ${className}`}>{children}</div>
    </div>
  );
}
