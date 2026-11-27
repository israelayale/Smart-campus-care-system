import {
  AlertCircle,
  CheckCircle2,
  Clock,
  PauseCircle,
  Wrench,
  XCircle,
} from 'lucide-react';

interface StatusTextProps {
  status: string;
}

const STATUS_CONFIG: Record<
  string,
  { label: string; colorClass: string; icon: 'clock' | 'wrench' | 'check' | 'alert' | 'hold' | 'x' }
> = {
  submitted: { label: 'Submitted', colorClass: 'text-blue-700 dark:text-blue-400', icon: 'clock' },
  in_review: { label: 'In Review', colorClass: 'text-amber-700 dark:text-amber-400', icon: 'clock' },
  assigned: { label: 'Assigned', colorClass: 'text-indigo-700 dark:text-indigo-400', icon: 'wrench' },
  resolved: { label: 'Resolved', colorClass: 'text-emerald-700 dark:text-emerald-400', icon: 'check' },
  closed: { label: 'Closed', colorClass: 'text-slate-600 dark:text-slate-400', icon: 'x' },
  reported: { label: 'Reported', colorClass: 'text-blue-700 dark:text-blue-400', icon: 'alert' },
  dispatched: { label: 'Dispatched', colorClass: 'text-indigo-700 dark:text-indigo-400', icon: 'wrench' },
  in_progress: { label: 'In Progress', colorClass: 'text-amber-700 dark:text-amber-400', icon: 'wrench' },
  fixed: { label: 'Fixed', colorClass: 'text-emerald-700 dark:text-emerald-400', icon: 'check' },
  pending: { label: 'Pending', colorClass: 'text-amber-700 dark:text-amber-400', icon: 'clock' },
  approved: { label: 'Approved', colorClass: 'text-emerald-700 dark:text-emerald-400', icon: 'check' },
  hold: { label: 'On Hold', colorClass: 'text-red-700 dark:text-red-400', icon: 'hold' },
  rejected: { label: 'Rejected', colorClass: 'text-red-700 dark:text-red-400', icon: 'x' },
  requested: { label: 'Requested', colorClass: 'text-blue-700 dark:text-blue-400', icon: 'clock' },
  processing: { label: 'Processing', colorClass: 'text-amber-700 dark:text-amber-400', icon: 'wrench' },
  ready: { label: 'Ready', colorClass: 'text-emerald-700 dark:text-emerald-400', icon: 'check' },
  collected: { label: 'Collected', colorClass: 'text-slate-600 dark:text-slate-400', icon: 'check' },
  open: { label: 'Open', colorClass: 'text-blue-700 dark:text-blue-400', icon: 'alert' },
  claim_pending: { label: 'Claim Pending', colorClass: 'text-amber-700 dark:text-amber-400', icon: 'clock' },
  claimed: { label: 'Claimed', colorClass: 'text-emerald-700 dark:text-emerald-400', icon: 'check' },
  low: { label: 'Low', colorClass: 'text-slate-600 dark:text-slate-400', icon: 'clock' },
  medium: { label: 'Medium', colorClass: 'text-blue-700 dark:text-blue-400', icon: 'clock' },
  high: { label: 'High', colorClass: 'text-amber-700 dark:text-amber-400', icon: 'alert' },
  urgent: { label: 'Urgent', colorClass: 'text-red-700 dark:text-red-400', icon: 'alert' },
  critical: { label: 'Critical', colorClass: 'text-red-700 dark:text-red-400', icon: 'alert' },
  normal: { label: 'Normal', colorClass: 'text-slate-600 dark:text-slate-400', icon: 'clock' },
  important: { label: 'Important', colorClass: 'text-amber-700 dark:text-amber-400', icon: 'alert' },
  scheduled: { label: 'Scheduled', colorClass: 'text-blue-700 dark:text-blue-400', icon: 'clock' },
  rescheduled: { label: 'Rescheduled', colorClass: 'text-indigo-700 dark:text-indigo-400', icon: 'clock' },
  completed: { label: 'Completed', colorClass: 'text-emerald-700 dark:text-emerald-400', icon: 'check' },
  cancelled: { label: 'Cancelled', colorClass: 'text-slate-600 dark:text-slate-400', icon: 'x' },
  no_show: { label: 'No Show', colorClass: 'text-red-700 dark:text-red-400', icon: 'alert' },
};

export function StatusText({ status }: StatusTextProps) {
  const cfg = STATUS_CONFIG[status] || {
    label: status.replace(/_/g, ' '),
    colorClass: 'text-slate-700 dark:text-slate-300',
    icon: 'clock',
  };

  const IconComponent =
    cfg.icon === 'check'
      ? CheckCircle2
      : cfg.icon === 'wrench'
        ? Wrench
        : cfg.icon === 'alert'
          ? AlertCircle
          : cfg.icon === 'hold'
            ? PauseCircle
            : cfg.icon === 'x'
              ? XCircle
              : Clock;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${cfg.colorClass}`}>
      <IconComponent className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}
