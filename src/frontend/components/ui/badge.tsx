import React from 'react'
import { CheckCircle2, Clock, XCircle, AlertCircle, Info } from 'lucide-react'

export type BadgeVariant = 'success' | 'warning' | 'danger' | 'info' | 'neutral'

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant
  icon?: boolean
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'neutral',
  icon = true,
  className = '',
  ...props
}) => {
  const variants: Record<BadgeVariant, string> = {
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

  const icons: Record<BadgeVariant, React.ReactNode> = {
    success: <CheckCircle2 className="w-3.5 h-3.5 mr-1 shrink-0" strokeWidth={1.75} />,
    warning: <Clock className="w-3.5 h-3.5 mr-1 shrink-0" strokeWidth={1.75} />,
    danger: <XCircle className="w-3.5 h-3.5 mr-1 shrink-0" strokeWidth={1.75} />,
    info: <Info className="w-3.5 h-3.5 mr-1 shrink-0" strokeWidth={1.75} />,
    neutral: <AlertCircle className="w-3.5 h-3.5 mr-1 shrink-0" strokeWidth={1.75} />,
  }

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${variants[variant]} ${className}`}
      {...props}
    >
      {icon && icons[variant]}
      {children}
    </span>
  )
}
