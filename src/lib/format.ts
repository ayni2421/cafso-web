// Display names follow the CAFSO dashboard structure. The role codes stay the same
// so existing sessions, memberships and permissions keep working.
export const ROLE_LABELS: Record<string, string> = {
  PLATFORM_ADMIN: 'Platform Administrator',
  ORG_ADMIN: 'Organization Administrator',
  ASSET_MANAGER: 'Asset Officer',
  MAINTENANCE_MANAGER: 'Operations Manager',
  DISPATCHER: 'Dispatch Officer',
  TECHNICIAN: 'Technician',
  INVENTORY_MANAGER: 'Inventory Officer',
  CONTRACT_MANAGER: 'Contract Manager',
  SUPERVISOR: 'Maintenance Supervisor',
  REQUESTER: 'Requester',
};

export const roleLabel = (role?: string | null) => (role ? ROLE_LABELS[role] || role.replace(/_/g, ' ') : 'Member');

export const titleCase = (value?: string | null) =>
  value ? value.toLowerCase().replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : '—';

export function formatDate(value?: string | null) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatDateTime(value?: string | null) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function timeAgo(value?: string | null) {
  if (!value) return '';
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return 'just now';
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return mins + 'm ago';
  const hours = Math.floor(mins / 60);
  if (hours < 24) return hours + 'h ago';
  const days = Math.floor(hours / 24);
  if (days < 30) return days + 'd ago';
  return formatDate(value);
}

const BADGE_MAP: Record<string, string> = {
  // work orders
  REPORTED: 'amber', ASSIGNED: 'blue', ACCEPTED: 'blue', IN_PROGRESS: 'indigo', SUBMITTED: 'violet',
  RETURNED: 'amber', COMPLETED: 'green', REJECTED: 'red',
  // priority
  CRITICAL: 'red', HIGH: 'rose', MEDIUM: 'amber', LOW: 'slate',
  // assets / condition
  EXCELLENT: 'green', GOOD: 'green', FAIR: 'amber', POOR: 'orange',
  OPERATIONAL: 'green', UNDER_MAINTENANCE: 'blue', OUT_OF_SERVICE: 'red', RETIRED: 'slate',
  // plans and contracts
  ACTIVE: 'green', PAUSED: 'slate', OVERDUE: 'red', DUE_SOON: 'amber', SCHEDULED: 'blue',
  EXPIRING: 'amber', EXPIRED: 'red', TERMINATED: 'slate', BREACHED: 'red',
  // inventory
  OK: 'green', OUT: 'red', REQUESTED: 'amber', APPROVED: 'blue', ORDERED: 'indigo', RECEIVED: 'green',
  // organizations / org status
  VERIFIED: 'green', PENDING_VERIFICATION: 'amber', SUSPENDED: 'red',
  // invitations
  PENDING: 'amber', REVOKED: 'slate',
};

export const badgeClass = (value?: string | null) => 'badge badge-' + (BADGE_MAP[(value || '').toUpperCase()] || 'slate');

export const percent = (value: number | null | undefined) => (value == null ? 'N/A' : Math.round(value * 10) / 10 + '%');

export function formatUptime(seconds?: number | null) {
  if (seconds == null) return '—';
  const s = Math.max(0, Math.floor(seconds));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return d + 'd ' + h + 'h';
  if (h > 0) return h + 'h ' + m + 'm';
  return m + 'm ' + (s % 60) + 's';
}
