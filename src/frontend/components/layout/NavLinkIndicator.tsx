'use client'

import { useLinkStatus } from 'next/link'

export function NavLinkIndicator({ className = '' }: { className?: string }) {
  const { pending } = useLinkStatus()

  return (
    <span
      aria-hidden="true"
      className={`inline-block w-2 h-2 rounded-full bg-current transition-opacity duration-150 ${
        pending ? 'opacity-90 delay-150 animate-pulse' : 'opacity-0'
      } ${className}`}
    />
  )
}
