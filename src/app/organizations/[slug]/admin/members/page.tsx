'use client'

import React, { useEffect, useState, Suspense } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import {
  Users,
  CheckCircle2,
  ArrowLeft,
  KeyRound
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

interface OrgMembershipItem {
  id: string
  user_id: string
  organization_role: string
  membership_status: string
  can_apply_for_bookings: boolean
  valid_from: string | null
  valid_until: string | null
  profiles?: { full_name: string; email_normalized: string } | null
}

function OrgAdminMembersContent() {
  const params = useParams()
  const router = useRouter()
  const slug = params.slug as string

  const [org, setOrg] = useState<{ id: string; name: string } | null>(null)
  const [members, setMembers] = useState<OrgMembershipItem[]>([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    let ignore = false

    const loadMembers = async () => {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()

      if (!user) {
        router.push(`/login?next=/organizations/${slug}/admin/members`)
        return
      }

      const { data: orgData } = await supabase
        .from('organizations')
        .select('id, name')
        .eq('slug', slug)
        .single()

      if (!ignore && orgData) {
        setOrg(orgData)

        const { data: membershipData } = await supabase
          .from('organization_memberships')
          .select('id, user_id, organization_role, membership_status, can_apply_for_bookings, valid_from, valid_until, profiles(full_name, email_normalized)')
          .eq('organization_id', orgData.id)
          .order('created_at', { ascending: false })

        if (!ignore && membershipData) {
          setMembers(membershipData as unknown as OrgMembershipItem[])
        }
      }

      if (!ignore) {
        setLoading(false)
      }
    }

    loadMembers()

    return () => {
      ignore = true
    }
  }, [slug, router, refreshKey])

  const handleApproveMember = async (membershipId: string) => {
    setMessage(null)
    const supabase = createClient()
    const { error } = await supabase
      .from('organization_memberships')
      .update({
        membership_status: 'active',
        decided_at: new Date().toISOString(),
      })
      .eq('id', membershipId)

    if (error) {
      setMessage(`Error: ${error.message}`)
    } else {
      setMessage('Member approved successfully!')
      setRefreshKey((k) => k + 1)
    }
  }

  const handleToggleBookingPermission = async (membershipId: string, currentStatus: boolean) => {
    setMessage(null)
    const newStatus = !currentStatus
    const supabase = createClient()

    const oneYearLater = new Date()
    oneYearLater.setFullYear(oneYearLater.getFullYear() + 1)

    const updates = {
      can_apply_for_bookings: newStatus,
      updated_at: new Date().toISOString(),
      ...(newStatus
        ? {
            valid_from: new Date().toISOString(),
            valid_until: oneYearLater.toISOString(),
          }
        : {}),
    }

    const { error } = await supabase
      .from('organization_memberships')
      .update(updates)
      .eq('id', membershipId)

    if (error) {
      setMessage(`Error: ${error.message}`)
    } else {
      setMessage(`Booking representative permission ${newStatus ? 'granted' : 'revoked'}!`)
      setRefreshKey((k) => k + 1)
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-10">
      <Link href={`/organizations/${slug}`} className="inline-flex items-center text-xs text-slate-500 hover:text-slate-800 mb-6">
        <ArrowLeft className="w-3.5 h-3.5 mr-1" /> Back to Club Details
      </Link>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center">
            <Users className="w-6 h-6 mr-2 text-[#1D4ED8]" />
            {org ? `${org.name} — Member & Permission Administration` : 'Member Administration'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Review membership requests and explicitly authorize official booking representatives
          </p>
        </div>
      </div>

      {message && (
        <div className="mb-6 p-4 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 text-xs font-semibold text-blue-800 dark:text-blue-300">
          {message}
        </div>
      )}

      {loading ? (
        <div className="py-20 text-center">
          <div className="inline-block animate-spin w-8 h-8 border-4 border-[#1D4ED8] border-t-transparent rounded-full mb-3" />
          <p className="text-sm text-slate-500">Loading members...</p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex justify-between items-center">
            <h2 className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
              Organization Members ({members.length})
            </h2>
            <div className="text-[11px] text-slate-500">
              Booking rights must be explicitly granted per university security policy.
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {members.map((m) => (
              <div key={m.id} className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="font-bold text-sm text-slate-900 dark:text-white">
                      {m.profiles?.full_name || 'Student Member'}
                    </span>
                    <Badge variant={m.membership_status === 'active' ? 'success' : 'warning'}>
                      {m.membership_status}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {m.profiles?.email_normalized} • Role: <strong className="capitalize">{m.organization_role}</strong>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {m.membership_status === 'requested' && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => handleApproveMember(m.id)}
                      className="text-xs"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                      Approve Membership
                    </Button>
                  )}

                  {m.membership_status === 'active' && (
                    <Button
                      variant={m.can_apply_for_bookings ? 'danger' : 'outline'}
                      size="sm"
                      onClick={() => handleToggleBookingPermission(m.id, m.can_apply_for_bookings)}
                      className="text-xs"
                    >
                      <KeyRound className="w-3.5 h-3.5 mr-1" />
                      {m.can_apply_for_bookings ? 'Revoke Booking Rights' : 'Grant Booking Representative Rights'}
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default function OrgAdminMembersPage() {
  return (
    <Suspense fallback={<div className="max-w-6xl mx-auto px-4 py-20 text-center text-sm text-slate-500">Loading members management...</div>}>
      <OrgAdminMembersContent />
    </Suspense>
  )
}
