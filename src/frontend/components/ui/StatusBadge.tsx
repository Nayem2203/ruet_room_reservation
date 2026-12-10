import React from 'react'
import {
  Edit3,
  Send,
  Clock,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Ban,
  TimerOff,
  AlertCircle,
} from 'lucide-react'
import type { BadgeVariant } from './badge'

export interface StatusSpec {
  key: string
  label: string
  variant: BadgeVariant
  explanation: string
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>
}

export const REQUEST_STATUS_SPECS: Record<string, StatusSpec> = {
  draft: {
    key: 'draft',
    label: 'Draft',
    variant: 'neutral',
    explanation: 'Saved privately. Only visible to you until submitted.',
    icon: Edit3,
  },
  submitted: {
    key: 'submitted',
    label: 'Submitted',
    variant: 'info',
    explanation: 'Application submitted. Waiting for room admin intake.',
    icon: Send,
  },
  pending_approval: {
    key: 'pending_approval',
    label: 'Pending approval',
    variant: 'warning',
    explanation: 'Under review at the current approval stage. Not yet confirmed.',
    icon: Clock,
  },
  under_review: {
    key: 'under_review',
    label: 'Pending approval',
    variant: 'warning',
    explanation: 'Under review at the current approval stage. Not yet confirmed.',
    icon: Clock,
  },
  returned: {
    key: 'returned',
    label: 'Returned for edits',
    variant: 'warning',
    explanation: 'An administrator requested corrections before further review.',
    icon: RotateCcw,
  },
  changes_requested: {
    key: 'changes_requested',
    label: 'Returned for edits',
    variant: 'warning',
    explanation: 'An administrator requested corrections before further review.',
    icon: RotateCcw,
  },
  approved: {
    key: 'approved',
    label: 'Confirmed',
    variant: 'success',
    explanation: 'Booking is confirmed. Official approval record is ready.',
    icon: CheckCircle2,
  },
  rejected: {
    key: 'rejected',
    label: 'Declined',
    variant: 'danger',
    explanation: 'Request was declined by an approver.',
    icon: XCircle,
  },
  cancelled: {
    key: 'cancelled',
    label: 'Cancelled',
    variant: 'neutral',
    explanation: 'Cancelled by the requester or an authorized administrator.',
    icon: Ban,
  },
  completed: {
    key: 'completed',
    label: 'Completed',
    variant: 'neutral',
    explanation: 'Reservation window has concluded.',
    icon: CheckCircle2,
  },
  expired: {
    key: 'expired',
    label: 'Expired',
    variant: 'neutral',
    explanation: 'Timed out before receiving final approval.',
    icon: TimerOff,
  },
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  success:
    'bg-[var(--success-bg)] text-[var(--success)] border-[var(--success-border)]',
  warning:
    'bg-[var(--warning-bg)] text-[var(--warning)] border-[var(--warning-border)]',
  danger:
    'bg-[var(--danger-bg)] text-[var(--danger)] border-[var(--danger-border)]',
  info:
    'bg-[var(--info-bg)] text-[var(--info)] border-[var(--info-border)]',
  neutral:
    'bg-[var(--neutral-bg)] text-[var(--neutral)] border-[var(--neutral-border)]',
}

interface StatusBadgeProps {
  status: string
  showExplanation?: boolean
  className?: string
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  showExplanation = false,
  className = '',
}) => {
  const spec: StatusSpec = REQUEST_STATUS_SPECS[status] ?? {
    key: status,
    label: status.replace(/_/g, ' '),
    variant: 'neutral',
    explanation: 'Current request status.',
    icon: AlertCircle,
  }
  const Icon = spec.icon

  return (
    <span className={`inline-flex flex-col gap-0.5 ${className}`}>
      <span
        title={spec.explanation}
        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border w-fit ${VARIANT_CLASSES[spec.variant]}`}
      >
        <Icon className="w-3.5 h-3.5 mr-1 shrink-0" strokeWidth={1.75} />
        <span>{spec.label}</span>
      </span>
      {showExplanation && (
        <span className="text-[11px] text-[var(--text-muted)] leading-snug">
          {spec.explanation}
        </span>
      )}
    </span>
  )
}
