import { useMemo, useState } from 'react';
import { ChevronDown, Download, Eye, Pencil, Search, Trash2, X } from 'lucide-react';
import { Dash, Pill, StatusPill, TypePill } from '../components/Badges.jsx';
import Collapse from '../components/Collapse.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import DataTable from '../components/DataTable.jsx';
import EmptyState from '../components/EmptyState.jsx';
import FilterButtons from '../components/FilterButtons.jsx';
import Picker from '../components/Picker.jsx';
import { useToast } from '../components/Toast.jsx';
import { PAGE_SIZE } from '../config/app.js';
import PageLayout from '../layouts/PageLayout.jsx';
import { STATUS } from '../services/approvalRules.js';
import { formatAmount, formatDate, plural } from '../services/format.js';
import {
  downloadTransfersCsv, matchesSearch, pageOf, rowFromDraft, rowFromTransfer, SORT_OPTIONS, sortRows,
} from '../services/listHelpers.js';
import { DEPARTMENTS } from '../services/masterDataService.js';

export const DEFAULT_DASHBOARD_FILTERS = { status: '', department: '', type: '', query: '', sortKey: 'date', sortDir: 'desc', page: 1 };

const STATUS_OPTIONS = [{ value: '', label: 'All' }, ...[STATUS.draft, STATUS.underApproval, STATUS.approved, STATUS.rejected].map((s) => ({ value: s, label: s }))];
const DEPARTMENT_OPTIONS = [{ value: '', label: 'All departments' }, ...DEPARTMENTS.map((d) => ({ value: d, label: d }))];
const TYPE_OPTIONS = [{ value: '', label: 'All types' }, { value: 'Inter', label: 'Inter-department' }, { value: 'Intra', label: 'Intra-department' }];
const SORT_VALUE = { date: (r) => r.date, amount: (r) => r.amount, id: (r) => r.id, status: (r) => r.status, type: (r) => r.type };

const FundNode = ({ node }) => (node.fundCenter ? (
  <>
    {node.fundCenter} <span className="text-xs text-muted">· {node.department || '—'}</span>
    <div className="text-xs text-muted">{node.commitmentItem || '—'}{node.commitmentItemName ? ` · ${node.commitmentItemName}` : ''}</div>
  </>
) : <Dash />);

const transferColumns = ({ onView, onOpenDraft, onDeleteDraft }) => [
  { key: 'id', header: 'Transfer number', sortKey: 'id', render: (r) => (r.id ? <Pill>{r.id}</Pill> : <Dash />) },
  { key: 'type', header: 'Type', sortKey: 'type', render: (r) => <TypePill type={r.type} /> },
  { key: 'from', header: 'From', sub: 'Fund center · commitment item', render: (r) => <FundNode node={r.from} /> },
  { key: 'to', header: 'To', sub: 'Fund center · commitment item', render: (r) => <FundNode node={r.to} /> },
  { key: 'description', header: 'Description', wrap: true, render: (r) => r.description || <Dash /> },
  { key: 'amount', header: 'Amount', sortKey: 'amount', align: 'right', className: 'font-semibold', render: (r) => formatAmount(r.amount) },
  { key: 'date', header: 'Date', sortKey: 'date', render: (r) => formatDate(r.date) || <Dash /> },
  { key: 'status', header: 'Status', sortKey: 'status', render: (r) => <StatusPill status={r.status} /> },
  { key: 'pendingWith', header: 'Pending with', render: (r) => r.pendingWith || <Dash /> },
  {
    key: 'actions',
    header: <span className="sr-only">Actions</span>,
    render: (r) => (r.kind === 'draft' ? (
      <div className="flex gap-1.5">
        <button type="button" className="btn btn-icon" title="Open" aria-label="Open draft" onClick={() => onOpenDraft(r.source)}><Pencil size={16} aria-hidden="true" /></button>
        <button type="button" className="btn btn-icon btn-danger" title="Delete" aria-label="Delete draft" onClick={() => onDeleteDraft(r.key)}><Trash2 size={16} aria-hidden="true" /></button>
      </div>
    ) : (
      <button type="button" className="btn btn-icon" title="View history" aria-label={`View history of ${r.id}`} onClick={() => onView(r.id)}><Eye size={16} aria-hidden="true" /></button>
    )),
  },
];

export default function DashboardPage({ crumbs, transfers, drafts, filters, setFilters, onView, onNew, onOpenDraft, onDeleteDrafts }) {
  const notify = useToast();
  const [selected, setSelected] = useState(() => new Set());
  const [pendingDelete, setPendingDelete] = useState(null);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const allRows = useMemo(() => [...transfers.map(rowFromTransfer), ...drafts.map(rowFromDraft)], [transfers, drafts]);
  const shownRows = useMemo(() => {
    const filtered = allRows.filter((r) => (!filters.status || r.status === filters.status)
      && (!filters.department || r.from.department === filters.department)
      && (!filters.type || r.type === filters.type)
      && matchesSearch(r, filters.query));
    return sortRows(filtered, SORT_VALUE[filters.sortKey], filters.sortDir);
  }, [allRows, filters]);

  const pageCount = Math.max(1, Math.ceil(shownRows.length / PAGE_SIZE));
  const page = Math.min(filters.page, pageCount);
  const setFilter = (patch) => setFilters({ ...filters, page: 1, ...patch });
  const sortBy = (key) => setFilter(filters.sortKey === key
    ? { sortDir: filters.sortDir === 'asc' ? 'desc' : 'asc' }
    : { sortKey: key, sortDir: key === 'amount' || key === 'date' ? 'desc' : 'asc' });
  const clearFilters = () => setFilters(DEFAULT_DASHBOARD_FILTERS);

  const selectedRows = shownRows.filter((r) => selected.has(r.key));
  const selectedDraftIds = selectedRows.filter((r) => r.kind === 'draft').map((r) => r.key);
  const toggleRow = (key) => setSelected((s) => { const next = new Set(s); if (next.has(key)) next.delete(key); else next.add(key); return next; });
  const toggleAll = (keys, on) => setSelected((s) => { const next = new Set(s); keys.forEach((k) => (on ? next.add(k) : next.delete(k))); return next; });

  const download = (rows) => {
    if (!rows.length) { notify('There are no transfers to download.'); return; }
    downloadTransfersCsv(rows);
    notify(`${plural(rows.length, 'transfer')} downloaded.`, 'success');
  };

  const confirmDelete = async () => {
    await onDeleteDrafts(pendingDelete);
    setSelected((s) => { const next = new Set(s); pendingDelete.forEach((id) => next.delete(id)); return next; });
    notify(`${plural(pendingDelete.length, 'draft')} deleted.`, 'success');
    setPendingDelete(null);
  };

  const rowActions = { onView, onOpenDraft, onDeleteDraft: (id) => setPendingDelete([id]) };
  const filtersActive = !!(filters.status || filters.department || filters.type || filters.sortKey !== 'date' || filters.sortDir !== 'desc');
  const count = (status) => transfers.filter((t) => t.status === status).length;
  const summary = [
    { label: 'Submitted', count: transfers.length },
    { label: 'Under approval', count: count(STATUS.underApproval) },
    { label: 'Approved', count: count(STATUS.approved) },
    { label: 'Rejected', count: count(STATUS.rejected) },
    { label: 'Drafts', count: drafts.length },
  ];

  return (
    <PageLayout
      crumbs={crumbs}
      title="My budget transfers"
      subtitle="Track what you have drafted and submitted."
      actions={<button type="button" className="btn btn-primary max-md:w-full" onClick={onNew}>+ Create new transfer</button>}
      after={pendingDelete && (
        <ConfirmDialog
          title={pendingDelete.length === 1 ? 'Delete this draft?' : `Delete ${pendingDelete.length} drafts?`}
          message="Deleted drafts can’t be recovered."
          confirmLabel="Delete"
          onConfirm={confirmDelete}
          onCancel={() => setPendingDelete(null)}
        />
      )}
    >
      <div className="card mb-4 grid grid-cols-5 gap-px overflow-hidden bg-line">
        {summary.map(({ label, count: n }) => (
          <div key={label} className="flex flex-col bg-white px-6 py-4 transition-colors duration-200 hover:bg-hover max-md:items-center max-md:justify-between max-md:px-1 max-md:py-2.5 max-md:text-center">
            <span className="text-xs text-muted max-md:leading-tight">{label}</span>
            <b className="block text-2xl font-bold tabular-nums max-md:mt-1 max-md:text-xl">{n}</b>
          </div>
        ))}
      </div>

      <section className="card" aria-labelledby="my-transfers-title">
        <div className="flex flex-wrap items-center gap-2.5 px-6 pt-4 max-md:px-4 max-md:pb-3">
          <div className="mr-auto flex min-h-10 items-center gap-2.5 max-md:w-full">
            <h2 id="my-transfers-title" className="text-lg font-semibold">My transfers</h2>
            {selectedRows.length > 0 && (
              <button type="button" onClick={() => setSelected(new Set())} title="Clear selection" className="pill pill-brand animate-pop gap-1 transition-colors hover:border-brand">
                {selectedRows.length} selected <X size={12} strokeWidth={3} aria-label="Clear selection" />
              </button>
            )}
          </div>
          <label className="flex h-10 min-w-[240px] items-center gap-2 rounded border border-line px-3 text-muted transition-colors duration-200 hover:border-line-hover focus-within:border-brand focus-within:ring-[3px] focus-within:ring-brand-tint max-md:min-w-0 max-md:flex-1">
            <Search size={16} aria-hidden="true" />
            <input value={filters.query} onChange={(e) => setFilter({ query: e.target.value })} aria-label="Search transfers" placeholder="Search transfer, fund center, commitment item…" className="min-w-0 flex-1 bg-transparent text-ink outline-none" />
          </label>
          {selectedDraftIds.length > 0 && (
            <button type="button" className="btn btn-danger animate-pop max-md:btn-icon" onClick={() => setPendingDelete(selectedDraftIds)} title={`Delete ${plural(selectedDraftIds.length, 'draft')}`} aria-label={`Delete ${plural(selectedDraftIds.length, 'draft')}`}>
              <Trash2 size={16} aria-hidden="true" /><span className="max-md:hidden">Delete {plural(selectedDraftIds.length, 'draft')}</span>
            </button>
          )}
          <button
            type="button"
            className="btn max-md:btn-icon"
            onClick={() => download(selectedRows.length ? selectedRows : shownRows)}
            title={selectedRows.length ? 'Download the selected rows as a CSV file' : 'Download the rows shown as a CSV file for Excel'}
            aria-label={selectedRows.length ? 'Download selected' : 'Download'}
          >
            <Download size={16} aria-hidden="true" /><span className="max-md:hidden">{selectedRows.length ? 'Download selected' : 'Download'}</span>
          </button>
          <button
            type="button"
            className="btn btn-icon relative md:hidden"
            onClick={() => setFiltersOpen((o) => !o)}
            aria-expanded={filtersOpen}
            aria-controls="dashboard-filters"
            aria-label={filtersOpen ? 'Hide filters' : 'Show filters'}
          >
            <ChevronDown size={18} aria-hidden="true" className={`transition-transform duration-300 ${filtersOpen ? 'rotate-180' : ''}`} />
            {filtersActive && !filtersOpen && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-brand" aria-hidden="true" />}
          </button>
        </div>

        <Collapse id="dashboard-filters" open={filtersOpen} mobileOnly>
          <div className="flex flex-wrap items-center gap-2.5 px-6 py-4 max-md:grid max-md:grid-cols-2 max-md:px-4 max-md:pt-0">
            <div className="max-md:col-span-2"><FilterButtons label="Filter by status" options={STATUS_OPTIONS} value={filters.status} onChange={(status) => setFilter({ status })} /></div>
            <Picker id="filter-department" toolbar ariaLabel="Filter by sending department" options={DEPARTMENT_OPTIONS} value={filters.department} onChange={(department) => setFilter({ department })} />
            <Picker id="filter-type" toolbar ariaLabel="Filter by transfer type" options={TYPE_OPTIONS} value={filters.type} onChange={(type) => setFilter({ type })} />
            <span className="flex flex-1 items-center gap-1.5 text-xs max-md:col-span-2">
              <b className="shrink-0 font-semibold text-muted">Sort by</b>
              <span className="min-w-0 max-md:flex-1">
                <Picker
                  id="sort"
                  toolbar
                  ariaLabel="Sort"
                  options={SORT_OPTIONS}
                  value={`${filters.sortKey}:${filters.sortDir}`}
                  onChange={(v) => { const [sortKey, sortDir] = v.split(':'); setFilter({ sortKey, sortDir }); }}
                />
              </span>
              <button type="button" className="btn btn-ghost ml-auto shrink-0 max-md:px-2.5" onClick={clearFilters}>Clear filters</button>
            </span>
          </div>
        </Collapse>

        <DataTable
          label="My transfers"
          columns={transferColumns(rowActions)}
          rows={pageOf(shownRows, page, PAGE_SIZE)}
          minWidth={1240}
          sort={{ key: filters.sortKey, dir: filters.sortDir }}
          onSort={sortBy}
          selectable
          selected={selected}
          onToggleRow={toggleRow}
          onToggleAll={toggleAll}
          page={page}
          pageCount={pageCount}
          pageSize={PAGE_SIZE}
          total={shownRows.length}
          onPage={(p) => setFilters({ ...filters, page: p })}
          empty={allRows.length
            ? <EmptyState title="No transfers match these filters." action={<button type="button" className="btn btn-ghost" onClick={clearFilters}>Clear filters</button>} />
            : <EmptyState title="Nothing here yet." text="Create a transfer to get started." action={<button type="button" className="btn btn-primary" onClick={onNew}>+ Create new transfer</button>} />}
        />
      </section>
    </PageLayout>
  );
}
