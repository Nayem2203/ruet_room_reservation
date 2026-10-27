import React from 'react'
import Link from 'next/link'
import { Building2, MapPin, Users } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { ROOM_TYPE_LABELS, type RoomSummary } from '@/lib/booking/utils'

export interface RoomListItem extends RoomSummary {
  room_facilities?: { quantity: number; facility_catalog: { name: string } | null }[]
}

export const RoomCard: React.FC<{ room: RoomListItem }> = ({ room }) => {
  const facilities = (room.room_facilities ?? [])
    .map((f) => f.facility_catalog?.name)
    .filter((n): n is string => Boolean(n))

  return (
    <Link
      href={`/rooms/${encodeURIComponent(room.room_code)}`}
      className="glass-card rounded-2xl p-5 border border-slate-200/90 dark:border-slate-800 flex flex-col justify-between transition-all hover:-translate-y-0.5 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
    >
      <div>
        <div className="flex items-center justify-between mb-3">
          <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-blue-50 dark:bg-blue-950/60 text-[#1D4ED8] dark:text-[#60A5FA]">
            {room.room_code}
          </span>
          <span className="flex items-center text-xs font-semibold text-slate-700 dark:text-slate-300">
            <Users className="w-3.5 h-3.5 mr-1 text-[#0F766E]" />
            {room.capacity}
          </span>
        </div>

        <h3 className="text-lg font-bold text-slate-900 dark:text-white leading-snug">{room.name}</h3>
        <p className="text-xs text-slate-500 mt-0.5">{ROOM_TYPE_LABELS[room.room_type] ?? room.room_type}</p>

        <div className="space-y-1 mt-3 text-xs text-slate-600 dark:text-slate-400">
          <div className="flex items-center">
            <Building2 className="w-3.5 h-3.5 mr-1.5 text-slate-400 shrink-0" />
            <span className="truncate">{room.facility_units?.name ?? 'Unassigned'}</span>
          </div>
          <div className="flex items-center">
            <MapPin className="w-3.5 h-3.5 mr-1.5 text-slate-400 shrink-0" />
            <span>
              {room.building}, {room.floor} floor
            </span>
          </div>
        </div>

        {facilities.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-4">
            {facilities.slice(0, 4).map((name) => (
              <span
                key={name}
                className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] text-slate-600 dark:text-slate-300 font-medium"
              >
                {name}
              </span>
            ))}
            {facilities.length > 4 && (
              <span className="px-2 py-0.5 text-[11px] text-slate-500">+{facilities.length - 4}</span>
            )}
          </div>
        )}
      </div>

      <div className="mt-5 pt-3 border-t border-slate-100 dark:border-slate-800">
        {room.booking_enabled ? (
          <Badge variant="success" icon={false}>Open for requests</Badge>
        ) : (
          <Badge variant="neutral" icon={false}>Not bookable yet</Badge>
        )}
      </div>
    </Link>
  )
}
