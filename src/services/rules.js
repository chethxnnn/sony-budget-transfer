import { CURRENT_FISCAL_YEAR, INTER_DEPARTMENT_APPROVAL } from '../config/app.js';
import {
  budgetFor, commitmentItemName, departmentOf, DEPARTMENT_HEADS, getCommitmentItem, getFundCenter, isValidCommitmentItem,
  isValidFundCenter, nodeTypeLabel, nodeTypeOfItem, postingInfoFor, REQUESTERS,
} from './api.js';

// Pure business rules: formatting, approval, form validation and list helpers.

// ---- Formatting ----

const toDate = (value) => {
  const d = new Date(value);
  return value && !Number.isNaN(d.getTime()) ? d : null;
};

export const formatAmount = (n) =>
  Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const formatCurrency = (n) => `₹ ${formatAmount(n)}`;

export const formatDate = (value) =>
  toDate(value)?.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) || '';

export const formatDateTime = (value) =>
  toDate(value)?.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) || '';

export const isoDate = (value = new Date()) => new Date(value).toLocaleDateString('en-CA');

export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export const initials = (name = '') =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('') || '?';

export const sumAmounts = (years) => years.reduce((total, y) => total + (Number(y.amount) || 0), 0);

// ---- Approval rules ----

export const STATUS = {
  underApproval: 'Under approval',
  approved: 'Approved',
  rejected: 'Rejected',
  draft: 'Draft',
};

export const MY_STATUS = {
  actionNeeded: 'Action needed',
  done: 'Done',
  rejectedByMe: 'Rejected by me',
};

export function transferTypeOf(fromFundCenter, toFundCenter) {
  const fromDepartment = departmentOf(fromFundCenter);
  const toDepartment = departmentOf(toFundCenter);
  let type = '';
  if (fromDepartment && toDepartment) type = fromDepartment === toDepartment ? 'Intra' : 'Inter';
  return { type, fromDepartment, toDepartment };
}

// Inter-department transfers need one approval from the sending department head; intra are posted on submit.
export function approverFor({ type, fromDepartment }) {
  if (type !== 'Inter' || !INTER_DEPARTMENT_APPROVAL) return null;
  const head = DEPARTMENT_HEADS[fromDepartment];
  return head ? { name: head.name, role: head.role } : null;
}

export const departmentHeadByName = (name) =>
  Object.values(DEPARTMENT_HEADS).find((h) => h.name.toLowerCase() === String(name || '').toLowerCase()) || null;

export const pendingWith = (transfer) =>
  (transfer.status === STATUS.underApproval && !transfer.approver?.decidedAt ? transfer.approver.name : '');

export function myApprovalStatus(transfer, userName) {
  const { approver } = transfer;
  if (!approver || approver.name !== userName) return null;
  if (transfer.status === STATUS.underApproval && !approver.decidedAt) return MY_STATUS.actionNeeded;
  return approver.rejected ? MY_STATUS.rejectedByMe : MY_STATUS.done;
}

// Step states: c0 = active, w = waiting, d = done, c = current, r = rejected.
export function previewSteps(approver) {
  const steps = [{ label: 'Initiator', name: 'You', note: 'On submit', role: 'Requester', state: 'c0' }];
  if (approver) steps.push({ label: 'Sending department head', name: approver.name, note: '0/1 approved', role: approver.role, state: 'w' });
  return steps;
}

export function workflowOf(transfer, requesterLabel) {
  const { approver } = transfer;
  const steps = [{ label: 'Initiator', name: requesterLabel, note: formatDate(transfer.submittedAt), role: 'Requester', state: 'd' }];
  const history = [{
    key: 'submitted',
    name: requesterLabel,
    step: 'Initiator',
    when: `Submitted ${formatDateTime(transfer.submittedAt)}`,
    detail: transfer.requestedBy ? `Requested by ${transfer.requestedBy}` : '',
    state: 'd',
    status: 'Submitted',
  }];

  if (approver) {
    const state = approver.rejected ? 'r' : approver.decidedAt ? 'd' : 'c';
    const decision = approver.rejected ? 'Rejected' : 'Approved';
    steps.push({
      label: 'Sending department head',
      name: approver.name,
      note: approver.decidedAt ? formatDate(approver.decidedAt) : '0/1 approved',
      role: approver.role,
      state,
    });
    history.push({
      key: 'approver',
      name: approver.name,
      step: 'Sending department head',
      role: approver.role,
      when: approver.decidedAt ? `${decision} ${formatDateTime(approver.decidedAt)}` : `Received ${formatDateTime(transfer.submittedAt)}`,
      state,
      status: approver.decidedAt ? decision : 'Pending',
      comment: approver.comment || '',
    });
  } else {
    history.push({ key: 'posted', name: 'System', step: 'No approval required', when: formatDateTime(transfer.submittedAt), state: 'd', status: 'Posted' });
  }

  return { steps, history, completed: steps.filter((s) => s.state === 'd' || s.state === 'r').length };
}

// Bell menu: approvers see what waits for them; requesters see their latest decisions.
export function notificationsFor(user, { awaiting, myTransfers, navigate }) {
  if (user.isApprover) {
    return {
      title: 'Awaiting your action',
      count: awaiting.length,
      items: awaiting.map(({ transfer: t }) => ({
        key: t.id,
        title: `${t.id} needs your approval`,
        text: `${t.from.department} → ${t.to.department} · ${t.description}`,
        onClick: () => navigate(`approvals/${t.id}`),
      })),
    };
  }
  const items = myTransfers
    .filter((t) => t.approver?.decidedAt)
    .sort((a, b) => b.approver.decidedAt.localeCompare(a.approver.decidedAt))
    .slice(0, 5)
    .map((t) => ({
      key: t.id,
      title: `${t.id} ${t.status.toLowerCase()}`,
      text: `${t.approver.name} · ${formatDate(t.approver.decidedAt)}`,
      onClick: () => navigate(`transfers/${t.id}`),
    }));
  return { title: 'Recent decisions', count: 0, items };
}

// ---- Transfer form rules ----

const EMPTY_BLOCK = { fundType: '', fundCenter: '', commitmentItem: '' };

export const EMPTY_FORM = {
  nodeType: '',
  reasonCode: '',
  description: '',
  requestedBy: '',
  details: '',
  from: EMPTY_BLOCK,
  to: EMPTY_BLOCK,
};

export const newFormState = () => ({
  form: EMPTY_FORM,
  years: [{ fiscalYear: CURRENT_FISCAL_YEAR, amount: '' }],
  attachments: [],
  draftId: '',
  showErrors: false,
});

// Older drafts have no node type; it is read from the commitment item they used.
export const formStateFromDraft = (draft) => ({
  form: { ...EMPTY_FORM, ...draft.form, nodeType: draft.form.nodeType || nodeTypeOfItem(draft.form.from?.commitmentItem) },
  years: draft.years?.length ? draft.years : [{ fiscalYear: CURRENT_FISCAL_YEAR, amount: '' }],
  attachments: draft.attachments || [],
  draftId: draft.draftId,
  showErrors: false,
});

// Screen logic: a new fund type clears the block's fund center and commitment item; a new fund center clears the item.
export function withBlockField(block, field, value) {
  if (block[field] === value) return block;
  const next = { ...block, [field]: value };
  if (field === 'fundType') Object.assign(next, { fundCenter: '', commitmentItem: '' });
  if (field === 'fundCenter') next.commitmentItem = '';
  return next;
}

// A new node type clears both commitment items, since R and O items never mix.
export function withNodeType(form, nodeType) {
  if (form.nodeType === nodeType) return form;
  return {
    ...form,
    nodeType,
    from: { ...form.from, commitmentItem: '' },
    to: { ...form.to, commitmentItem: '' },
  };
}

const SPECIAL_CHARACTERS = /[\\/:*?"<>|#+%&]/;

export const REQUEST_FIELDS = ['nodeType', 'reasonCode', 'description', 'requestedBy', 'details'];
export const TRANSFER_FIELDS = [
  'from.fundType', 'from.fundCenter', 'from.commitmentItem',
  'to.fundType', 'to.fundCenter', 'to.commitmentItem', 'years',
];

export const hasErrorIn = (errors, fields) => fields.some((f) => errors[f]);

function validateBlock(side, block, nodeType, errors) {
  const { fundType, fundCenter, commitmentItem } = block;
  if (!fundType) errors[`${side}.fundType`] = 'Select the fund type.';

  if (!fundCenter) errors[`${side}.fundCenter`] = 'Select the fund center.';
  else if (!getFundCenter(fundCenter)) errors[`${side}.fundCenter`] = 'Select a fund center from the list.';
  else if (fundType && !isValidFundCenter(fundType, fundCenter)) errors[`${side}.fundCenter`] = 'This fund center is not mapped to the selected fund type.';

  if (!nodeType) errors[`${side}.commitmentItem`] = 'Select the transfer node first.';
  else if (!commitmentItem) errors[`${side}.commitmentItem`] = 'Select the commitment item.';
  else if (!getCommitmentItem(commitmentItem)) errors[`${side}.commitmentItem`] = 'Select a commitment item from the list.';
  else if (!errors[`${side}.fundCenter`] && fundType && !isValidCommitmentItem(nodeType, fundType, fundCenter, commitmentItem)) {
    errors[`${side}.commitmentItem`] = nodeTypeOfItem(commitmentItem) === nodeType
      ? 'This commitment item is not mapped to the selected fund type and fund center.'
      : `Only commitment items starting with ${nodeType} are allowed.`;
  }
}

function validateYears(form, years, errors) {
  const sendingIsValid = !errors['from.fundCenter'] && !errors['from.commitmentItem'];
  for (const { fiscalYear, amount } of years) {
    const value = Number(amount);
    if (!(value > 0)) return `Enter a transfer amount for FY${fiscalYear}.`;
    const budget = sendingIsValid ? budgetFor(form.from.fundCenter, form.from.commitmentItem, fiscalYear) : null;
    if (budget && value > budget.available) return `The transfer for FY${fiscalYear} is more than the budget available.`;
  }
  return '';
}

export function validateTransfer(form, years) {
  const errors = {};

  if (!form.nodeType) errors.nodeType = 'Select the transfer node.';
  if (!form.reasonCode) errors.reasonCode = 'Select the reason code.';
  if (!form.description.trim()) errors.description = 'Enter the request description.';
  else if (SPECIAL_CHARACTERS.test(form.description)) errors.description = 'Remove special characters such as \\ / : * ? " < > | # + % &.';
  if (form.requestedBy && !REQUESTERS.includes(form.requestedBy)) errors.requestedBy = 'Select a user from the list.';
  if (!form.details.trim()) errors.details = 'Explain why this budget is required.';

  validateBlock('from', form.from, form.nodeType, errors);
  validateBlock('to', form.to, form.nodeType, errors);

  const blocksValid = !['from.fundCenter', 'to.fundCenter', 'from.commitmentItem', 'to.commitmentItem'].some((k) => errors[k]);
  if (blocksValid && form.from.fundCenter === form.to.fundCenter && form.from.commitmentItem === form.to.commitmentItem) {
    errors['to.commitmentItem'] = 'Source and destination can’t be the same.';
  }

  if (!errors['from.fundCenter'] && !errors['to.fundCenter']) {
    const sending = postingInfoFor(form.from.fundCenter);
    const receiving = postingInfoFor(form.to.fundCenter);
    if (sending && receiving && sending.fmArea !== receiving.fmArea) {
      errors['to.fundCenter'] = `The receiving fund center must be in FM area ${sending.fmArea}, the same as the sending fund center.`;
    }
  }

  const yearsError = validateYears(form, years, errors);
  if (yearsError) errors.years = yearsError;

  return errors;
}

// ---- Lists, search and CSV ----

export const SORT_OPTIONS = [
  { value: 'date:desc', label: 'Date · newest first' },
  { value: 'date:asc', label: 'Date · oldest first' },
  { value: 'amount:desc', label: 'Amount · high to low' },
  { value: 'amount:asc', label: 'Amount · low to high' },
  { value: 'id:asc', label: 'Transfer number · ascending' },
  { value: 'id:desc', label: 'Transfer number · descending' },
  { value: 'status:asc', label: 'Status · A to Z' },
];

const node = (block, department) => ({
  ...block,
  department: department ?? departmentOf(block.fundCenter),
  commitmentItemName: commitmentItemName(block.commitmentItem),
});

export const rowFromTransfer = (t) => ({
  key: t.id,
  kind: 'submitted',
  id: t.id,
  type: t.type,
  between: nodeTypeLabel(t.nodeType || nodeTypeOfItem(t.from.commitmentItem)),
  from: node(t.from, t.from.department),
  to: node(t.to, t.to.department),
  description: t.description,
  reasonCode: t.reasonCode,
  requestedBy: t.requestedBy,
  amount: t.totalAmount,
  date: t.submittedOn,
  status: t.status,
  pendingWith: pendingWith(t),
  source: t,
});

export const rowFromDraft = (d) => ({
  key: d.draftId,
  kind: 'draft',
  id: '',
  type: transferTypeOf(d.form.from.fundCenter, d.form.to.fundCenter).type,
  between: nodeTypeLabel(d.form.nodeType || nodeTypeOfItem(d.form.from.commitmentItem)),
  from: node(d.form.from),
  to: node(d.form.to),
  description: d.form.description,
  reasonCode: d.form.reasonCode,
  requestedBy: d.form.requestedBy,
  amount: sumAmounts(d.years || []),
  date: isoDate(d.savedAt),
  status: STATUS.draft,
  pendingWith: '',
  source: d,
});

const searchableText = (row) => [
  row.id, row.type && `${row.type}-department`, row.between, row.from.fundCenter, row.from.department, row.from.commitmentItem,
  row.from.commitmentItemName, row.to.fundCenter, row.to.department, row.to.commitmentItem, row.to.commitmentItemName,
  row.description, row.status, row.pendingWith, row.requestedBy,
].filter(Boolean).join(' ').toLowerCase();

export const matchesSearch = (row, query) => !query.trim() || searchableText(row).includes(query.trim().toLowerCase());

export function sortRows(rows, getValue, direction) {
  const dir = direction === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const x = getValue(a);
    const y = getValue(b);
    return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y))) * dir;
  });
}

export const pageOf = (rows, page, pageSize) => rows.slice((page - 1) * pageSize, page * pageSize);

// CSV download for Excel.
const CSV_COLUMNS = [
  ['Transfer number', (r) => r.id],
  ['Type', (r) => (r.type ? `${r.type}-department` : '')],
  ['Transfer node', (r) => r.between],
  ['From fund center', (r) => r.from.fundCenter],
  ['From department', (r) => r.from.department],
  ['From commitment item', (r) => r.from.commitmentItem],
  ['From commitment item description', (r) => r.from.commitmentItemName],
  ['To fund center', (r) => r.to.fundCenter],
  ['To department', (r) => r.to.department],
  ['To commitment item', (r) => r.to.commitmentItem],
  ['To commitment item description', (r) => r.to.commitmentItemName],
  ['Description', (r) => r.description],
  ['Reason code', (r) => r.reasonCode],
  ['Requested by', (r) => r.requestedBy],
  ['Amount (INR)', (r) => r.amount.toFixed(2)],
  ['Date', (r) => r.date],
  ['Status', (r) => r.status],
  ['Pending with', (r) => r.pendingWith],
];

// Prefixing ' stops Excel from running text that starts like a formula.
const cell = (value) => {
  let text = String(value ?? '');
  if (/^[=+@]|^-(?!\d)/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

export function downloadTransfersCsv(rows) {
  const lines = [
    CSV_COLUMNS.map(([header]) => cell(header)).join(','),
    ...rows.map((row) => CSV_COLUMNS.map(([, get]) => cell(get(row))).join(',')),
  ];
  const blob = new Blob([`﻿${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `RR_budget_transfers_${new Date().toLocaleDateString('en-CA')}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
