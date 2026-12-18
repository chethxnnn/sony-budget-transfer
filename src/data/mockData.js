// Sample master data, read only by services/masterDataService.js. In S/4 this comes from FMFCTR, FM01, SETLEAF and FMAVCT.

export const REASON_CODES = [
  { value: 'Lend', label: 'Lend' },
  { value: 'Permanent', label: 'Permanent' },
];

export const FUND_TYPES = [
  { value: 'OP', label: 'OP (Opex)' },
  { value: 'CP', label: 'CP (Capex)' },
];

export const FM_AREAS = {
  1000: { currency: 'INR' },
  2000: { currency: 'INR' },
};

export const FUND_CENTERS = [
  { id: '7000IT00-IT', department: 'IT', fmArea: '1000', companyCode: '7000', fundTypes: ['OP', 'CP'] },
  { id: '7000SETMK00', department: 'Marketing', fmArea: '1000', companyCode: '7000', fundTypes: ['OP'] },
  { id: '7000FIN00-FI', department: 'Finance', fmArea: '1000', companyCode: '7000', fundTypes: ['OP', 'CP'] },
  { id: '7000HR00-HR', department: 'HR', fmArea: '1000', companyCode: '7000', fundTypes: ['OP'] },
  { id: '7000OPS00-OP', department: 'Operations', fmArea: '1000', companyCode: '7000', fundTypes: ['OP', 'CP'] },
  { id: '8000BRD00-BR', department: 'Broadcast', fmArea: '2000', companyCode: '8000', fundTypes: ['OP', 'CP'] },
];

// Node type of a transfer (functional call, 18 Dec): R to R or O to O only, never across.
export const NODE_TYPES = [
  { value: 'R', label: 'R to R', hint: 'Commitment items starting with R' },
  { value: 'O', label: 'O to O', hint: 'Commitment items starting with O' },
];

// L items are hierarchy nodes. They stay in the data but are never offered on the screen.
export const COMMITMENT_ITEMS = [
  { id: 'R10013', name: 'Support & maintenance', fundType: 'OP' },
  { id: 'R20136', name: 'Web maintenance', fundType: 'OP' },
  { id: 'R30001', name: 'Travel & conveyance', fundType: 'OP' },
  { id: 'R40002', name: 'Professional fees', fundType: 'OP' },
  { id: 'R60011', name: 'Computer hardware', fundType: 'CP' },
  { id: 'R60013', name: 'Furniture & fixtures', fundType: 'CP' },
  { id: 'O10021', name: 'Office rent', fundType: 'OP' },
  { id: 'O20045', name: 'Utilities', fundType: 'OP' },
  { id: 'O30017', name: 'Marketing events', fundType: 'OP' },
  { id: 'O40008', name: 'Training', fundType: 'OP' },
  { id: 'O60012', name: 'Broadcast equipment', fundType: 'CP' },
  { id: 'O60019', name: 'Vehicles', fundType: 'CP' },
  { id: 'L10000', name: 'Operating expenses (node)', fundType: 'OP' },
  { id: 'L60000', name: 'Capital expenses (node)', fundType: 'CP' },
];

export const COMMITMENT_ITEMS_BY_FUND_CENTER = {
  '7000IT00-IT': ['L10000', 'L60000', 'R10013', 'R20136', 'R30001', 'R60011', 'R60013', 'O10021', 'O20045', 'O40008', 'O60019'],
  '7000SETMK00': ['L10000', 'R20136', 'R30001', 'R40002', 'O10021', 'O30017', 'O40008'],
  '7000FIN00-FI': ['L10000', 'L60000', 'R30001', 'R40002', 'R60011', 'R60013', 'O10021', 'O20045', 'O60019'],
  '7000HR00-HR': ['L10000', 'R30001', 'R40002', 'O10021', 'O40008'],
  '7000OPS00-OP': ['L10000', 'L60000', 'R10013', 'R30001', 'R40002', 'R60013', 'O20045', 'O40008', 'O60012', 'O60019'],
  '8000BRD00-BR': ['L10000', 'L60000', 'R10013', 'R30001', 'R40002', 'R60011', 'O20045', 'O30017', 'O60012'],
};

export const ALLOCATED_BUDGET_BY_DEPARTMENT = {
  IT: 5000000, Marketing: 3500000, Finance: 2000000, HR: 1500000, Operations: 2500000, Broadcast: 4000000,
};

export const DEPARTMENT_HEADS = {
  IT: { name: 'Vishweshwar', role: 'Department Head - IT' },
  Marketing: { name: 'Rajnish', role: 'Department Head - Marketing' },
  Finance: { name: 'Pashmina', role: 'Department Head - Finance' },
  HR: { name: 'Isha Banerjee', role: 'Department Head - HR' },
  Operations: { name: 'Daniel', role: 'Department Head - Operations' },
  Broadcast: { name: 'Arvind Rao', role: 'Department Head - Broadcast' },
};

export const REQUESTERS = ['Mahesh', 'Ananya Iyer', 'Rohit Kapoor', 'Sneha Kulkarni', 'Vikram Shetty', 'Neha Joshi'];

export const DEPARTMENTS = Object.keys(ALLOCATED_BUDGET_BY_DEPARTMENT);
