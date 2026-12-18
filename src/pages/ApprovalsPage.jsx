import { useMemo, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { Dash, Pill, StatusPill } from '../components/Badges.jsx';
import Collapse from '../components/Collapse.jsx';
import DataTable from '../components/DataTable.jsx';
import EmptyState from '../components/EmptyState.jsx';
import FilterButtons from '../components/FilterButtons.jsx';
import { PAGE_SIZE } from '../config/app.js';
import PageLayout from '../layouts/PageLayout.jsx';
import { MY_STATUS, myApprovalStatus } from '../services/approvalRules.js';
import { formatAmount, formatDate } from '../services/format.js';
import { pageOf, sortRows } from '../services/listHelpers.js';

export const DEFAULT_INBOX_FILTERS = { status: '', query: '', sortKey: '', sortDir: 'asc', page: 1 };

const STATUS_OPTIONS = [{ value: '', label: 'All' }, ...Object.values(MY_STATUS).map((s) => ({ value: s, label: s }))];
const SORT_VALUE = {
  id: ({ transfer }) => transfer.id,
  amount: ({ transfer }) => transfer.totalAmount,
  date: ({ transfer }) => transfer.submittedOn,
  status: ({ status }) => status,
};

// Transfers where the user is the approver, with the ones waiting for them first.
export const inboxFor = (transfers, userName) => transfers
  .map((transfer) => ({ transfer, status: myApprovalStatus(transfer, userName) }))
  .filter((item) => item.status)
  .sort((a, b) => Number(a.status !== MY_STATUS.actionNeeded) - Number(b.status !== MY_STATUS.actionNeeded));

const matches = ({ transfer: t, status }, query) => !query.trim()
  || [t.id, t.from.department, t.to.department, t.description, t.requestedBy, status].join(' ').toLowerCase().includes(query.trim().toLowerCase());

export default function ApprovalsPage({ crumbs, user, inbox, filters, setFilters, onView }) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const awaiting = inbox.filter((item) => item.status === MY_STATUS.actionNeeded).length;

  const shown = useMemo(() => {
    const filtered = inbox.filter((item) => (!filters.status || item.status === filters.status) && matches(item, filters.query));
    return SORT_VALUE[filters.sortKey] ? sortRows(filtered, SORT_VALUE[filters.sortKey], filters.sortDir) : filtered;
  }, [inbox, filters]);

  const pageCount = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const page = Math.min(filters.page, pageCount);
  const setFilter = (patch) => setFilters({ ...filters, page: 1, ...patch });
  const sortBy = (key) => setFilter(filters.sortKey === key
    ? { sortDir: filters.sortDir === 'asc' ? 'desc' : 'asc' }
    : { sortKey: key, sortDir: key === 'amount' || key === 'date' ? 'desc' : 'asc' });

  const columns = [
    { key: 'id', header: 'Transfer number', sortKey: 'id', render: ({ transfer }) => <Pill>{transfer.id}</Pill> },
    { key: 'departments', header: 'Departments', render: ({ transfer }) => `${transfer.from.department} → ${transfer.to.department}` },
    { key: 'description', header: 'Description', wrap: true, render: ({ transfer }) => transfer.description || <Dash /> },
    { key: 'requestedBy', header: 'Requested by', render: ({ transfer }) => transfer.requestedBy || <Dash /> },
    { key: 'amount', header: 'Amount', sortKey: 'amount', align: 'right', className: 'font-semibold', render: ({ transfer }) => formatAmount(transfer.totalAmount) },
    { key: 'date', header: 'Date', sortKey: 'date', render: ({ transfer }) => formatDate(transfer.submittedOn) },
    { key: 'status', header: 'My status', sortKey: 'status', render: ({ status }) => <StatusPill status={status} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      render: ({ transfer, status }) => (
        <button type="button" className={`btn ${status === MY_STATUS.actionNeeded ? 'btn-primary' : ''}`} onClick={() => onView(transfer.id)}>
          {status === MY_STATUS.actionNeeded ? 'Review' : 'Open'}
        </button>
      ),
    },
  ];

  return (
    <PageLayout
      crumbs={crumbs}
      title="My approvals"
      subtitle={`Acting as ${user.name}`}
      meta={<Pill tone={awaiting ? 'warn' : undefined}>{awaiting} awaiting your action</Pill>}
    >
      <section className="card" aria-labelledby="inbox-title">
        <div className="flex flex-wrap items-center gap-2.5 px-6 py-4 max-md:px-4 max-md:pb-3">
          <h2 id="inbox-title" className="mr-auto text-lg font-semibold max-md:w-full">Assigned to me</h2>
          <div className="max-md:order-last max-md:w-full">
            <Collapse id="inbox-filters" open={filtersOpen} mobileOnly>
              <FilterButtons label="Filter by my status" options={STATUS_OPTIONS} value={filters.status} onChange={(status) => setFilter({ status })} />
            </Collapse>
          </div>
          <label className="flex h-10 min-w-[240px] items-center gap-2 rounded border border-line px-3 text-muted transition-colors duration-200 hover:border-line-hover focus-within:border-brand focus-within:ring-[3px] focus-within:ring-brand-tint max-md:min-w-0 max-md:flex-1">
            <Search size={16} aria-hidden="true" />
            <input value={filters.query} onChange={(e) => setFilter({ query: e.target.value })} aria-label="Search approvals" placeholder="Search transfer, department, requester…" className="min-w-0 flex-1 bg-transparent text-ink outline-none" />
          </label>
          <button
            type="button"
            className="btn btn-icon relative md:hidden"
            onClick={() => setFiltersOpen((o) => !o)}
            aria-expanded={filtersOpen}
            aria-controls="inbox-filters"
            aria-label={filtersOpen ? 'Hide filters' : 'Show filters'}
          >
            <ChevronDown size={18} aria-hidden="true" className={`transition-transform duration-300 ${filtersOpen ? 'rotate-180' : ''}`} />
            {filters.status && !filtersOpen && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-brand" aria-hidden="true" />}
          </button>
        </div>
        <DataTable
          label="Transfers assigned to me"
          columns={columns}
          rows={pageOf(shown, page, PAGE_SIZE)}
          rowKey={({ transfer }) => transfer.id}
          sort={{ key: filters.sortKey, dir: filters.sortDir }}
          onSort={sortBy}
          page={page}
          pageCount={pageCount}
          pageSize={PAGE_SIZE}
          total={shown.length}
          onPage={(p) => setFilters({ ...filters, page: p })}
          empty={inbox.length
            ? <EmptyState title="No transfers match these filters." action={<button type="button" className="btn btn-ghost" onClick={() => setFilters(DEFAULT_INBOX_FILTERS)}>Clear filters</button>} />
            : <EmptyState title="Nothing is assigned to you yet." text="Inter-department transfers appear here when you are the sending department head." />}
        />
      </section>
    </PageLayout>
  );
}
