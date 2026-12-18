import { commitmentItemName, departmentOf, nodeTypeLabel, nodeTypeOfItem } from './masterDataService.js';
import { pendingWith, STATUS, transferTypeOf } from './approvalRules.js';
import { isoDate, sumAmounts } from './format.js';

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
  ['Transfer between', (r) => r.between],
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
