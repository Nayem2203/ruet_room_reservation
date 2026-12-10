'use client'

import React, { useEffect, useState, Suspense } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { apiFetch } from '@/frontend/services/api-client'
import { useAuth } from '@/frontend/hooks/use-auth'
import {
  Users,
  CheckCircle2,
  UserPlus,
  Settings,
  ExternalLink,
  Mail,
} from 'lucide-react'
import { Button } from '@/frontend/components/ui/button'
import { Badge } from '@/frontend/components/ui/badge'

interface OrganizationDetails {
  id: string
  name: string
  slug: string
  organization_type: string
  description: string | null
  official_contact_email: string | null
  website_url: string | null
  verification_status: string
  departments?: { name: string; code: string } | null
}

interface MemberItem {
  id: string
  user_id: string
  organization_role: string
  can_apply_for_bookings: boolean
  profiles?: { full_name: string; email_normalized?: string | null } | null
}

interface MyMembership {
  id: string
  membership_status: string
  organization_role: string
  can_apply_for_bookings: boolean
  valid_from: string | null
  valid_until: string | null
}

function OrganizationDetailsContent() {
  const params = useParams()
  const router = useRouter()
  const slug = params.slug as string
  const { user } = useAuth()

  const [org, setOrg] = useState<OrganizationDetails | null>(null)
  const [members, setMembers] = useState<MemberItem[]>([])
  const [userMembership, setUserMembership] = useState<MyMembership | null>(null)
  const [canManage, setCanManage] = useState(false)
  const [loading, setLoading] = useState(true)
  const [joining, setJoining] = useState(false)
  const [joinRole, setJoinRole] = useState('member')
  const [joinNotes, setJoinNotes] = useState('')
  const [joinMessage, setJoinMessage] = useState<string | null>(null)
  const [joinError, setJoinError] = useState<string | null>(null)

  useEffect(() => {
    let ignore = false
    const fetchOrg = async () => {
      setLoading(true)
      try {
        const res = await apiFetch<{
          organization: OrganizationDetails
          members: MemberItem[]
          myMembership: MyMembership | null
          canManage: boolean
        }>(`/api/organizations/${encodeURIComponent(slug)}`)

        if (!ignore) {
          setOrg(res.organization)
          setMembers(res.members || [])
          setUserMembership(res.myMembership || null)
          setCanManage(Boolean(res.canManage))
        }
      } catch {
        if (!ignore) setOrg(null)
      } finally {
        if (!ignore) setLoading(false)
      }
    }

    if (slug) fetchOrg()
    return () => {
      ignore = true
    }
  }, [slug])

  const handleRequestJoin = async () => {
    if (!user) {
      router.push(`/login?next=/organizations/${slug}`)
      return
    }
    if (!org) return

    setJoining(true)
    setJoinMessage(null)
    setJoinError(null)

    try {
      const res = await apiFetch<{ membership: MyMembership }>(
        `/api/organizations/${org.id}/membership-requests`,
        {
          method: 'POST',
          body: JSON.stringify({ organizationRole: joinRole, notes: joinNotes.trim() || undefined }),
        }
      )
      setUserMembership(res.membership)
      setJoinMessage('Membership request submitted successfully! An organization admin will review it.')
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : 'Failed to submit membership request.')
    } finally {
      setJoining(false)
    }
  }

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16 text-center">
        <div className="inline-block animate-spin w-8 h-8 border-4 border-[#1D4ED8] border-t-transparent rounded-full mb-3" />
        <p className="text-sm text-slate-500">Loading organization...</p>
      </div>
    )
  }

  if (!org) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
          Organization Not Found
        </h2>
        <Link href="/organizations">
          <Button variant="outline" size="sm">
            Back to Directory
          </Button>
        </Link>
      </div>
    )
  }

  const canJoinClub = !user || user.userCategory === 'student'

  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      {/* Header Banner */}
      <div className="surface-card p-6 sm:p-7 mb-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div>
            <div className="flex items-center space-x-2 mb-2">
              <span className="text-[10px] font-bold tracking-wider uppercase px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {org.organization_type.replace('_', ' ')}
              </span>
              <Badge variant={org.verification_status === 'verified' ? 'success' : 'warning'}>
                {org.verification_status}
              </Badge>
            </div>

            <h1 className="text-3xl font-bold text-slate-900 dark:text-white">{org.name}</h1>

            {org.departments && (
              <p className="text-[11px] text-[#0F766E] dark:text-teal-400 font-medium mt-1">
                Departmental Affiliation: {org.departments.name} ({org.departments.code})
              </p>
            )}

            <p className="text-xs text-slate-600 dark:text-slate-400 max-w-2xl mt-4">
              {org.description || 'No description provided.'}
            </p>

            {(org.official_contact_email || org.website_url) && (
              <div className="flex flex-wrap gap-4 mt-4 text-xs text-slate-500">
                {org.official_contact_email && (
                  <span className="inline-flex items-center">
                    <Mail className="w-3.5 h-3.5 mr-1.5" />
                    {org.official_contact_email}
                  </span>
                )}
                {org.website_url && (
                  <a
                    href={org.website_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5 mr-1.5" />
                    Official Website
                  </a>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3 min-w-[240px]">
            {canManage && (
              <Link href={`/organizations/${org.slug}/admin/members`}>
                <Button variant="outline" size="sm" className="w-full text-xs">
                  <Settings className="w-3.5 h-3.5 mr-1.5" /> Manage Members &amp; Committee
                </Button>
              </Link>
            )}

            {canJoinClub &&
              (userMembership ? (
                <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs space-y-1">
                  <div className="font-semibold flex items-center">
                    <CheckCircle2 className="w-4 h-4 mr-1.5 text-emerald-600" />
                    Membership: <span className="ml-1 capitalize">{userMembership.membership_status}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Role: <span className="capitalize">{userMembership.organization_role.replace('_', ' ')}</span>
                  </div>
                  {userMembership.can_apply_for_bookings ? (
                    <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                      Authorized Booking Representative
                      {userMembership.valid_until
                        ? ` (Valid until ${new Date(userMembership.valid_until).toLocaleDateString()})`
                        : ''}
                    </div>
                  ) : (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      No room booking permission assigned
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 space-y-2.5">
                  <select
                    value={joinRole}
                    onChange={(e) => setJoinRole(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  >
                    <option value="member">General Member</option>
                    <option value="booking_representative">Booking Representative</option>
                    <option value="general_secretary">General Secretary</option>
                    <option value="president">President</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Optional note (e.g. batch / wing)"
                    value={joinNotes}
                    onChange={(e) => setJoinNotes(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                  <Button
                    variant="primary"
                    size="sm"
                    className="w-full"
                    onClick={handleRequestJoin}
                    isLoading={joining}
                    disabled={org.verification_status !== 'verified'}
                  >
                    <UserPlus className="w-4 h-4 mr-1.5" /> Request to Join Club
                  </Button>
                </div>
              ))}
          </div>
        </div>

        {joinMessage && (
          <p className="mt-4 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            {joinMessage}
          </p>
        )}
        {joinError && (
          <p className="mt-4 text-xs font-medium text-red-600 dark:text-red-400">{joinError}</p>
        )}
      </div>

      {/* Members Directory */}
      <div className="surface-card p-6 sm:p-7">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4 flex items-center tabular-nums">
          <Users className="w-5 h-5 mr-2 text-[#0F3A60] dark:text-[#60A5FA]" strokeWidth={1.75} /> Active Executive Committee &amp; Members (
          {members.length})
        </h2>

        {members.length === 0 ? (
          <p className="text-xs text-slate-500">No active members listed.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {members.map((m) => (
              <div key={m.id} className="py-3 flex items-center justify-between gap-4">
                <div>
                  <span className="font-semibold text-sm text-slate-900 dark:text-white">
                    {m.profiles?.full_name || 'Member'}
                  </span>
                  <span className="text-xs text-slate-400 ml-2 capitalize">
                    ({m.organization_role.replace('_', ' ')})
                  </span>
                  {canManage && m.profiles?.email_normalized && (
                    <span className="text-[11px] text-slate-500 ml-2">
                      • {m.profiles.email_normalized}
                    </span>
                  )}
                </div>

                <div>
                  {m.can_apply_for_bookings ? (
                    <Badge variant="success">Authorized Booking Rep</Badge>
                  ) : (
                    <span className="text-xs text-slate-400">Member</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default function OrganizationDetailsPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-5xl mx-auto px-4 py-20 text-center text-sm text-slate-500">
          Loading club details...
        </div>
      }
    >
      <OrganizationDetailsContent />
    </Suspense>
  )
}
