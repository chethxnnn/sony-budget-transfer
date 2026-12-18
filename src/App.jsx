import { useCallback, useEffect, useMemo, useState } from 'react';
import EmptyState from './components/EmptyState.jsx';
import Header from './components/Header.jsx';
import { ToastProvider, useToast } from './components/Toast.jsx';
import PageLayout from './layouts/PageLayout.jsx';
import ApprovalsPage, { DEFAULT_INBOX_FILTERS, inboxFor } from './pages/ApprovalsPage.jsx';
import DashboardPage, { DEFAULT_DASHBOARD_FILTERS } from './pages/DashboardPage.jsx';
import NewTransferPage from './pages/NewTransferPage.jsx';
import TransferDetailPage from './pages/TransferDetailPage.jsx';
import { MY_STATUS, notificationsFor } from './services/approvalRules.js';
import { loadSession } from './services/sessionService.js';
import { formStateFromDraft, newFormState } from './services/transferRules.js';
import { deleteDrafts, listDrafts, listTransfers } from './services/transferService.js';

// Hash routes: #/transfers, #/transfers/:id, #/new for requesters; #/approvals, #/approvals/:id for approvers.
const listPathFor = (user) => (user.isApprover ? 'approvals' : 'transfers');
const allowedPagesFor = (user) => (user.isApprover ? ['approvals'] : ['transfers', 'new']);

const navItemsFor = (user, awaitingCount) => (user.isApprover
  ? [{ key: 'approvals', label: 'My approvals', path: 'approvals', count: awaitingCount }]
  : [{ key: 'transfers', label: 'Transfer dashboard', path: 'transfers' }, { key: 'new', label: 'New transfer', path: 'new' }]);

const breadcrumbsFor = (user, navigate, ...trail) => [
  { label: 'Home', onClick: () => navigate(listPathFor(user)) },
  { label: user.isApprover ? 'Approvals' : 'My transfers', onClick: trail.length ? () => navigate(listPathFor(user)) : undefined },
  ...trail.map((label) => ({ label })),
];

const readHash = () => window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);

function useHashRoute() {
  const [segments, setSegments] = useState(readHash);

  useEffect(() => {
    const onChange = () => { setSegments(readHash()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  const navigate = useCallback((path) => {
    const next = `#/${path.replace(/^\/+/, '')}`;
    if (window.location.hash === next) window.scrollTo(0, 0);
    else window.location.hash = next;
  }, []);

  return { segments, navigate };
}

// Like useState, but kept for the browser tab so filters survive opening a record and coming back.
function useSessionState(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      const raw = sessionStorage.getItem(key);
      return raw ? { ...initial, ...JSON.parse(raw) } : initial;
    } catch {
      return initial;
    }
  });

  useEffect(() => {
    try { sessionStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
  }, [key, value]);

  return [value, setValue];
}

// Loads submitted transfers and drafts, and reloads them after any change.
function useTransferData() {
  const [transfers, setTransfers] = useState([]);
  const [drafts, setDrafts] = useState([]);
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(async () => {
    const [t, d] = await Promise.all([listTransfers(), listDrafts()]);
    setTransfers(t);
    setDrafts(d);
    setLoaded(true);
  }, []);

  useEffect(() => { reload(); }, [reload]);

  return { transfers, drafts, loaded, reload };
}

export default function App() {
  const [user, setUser] = useState(null);
  useEffect(() => { loadSession().then(setUser); }, []);

  return (
    <ToastProvider>
      {user ? <AppShell user={user} /> : <div className="h-14 bg-navy" aria-busy="true" />}
    </ToastProvider>
  );
}

// Header plus the page for the current route. Holds the state that outlives a single page.
function AppShell({ user }) {
  const notify = useToast();
  const { segments, navigate } = useHashRoute();
  const { transfers, drafts, loaded, reload } = useTransferData();
  const [formState, setFormState] = useState(newFormState);
  const [dashboardFilters, setDashboardFilters] = useSessionState('rtor.dashboardFilters', DEFAULT_DASHBOARD_FILTERS);
  const [inboxFilters, setInboxFilters] = useSessionState('rtor.inboxFilters', DEFAULT_INBOX_FILTERS);

  const [page, recordId] = segments;
  const listPath = listPathFor(user);
  const backLabel = user.isApprover ? 'Back to inbox' : 'Back to dashboard';
  const crumbs = (...trail) => breadcrumbsFor(user, navigate, ...trail);

  useEffect(() => {
    if (!allowedPagesFor(user).includes(page)) navigate(listPath);
  }, [page, user, listPath, navigate]);

  const myTransfers = useMemo(() => transfers.filter((t) => !t.createdBy || t.createdBy === user.name), [transfers, user.name]);
  const inbox = useMemo(() => (user.isApprover ? inboxFor(transfers, user.name) : []), [user, transfers]);
  const awaiting = useMemo(() => inbox.filter((item) => item.status === MY_STATUS.actionNeeded), [inbox]);
  const notifications = useMemo(() => notificationsFor(user, { awaiting, myTransfers, navigate }), [user, awaiting, myTransfers, navigate]);

  const startNewTransfer = () => { setFormState(newFormState()); navigate('new'); };

  const renderPage = () => {
    if (page === 'new' && !user.isApprover) {
      return (
        <NewTransferPage
          crumbs={crumbs('New transfer')}
          user={user}
          state={formState}
          setState={setFormState}
          onDraftSaved={reload}
          onSubmitted={async (transfer) => {
            setFormState(newFormState());
            await reload();
            navigate('transfers');
            notify(`Transfer ${transfer.id}${transfer.approver ? ' is submitted for approval.' : ' is posted. No approval is required.'}`, 'success');
          }}
        />
      );
    }

    if (recordId) {
      const transfer = transfers.find((t) => t.id === recordId);
      if (!transfer) {
        if (!loaded) return null;
        return (
          <PageLayout crumbs={crumbs(recordId)} title="Transfer not found">
            <div className="card">
              <EmptyState title="Transfer not found." text={`${recordId} doesn’t exist or isn’t available to you.`} action={<button type="button" className="btn" onClick={() => navigate(listPath)}>{backLabel}</button>} />
            </div>
          </PageLayout>
        );
      }
      return (
        <TransferDetailPage
          crumbs={crumbs(transfer.id)}
          transfer={transfer}
          user={user}
          siblingIds={user.isApprover ? inbox.map((item) => item.transfer.id) : myTransfers.map((t) => t.id)}
          onSwitch={(id) => navigate(`${listPath}/${id}`)}
          onBack={() => navigate(listPath)}
          backLabel={backLabel}
          onDecided={reload}
        />
      );
    }

    if (user.isApprover) {
      return <ApprovalsPage crumbs={crumbs()} user={user} inbox={inbox} filters={inboxFilters} setFilters={setInboxFilters} onView={(id) => navigate(`approvals/${id}`)} />;
    }

    return (
      <DashboardPage
        crumbs={crumbs()}
        transfers={myTransfers}
        drafts={drafts}
        filters={dashboardFilters}
        setFilters={setDashboardFilters}
        onView={(id) => navigate(`transfers/${id}`)}
        onNew={startNewTransfer}
        onOpenDraft={(draft) => { setFormState(formStateFromDraft(draft)); navigate('new'); }}
        onDeleteDrafts={async (ids) => { await deleteDrafts(ids); await reload(); }}
      />
    );
  };

  return (
    <>
      <Header
        user={user}
        navItems={navItemsFor(user, awaiting.length)}
        activeKey={page === 'new' ? 'new' : listPath}
        onNavigate={navigate}
        notifications={notifications}
      />
      <main className="pb-24">{renderPage()}</main>
    </>
  );
}
