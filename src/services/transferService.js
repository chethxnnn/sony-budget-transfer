import { STORAGE_KEYS } from '../config/app.js';
import { approverFor, STATUS, transferTypeOf } from './approvalRules.js';
import { isoDate, sumAmounts } from './format.js';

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
