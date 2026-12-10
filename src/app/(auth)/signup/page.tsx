'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { apiFetch, ApiClientError } from '@/frontend/services/api-client'
import { Building2, AlertCircle, ArrowRight, ShieldAlert } from 'lucide-react'
import { Button } from '@/frontend/components/ui/button'
import { Input } from '@/frontend/components/ui/input'

interface DepartmentOption {
  id: string
  name: string
  code: string
}

export default function SignUpPage() {
  const router = useRouter()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [userCategory, setUserCategory] = useState<'student' | 'faculty' | 'staff' | 'other'>('student')
  const [departmentId, setDepartmentId] = useState<string>('')
  const [studentOrStaffId, setStudentOrStaffId] = useState('')
  const [departments, setDepartments] = useState<DepartmentOption[]>([])
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    apiFetch<{ departments: DepartmentOption[] }>('/api/departments')
      .then((res) => {
        if (res.departments && res.departments.length > 0) {
          setDepartments(res.departments)
          setDepartmentId(res.departments[0].id)
        }
      })
      .catch(() => {})
  }, [])

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setFieldErrors({})

    const nextFieldErrors: Record<string, string> = {}
    if (fullName.trim().length < 2) {
      nextFieldErrors.fullName = 'Full name must be at least 2 characters.'
    }
    if (password.length < 8) {
      nextFieldErrors.password = 'Password must be at least 8 characters long.'
    }
    const departmentRequired = userCategory === 'student' || userCategory === 'faculty'
    if (departmentRequired && !departmentId) {
      nextFieldErrors.departmentId = 'Please select your academic department.'
    }
    if (userCategory === 'student' && !studentOrStaffId.trim()) {
      nextFieldErrors.studentOrStaffId = 'Student roll number is required for student accounts.'
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors)
      setError(Object.values(nextFieldErrors).join(' · '))
      return
    }

    setLoading(true)

    try {
      const normalizedEmail = email.trim().toLowerCase()
      const res = await apiFetch<{ devVerificationUrl?: string }>('/api/auth/signup', {
        method: 'POST',
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: normalizedEmail,
          password,
          userCategory,
          departmentId: departmentId || null,
          studentOrStaffId: studentOrStaffId.trim() || null,
        }),
      })

      const devParam = res.devVerificationUrl
        ? `&devUrl=${encodeURIComponent(res.devVerificationUrl)}`
        : ''
      router.push(`/confirm-pending?email=${encodeURIComponent(normalizedEmail)}${devParam}`)
    } catch (err: unknown) {
      if (err instanceof ApiClientError && err.fieldErrors) {
        const mapped: Record<string, string> = {}
        for (const [k, msgs] of Object.entries(err.fieldErrors)) {
          if (msgs?.length) mapped[k] = msgs[0]
        }
        setFieldErrors(mapped)
      }
      setError(err instanceof Error ? err.message : 'Sign up failed. Please try again.')
      setLoading(false)
    }
  }

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-4 py-12 bg-[var(--background)]">
      <div className="w-full max-w-lg">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-lg bg-[#0F3A60] dark:bg-[#1E5F9A] text-white mb-4">
            <Building2 className="w-6 h-6" strokeWidth={1.75} />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Create RUET Account
          </h1>
        </div>

        <div className="surface-card p-6 sm:p-8">
          <div className="mb-6 p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 flex items-start space-x-3 text-blue-900 dark:text-blue-300 text-xs">
            <ShieldAlert className="w-5 h-5 flex-shrink-0 text-blue-600 dark:text-blue-400 mt-0.5" />
            <div>
              <span className="font-semibold block mb-0.5">Verification Policy:</span>
              Email confirmation activates your account for personal browsing and booking requests. Official institutional status and club booking authorizations are verified separately.
            </div>
          </div>

          {error && (
            <div className="mb-6 p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 flex items-start space-x-3 text-red-700 dark:text-red-300 text-xs font-medium">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSignUp} className="space-y-4">
            <Input
              label="Full Name"
              type="text"
              placeholder="e.g. Md. Abdullah Al Nayem"
              required
              value={fullName}
              error={fieldErrors.fullName}
              onChange={(e) => setFullName(e.target.value)}
            />

            <Input
              label="University Email Address"
              type="email"
              placeholder="student@ruet.ac.bd"
              required
              value={email}
              error={fieldErrors.email}
              onChange={(e) => setEmail(e.target.value)}
              helperText="Use your institutional email address for identification"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  User category <span className="text-[var(--danger)]">*</span>
                </label>
                <select
                  value={userCategory}
                  onChange={(e) => {
                    const nextCat = e.target.value as 'student' | 'faculty' | 'staff' | 'other'
                    setUserCategory(nextCat)
                    if (nextCat === 'staff' || nextCat === 'other') {
                      setDepartmentId('')
                    } else if (!departmentId && departments.length > 0) {
                      setDepartmentId(departments[0].id)
                    }
                  }}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-[var(--surface)] text-slate-900 dark:text-slate-100 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5F9A]"
                >
                  <option value="student">Student</option>
                  <option value="faculty">Faculty Member</option>
                  <option value="staff">Staff / Administrative Officer</option>
                  <option value="other">Other / Affiliate</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Department{' '}
                  {userCategory === 'student' || userCategory === 'faculty' ? (
                    <span className="text-[var(--danger)]">*</span>
                  ) : (
                    <span className="text-slate-400 font-normal">(optional)</span>
                  )}
                </label>
                <select
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                  className={`w-full px-3 py-1.5 rounded-lg border bg-[var(--surface)] text-slate-900 dark:text-slate-100 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5F9A] ${
                    fieldErrors.departmentId
                      ? 'border-[var(--danger)]'
                      : 'border-slate-300 dark:border-slate-700'
                  }`}
                >
                  {(userCategory === 'staff' || userCategory === 'other') && (
                    <option value="">No department / Central office</option>
                  )}
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name} ({dept.code})
                    </option>
                  ))}
                </select>
                {fieldErrors.departmentId && (
                  <p role="alert" className="text-xs text-[var(--danger)] mt-1">
                    {fieldErrors.departmentId}
                  </p>
                )}
              </div>
            </div>

            <Input
              label={userCategory === 'student' ? 'Student Roll' : 'Staff / Employee ID (optional)'}
              type="text"
              placeholder={userCategory === 'student' ? 'e.g. 2203026' : 'e.g. EMP-104'}
              required={userCategory === 'student'}
              value={studentOrStaffId}
              error={fieldErrors.studentOrStaffId}
              onChange={(e) => setStudentOrStaffId(e.target.value)}
              helperText={
                userCategory === 'student'
                  ? 'Required for student accounts to verify institutional identity'
                  : 'Optional identifier for faculty or administrative staff'
              }
            />

            <Input
              label="Password (Minimum 8 Characters)"
              type="password"
              placeholder="••••••••"
              required
              value={password}
              error={fieldErrors.password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={loading}
              className="w-full mt-4"
            >
              Register Account <ArrowRight className="w-4 h-4 ml-1.5" />
            </Button>
          </form>

          <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800 text-center text-xs text-slate-500">
            Already have an account?{' '}
            <Link href="/login" className="font-semibold text-[#1D4ED8] dark:text-[#60A5FA] hover:underline">
              Sign In here
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
