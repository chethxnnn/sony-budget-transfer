import { CURRENT_FISCAL_YEAR, STORAGE_KEYS } from '../config/app.js';
import {
  ALLOCATED_BUDGET_BY_DEPARTMENT, COMMITMENT_ITEMS, COMMITMENT_ITEMS_BY_FUND_CENTER, FM_AREAS, FUND_CENTERS, NODE_TYPES,
} from '../data/mockData.js';
import { approverFor, isoDate, STATUS, sumAmounts, transferTypeOf } from './rules.js';

// Data access: master data and transfers. The only file that reads data/mockData.js. With CAPM, master data is loaded once after login
// and these lookups answer from that copy, so screens keep calling them the same way.
export {
  DEPARTMENT_HEADS, DEPARTMENTS, FUND_TYPES, NODE_TYPES, REASON_CODES, REQUESTERS,
} from '../data/mockData.js';

const fundCentersById = Object.fromEntries(FUND_CENTERS.map((fc) => [fc.id, fc]));
const commitmentItemsById = Object.fromEntries(COMMITMENT_ITEMS.map((ci) => [ci.id, ci]));

export const getFundCenter = (id) => fundCentersById[id] || null;
export const getCommitmentItem = (id) => commitmentItemsById[id] || null;
export const departmentOf = (fundCenterId) => getFundCenter(fundCenterId)?.department || '';
export const commitmentItemName = (id) => getCommitmentItem(id)?.name || '';

export const fundCentersFor = (fundType) =>
  (fundType ? FUND_CENTERS.filter((fc) => fc.fundTypes.includes(fundType)) : []);

export const nodeTypeLabel = (nodeType) => NODE_TYPES.find((n) => n.value === nodeType)?.label || '';

// R to R shows only R items, O to O only O items; L nodes never show.
export const nodeTypeOfItem = (itemId) => (/^[RO]/.test(itemId || '') ? itemId[0] : '');

// Screen logic: filter by node type and fund type, then by what the fund center is mapped to.
export const commitmentItemsFor = (nodeType, fundType, fundCenterId) => {
  if (!nodeType || !fundType || !getFundCenter(fundCenterId)) return [];
  const mapped = COMMITMENT_ITEMS_BY_FUND_CENTER[fundCenterId] || [];
  return COMMITMENT_ITEMS.filter((ci) => nodeTypeOfItem(ci.id) === nodeType && ci.fundType === fundType && mapped.includes(ci.id));
};

export const isValidFundCenter = (fundType, fundCenterId) =>
  fundCentersFor(fundType).some((fc) => fc.id === fundCenterId);

export const isValidCommitmentItem = (nodeType, fundType, fundCenterId, itemId) =>
  commitmentItemsFor(nodeType, fundType, fundCenterId).some((ci) => ci.id === itemId);

// FM area, company code and currency always come from the sending fund center.
export const postingInfoFor = (fundCenterId) => {
  const fc = getFundCenter(fundCenterId);
  if (!fc) return null;
  return { fmArea: fc.fmArea, companyCode: fc.companyCode, currency: FM_AREAS[fc.fmArea]?.currency || '' };
};

// Mock split of a department's budget across commitment items. S/4 reads FMAVCT instead.
const ITEM_SHARE = [1, 0.8, 0.6, 0.5, 0.7, 0.9, 0.65, 0.55, 0.75, 0.85];
const itemShare = (itemId) => ITEM_SHARE[Number(itemId.slice(-1)) % ITEM_SHARE.length];

// Available = allocated (FMAVCT RRCTY 1) - consumed (FMAVCT RRCTY 0).
export function budgetFor(fundCenterId, commitmentItemId, fiscalYear) {
  const fundCenter = getFundCenter(fundCenterId);
  if (!fundCenter || !getCommitmentItem(commitmentItemId)) return null;
  const yearFactor = 1 - (fiscalYear - CURRENT_FISCAL_YEAR) * 0.1;
  const allocated = Math.round(ALLOCATED_BUDGET_BY_DEPARTMENT[fundCenter.department] * itemShare(commitmentItemId) * yearFactor);
  const consumed = fiscalYear === CURRENT_FISCAL_YEAR ? Math.round(allocated * 0.2) : 0;
  return { allocated, consumed, available: allocated - consumed };
}

// ---- Transfers and drafts ----

// Mock backend kept in localStorage. Each function maps to one CAPM call under /RTOR_CAPM later.
const memory = {};

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return memory[key] ?? fallback;
  }
}

function write(key, value) {
  memory[key] = value;
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function nextTransferNumber() {
  const yy = String(new Date().getFullYear() % 100).padStart(2, '0');
  const counters = read(STORAGE_KEYS.numberRange, {});
  const next = (counters[yy] || 0) + 1;
  if (next > 999999) return null;
  write(STORAGE_KEYS.numberRange, { ...counters, [yy]: next });
  return `RT${yy}${String(next).padStart(6, '0')}`;
}

export const listTransfers = async () => read(STORAGE_KEYS.transfers, []);
export const listDrafts = async () => read(STORAGE_KEYS.drafts, []);

export async function saveDraft({ draftId, form, years, attachments }) {
  const draft = { draftId: draftId || `DRAFT-${Date.now()}`, savedAt: new Date().toISOString(), form, years, attachments };
  const others = read(STORAGE_KEYS.drafts, []).filter((d) => d.draftId !== draft.draftId);
  if (!write(STORAGE_KEYS.drafts, [draft, ...others])) throw new Error('Couldn’t save the draft because browser storage is unavailable here.');
  return draft;
}

export async function deleteDrafts(draftIds) {
  write(STORAGE_KEYS.drafts, read(STORAGE_KEYS.drafts, []).filter((d) => !draftIds.includes(d.draftId)));
}

export async function submitTransfer({ form, years, attachments, draftId, createdBy }) {
  const id = nextTransferNumber();
  if (!id) throw new Error('The transfer number range for this year is exhausted.');
  const { type, fromDepartment, toDepartment } = transferTypeOf(form.from.fundCenter, form.to.fundCenter);
  const approver = approverFor({ type, fromDepartment });
  const now = new Date();
  const transfer = {
    id,
    type,
    nodeType: form.nodeType,
    reasonCode: form.reasonCode,
    description: form.description.trim(),
    details: form.details.trim(),
    requestedBy: form.requestedBy,
    createdBy,
    from: { ...form.from, department: fromDepartment },
    to: { ...form.to, department: toDepartment },
    years: years.map((y) => ({ fiscalYear: y.fiscalYear, amount: Number(y.amount) })),
    totalAmount: sumAmounts(years),
    submittedOn: isoDate(now),
    submittedAt: now.toISOString(),
    status: approver ? STATUS.underApproval : STATUS.approved,
    approver,
    attachments: [...attachments],
  };
  write(STORAGE_KEYS.transfers, [transfer, ...read(STORAGE_KEYS.transfers, [])]);
  if (draftId) await deleteDrafts([draftId]);
  return transfer;
}

export async function decideTransfer(id, { approve, comment }) {
  const transfers = read(STORAGE_KEYS.transfers, []);
  const transfer = transfers.find((t) => t.id === id);
  if (!transfer?.approver) throw new Error('This transfer no longer exists.');
  transfer.approver = { ...transfer.approver, decidedAt: new Date().toISOString(), comment, rejected: !approve };
  transfer.status = approve ? STATUS.approved : STATUS.rejected;
  write(STORAGE_KEYS.transfers, transfers);
  return transfer;
}
