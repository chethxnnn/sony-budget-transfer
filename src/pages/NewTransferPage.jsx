import { useMemo, useRef, useState } from 'react';
import {
  ArrowRight, Check, FileText, IndianRupee, Trash2, X,
} from 'lucide-react';
import Picker from '../components/Picker.jsx';
import {
  Drawer, Field, inputClass, PageLayout, Pill, PostingInfo, ProgressButton, ReadValue, Section, Stepper, useToast,
} from '../components/ui.jsx';
import { MAX_FISCAL_YEAR } from '../config/app.js';
import {
  budgetFor, commitmentItemsFor, FUND_TYPES, fundCentersFor, isValidCommitmentItem, isValidFundCenter, NODE_TYPES, nodeTypeLabel,
  postingInfoFor, REASON_CODES, REQUESTERS, saveDraft, submitTransfer,
} from '../services/api.js';
import {
  approverFor, formatAmount, formatCurrency, hasErrorIn, plural, previewSteps, REQUEST_FIELDS, sumAmounts, TRANSFER_FIELDS,
  transferTypeOf, validateTransfer, withBlockField, withNodeType,
} from '../services/rules.js';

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

// ---- The four form sections, in screen order ----

function RequestDetailsSection({ form, errors, setField, onNodeType, done, transferType, postingInfo, open, onToggle }) {
  return (
    <Section id="section-request" number={1} title="Request details" done={done} status={done ? 'Complete' : 'Open'} open={open} onToggle={onToggle}>
      <div className="grid gap-4 p-6 md:grid-cols-2 lg:grid-cols-4 max-md:p-4">
        <Field id="nodeType" label="Transfer node" required error={errors.nodeType}>
          <Picker id="nodeType" options={NODE_TYPES} value={form.nodeType} onChange={onNodeType} error={errors.nodeType} />
        </Field>
        <Field id="reasonCode" label="Reason code" required error={errors.reasonCode}>
          <Picker id="reasonCode" options={REASON_CODES} value={form.reasonCode} onChange={(v) => setField('reasonCode', v)} error={errors.reasonCode} />
        </Field>
        <Field id="description" label="Request description" required error={errors.description}>
          <input id="description" className={inputClass} value={form.description} maxLength={120} onChange={(e) => setField('description', e.target.value)} aria-invalid={!!errors.description} aria-describedby="description-msg" />
        </Field>
        <Field id="requestedBy" label="Requested by" error={errors.requestedBy}>
          <Picker id="requestedBy" options={REQUESTERS} value={form.requestedBy} onChange={(v) => setField('requestedBy', v)} error={errors.requestedBy} />
        </Field>
        <Field id="transferType" label="Transfer type" auto readOnly>
          <ReadValue value={transferType && `${transferType} department`} placeholder="Set by the fund centers" />
        </Field>
        <Field id="details" label="Detailed description" required className="lg:col-span-3" error={errors.details}>
          <textarea id="details" rows={3} className={`${inputClass} resize-y`} value={form.details} onChange={(e) => setField('details', e.target.value)} aria-invalid={!!errors.details} aria-describedby="details-msg" />
        </Field>
        <PostingInfo info={postingInfo} />
      </div>
    </Section>
  );
}

function TransferDetailsSection({
  form, errors, setBlockField, years, total, onAddYear, onAmountChange, onRemoveYear, yearsError, done, open, onToggle,
}) {
  return (
    <Section id="section-transfer" number={2} title="Transfer details" done={done} status={done ? 'Complete' : 'Open'} open={open} onToggle={onToggle}>
      <div className="grid gap-4 md:grid-cols-3 p-6 max-md:p-4">
        <FundBlock side="from" heading="Request from" nodeType={form.nodeType} block={form.from} errors={errors} onChange={(field, v) => setBlockField('from', field, v)} />
        <FundBlock side="to" heading="Request to" nodeType={form.nodeType} block={form.to} errors={errors} onChange={(field, v) => setBlockField('to', field, v)} />
      </div>
      <div className="flex items-center gap-3 border-t border-line px-6 py-4 max-md:px-4">
        <h3 className="mr-auto text-base font-semibold">Transfer amount by financial year</h3>
        <button type="button" className="btn btn-primary shrink-0" onClick={onAddYear}>+ Add year</button>
      </div>
      <YearAmountsTable nodeType={form.nodeType} sending={form.from} years={years} total={total} onAmountChange={onAmountChange} onRemove={onRemoveYear} />
      {yearsError && <p role="alert" className="px-6 pb-3 pt-2 text-xs text-bad max-md:px-4">{yearsError}</p>}
    </Section>
  );
}

// One side of the transfer ("Request from" or "Request to"): fund type → fund center → commitment item.
function FundBlock({ side, heading, nodeType, block, errors, onChange }) {
  const { fundType, fundCenter, commitmentItem } = block;
  const id = (field) => `${side}-${field}`;
  const error = (field) => errors[`${side}.${field}`];
  const fundCenterChosen = isValidFundCenter(fundType, fundCenter);
  const itemPlaceholder = !nodeType ? 'Select the transfer node first' : fundCenterChosen ? '' : 'Select the fund center first';

  return (
    <>
      <div className="col-span-full font-semibold">{heading}</div>
      <Field id={id('fundType')} label="Fund type" required error={error('fundType')}>
        <Picker id={id('fundType')} options={FUND_TYPES} value={fundType} onChange={(v) => onChange('fundType', v)} error={error('fundType')} />
      </Field>
      <Field id={id('fundCenter')} label="Fund center" required error={error('fundCenter')}>
        <Picker
          id={id('fundCenter')}
          mode="combo"
          options={fundCentersFor(fundType).map((fc) => ({ value: fc.id, label: fc.id, sub: fc.department }))}
          value={fundCenter}
          onChange={(v) => onChange('fundCenter', v)}
          placeholder={fundType ? '' : 'Select the fund type first'}
          disabled={!fundType}
          error={error('fundCenter')}
        />
      </Field>
      <Field id={id('commitmentItem')} label="Commitment item" required error={error('commitmentItem')}>
        <Picker
          id={id('commitmentItem')}
          mode="combo"
          options={commitmentItemsFor(nodeType, fundType, fundCenter).map((ci) => ({ value: ci.id, label: ci.id, sub: ci.name }))}
          value={commitmentItem}
          onChange={(v) => onChange('commitmentItem', v)}
          placeholder={itemPlaceholder}
          disabled={!nodeType || !fundCenterChosen}
          error={error('commitmentItem')}
        />
      </Field>
    </>
  );
}

// Amount per financial year with the sending node's available budget and the balance after the transfer.
// Desktop shows a table; mobile shows one card per year.
function YearAmountsTable({ nodeType, sending, years, total, onAmountChange, onRemove }) {
  const sendingChosen = isValidCommitmentItem(nodeType, sending.fundType, sending.fundCenter, sending.commitmentItem);
  const rows = years.map((year, i) => {
    const available = sendingChosen ? budgetFor(sending.fundCenter, sending.commitmentItem, year.fiscalYear).available : null;
    const balance = available === null ? null : available - (Number(year.amount) || 0);
    return { ...year, index: i, available, balance };
  });
  const money = (n) => (n === null ? '—' : formatAmount(n));
  const balanceClass = (n) => (n !== null && n < 0 ? 'font-bold text-bad' : '');

  const amountInput = (row) => (
    <input
      type="number"
      min="0.01"
      step="0.01"
      value={row.amount}
      onChange={(e) => onAmountChange(row.index, e.target.value)}
      placeholder="Enter amount"
      aria-label={`Transfer amount FY${row.fiscalYear}`}
      className="h-10 w-full rounded border border-line px-2.5 text-right tabular-nums outline-none transition-colors duration-200 hover:border-line-hover focus:border-brand focus:ring-[3px] focus:ring-brand-tint"
    />
  );
  const removeButton = (row) => row.index > 0 && (
    <button type="button" className="btn btn-icon btn-danger" title="Remove" aria-label={`Remove FY${row.fiscalYear}`} onClick={() => onRemove(row.index)}>
      <Trash2 size={16} aria-hidden="true" />
    </button>
  );

  return (
    <>
      <div className="flex flex-col gap-3 px-4 pb-2 md:hidden">
        {rows.map((row) => (
          <div key={row.fiscalYear} className="animate-rise rounded border border-line p-4">
            <div className="mb-3 flex h-10 items-center justify-between">
              <Pill tone="brand">FY{row.fiscalYear}</Pill>
              {removeButton(row)}
            </div>
            {amountInput(row)}
            <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <div><dt className="text-muted">Budget available</dt><dd className="font-semibold tabular-nums">{money(row.available)}</dd></div>
              <div className="text-right"><dt className="text-muted">Balance after transfer</dt><dd className={`font-semibold tabular-nums ${balanceClass(row.balance)}`}>{money(row.balance)}</dd></div>
            </dl>
          </div>
        ))}
        <div className="flex justify-between border-t-2 border-line px-1 py-3 font-semibold">
          <span>Total transfer amount</span>
          <span className="tabular-nums">{formatCurrency(total)}</span>
        </div>
      </div>

      <div className="overflow-x-auto max-md:hidden">
        <table className="w-full min-w-[820px] border-collapse">
          <thead>
            <tr>
              <th className="th">Financial year</th>
              <th className="th text-right">Budget available</th>
              <th className="th text-right">Transfer amount (INR)</th>
              <th className="th text-right">Balance after transfer</th>
              <th className="th"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.fiscalYear} className="animate-fade transition-colors duration-150 hover:bg-hover">
                <td className="td"><Pill tone="brand">FY{row.fiscalYear}</Pill></td>
                <td className="td text-right tabular-nums">{money(row.available)}</td>
                <td className="td">{amountInput(row)}</td>
                <td className={`td text-right tabular-nums ${balanceClass(row.balance)}`}>{money(row.balance)}</td>
                <td className="td text-right">{removeButton(row)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-line">
              <td className="td font-semibold">Total transfer amount</td>
              <td className="td" />
              <td className="td text-right font-semibold tabular-nums">{formatCurrency(total)}</td>
              <td className="td" />
              <td className="td" />
            </tr>
          </tfoot>
        </table>
      </div>
    </>
  );
}

const ACCEPTED = '.pdf,.xls,.xlsx,.doc,.docx,.jpg,.jpeg,.png';

// The mock keeps file names only; the backend will store the files themselves.
function AttachmentsSection({ attachments, onChange, open, onToggle }) {
  const picker = useRef(null);
  const [dragging, setDragging] = useState(false);
  const add = (fileList) => onChange([...attachments, ...Array.from(fileList, (f) => f.name)]);
  const remove = (index) => onChange(attachments.filter((_, i) => i !== index));

  return (
    <Section id="section-attachments" number={3} title="Attachments" status="Optional" statusTone="" open={open} onToggle={onToggle}>
      <div className="flex items-center gap-3 px-6 py-4 max-md:px-4">
        <h3 className="mr-auto text-base font-semibold">Attachments ({attachments.length})</h3>
        <button type="button" className="btn btn-primary" onClick={() => picker.current?.click()}>Add</button>
        <input ref={picker} type="file" multiple hidden accept={ACCEPTED} onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
      </div>
      <div
        className="px-6 pb-6 max-md:px-4"
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); add(e.dataTransfer.files); }}
      >
        {attachments.length ? (
          <ul className="flex flex-wrap gap-2.5">
            {attachments.map((name, i) => (
              <li key={`${name}-${i}`} className="flex max-w-full animate-rise items-center gap-2.5 rounded border border-line bg-white py-2 pl-3 pr-2 transition-colors duration-200 hover:border-brand">
                <span className="icon-tile bg-brand-tint text-brand"><FileText size={16} aria-hidden="true" /></span>
                <span className="min-w-0 truncate text-xs font-semibold">{name}</span>
                <button type="button" className="btn btn-icon btn-danger" onClick={() => remove(i)} aria-label={`Remove ${name}`} title="Remove"><X size={14} aria-hidden="true" /></button>
              </li>
            ))}
          </ul>
        ) : (
          <button
            type="button"
            onClick={() => picker.current?.click()}
            className={`flex w-full flex-col items-center gap-2 rounded border-2 border-dashed p-6 text-center transition-colors duration-200 ${dragging ? 'border-brand bg-brand-tint' : 'border-[#9db6ee] bg-drop hover:border-brand'}`}
          >
            <span className="icon-tile bg-brand-tint text-brand"><FileText size={16} aria-hidden="true" /></span>
            <span className="text-xs font-semibold">Click to upload or drag and drop</span>
            <span className="text-xs text-muted">PDF, Excel, Word, JPG, PNG</span>
          </button>
        )}
      </div>
    </Section>
  );
}

function ApprovalFlowSection({ transferType, approver, open, onToggle }) {
  const { type, fromDepartment, toDepartment } = transferType;
  return (
    <Section id="section-approval" number={4} title="Approval flow" status="Auto" statusTone="" open={open} onToggle={onToggle}>
      {!type ? (
        <p className="px-6 py-4 text-xs text-muted max-md:px-4">Select the source and destination fund centers to see the approvers.</p>
      ) : (
        <>
          <p className="px-6 pt-4 text-xs text-muted max-md:px-4">{type}-department transfer · {fromDepartment}{type === 'Inter' ? ` to ${toDepartment}` : ''}</p>
          <Stepper steps={previewSteps(approver)} />
          <p className="px-6 pb-6 text-xs text-muted max-md:px-4">
            {approver
              ? 'One level of approval: the sending department head approves. The transfer is posted once approved.'
              : `No approval is required${type === 'Intra' ? ' for transfers within the same department' : ''}. The transfer is posted on submit.`}
          </p>
        </>
      )}
    </Section>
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
