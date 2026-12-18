import { INTER_DEPARTMENT_APPROVAL } from '../config/app.js';
import { departmentOf, DEPARTMENT_HEADS } from './masterDataService.js';
import { formatDate, formatDateTime } from './format.js';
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
