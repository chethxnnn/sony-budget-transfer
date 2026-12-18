import { CURRENT_FISCAL_YEAR } from '../config/app.js';
import {
  ALLOCATED_BUDGET_BY_DEPARTMENT, COMMITMENT_ITEMS, COMMITMENT_ITEMS_BY_FUND_CENTER, FM_AREAS, FUND_CENTERS, NODE_TYPES,
} from '../data/mockData.js';

// The only file that reads data/mockData.js. With CAPM, master data is loaded once after login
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
