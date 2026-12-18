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
