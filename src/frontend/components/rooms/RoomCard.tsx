import React from 'react'
import Link from 'next/link'
import { MapPin, Users, ArrowUpRight } from 'lucide-react'
import { Badge } from '@/frontend/components/ui/badge'
import { ROOM_TYPE_LABELS, formatFloor, type RoomSummary } from '@/shared/booking/utils'

export interface RoomListItem extends RoomSummary {
  room_facilities?: { quantity: number; facility_catalog: { name: string } | null }[]
}

export const RoomCard: React.FC<{ room: RoomListItem }> = ({ room }) => {
  const floorLabel = formatFloor(room.floor)
  const locationText = floorLabel ? `${room.building}, ${floorLabel}` : room.building

  return (
    <Link
      href={`/rooms/${encodeURIComponent(room.room_code)}`}
      className="group surface-card surface-card-interactive hover:border-t-[#0C2D57] dark:hover:border-t-[#60A5FA] p-6 min-h-[188px] flex flex-col justify-between gap-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5F9A]"
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono-code text-xs font-semibold px-2 py-0.5 rounded bg-[var(--brand-primary-soft)] border border-[#BFD6EC] dark:border-[#1E3F66] text-[#0C2D57] dark:text-[#60A5FA]">
            {room.room_code}
          </span>
          <div className="flex items-center gap-2">
            {room.booking_enabled ? (
              <Badge variant="success">Open</Badge>
            ) : (
              <Badge variant="neutral">Closed</Badge>
            )}
            <ArrowUpRight
              className="w-4 h-4 text-slate-400 group-hover:text-[#0C2D57] dark:group-hover:text-[#60A5FA] transition-colors shrink-0"
              strokeWidth={1.75}
            />
          </div>
        </div>

        <div>
          <h3 className="text-[17px] font-semibold text-slate-900 dark:text-white leading-snug group-hover:text-[#0C2D57] dark:group-hover:text-[#60A5FA] transition-colors">
            {room.name}
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 leading-normal truncate">
            {ROOM_TYPE_LABELS[room.room_type] ?? room.room_type}
            {room.facility_units?.name ? ` · ${room.facility_units.name}` : ''}
          </p>
        </div>
      </div>

      <div className="pt-3.5 border-t border-[var(--border)] flex items-center justify-between gap-3 text-[11px] font-medium text-slate-600 dark:text-slate-300 tabular-nums">
        <span className="inline-flex items-center shrink-0">
          <Users className="w-3.5 h-3.5 mr-1 text-[#0C2D57]/70 dark:text-[#60A5FA]/80" strokeWidth={1.75} />
          {room.capacity} seats
        </span>
        <span className="inline-flex items-center truncate">
          <MapPin className="w-3.5 h-3.5 mr-1 text-[#0C2D57]/70 dark:text-[#60A5FA]/80 shrink-0" strokeWidth={1.75} />
          <span className="truncate">{locationText}</span>
        </span>
      </div>
    </Link>
  )
}
