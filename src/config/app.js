// Business decision pending: set to false if inter-department transfers need no approval.
export const INTER_DEPARTMENT_APPROVAL = true;

export const MAX_FISCAL_YEAR = 2045;
export const PAGE_SIZE = 10;

const today = new Date();
export const CURRENT_FISCAL_YEAR = today.getMonth() >= 3 ? today.getFullYear() : today.getFullYear() - 1;

export const STORAGE_KEYS = {
  drafts: 'rtor.drafts',
  transfers: 'rtor.transfers',
  numberRange: 'rtor.numberRange',
};

export const LOGOUT_URL = '/do/logout';
