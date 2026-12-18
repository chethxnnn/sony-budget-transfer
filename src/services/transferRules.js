import { CURRENT_FISCAL_YEAR } from '../config/app.js';
import {
  getCommitmentItem, getFundCenter, isValidCommitmentItem, isValidFundCenter, nodeTypeOfItem, postingInfoFor, REQUESTERS, budgetFor,
} from './masterDataService.js';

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
