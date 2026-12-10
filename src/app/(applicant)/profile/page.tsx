'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { apiFetch, getCachedApiData } from '@/frontend/services/api-client'
import {
  Mail,
  ShieldCheck,
  Layers,
  CheckCircle,
  Send,
  Bell,
  Save,
} from 'lucide-react'
import { Button } from '@/frontend/components/ui/button'
import { Badge } from '@/frontend/components/ui/badge'
import { Input } from '@/frontend/components/ui/input'

interface UserProfile {
  id: string
  full_name: string
  email_normalized: string
  user_category: string
  student_or_staff_id: string | null
  institutional_status: 'unverified' | 'pending' | 'verified' | 'rejected' | 'suspended'
  institutional_review_note: string | null
  department_id: string | null
  notify_in_app: boolean
  notify_email: boolean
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
  organizations?: { id: string; name: string; slug: string; verification_status: string } | null
}

interface DepartmentOption {
  id: string
  name: string
  code: string
}

interface SubmittedOrg {
  id: string
  name: string
  slug: string
  verification_status: string
}

export default function ProfilePage() {
  const router = useRouter()
  const cachedProfile = getCachedApiData<{
    profile: UserProfile
    emailVerified: boolean
    memberships: MembershipRecord[]
    roles: string[]
  }>('/api/profile')
  const cachedOrgMine = getCachedApiData<{ submittedOrganizations: SubmittedOrg[] }>(
    '/api/organizations/mine'
  )

  const [profile, setProfile] = useState<UserProfile | null>(
    () => cachedProfile?.profile ?? null
  )
  const [emailVerified, setEmailVerified] = useState(
    () => cachedProfile?.emailVerified ?? false
  )
  const [memberships, setMemberships] = useState<MembershipRecord[]>(
    () => cachedProfile?.memberships ?? []
  )
  const [submittedOrgs, setSubmittedOrgs] = useState<SubmittedOrg[]>(
    () => cachedOrgMine?.submittedOrganizations ?? []
  )
  const [roles, setRoles] = useState<string[]>(() => cachedProfile?.roles ?? [])
  const [departments, setDepartments] = useState<DepartmentOption[]>(
    () => getCachedApiData<{ departments: DepartmentOption[] }>('/api/departments')?.departments ?? []
  )
  const [loading, setLoading] = useState(() => !cachedProfile)

  const [fullName, setFullName] = useState(() => cachedProfile?.profile.full_name ?? '')
  const [departmentId, setDepartmentId] = useState<string>(
    () => cachedProfile?.profile.department_id ?? ''
  )
  const [notifyInApp, setNotifyInApp] = useState(
    () => cachedProfile?.profile.notify_in_app ?? true
  )
  const [notifyEmail, setNotifyEmail] = useState(
    () => cachedProfile?.profile.notify_email ?? true
  )
  const [savingPrefs, setSavingPrefs] = useState(false)
  const [prefsMsg, setPrefsMsg] = useState<string | null>(null)

  const [verificationReqId, setVerificationReqId] = useState(
    () => cachedProfile?.profile.student_or_staff_id || ''
  )
  const [requestStatus, setRequestStatus] = useState<string | null>(null)
  const [submittingReq, setSubmittingReq] = useState(false)

  useEffect(() => {
    const load = async () => {
      try {
        const [profRes, deptRes] = await Promise.all([
          apiFetch<{
            profile: UserProfile
            emailVerified: boolean
            memberships: MembershipRecord[]
            roles: string[]
          }>('/api/profile'),
          apiFetch<{ departments: DepartmentOption[] }>('/api/departments').catch(() => ({
            departments: [],
          })),
        ])

        setProfile(profRes.profile)
        setEmailVerified(profRes.emailVerified)
        setRoles(profRes.roles ?? [])
        if (deptRes.departments?.length) {
          setDepartments(deptRes.departments)
        }

        if (profRes.profile.user_category === 'student') {
          setMemberships(profRes.memberships ?? [])
          const orgMine = await apiFetch<{ submittedOrganizations: SubmittedOrg[] }>(
            '/api/organizations/mine'
          ).catch(() => ({ submittedOrganizations: [] }))
          setSubmittedOrgs(orgMine.submittedOrganizations ?? [])
        } else {
          setMemberships([])
          setSubmittedOrgs([])
        }

        setFullName(profRes.profile.full_name)
        setDepartmentId(profRes.profile.department_id ?? '')
        setNotifyInApp(profRes.profile.notify_in_app ?? true)
        setNotifyEmail(profRes.profile.notify_email ?? true)
        setVerificationReqId(profRes.profile.student_or_staff_id || '')
      } catch {
        router.push('/login?next=/profile')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [router])

  const handleSavePrefs = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingPrefs(true)
    setPrefsMsg(null)
    try {
      const res = await apiFetch<{ profile: UserProfile }>('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: fullName.trim(),
          departmentId: departmentId || null,
          notifyInApp,
          notifyEmail,
        }),
      })
      const matchedDept = departmentId ? departments.find((d) => d.id === departmentId) ?? null : null
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              ...res.profile,
              departments: matchedDept ? { name: matchedDept.name, code: matchedDept.code } : null,
            }
          : prev
      )
      setPrefsMsg('Profile & notification preferences saved.')
    } catch (err: unknown) {
      setPrefsMsg(err instanceof Error ? err.message : 'Failed to save settings.')
    } finally {
      setSavingPrefs(false)
    }
  }

  const handleRequestInstitutionalVerification = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile) return
    setSubmittingReq(true)
    setRequestStatus(null)

    try {
      await apiFetch('/api/profile/verification-request', {
        method: 'POST',
        body: JSON.stringify({
          studentOrStaffId: verificationReqId.trim(),
          departmentId: profile.department_id,
        }),
      })
      setProfile({ ...profile, student_or_staff_id: verificationReqId.trim(), institutional_status: 'pending' })
      setRequestStatus('Verification request submitted for university review!')
    } catch (err: unknown) {
      setRequestStatus(err instanceof Error ? err.message : 'Error submitting request.')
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

  const isStudent = profile.user_category === 'student'

  return (
    <div className="min-h-screen bg-[var(--background)] py-8">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="surface-card p-6 md:p-7 mb-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex items-center space-x-4">
              <div className="w-14 h-14 rounded-lg bg-[#0F3A60] dark:bg-[#1E5F9A] text-white flex items-center justify-center text-xl font-semibold">
                {profile.full_name?.charAt(0) || 'U'}
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{profile.full_name}</h1>
                <div className="flex flex-wrap items-center text-xs text-slate-500 mt-1 gap-x-3 gap-y-1">
                  <span className="flex items-center"><Mail className="w-3.5 h-3.5 mr-1" /> {profile.email_normalized}</span>
                  <span>•</span>
                  <span className="capitalize">{profile.user_category}</span>
                  {profile.departments ? (
                    <>
                      <span>•</span>
                      <span>{profile.departments.name}</span>
                    </>
                  ) : profile.user_category === 'staff' || profile.user_category === 'other' ? (
                    <>
                      <span>•</span>
                      <span>Central / Non-departmental</span>
                    </>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex flex-wrap gap-2">
                {roles.includes('super_admin') && <Badge variant="info" className="bg-[#1D4ED8] text-white">Super Admin</Badge>}
                {roles.includes('department_admin') && <Badge variant="info" className="bg-[#0F766E] text-white">Department Admin</Badge>}
                <Badge variant={emailVerified ? 'success' : 'warning'}>
                  {emailVerified ? 'Email Confirmed' : 'Email Unconfirmed'}
                </Badge>
                {profile.institutional_status === 'verified' && <Badge variant="success">RUET Institutional Verified</Badge>}
                {profile.institutional_status === 'pending' && <Badge variant="warning">Institutional Verification Pending</Badge>}
                {profile.institutional_status === 'unverified' && <Badge variant="neutral">Institutional Status: Unverified</Badge>}
                {profile.institutional_status === 'rejected' && <Badge variant="danger">Institutional Verification Rejected</Badge>}
              </div>

              {roles.some((r) => ['super_admin', 'department_admin', 'facility_admin'].includes(r)) && (
                <Link href="/admin">
                  <Button variant="primary" size="sm">
                    <ShieldCheck className="w-3.5 h-3.5 mr-1.5" strokeWidth={1.75} /> Open workspace
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </div>

        <div className={`grid grid-cols-1 ${isStudent ? 'lg:grid-cols-3' : 'lg:grid-cols-2'} gap-6`}>
          <div className={`${isStudent ? 'lg:col-span-1' : 'lg:col-span-2 grid grid-cols-1 lg:grid-cols-2 gap-6'} space-y-6`}>
            <div className="surface-card p-6">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-3 flex items-center">
                <ShieldCheck className="w-4 h-4 mr-2 text-[#0F3A60] dark:text-[#60A5FA]" strokeWidth={1.75} /> Verification status
              </h2>
              <div className="text-xs text-slate-600 dark:text-slate-400 space-y-3">
                <p><strong>Email Confirmation:</strong> Validates mailbox access only.</p>
                <p><strong>Institutional Status:</strong> Certifies verified enrollment or staff employment at RUET.</p>
              </div>

              {profile.institutional_status === 'verified' ? (
                <div className="mt-4 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 flex items-start space-x-2.5">
                  <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">Official RUET Status Verified</span>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5">
                      ID: {profile.student_or_staff_id || 'Confirmed'}
                    </p>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleRequestInstitutionalVerification} className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  {profile.institutional_review_note && (
                    <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 p-2.5 rounded-lg">
                      Reviewer note: {profile.institutional_review_note}
                    </p>
                  )}
                  <Input
                    label="Student Roll or Staff ID"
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
                    {profile.institutional_status === 'pending' ? 'Verification Under Review' : 'Submit for Institutional Verification'}
                  </Button>
                  {requestStatus && (
                    <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-2 font-medium">{requestStatus}</p>
                  )}
                </form>
              )}
            </div>

            <form onSubmit={handleSavePrefs} className={`surface-card p-6 space-y-4 ${!isStudent ? '!mt-0' : ''}`}>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center">
                <Bell className="w-4 h-4 mr-2 text-[#0F3A60] dark:text-[#60A5FA]" strokeWidth={1.75} /> Profile &amp; notifications
              </h2>
              <Input label="Display Name" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
              <div>
                <label
                  htmlFor="profile-department"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Department{' '}
                  {(profile.user_category === 'staff' || profile.user_category === 'other') && (
                    <span className="text-slate-400 font-normal">(optional)</span>
                  )}
                </label>
                <select
                  id="profile-department"
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-[var(--surface)] text-slate-900 dark:text-slate-100 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5F9A]"
                >
                  <option value="">No department / Central office</option>
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name} ({dept.code})
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input type="checkbox" checked={notifyInApp} onChange={(e) => setNotifyInApp(e.target.checked)} className="rounded" />
                In-app notifications
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input type="checkbox" checked={notifyEmail} onChange={(e) => setNotifyEmail(e.target.checked)} className="rounded" />
                Email notifications
              </label>
              <Button type="submit" variant="outline" size="sm" isLoading={savingPrefs} className="w-full text-xs">
                <Save className="w-3.5 h-3.5 mr-1.5" /> Save Preferences
              </Button>
              {prefsMsg && <p className="text-xs text-emerald-600 dark:text-emerald-400">{prefsMsg}</p>}
            </form>
          </div>

          {isStudent && (
            <div className="lg:col-span-2 space-y-6">
              <div className="surface-card p-6">
                <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center">
                      <Layers className="w-4 h-4 mr-2 text-[#0F766E]" /> Club Memberships &amp; Booking Permissions
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Your affiliations and official booking representative permissions
                    </p>
                  </div>

                  <div className="flex space-x-2">
                    <Button variant="outline" size="sm" onClick={() => router.push('/organizations')} className="text-xs">
                      Join a Club
                    </Button>
                    <Button variant="primary" size="sm" onClick={() => router.push('/organizations/register')} className="text-xs">
                      Register New Club
                    </Button>
                  </div>
                </div>

                {memberships.length === 0 ? (
                  <div className="p-8 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                    <Layers className="w-10 h-10 text-slate-400 mx-auto mb-2 opacity-50" />
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">No Club Memberships Found</p>
                    <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                      You can always submit individual room bookings in your own name, or join a verified club.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {memberships.map((m) => (
                      <div
                        key={m.id}
                        className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div>
                          <div className="flex items-center space-x-2">
                            <Link
                              href={m.organizations?.slug ? `/organizations/${m.organizations.slug}` : '/organizations'}
                              className="font-bold text-sm text-slate-900 dark:text-white hover:text-[#1D4ED8]"
                            >
                              {m.organizations?.name || 'Organization'}
                            </Link>
                            <Badge variant={m.organizations?.verification_status === 'verified' ? 'success' : 'warning'}>
                              {m.organizations?.verification_status || 'Pending'}
                            </Badge>
                          </div>

                          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-2">
                            <span>Role: <strong className="text-slate-700 dark:text-slate-300 capitalize">{m.organization_role.replace('_', ' ')}</strong></span>
                            <span>•</span>
                            <span>Status: <strong className="capitalize">{m.membership_status}</strong></span>
                            {m.valid_until && (
                              <>
                                <span>•</span>
                                <span>Valid until: {new Date(m.valid_until).toLocaleDateString()}</span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center space-x-3">
                          {m.can_apply_for_bookings && m.membership_status === 'active' ? (
                            <div className="px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center">
                              <CheckCircle className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                              Booking Representative
                            </div>
                          ) : (
                            <div className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 text-xs font-medium">
                              No Booking Rights
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {submittedOrgs.length > 0 && (
                <div className="surface-card p-6">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
                    My club registration applications
                  </h2>
                  <div className="space-y-3">
                    {submittedOrgs.map((o) => (
                      <Link
                        key={o.id}
                        href={`/organizations/requests/${o.id}`}
                        className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-[#1D4ED8] transition-colors"
                      >
                        <span className="font-bold text-sm text-slate-900 dark:text-white">{o.name}</span>
                        <Badge variant={o.verification_status === 'verified' ? 'success' : o.verification_status === 'rejected' ? 'danger' : 'warning'}>
                          {o.verification_status.replace('_', ' ')}
                        </Badge>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
