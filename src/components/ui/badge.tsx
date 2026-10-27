import React from 'react'
import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { CheckCircle2, Clock, AlertTriangle, XCircle, ShieldCheck } from 'lucide-react'

export type BadgeVariant = 'success' | 'warning' | 'danger' | 'info' | 'neutral'

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant
  icon?: boolean
}

export const Badge: React.FC<BadgeProps> = ({
  className,
  variant = 'neutral',
  icon = true,
  children,
  ...props
}) => {
  const styles = {
    success: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    warning: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
    danger: 'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800',
    info: 'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800',
    neutral: 'bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  }

  const icons = {
    success: <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-600 dark:text-emerald-400" />,
    warning: <Clock className="w-3.5 h-3.5 mr-1 text-amber-600 dark:text-amber-400" />,
    danger: <XCircle className="w-3.5 h-3.5 mr-1 text-red-600 dark:text-red-400" />,
    info: <ShieldCheck className="w-3.5 h-3.5 mr-1 text-blue-600 dark:text-blue-400" />,
    neutral: <AlertTriangle className="w-3.5 h-3.5 mr-1 text-slate-500" />,
  }

  return (
    <span
      className={twMerge(
        clsx(
          'inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border',
          styles[variant],
          className
        )
      )}
      {...props}
    >
      {icon && icons[variant]}
      {children}
    </span>
  )
}
