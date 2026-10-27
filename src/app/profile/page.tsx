'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import {
  Mail,
  ShieldCheck,
  Layers,
  CheckCircle,
  Send
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'

interface UserProfile {
  id: string
  full_name: string
  email_normalized: string
  user_category: string
  student_or_staff_id: string | null
  institutional_status: 'unverified' | 'pending' | 'verified' | 'rejected' | 'suspended'
  department_id: string | null
  departments?: { name: string; code: string } | null
}

interface MembershipRecord {
  id: string
  organization_id: string
  organization_role: string
  membership_status: string
  can_apply_for_bookings: boolean
  valid_from: string | null
  valid_until: string | null
  organizations?: { name: string; slug: string; verification_status: string } | null
}

export default function ProfilePage() {
  const router = useRouter()
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [memberships, setMemberships] = useState<MembershipRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [verificationReqId, setVerificationReqId] = useState('')
  const [requestStatus, setRequestStatus] = useState<string | null>(null)
  const [submittingReq, setSubmittingReq] = useState(false)

  useEffect(() => {
    const fetchProfileData = async () => {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()

      if (!user) {
        router.push('/login')
        return
      }

      // 1. Fetch user profile
      const { data: profileData } = await supabase
        .from('profiles')
        .select('*, departments(name, code)')
        .eq('id', user.id)
        .single()

      if (profileData) {
        setProfile(profileData as unknown as UserProfile)
        setVerificationReqId(profileData.student_or_staff_id || '')
      }

      // 2. Fetch user's club memberships
      const { data: membershipData } = await supabase
        .from('organization_memberships')
        .select('*, organizations(name, slug, verification_status)')
        .eq('user_id', user.id)

      if (membershipData) {
        setMemberships(membershipData as unknown as MembershipRecord[])
      }

      setLoading(false)
    }

    fetchProfileData()
  }, [router])

  const handleRequestInstitutionalVerification = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile) return
    setSubmittingReq(true)
    setRequestStatus(null)

    try {
      const supabase = createClient()
      const { error } = await supabase
        .from('profiles')
        .update({
          student_or_staff_id: verificationReqId.trim(),
          institutional_status: 'pending',
          updated_at: new Date().toISOString(),
        })
        .eq('id', profile.id)

      if (error) {
        setRequestStatus(`Failed: ${error.message}`)
      } else {
        setProfile({ ...profile, student_or_staff_id: verificationReqId, institutional_status: 'pending' })
        setRequestStatus('Verification request submitted for university review!')
      }
    } catch {
      setRequestStatus('Error submitting request. Please try again.')
    } finally {
      setSubmittingReq(false)
    }
  }

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <div className="inline-block animate-spin w-8 h-8 border-4 border-[#1D4ED8] border-t-transparent rounded-full mb-4" />
        <p className="text-sm text-slate-500">Loading your profile...</p>
      </div>
    )
  }

  if (!profile) return null

  return (
    <div className="min-h-screen bg-ambient-glow py-10">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Profile Header Card */}
        <div className="glass-card border border-slate-200/90 dark:border-slate-800 rounded-3xl p-6 md:p-8 shadow-xl mb-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center space-x-4">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#1D4ED8] to-[#0F766E] text-white flex items-center justify-center text-2xl font-bold shadow-xl shadow-blue-600/20">
              {profile.full_name?.charAt(0) || 'U'}
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                {profile.full_name}
              </h1>
              <div className="flex items-center text-xs text-slate-500 mt-1 space-x-3">
                <span className="flex items-center"><Mail className="w-3.5 h-3.5 mr-1" /> {profile.email_normalized}</span>
                <span>•</span>
                <span className="capitalize">{profile.user_category}</span>
                {profile.departments && (
                  <>
                    <span>•</span>
                    <span>{profile.departments.name}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {/* Email verification badge */}
            <Badge variant="success">
              Email Confirmed
            </Badge>

            {/* Institutional Status Badge */}
            {profile.institutional_status === 'verified' && (
              <Badge variant="success">
                RUET Verified
              </Badge>
            )}
            {profile.institutional_status === 'pending' && (
              <Badge variant="warning">
                Institutional Verification Pending
              </Badge>
            )}
            {profile.institutional_status === 'unverified' && (
              <Badge variant="neutral">
                Institutional Status: Unverified
              </Badge>
            )}
            {profile.institutional_status === 'rejected' && (
              <Badge variant="danger">
                Institutional Verification Rejected
              </Badge>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Verification & Status */}
        <div className="lg:col-span-1 space-y-6">
          {/* Institutional Status Explanation Card */}
          <div className="glass-card border border-slate-200/90 dark:border-slate-800 rounded-3xl p-6 shadow-xl">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-3 flex items-center">
              <ShieldCheck className="w-4 h-4 mr-2 text-[#1D4ED8]" /> Verification Status
            </h2>

            <div className="text-xs text-slate-600 dark:text-slate-400 space-y-3">
              <p>
                <strong>Email Confirmation:</strong> Validates mailbox access only.
              </p>
              <p>
                <strong>Institutional Status:</strong> Certifies verified enrollment or staff employment at RUET.
              </p>
            </div>

            {profile.institutional_status !== 'verified' && (
              <form onSubmit={handleRequestInstitutionalVerification} className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <Input
                  label="Student Roll or Teacher ID"
                  placeholder="e.g. 2003001"
                  required
                  value={verificationReqId}
                  onChange={(e) => setVerificationReqId(e.target.value)}
                  disabled={profile.institutional_status === 'pending'}
                />

                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  className="w-full text-xs"
                  isLoading={submittingReq}
                  disabled={profile.institutional_status === 'pending'}
                >
                  <Send className="w-3.5 h-3.5 mr-1.5" />
                  {profile.institutional_status === 'pending' ? 'Verification Under Review' : 'Submit for Verification'}
                </Button>

                {requestStatus && (
                  <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-2 font-medium">
                    {requestStatus}
                  </p>
                )}
              </form>
            )}
          </div>
        </div>

        {/* Right Column: Organizations & Booking Representation Privileges */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-card border border-slate-200/90 dark:border-slate-800 rounded-3xl p-6 shadow-xl">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center">
                  <Layers className="w-4 h-4 mr-2 text-[#0F766E]" /> Club Memberships & Booking Permissions
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Your affiliations and official booking representative permissions
                </p>
              </div>

              <div className="flex space-x-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.push('/organizations')}
                  className="text-xs"
                >
                  Join a Club
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => router.push('/organizations/register')}
                  className="text-xs"
                >
                  Register New Club
                </Button>
              </div>
            </div>

            {memberships.length === 0 ? (
              <div className="p-8 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                <Layers className="w-10 h-10 text-slate-400 mx-auto mb-2 opacity-50" />
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  No Club Memberships Found
                </p>
                <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                  You are registered as an individual. You can make individual room bookings in your own name, or join an approved university organization.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {memberships.map((m) => (
                  <div
                    key={m.id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-slate-300 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="font-bold text-sm text-slate-900 dark:text-white">
                          {m.organizations?.name || 'Organization'}
                        </span>
                        {m.organizations?.verification_status === 'verified' ? (
                          <Badge variant="success">Verified Org</Badge>
                        ) : (
                          <Badge variant="warning">{m.organizations?.verification_status || 'Pending'}</Badge>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-2">
                        <span>Role: <strong className="text-slate-700 dark:text-slate-300 capitalize">{m.organization_role}</strong></span>
                        <span>•</span>
                        <span>Status: <strong className="capitalize">{m.membership_status}</strong></span>
                      </div>
                    </div>

                    <div className="flex items-center space-x-3">
                      {m.can_apply_for_bookings ? (
                        <div className="px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center">
                          <CheckCircle className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                          Booking Representative
                        </div>
                      ) : (
                        <div className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 text-xs font-medium">
                          General Member (No Booking Rights)
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      </div>
    </div>
  )
}
