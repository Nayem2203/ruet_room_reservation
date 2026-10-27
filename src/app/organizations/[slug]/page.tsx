'use client'

import React, { useEffect, useState, Suspense } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import {
  Users,
  CheckCircle2,
  UserPlus,
  Settings
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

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
  profiles?: { full_name: string; email_normalized: string } | null
}

function OrganizationDetailsContent() {
  const params = useParams()
  const router = useRouter()
  const slug = params.slug as string

  const [org, setOrg] = useState<OrganizationDetails | null>(null)
  const [members, setMembers] = useState<MemberItem[]>([])
  const [loading, setLoading] = useState(true)
  const [userMembership, setUserMembership] = useState<{ membership_status: string; organization_role?: string } | null>(null)
  const [joining, setJoining] = useState(false)
  const [joinMessage, setJoinMessage] = useState<string | null>(null)

  useEffect(() => {
    const fetchOrg = async () => {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()

      // 1. Fetch organization
      const { data: orgData, error } = await supabase
        .from('organizations')
        .select('*, departments(name, code)')
        .eq('slug', slug)
        .single()

      if (orgData && !error) {
        setOrg(orgData as unknown as OrganizationDetails)

        // 2. Fetch active members
        const { data: memberData } = await supabase
          .from('organization_memberships')
          .select('id, user_id, organization_role, can_apply_for_bookings, profiles(full_name, email_normalized)')
          .eq('organization_id', orgData.id)
          .eq('membership_status', 'active')

        if (memberData) {
          setMembers(memberData as unknown as MemberItem[])
        }

        // 3. Check current user's membership status
        if (user) {
          const { data: myMembership } = await supabase
            .from('organization_memberships')
            .select('*')
            .eq('organization_id', orgData.id)
            .eq('user_id', user.id)
            .single()

          if (myMembership) {
            setUserMembership(myMembership)
          }
        }
      }

      setLoading(false)
    }

    if (slug) {
      fetchOrg()
    }
  }, [slug])

  const handleRequestJoin = async () => {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      router.push(`/login?next=/organizations/${slug}`)
      return
    }

    if (!org) return
    setJoining(true)
    setJoinMessage(null)

    try {
      const { error } = await supabase.from('organization_memberships').insert({
        organization_id: org.id,
        user_id: user.id,
        organization_role: 'member',
        membership_status: 'requested',
        can_apply_for_bookings: false,
      })

      if (error) {
        setJoinMessage(`Error: ${error.message}`)
      } else {
        setUserMembership({ membership_status: 'requested' })
        setJoinMessage('Membership request submitted successfully!')
      }
    } catch {
      setJoinMessage('Failed to submit membership request.')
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
        <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Organization Not Found</h2>
        <Link href="/organizations">
          <Button variant="outline" size="sm">Back to Directory</Button>
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm mb-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center space-x-2 mb-2">
              <span className="text-[10px] font-bold tracking-wider uppercase px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {org.organization_type.replace('_', ' ')}
              </span>
              <Badge variant={org.verification_status === 'verified' ? 'success' : 'warning'}>
                {org.verification_status}
              </Badge>
            </div>

            <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
              {org.name}
            </h1>

            {org.departments && (
              <p className="text-xs text-[#0F766E] font-medium mt-1">
                Departmental Affiliation: {org.departments.name}
              </p>
            )}

            <p className="text-xs text-slate-600 dark:text-slate-400 max-w-2xl mt-4">
              {org.description || 'No description provided.'}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            {userMembership?.organization_role === 'organization_admin' && (
              <Link href={`/organizations/${org.slug}/admin/members`}>
                <Button variant="outline" size="sm" className="text-xs">
                  <Settings className="w-3.5 h-3.5 mr-1.5" /> Manage Members
                </Button>
              </Link>
            )}

            {userMembership ? (
              <div className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center">
                <CheckCircle2 className="w-4 h-4 mr-1.5 text-emerald-600" />
                Status: {userMembership.membership_status}
              </div>
            ) : (
              <Button
                variant="primary"
                size="md"
                onClick={handleRequestJoin}
                isLoading={joining}
                disabled={org.verification_status !== 'verified'}
              >
                <UserPlus className="w-4 h-4 mr-1.5" /> Request to Join Club
              </Button>
            )}
          </div>
        </div>

        {joinMessage && (
          <p className="mt-4 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            {joinMessage}
          </p>
        )}
      </div>

      {/* Members Directory */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4 flex items-center">
          <Users className="w-5 h-5 mr-2 text-[#1D4ED8]" /> Active Executive Committee & Members ({members.length})
        </h2>

        {members.length === 0 ? (
          <p className="text-xs text-slate-500 italic">No active members listed.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {members.map((m) => (
              <div key={m.id} className="py-3 flex items-center justify-between">
                <div>
                  <span className="font-semibold text-sm text-slate-900 dark:text-white">
                    {m.profiles?.full_name || 'Member'}
                  </span>
                  <span className="text-xs text-slate-400 ml-2">
                    ({m.organization_role})
                  </span>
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
    <Suspense fallback={<div className="max-w-5xl mx-auto px-4 py-20 text-center text-sm text-slate-500">Loading club details...</div>}>
      <OrganizationDetailsContent />
    </Suspense>
  )
}
