import { useMemo, useState } from 'react';
import { ArrowRight, Check, IndianRupee } from 'lucide-react';
import { Pill } from '../components/Badges.jsx';
import Drawer, { ProgressButton } from '../components/Drawer.jsx';
import { useToast } from '../components/Toast.jsx';
import { MAX_FISCAL_YEAR } from '../config/app.js';
import PageLayout from '../layouts/PageLayout.jsx';
import { approverFor, transferTypeOf } from '../services/approvalRules.js';
import { formatCurrency, plural, sumAmounts } from '../services/format.js';
import { nodeTypeLabel, postingInfoFor } from '../services/masterDataService.js';
import {
  hasErrorIn, REQUEST_FIELDS, TRANSFER_FIELDS, validateTransfer, withBlockField, withNodeType,
} from '../services/transferRules.js';
import { saveDraft, submitTransfer } from '../services/transferService.js';
import {
  ApprovalFlowSection, AttachmentsSection, RequestDetailsSection, TransferDetailsSection,
} from './NewTransferSections.jsx';

const ALL_SECTIONS = (isOpen) => ({ request: isOpen, transfer: isOpen, attachments: isOpen, approval: isOpen });

function nextStepFor(requestDone, transferDone, errors) {
  if (!requestDone) {
    const hint = errors.nodeType || errors.reasonCode || errors.description || errors.requestedBy || errors.details || '';
    return { section: 'request', sectionId: 'section-request', title: 'Complete request details', text: hint, railHint: 'Request details are open' };
  }
  if (!transferDone) {
    return { section: 'transfer', sectionId: 'section-transfer', title: 'Complete transfer details', text: 'Choose the source and destination, then enter the amount.', railHint: 'Transfer details are open' };
  }
  return { section: 'approval', sectionId: 'section-approval', title: 'Ready to submit', text: 'Review the approval flow below, then choose Submit transfer.', railHint: 'All sections complete' };
}

function NextStepCard({ step, ready, onClick }) {
  return (
    <a
      href={`#${step.sectionId}`}
      onClick={(e) => { e.preventDefault(); onClick(); }}
      className="group mb-4 flex items-center gap-4 rounded border border-brand-line bg-next p-6 text-ink no-underline transition duration-200 hover:-translate-y-0.5 hover:shadow-bar max-md:p-4"
    >
      <span className="icon-tile bg-white text-brand transition-transform duration-200 group-hover:translate-x-1">{ready ? <Check size={18} aria-hidden="true" /> : <ArrowRight size={18} aria-hidden="true" />}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold text-brand">Next step</span>
        <span className="block text-lg font-semibold">{step.title}</span>
        {step.text && <span className="block text-sub">{step.text}</span>}
      </span>
    </a>
  );
}

function KpiCard({ icon: Icon, label, children }) {
  return (
    <div className="flex flex-col gap-0.5 rounded border border-[#8b78ff]/40 bg-kpi p-6 text-[#e8ecff] shadow-kpi transition-transform duration-200 hover:-translate-y-0.5">
      <div className="flex items-center gap-2.5">
        <span className="icon-tile bg-kpi-icon text-white"><Icon size={16} aria-hidden="true" /></span>
        <span className="font-semibold leading-tight text-[#c9d3f5]">{label}</span>
      </div>
      {children}
    </div>
  );
}

// Left rail of the form: total amount, sections complete and a live summary.
function ProgressRail({ total, yearCount, sectionsDone, requestDone, transferDone, nextHint, summary }) {
  const amount = formatCurrency(total);
  const amountSize = amount.length > 13 ? 'text-lg' : amount.length > 11 ? 'text-xl' : 'text-2xl';
  const segment = (done) => `flex-1 transition-colors duration-500 ${done ? 'bg-kpi-bar' : 'bg-white/10'}`;

  return (
    <>
      <KpiCard icon={IndianRupee} label="Total transfer amount">
        <div className={`mt-1.5 truncate font-bold tabular-nums text-white ${amountSize}`}>{amount}</div>
        <div className="text-xs text-[#a9b6e4]">{plural(yearCount, 'financial year')}</div>
      </KpiCard>
      <KpiCard icon={Check} label="Sections complete">
        <div className="mt-1.5 text-2xl font-bold text-white">{sectionsDone} / 2</div>
        <div className="mt-2.5 flex h-2 gap-[3px] overflow-hidden rounded-full bg-white/15" aria-hidden="true">
          <i className={segment(requestDone)} />
          <i className={segment(transferDone)} />
        </div>
        <div className="mt-1.5 text-xs text-[#a9b6e4]">{nextHint}</div>
      </KpiCard>
      <div className="card p-6">
        <div className="mb-1.5 font-semibold">Summary</div>
        {summary.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-2.5 border-b border-line-soft py-1.5 text-xs">
            <span className="text-muted">{label}</span>
            <b className="text-right font-semibold">{value || '—'}</b>
          </div>
        ))}
      </div>
    </>
  );
}

export default function NewTransferPage({ crumbs, user, state, setState, onDraftSaved, onSubmitted }) {
  const notify = useToast();
  const [openSections, setOpenSections] = useState(() => ALL_SECTIONS(true));
  const [progressOpen, setProgressOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const { form, years, attachments, draftId, showErrors } = state;

  const allErrors = useMemo(() => validateTransfer(form, years), [form, years]);
  const errors = showErrors ? allErrors : {};
  const transferType = transferTypeOf(form.from.fundCenter, form.to.fundCenter);
  const approver = approverFor(transferType);
  const postingInfo = postingInfoFor(form.from.fundCenter);
  const total = sumAmounts(years);
  const requestDone = !hasErrorIn(allErrors, REQUEST_FIELDS);
  const transferDone = !hasErrorIn(allErrors, TRANSFER_FIELDS);
  const sectionsDone = Number(requestDone) + Number(transferDone);
  const nextStep = nextStepFor(requestDone, transferDone, allErrors);

  const update = (patch) => setState((s) => ({ ...s, ...patch }));
  const chooseNodeType = (nodeType) => {
    if (nodeType === form.nodeType) return;
    const hadItems = form.from.commitmentItem || form.to.commitmentItem;
    setState((s) => ({ ...s, form: withNodeType(s.form, nodeType) }));
    if (hadItems) notify(`Commitment items cleared. Pick ${nodeType} items again.`);
  };
  const setField = (field, value) => setState((s) => ({ ...s, form: { ...s.form, [field]: value } }));
  const setBlockField = (side, field, value) => setState((s) => ({ ...s, form: { ...s.form, [side]: withBlockField(s.form[side], field, value) } }));
  const toggleSection = (name) => (isOpen) => setOpenSections((o) => ({ ...o, [name]: isOpen }));

  const goToNextStep = () => {
    setOpenSections((o) => ({ ...o, [nextStep.section]: true }));
    setProgressOpen(false);
    requestAnimationFrame(() => document.getElementById(nextStep.sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const addYear = () => {
    const fiscalYear = years[years.length - 1].fiscalYear + 1;
    if (fiscalYear > MAX_FISCAL_YEAR) { notify(`Maximum year FY${MAX_FISCAL_YEAR} reached.`); return; }
    update({ years: [...years, { fiscalYear, amount: '' }] });
  };
  const changeAmount = (index, amount) => update({ years: years.map((y, i) => (i === index ? { ...y, amount } : y)) });
  const removeYear = (index) => update({ years: years.filter((_, i) => i !== index) });

  const onSaveDraft = async () => {
    try {
      const draft = await saveDraft({ draftId, form, years, attachments });
      update({ draftId: draft.draftId });
      onDraftSaved();
      notify(`Draft saved in this browser as ${draft.draftId}.`, 'success');
    } catch (e) {
      notify(e.message);
    }
  };

  const onSubmit = async () => {
    const errorCount = Object.keys(allErrors).length;
    if (errorCount) {
      update({ showErrors: true });
      setOpenSections(ALL_SECTIONS(true));
      notify(`Fix ${errorCount} item${errorCount > 1 ? 's' : ''} before submitting.`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setSubmitting(true);
    try {
      onSubmitted(await submitTransfer({ form, years, attachments, draftId, createdBy: user.name }));
    } catch (e) {
      notify(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  const rail = (
    <ProgressRail
      total={total}
      yearCount={years.length}
      sectionsDone={sectionsDone}
      requestDone={requestDone}
      transferDone={transferDone}
      nextHint={nextStep.railHint}
      summary={[
        ['Transfer node', nodeTypeLabel(form.nodeType)],
        ['Transfer type', transferType.type && `${transferType.type} department`],
        ['From', form.from.fundCenter],
        ['To', form.to.fundCenter],
        ['Reason', form.reasonCode],
        ['Requested by', form.requestedBy],
        ['Currency', postingInfo?.currency || 'INR'],
      ]}
    />
  );

  return (
    <PageLayout
      crumbs={crumbs}
      title="Budget transfer request"
      subtitle="Complete all sections below to move budget from one node to another."
      meta={<Pill><span className="h-2 w-2 rounded-full bg-[#12b76a]" />{draftId ? `Draft · ${draftId}` : 'Draft · not saved yet'}</Pill>}
      bodyClassName="grid items-start gap-6 lg:grid-cols-[250px_minmax(0,1fr)]"
      after={(
        <>
          <ProgressButton done={sectionsDone} total={2} label="Transfer progress" onClick={() => setProgressOpen(true)} />
          <Drawer open={progressOpen} title="Transfer progress" onClose={() => setProgressOpen(false)}>{rail}</Drawer>
        </>
      )}
    >
      <aside className="sticky top-20 flex flex-col gap-3 max-lg:hidden" aria-label="Transfer progress">{rail}</aside>

      <div className="min-w-0">
        <NextStepCard step={nextStep} ready={sectionsDone === 2} onClick={goToNextStep} />
        <RequestDetailsSection
          form={form}
          errors={errors}
          setField={setField}
          onNodeType={chooseNodeType}
          done={requestDone}
          transferType={transferType.type}
          postingInfo={postingInfo}
          open={openSections.request}
          onToggle={toggleSection('request')}
        />
        <TransferDetailsSection
          form={form}
          errors={errors}
          setBlockField={setBlockField}
          years={years}
          total={total}
          onAddYear={addYear}
          onAmountChange={changeAmount}
          onRemoveYear={removeYear}
          yearsError={showErrors ? allErrors.years : ''}
          done={transferDone}
          open={openSections.transfer}
          onToggle={toggleSection('transfer')}
        />
        <AttachmentsSection attachments={attachments} onChange={(list) => update({ attachments: list })} open={openSections.attachments} onToggle={toggleSection('attachments')} />
        <ApprovalFlowSection transferType={transferType} approver={approver} open={openSections.approval} onToggle={toggleSection('approval')} />

        <div className="no-print sticky bottom-3 z-10 mt-4 flex items-center justify-end gap-2.5 rounded border border-line bg-white px-6 py-3 shadow-bar max-md:px-3">
          <button type="button" className="btn max-md:flex-1" onClick={onSaveDraft}>Save draft</button>
          <button type="button" className="btn btn-primary max-md:flex-1" onClick={onSubmit} disabled={submitting}>Submit transfer</button>
        </div>
      </div>
    </PageLayout>
  );
}
