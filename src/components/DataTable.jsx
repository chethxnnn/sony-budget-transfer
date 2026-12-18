import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

// Shared list table: 48px rows, sticky header, sortable columns, row selection,
// and scroll arrows in the header row that appear only when the columns don't fit.
// On mobile the cells are tighter and the scrollbar is hidden; the arrows do the scrolling.
export default function DataTable({
  label, columns, rows, rowKey = (row) => row.key, minWidth = 980,
  sort, onSort, selectable, selected, onToggleRow, onToggleAll,
  page, pageCount, pageSize, total, onPage, empty,
}) {
  const scroller = useRef(null);
  const [scroll, setScroll] = useState({ left: false, right: false, head: 48 });
  const keys = rows.map(rowKey);
  const allSelected = selectable && keys.length > 0 && keys.every((k) => selected.has(k));

  const measure = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const next = {
      left: el.scrollLeft > 1,
      right: el.scrollLeft < max - 1,
      head: el.querySelector('thead')?.offsetHeight || 48,
    };
    setScroll((s) => (Object.keys(next).every((k) => s[k] === next[k]) ? s : next));
  }, []);

  useEffect(() => {
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(scroller.current);
    observer.observe(scroller.current.firstElementChild);
    return () => observer.disconnect();
  }, [measure, rows]);

  const scrollBy = (direction) => scroller.current?.scrollBy({ left: direction * scroller.current.clientWidth * 0.6, behavior: 'smooth' });
  const arrow = 'no-print absolute top-0 z-[4] flex w-8 items-center justify-center text-brand transition-opacity duration-200 hover:text-brand-dark';

  return (
    <>
      <div className="relative">
        <div ref={scroller} onScroll={measure} className="max-md:no-scrollbar max-h-[70vh] overflow-auto max-md:max-h-none">
          <table className="w-full border-collapse" style={{ minWidth }} aria-label={label}>
            <thead className="sticky top-0 z-[3]">
              <tr className="bg-head">
                {selectable && (
                  <th className="th w-12 bg-head">
                    <input type="checkbox" className="h-[18px] w-[18px] accent-brand" checked={allSelected} onChange={(e) => onToggleAll(keys, e.target.checked)} aria-label="Select all rows on this page" />
                  </th>
                )}
                {columns.map((col) => {
                  const isSorted = !!col.sortKey && sort?.key === col.sortKey;
                  const ariaSort = col.sortKey ? (isSorted ? `${sort.dir}ending` : 'none') : undefined;
                  return (
                    <th
                      key={col.key}
                      scope="col"
                      aria-sort={ariaSort}
                      onClick={col.sortKey ? () => onSort(col.sortKey) : undefined}
                      className={`th bg-head transition-colors duration-150 ${col.align === 'right' ? 'text-right' : ''} ${col.sortKey ? 'cursor-pointer select-none hover:text-brand' : ''} ${isSorted ? 'text-brand' : ''}`}
                    >
                      {col.header}
                      {isSorted && <span aria-hidden="true">{sort.dir === 'asc' ? ' ↑' : ' ↓'}</span>}
                      {col.sub && <div className="text-xs font-normal opacity-80">{col.sub}</div>}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const key = rowKey(row);
                const isSelected = selectable && selected.has(key);
                return (
                  <tr key={key} className={`transition-colors duration-150 ${isSelected ? 'bg-selected' : 'bg-white hover:bg-hover'}`}>
                    {selectable && (
                      <td className={`td w-12 ${isSelected ? 'shadow-[inset_3px_0_0_#1E40AF]' : ''}`}>
                        <input type="checkbox" className="h-[18px] w-[18px] accent-brand" checked={isSelected} onChange={() => onToggleRow(key)} aria-label="Select row" />
                      </td>
                    )}
                    {columns.map((col) => (
                      <td key={col.key} className={`td ${col.align === 'right' ? 'text-right tabular-nums' : ''} ${col.wrap ? 'min-w-[180px] max-md:min-w-[150px]' : 'whitespace-nowrap'} ${col.className || ''}`}>
                        {col.render(row)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <button
          type="button"
          tabIndex={-1}
          aria-label="Scroll table left"
          onClick={() => scrollBy(-1)}
          style={{ height: scroll.head }}
          className={`${arrow} left-0 bg-gradient-to-r from-head via-head/90 to-transparent ${scroll.left ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        >
          <ChevronLeft size={18} strokeWidth={2.4} aria-hidden="true" />
        </button>
        <button
          type="button"
          tabIndex={-1}
          aria-label="Scroll table right"
          onClick={() => scrollBy(1)}
          style={{ height: scroll.head }}
          className={`${arrow} right-0 bg-gradient-to-l from-head via-head/90 to-transparent ${scroll.right ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        >
          <ChevronRight size={18} strokeWidth={2.4} aria-hidden="true" />
        </button>
      </div>

      {!rows.length && empty}
      <Pager page={page} pageCount={pageCount} pageSize={pageSize} total={total} onPage={onPage} />
    </>
  );
}

function Pager({ page, pageCount, pageSize, total, onPage }) {
  if (total <= pageSize) return null;
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);
  const button = 'h-10 min-w-10 rounded border px-2 font-semibold transition-colors duration-150 disabled:cursor-default disabled:opacity-40';

  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-line px-6 py-3 max-md:justify-center max-md:px-3">
      <span className="text-xs text-muted">Showing {first}–{last} of {total}</span>
      <nav className="flex flex-wrap gap-1" aria-label="Pages">
        <button type="button" className={`${button} border-line bg-white text-sub hover:border-line-hover`} onClick={() => onPage(page - 1)} disabled={page === 1} aria-label="Previous page">‹</button>
        {Array.from({ length: pageCount }, (_, i) => i + 1).map((p) => (
          <button
            key={p}
            type="button"
            className={`${button} ${p === page ? 'border-brand bg-brand text-white' : 'border-line bg-white text-sub hover:border-line-hover hover:text-brand'}`}
            aria-current={p === page ? 'page' : undefined}
            onClick={() => onPage(p)}
          >
            {p}
          </button>
        ))}
        <button type="button" className={`${button} border-line bg-white text-sub hover:border-line-hover`} onClick={() => onPage(page + 1)} disabled={page === pageCount} aria-label="Next page">›</button>
      </nav>
    </div>
  );
}
