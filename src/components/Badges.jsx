import { MY_STATUS, STATUS } from '../services/approvalRules.js';

export const Dash = () => <span className="text-muted">—</span>;

const TONES = { ok: 'pill-ok', bad: 'pill-bad', warn: 'pill-warn', brand: 'pill-brand', teal: 'pill-teal' };

export function Pill({ tone, className = '', children, ...rest }) {
  return <span className={`pill ${TONES[tone] || ''} ${className}`} {...rest}>{children}</span>;
}

const STATUS_TONE = {
  [STATUS.approved]: 'ok',
  [STATUS.rejected]: 'bad',
  [MY_STATUS.done]: 'ok',
  [MY_STATUS.rejectedByMe]: 'bad',
};

export const StatusPill = ({ status }) => <Pill tone={STATUS_TONE[status] || 'warn'}>{status}</Pill>;

export const TypePill = ({ type }) => (type
  ? <Pill tone={type === 'Inter' ? 'brand' : 'teal'}>{type}-department</Pill>
  : <Dash />);
