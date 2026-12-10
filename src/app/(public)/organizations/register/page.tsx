'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { apiFetch } from '@/frontend/services/api-client'
import { useAuth } from '@/frontend/hooks/use-auth'
import {
  Upload,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Info,
} from 'lucide-react'
import { Button } from '@/frontend/components/ui/button'
import { Input } from '@/frontend/components/ui/input'

interface DepartmentOption {
  id: string
  name: string
  code: string
}

export default function RegisterOrganizationPage() {
  const router = useRouter()
  const { user, isLoaded } = useAuth()
  const [step, setStep] = useState(1)
  const [departments, setDepartments] = useState<DepartmentOption[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Step 1: Basic Info
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [slugEditedManually, setSlugEditedManually] = useState(false)
  const [orgType, setOrgType] = useState('department_club')
  const [departmentId, setDepartmentId] = useState('')
  const [description, setDescription] = useState('')
  const [officialEmail, setOfficialEmail] = useState('')
  const [websiteUrl, setWebsiteUrl] = useState('')

  // Step 2: Leadership Info
  const [claimedRole, setClaimedRole] = useState('president')
  const [advisorName, setAdvisorName] = useState('')
  const [validFrom, setValidFrom] = useState('')
  const [validUntil, setValidUntil] = useState('')

  // Step 3: Evidence Upload
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null)
  const [docType, setDocType] = useState('recognition_letter')

  // Step 4: Declaration
  const [declarationAccepted, setDeclarationAccepted] = useState(false)

  useEffect(() => {
    if (isLoaded && !user) {
      router.push('/login?next=/organizations/register')
    }
  }, [isLoaded, user, router])

  useEffect(() => {
    let ignore = false
    apiFetch<{ departments: DepartmentOption[] }>('/api/departments')
      .then((res) => {
        if (!ignore && res.departments?.length > 0) {
          setDepartments(res.departments)
          setDepartmentId(res.departments[0].id)
        }
      })
      .catch(() => {})
    return () => {
      ignore = true
    }
  }, [])

  const handleNameChange = (val: string) => {
    setName(val)
    if (!slugEditedManually) {
      const generatedSlug = val
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)+/g, '')
      setSlug(generatedSlug)
    }
  }

  const isFacultyUser = user?.userCategory === 'faculty'
  const effectiveClaimedRole = isFacultyUser
    ? 'advisor'
    : claimedRole === 'advisor'
      ? 'president'
      : claimedRole

  const handleSubmit = async () => {
    if (!declarationAccepted) {
      setError('Please accept the declaration before submitting.')
      return
    }

    if (!user) {
      router.push('/login?next=/organizations/register')
      return
    }

    setLoading(true)
    setError(null)

    try {
      const formData = new FormData()
      formData.append('name', name.trim())
      formData.append('slug', slug.trim().toLowerCase())
      formData.append('organizationType', orgType)
      if (orgType === 'department_club' && departmentId) {
        formData.append('departmentId', departmentId)
      }
      formData.append('description', description.trim())
      formData.append('officialContactEmail', officialEmail.trim())
      if (websiteUrl.trim()) formData.append('websiteUrl', websiteUrl.trim())
      formData.append('claimedRole', effectiveClaimedRole)
      if (advisorName.trim()) formData.append('advisorName', advisorName.trim())
      if (validFrom.trim()) formData.append('validFrom', validFrom.trim())
      if (validUntil.trim()) formData.append('validUntil', validUntil.trim())
      formData.append('documentType', docType)
      if (evidenceFile) {
        formData.append('evidenceFile', evidenceFile)
      }

      const res = await fetch('/api/organizations/registration-requests', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      })

      const text = await res.text()
      const data = text ? JSON.parse(text) : {}

      if (!res.ok) {
        throw new Error(data?.error?.message || data?.message || 'Registration failed.')
      }

      router.push(`/organizations/requests/${data.id}`)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Registration failed. Please try again.')
      setLoading(false)
    }
  }

  if (isLoaded && user && user.userCategory !== 'student' && user.userCategory !== 'faculty') {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="surface-card p-7 text-center space-y-4">
          <div className="w-11 h-11 rounded-lg bg-[var(--brand-primary-soft)] text-[#0C2D57] dark:text-[#60A5FA] flex items-center justify-center mx-auto">
            <Info className="w-5 h-5" strokeWidth={1.75} />
          </div>
          <h1 className="text-lg font-semibold text-slate-900 dark:text-white">
            Students &amp; Faculty Only
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Club and organization registration is open only to student leaders (President or General Secretary) and faculty members (Faculty Advisor). Staff accounts can reserve rooms directly under their institutional account.
          </p>
          <div className="flex flex-wrap justify-center gap-2.5 pt-2">
            <Link href="/rooms">
              <Button variant="primary" size="sm">Browse rooms</Button>
            </Link>
            <Link href="/profile">
              <Button variant="outline" size="sm">Back to profile</Button>
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      {/* Title */}
      <div className="text-center mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Register a Campus Organization
        </h1>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
          Submit official recognition evidence for departmental or university-wide approval
        </p>
      </div>

      {/* Stepper Progress */}
      <div className="flex items-center justify-between max-w-md mx-auto mb-8">
        {[
          { num: 1, label: 'Identity' },
          { num: 2, label: 'Leadership' },
          { num: 3, label: 'Evidence' },
          { num: 4, label: 'Review' },
        ].map((s) => (
          <div key={s.num} className="flex flex-col items-center">
            <div
              className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                step >= s.num
                  ? 'bg-[#1D4ED8] text-white shadow-sm'
                  : 'bg-slate-200 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
              }`}
            >
              {s.num}
            </div>
            <span className="text-[11px] font-medium text-slate-500 mt-1">{s.label}</span>
          </div>
        ))}
      </div>

      {/* Card Content */}
      <div className="surface-card p-6 sm:p-8">
        {error && (
          <div className="mb-6 p-4 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800 text-xs flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Step 1: Basic Info */}
        {step === 1 && (
          <div className="space-y-4">
            <Input
              label="Organization Name"
              placeholder="e.g. RUET Robotics Club"
              required
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
            />

            <Input
              label="Identifier Slug (Unique URL)"
              placeholder="ruet-robotics-club"
              required
              value={slug}
              onChange={(e) => {
                setSlugEditedManually(true)
                setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))
              }}
              helperText="Lowercase letters, numbers, and hyphens only"
            />

            <div>
              <label className="block text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-200 uppercase mb-1.5">
                Organization Type <span className="text-red-500">*</span>
              </label>
              <select
                value={orgType}
                onChange={(e) => setOrgType(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              >
                <option value="department_club">Departmental Club / Society</option>
                <option value="central_club">Central / University-Wide Club</option>
                <option value="university_society">Academic Society</option>
                <option value="student_team">Student Project Team</option>
              </select>
            </div>

            {orgType === 'department_club' && (
              <div>
                <label className="block text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-200 uppercase mb-1.5">
                  Affiliated Department <span className="text-red-500">*</span>
                </label>
                <select
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                >
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name} ({dept.code})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-200 uppercase mb-1.5">
                Description / Mission Statement
              </label>
              <textarea
                rows={3}
                placeholder="State the core purpose and regular activities of this organization..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Official Contact Email *"
                type="email"
                required
                placeholder="club@ruet.ac.bd"
                value={officialEmail}
                onChange={(e) => setOfficialEmail(e.target.value)}
                helperText="Mandatory official club contact email"
              />
              <Input
                label="Official Website or Social Page"
                type="url"
                placeholder="https://ruet.ac.bd/..."
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
              />
            </div>

            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-3 text-[11px] text-slate-600 dark:text-slate-300">
              {orgType === 'department_club'
                ? 'Routing: Departmental clubs are reviewed first by the affiliated Department Admin, then forwarded to Central DSW Office for final verification.'
                : 'Routing: Central clubs and university societies are sent directly to Central DSW Office for verification.'}
            </div>

            <div className="flex justify-end pt-4">
              <Button
                variant="primary"
                size="md"
                disabled={!name.trim() || !slug.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(officialEmail.trim())}
                onClick={() => setStep(2)}
              >
                Next: Leadership <ArrowRight className="w-4 h-4 ml-1.5" />
              </Button>
            </div>
          </div>
        )}

        {/* Step 2: Leadership */}
        {step === 2 && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-200 uppercase mb-1.5">
                Your Claimed Position in Committee <span className="text-red-500">*</span>
              </label>
              <select
                value={effectiveClaimedRole}
                onChange={(e) => setClaimedRole(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              >
                {isFacultyUser ? (
                  <option value="advisor">Faculty Advisor</option>
                ) : (
                  <>
                    <option value="president">President</option>
                    <option value="general_secretary">General Secretary</option>
                  </>
                )}
              </select>
              <p className="text-[11px] text-slate-500 mt-1">
                Only club Presidents, General Secretaries, or Faculty Advisors may register an organization. Official booking permission is granted upon final verification.
              </p>
            </div>

            <Input
              label="Faculty Advisor / Department Contact Person"
              placeholder="e.g. Prof. Dr. Shahidul Islam"
              value={advisorName}
              onChange={(e) => setAdvisorName(e.target.value)}
              helperText="Faculty advisor who endorses this organization"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Current Committee Term (From)"
                type="date"
                value={validFrom}
                onChange={(e) => setValidFrom(e.target.value)}
              />
              <Input
                label="Current Committee Term (Until)"
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                helperText="Expiry date of the current executive committee"
              />
            </div>

            <div className="flex justify-between pt-4">
              <Button variant="outline" size="md" onClick={() => setStep(1)}>
                <ArrowLeft className="w-4 h-4 mr-1.5" /> Back
              </Button>
              <Button variant="primary" size="md" onClick={() => setStep(3)}>
                Next: Evidence Upload <ArrowRight className="w-4 h-4 ml-1.5" />
              </Button>
            </div>
          </div>
        )}

        {/* Step 3: Evidence Upload */}
        {step === 3 && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-200 uppercase mb-1.5">
                Evidence Document Type <span className="text-red-500">*</span>
              </label>
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              >
                <option value="recognition_letter">Official Recognition / Approval Letter</option>
                <option value="committee_list">Current Executive Committee List</option>
                <option value="advisor_endorsement">Faculty Advisor Endorsement</option>
                <option value="authorization_letter">Head of Department Authorization</option>
                <option value="other">Other Supporting Document</option>
              </select>
            </div>

            <div className="border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-8 text-center bg-slate-50 dark:bg-slate-800/40">
              <Upload className="w-10 h-10 text-slate-400 mx-auto mb-3" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Upload Verification Document
              </p>
              <p className="text-xs text-slate-500 mb-4">
                Supported formats: PDF, PNG, JPG (Maximum 10 MB). Stored privately in server storage.
              </p>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                onChange={(e) => setEvidenceFile(e.target.files?.[0] || null)}
                className="text-xs text-slate-600 dark:text-slate-300 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#1D4ED8] file:text-white hover:file:bg-[#1E40AF]"
              />
              {evidenceFile && (
                <p className="mt-3 text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Selected: {evidenceFile.name} (
                  {(evidenceFile.size / 1024).toFixed(1)} KB)
                </p>
              )}
            </div>

            <div className="flex justify-between pt-4">
              <Button variant="outline" size="md" onClick={() => setStep(2)}>
                <ArrowLeft className="w-4 h-4 mr-1.5" /> Back
              </Button>
              <Button variant="primary" size="md" onClick={() => setStep(4)}>
                Next: Review &amp; Declaration <ArrowRight className="w-4 h-4 ml-1.5" />
              </Button>
            </div>
          </div>
        )}

        {/* Step 4: Review & Submit */}
        {step === 4 && (
          <div className="space-y-6">
            <div className="bg-slate-50 dark:bg-slate-800/60 p-5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs space-y-2">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white mb-2">
                Summary of Application
              </h3>
              <p><strong>Name:</strong> {name}</p>
              <p><strong>Slug:</strong> {slug}</p>
              <p><strong>Type:</strong> {orgType.replace('_', ' ')}</p>
              <p><strong>Official Email:</strong> {officialEmail.trim()}</p>
              <p><strong>Proposed Representative Role:</strong> {effectiveClaimedRole.replace('_', ' ')}</p>
              <p>
                <strong>Approval Route:</strong>{' '}
                {orgType === 'department_club'
                  ? 'Department Admin (Stage 1) → Central DSW Office (Final)'
                  : 'Central DSW Office (Direct)'}
              </p>
              {advisorName && <p><strong>Faculty Advisor:</strong> {advisorName}</p>}
              <p><strong>Evidence File:</strong> {evidenceFile ? evidenceFile.name : 'Not provided'}</p>
            </div>

            {/* Mandatory Policy Declaration */}
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 space-y-2">
              <div className="flex items-start space-x-2">
                <Info className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <span className="font-semibold">Institutional Verification Agreement:</span>
              </div>
              <p>
                Submitting this application does not automatically grant room booking permission. University authorities (Department Head or DSW) will verify the submitted evidence. Only designated representatives with explicit permission will be eligible to book rooms on behalf of this organization.
              </p>
              <label className="flex items-center space-x-2 pt-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={declarationAccepted}
                  onChange={(e) => setDeclarationAccepted(e.target.checked)}
                  className="rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                />
                <span className="font-bold text-slate-900 dark:text-white">
                  I confirm the provided documents are authentic and represent official university records.
                </span>
              </label>
            </div>

            <div className="flex justify-between pt-4">
              <Button variant="outline" size="md" onClick={() => setStep(3)}>
                <ArrowLeft className="w-4 h-4 mr-1.5" /> Back
              </Button>
              <Button
                variant="primary"
                size="lg"
                isLoading={loading}
                disabled={!declarationAccepted}
                onClick={handleSubmit}
              >
                Submit Application <ArrowRight className="w-4 h-4 ml-1.5" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
