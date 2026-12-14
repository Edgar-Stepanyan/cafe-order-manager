import { STATUS_LABELS } from '../utils/orderUtils.js';

export default function StatusBadge({ status }) {
  return <span className={`status-badge status-${status}`}>{STATUS_LABELS[status] || status}</span>;
}
