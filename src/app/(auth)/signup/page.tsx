'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Building2, AlertCircle, ArrowRight, ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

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
  const [loading, setLoading] = useState(false)

  // Fetch departments from database
  useEffect(() => {
    const supabase = createClient()
    supabase
      .from('departments')
      .select('id, name, code')
      .eq('is_active', true)
      .order('name', { ascending: true })
      .then(({ data, error }) => {
        if (data && !error) {
          setDepartments(data)
          if (data.length > 0) {
            setDepartmentId(data[0].id)
          }
        }
      })
  }, [])

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.')
      return
    }

    setLoading(true)

    try {
      const supabase = createClient()
      const normalizedEmail = email.trim().toLowerCase()

      const { data, error: signUpError } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          data: {
            full_name: fullName.trim(),
            user_category: userCategory,
            department_id: departmentId || null,
            student_or_staff_id: studentOrStaffId.trim() || null,
          },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      })

      if (signUpError) {
        setError(signUpError.message)
        setLoading(false)
        return
      }

      if (data.user) {
        router.push(`/confirm-pending?email=${encodeURIComponent(normalizedEmail)}`)
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Sign up failed. Please try again.')
      setLoading(false)
    }
  }

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-4 py-16 bg-ambient-glow">
      <div className="w-full max-w-lg">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#1D4ED8] to-[#0F766E] text-white shadow-xl shadow-blue-600/20 mb-4 animate-fade-in">
            <Building2 className="w-8 h-8" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Create RUET Account
          </h1>
          <p className="text-xs text-slate-500 mt-1.5 font-medium">
            Register to book university spaces and manage campus organizations
          </p>
        </div>

        {/* Card */}
        <div className="glass-card p-8 rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-2xl">
          {/* Institutional Transparency Callout */}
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
              onChange={(e) => setFullName(e.target.value)}
            />

            <Input
              label="University Email Address"
              type="email"
              placeholder="student@ruet.ac.bd"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              helperText="Use your institutional email address for identification"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-200 uppercase mb-1.5">
                  User Category <span className="text-red-500">*</span>
                </label>
                <select
                  value={userCategory}
                  onChange={(e) => setUserCategory(e.target.value as 'student' | 'faculty' | 'staff' | 'other')}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                >
                  <option value="student">Student</option>
                  <option value="faculty">Faculty Member</option>
                  <option value="staff">Staff Member</option>
                  <option value="other">Other / Affiliate</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-200 uppercase mb-1.5">
                  Department <span className="text-red-500">*</span>
                </label>
                <select
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                >
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name} ({dept.code})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <Input
              label="Student Roll or Staff ID"
              type="text"
              placeholder="e.g. 2003001"
              value={studentOrStaffId}
              onChange={(e) => setStudentOrStaffId(e.target.value)}
              helperText="Helps verify student identity for approved access"
            />

            <Input
              label="Password (Minimum 8 Characters)"
              type="password"
              placeholder="••••••••"
              required
              value={password}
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
