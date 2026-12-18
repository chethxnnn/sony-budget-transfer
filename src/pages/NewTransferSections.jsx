import { useRef, useState } from 'react';
import { FileText, Trash2, X } from 'lucide-react';
import { Pill } from '../components/Badges.jsx';
import Field, { inputClass, PostingInfo, ReadValue } from '../components/Field.jsx';
import Picker from '../components/Picker.jsx';
import Section from '../components/Section.jsx';
import { Stepper } from '../components/Workflow.jsx';
import { previewSteps } from '../services/approvalRules.js';
import { formatAmount, formatCurrency } from '../services/format.js';
import {
  budgetFor, commitmentItemsFor, FUND_TYPES, NODE_TYPES, fundCentersFor, isValidCommitmentItem, isValidFundCenter, REASON_CODES, REQUESTERS,
} from '../services/masterDataService.js';

// The four form sections of the New transfer page, in screen order.

export function RequestDetailsSection({ form, errors, setField, onNodeType, done, transferType, postingInfo, open, onToggle }) {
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

export function TransferDetailsSection({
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
export function AttachmentsSection({ attachments, onChange, open, onToggle }) {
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

export function ApprovalFlowSection({ transferType, approver, open, onToggle }) {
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
