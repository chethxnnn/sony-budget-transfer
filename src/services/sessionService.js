import { departmentHeadByName } from './approvalRules.js';

const displayName = (user) =>
  user?.displayName || [user?.firstname, user?.lastname].filter(Boolean).join(' ') || user?.name || user?.email || '';

async function fetchCurrentUser() {
  try {
    const res = await fetch('/user-api/currentUser', { credentials: 'same-origin', cache: 'no-store' });
    if (!res.ok || !res.headers.get('content-type')?.includes('json')) return null;
    return await res.json();
  } catch {
    return null;
  }
}

// Department heads are approvers; everyone else is a requester. Locally, ?user=<name> picks the user.
export async function loadSession() {
  const user = await fetchCurrentUser();
  const localUser = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('user') || 'Mahesh' : '';
  const name = displayName(user) || localUser || 'Requester';
  const head = departmentHeadByName(name);
  return {
    name,
    email: user?.email || '',
    isApprover: !!head,
    roleLabel: head ? head.role : 'Requester',
  };
}
