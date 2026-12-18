import { forwardRef, useEffect, useRef, useState } from 'react';
import { FileDown, History } from 'lucide-react';
import { Pill, StatusPill } from '../components/Badges.jsx';
import Field, { inputClass, PostingInfo, ReadValue } from '../components/Field.jsx';
import Picker from '../components/Picker.jsx';
import Section from '../components/Section.jsx';
import { useToast } from '../components/Toast.jsx';
import { HistoryList, Stepper, WorkflowPanel } from '../components/Workflow.jsx';
import PageLayout from '../layouts/PageLayout.jsx';
import { STATUS, workflowOf } from '../services/approvalRules.js';
import { formatAmount, formatCurrency } from '../services/format.js';
import { nodeTypeLabel, nodeTypeOfItem, postingInfoFor } from '../services/masterDataService.js';
import { decideTransfer } from '../services/transferService.js';

const ALL_CLOSED = { summary: false, years: false, decision: false };
const isDesktop = () => window.matchMedia('(min-width: 1024px)').matches;

function decisionInfo(transfer, userName) {
  if (transfer.status === STATUS.rejected) return 'This transfer has been rejected.';
  if (transfer.status === STATUS.approved) return 'This transfer is approved and posted.';
  return transfer.approver?.name === userName ? 'You have already acted on this transfer.' : 'You are not an approver on this transfer.';
}

// Format A screen switcher: dropdown plus Previous / Next, no tabs.
function TransferSwitcher({ ids, currentId, onSelect }) {
  const index = ids.indexOf(currentId);
  if (ids.length < 2 || index < 0) return null;
  const options = ids.map((id, i) => ({ value: id, label: `${id} (${i + 1} of ${ids.length})` }));

  return (
    <div className="flex items-center gap-2 max-md:w-full">
      <button type="button" className="btn" onClick={() => onSelect(ids[index - 1])} disabled={index === 0} aria-label="Previous transfer">‹<span className="max-md:hidden"> Previous</span></button>
      <span className="min-w-0 max-md:flex-1"><Picker id="switch-transfer" toolbar ariaLabel="Switch transfer" options={options} value={currentId} onChange={onSelect} /></span>
      <button type="button" className="btn" onClick={() => onSelect(ids[index + 1])} disabled={index === ids.length - 1} aria-label="Next transfer"><span className="max-md:hidden">Next </span>›</button>
    </div>
  );
}

const describeNode = (node) => `${node.fundType} · ${node.fundCenter} · ${node.commitmentItem}`;

function RequestSummarySection({ transfer, open, onToggle, onShowHistory, onOpenPdf }) {
  const facts = [
    ['Transfer number', transfer.id],
    ['Transfer type', `${transfer.type} department`],
    ['Transfer between', nodeTypeLabel(transfer.nodeType || nodeTypeOfItem(transfer.from.commitmentItem))],
    ['Reason code', transfer.reasonCode],
    ['Requested by', transfer.requestedBy],
    ['From', describeNode(transfer.from)],
    ['To', describeNode(transfer.to)],
    ['Total amount', formatCurrency(transfer.totalAmount)],
    ['Attachments', transfer.attachments.join(', ') || 'None'],
  ];

  return (
    <Section
      id="section-summary"
      number={1}
      title="Request summary"
      open={open}
      onToggle={onToggle}
      actions={(
        <span className="no-print flex gap-2">
          <button type="button" className="btn max-md:btn-icon" onClick={onShowHistory} aria-label="History"><History size={16} aria-hidden="true" /><span className="max-md:hidden">History</span></button>
          <button type="button" className="btn max-md:btn-icon" onClick={onOpenPdf} aria-label="Open PDF"><FileDown size={16} aria-hidden="true" /><span className="max-md:hidden">Open PDF</span></button>
        </span>
      )}
    >
      <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4 p-6 max-md:p-4">
        {facts.map(([label, value]) => (
          <Field key={label} id={`summary-${label}`} label={label} readOnly><ReadValue value={value} /></Field>
        ))}
        <PostingInfo info={postingInfoFor(transfer.from.fundCenter)} />
        <Field id="summary-details" label="Detailed description" wide readOnly><ReadValue value={transfer.details} /></Field>
      </div>
    </Section>
  );
}

function YearAmountsSection({ transfer, open, onToggle }) {
  return (
    <Section id="section-years" number={2} title="Amount by financial year" open={open} onToggle={onToggle}>
      <table className="w-full border-collapse">
        <thead>
          <tr><th className="th">Financial year</th><th className="th text-right">Transfer amount</th></tr>
        </thead>
        <tbody>
          {transfer.years.map((y) => (
            <tr key={y.fiscalYear}>
              <td className="td"><Pill tone="brand">FY{y.fiscalYear}</Pill></td>
              <td className="td text-right font-semibold tabular-nums">{formatAmount(y.amount)}</td>
            </tr>
          ))}
          <tr className="border-t-2 border-line">
            <td className="td font-semibold">Total transfer amount</td>
            <td className="td text-right font-semibold tabular-nums">{formatCurrency(transfer.totalAmount)}</td>
          </tr>
        </tbody>
      </table>
    </Section>
  );
}

// Shown to approvers. When the transfer waits for this user it holds the comment box and Reject / Approve.
const DecisionSection = forwardRef(function DecisionSection({ canDecide, infoText, comment, onCommentChange, onDecide, busy, open, onToggle }, commentRef) {
  return (
    <Section id="section-decision" number={3} title="Your decision" status={canDecide ? 'Action needed' : undefined} statusTone="warn" open={open} onToggle={onToggle}>
      {canDecide ? (
        <>
          <div className="p-6 max-md:p-4">
            <Field id="decision-comment" label="Comment" note="Required to reject" wide>
              <textarea id="decision-comment" ref={commentRef} rows={2} className={`${inputClass} resize-y`} value={comment} onChange={(e) => onCommentChange(e.target.value)} />
            </Field>
          </div>
          <div className="no-print flex justify-end gap-2.5 border-t border-line px-6 py-4 max-md:px-4">
            <button type="button" className="btn btn-danger max-md:flex-1" onClick={() => onDecide(false)} disabled={busy}>Reject</button>
            <button type="button" className="btn btn-approve max-md:flex-1" onClick={() => onDecide(true)} disabled={busy}>Approve</button>
          </div>
        </>
      ) : (
        <p className="px-6 py-4 text-xs text-muted max-md:px-4">{infoText}</p>
      )}
    </Section>
  );
});

export default function TransferDetailPage({ crumbs, transfer, user, siblingIds, onSwitch, onBack, backLabel, onDecided }) {
  const notify = useToast();
  const [openSections, setOpenSections] = useState(ALL_CLOSED);
  const [comment, setComment] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [highlight, setHighlight] = useState('');
  const [busy, setBusy] = useState(false);
  const commentRef = useRef(null);

  useEffect(() => { setOpenSections(ALL_CLOSED); setComment(''); setHighlight(''); }, [transfer.id]);

  const { approver } = transfer;
  const canDecide = user.isApprover && approver?.name === user.name && !approver.decidedAt && transfer.status === STATUS.underApproval;
  const requesterLabel = transfer.createdBy && transfer.createdBy !== user.name ? transfer.createdBy : 'You';
  const { steps, history, completed } = workflowOf(transfer, requesterLabel);
  const toggleSection = (name) => (isOpen) => setOpenSections((o) => ({ ...o, [name]: isOpen }));

  const showHistoryEntry = (key) => {
    if (!isDesktop()) setDrawerOpen(true);
    setHighlight('');
    requestAnimationFrame(() => {
      setHighlight(key);
      document.getElementById(`history-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  };

  const openPdf = () => {
    setOpenSections({ summary: true, years: true, decision: true });
    setTimeout(() => window.print(), 150);
  };

  const decide = async (approve) => {
    const text = comment.trim();
    if (!approve && !text) {
      notify('Enter a reason before rejecting.');
      commentRef.current?.focus();
      return;
    }
    setBusy(true);
    try {
      await decideTransfer(transfer.id, { approve, comment: text });
      onDecided();
      notify(approve ? `Approved. Transfer ${transfer.id} is posted.` : `Rejected. Transfer ${transfer.id} is closed.`, approve ? 'success' : 'error');
    } catch (e) {
      notify(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <PageLayout
      crumbs={crumbs}
      title={`Transfer ${transfer.id} · ${transfer.type}-department`}
      subtitle={transfer.description}
      meta={<StatusPill status={transfer.status} />}
      actions={(
        <>
          <button type="button" className="btn" onClick={onBack}>← {backLabel}</button>
          <TransferSwitcher ids={siblingIds} currentId={transfer.id} onSelect={onSwitch} />
        </>
      )}
      bodyClassName="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]"
    >
      <div className="min-w-0">
        <div className="card sticky top-16 z-[7] mb-4">
          <Stepper steps={steps} compact onStep={(i) => showHistoryEntry(history[Math.min(i, history.length - 1)].key)} />
        </div>
        <RequestSummarySection
          transfer={transfer}
          open={openSections.summary}
          onToggle={toggleSection('summary')}
          onShowHistory={() => showHistoryEntry(history[history.length - 1].key)}
          onOpenPdf={openPdf}
        />
        <YearAmountsSection transfer={transfer} open={openSections.years} onToggle={toggleSection('years')} />
        {user.isApprover && (
          <DecisionSection
            ref={commentRef}
            canDecide={canDecide}
            infoText={decisionInfo(transfer, user.name)}
            comment={comment}
            onCommentChange={setComment}
            onDecide={decide}
            busy={busy}
            open={openSections.decision}
            onToggle={toggleSection('decision')}
          />
        )}
      </div>

      <WorkflowPanel title="Approval history" badge={`${history.length} entries`} progress={{ done: completed, total: steps.length }} drawerOpen={drawerOpen} onDrawerChange={setDrawerOpen}>
        <HistoryList entries={history} highlightKey={highlight} />
      </WorkflowPanel>
    </PageLayout>
  );
}
