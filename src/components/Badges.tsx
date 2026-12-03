import { getRoleLabel, type RecordStatus, type UserRole } from '../../shared/types';

export function RoleBadge({ role }: { role: UserRole }) {
  const styles: Record<UserRole, string> = {
    Admin:
      'bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-950/70 dark:text-violet-300 dark:ring-violet-800/80',
    Leader:
      'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-950/70 dark:text-sky-300 dark:ring-sky-800/80',
    User:
      'bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${styles[role]}`}
    >
      {getRoleLabel(role)}
    </span>
  );
}

export function StatusBadge({ status }: { status: RecordStatus }) {
  const config: Record<
    RecordStatus,
    { label: string; badgeClass: string; dotClass: string }
  > = {
    Pending: {
      label: 'Pending',
      badgeClass:
        'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:ring-amber-800/80',
      dotClass: 'bg-amber-500 dark:bg-amber-400',
    },
    Approved: {
      label: 'Approved',
      badgeClass:
        'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:ring-emerald-800/80',
      dotClass: 'bg-emerald-500 dark:bg-emerald-400',
    },
    Denied: {
      label: 'Denied',
      badgeClass:
        'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:ring-rose-800/80',
      dotClass: 'bg-rose-500 dark:bg-rose-400',
    },
  };

  const item = config[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${item.badgeClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${item.dotClass}`} />
      {item.label}
    </span>
  );
}
