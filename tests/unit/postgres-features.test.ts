import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { hashPassword, verifyPassword } from '@/backend/auth/password'
import {
  resolveBucketPath,
  validateUploadInput,
  signStorageToken,
  verifyStorageToken,
} from '@/backend/storage/local-storage'
import { renderBookingApplicationPdf } from '@/backend/pdf/application-pdf'
import { pgUuid } from '@/backend/validators/uuid'

function walkFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return []
  const out: string[] = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      out.push(...walkFiles(full))
    } else {
      out.push(full)
    }
  }
  return out
}

describe('PostgreSQL Auth Password Hashing', () => {
  it('hashes and verifies matching passwords while rejecting mismatches', async () => {
    const hash = await hashPassword('RuetSecurePass!2026')
    expect(hash).toContain(':')
    expect(await verifyPassword('RuetSecurePass!2026', hash)).toBe(true)
    expect(await verifyPassword('WrongPassword', hash)).toBe(false)
    expect(await verifyPassword('RuetSecurePass!2026', 'malformed-hash')).toBe(false)
  })
})

describe('Private Local Storage Security', () => {
  it('rejects path traversal attempts outside bucket root', () => {
    expect(() => resolveBucketPath('verification-documents', '../secret.txt')).toThrow(/traversal/i)
    expect(() => resolveBucketPath('verification-documents', 'a/../../etc/passwd')).toThrow(/traversal/i)
  })

  it('validates magic bytes for PDF and PNG and rejects mismatched content', () => {
    const pdfBuf = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n', 'utf-8')
    const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    const fakePdf = Buffer.from('MZ\x90\x00not-really-a-pdf', 'utf-8')

    expect(validateUploadInput(pdfBuf, 'application/pdf', 'letter.pdf').ext).toBe('pdf')
    expect(validateUploadInput(pngBuf, 'image/png', 'scan.png').ext).toBe('png')
    expect(() => validateUploadInput(fakePdf, 'application/pdf', 'bad.pdf')).toThrow(/MIME/i)
    expect(() => validateUploadInput(pdfBuf, 'text/plain', 'note.txt')).toThrow(/Unsupported/i)
  })

  it('signs and verifies short-lived storage download tokens and rejects tampered ones', () => {
    const docId = '00000000-0000-0000-0000-000000000123'
    const token = signStorageToken(docId, 120)
    expect(verifyStorageToken(token, docId)).toBe(true)
    expect(verifyStorageToken(token, '00000000-0000-0000-0000-000000000999')).toBe(false)
    expect(verifyStorageToken(token + 'ff', docId)).toBe(false)
    expect(verifyStorageToken(signStorageToken(docId, -5), docId)).toBe(false)
  })
})

describe('Server PDF Generator (pdf-lib)', () => {
  const basePayload = {
    id: '00000000-0000-0000-0000-000000000001',
    request_code: 'RUET-2026-0001',
    status: 'submitted',
    booking_mode: 'individual' as const,
    event_title: 'Research Seminar on Distributed Systems',
    purpose: 'Departmental thesis presentation and technical discussion',
    expected_attendees: 40,
    start_at: '2026-11-15T04:00:00.000Z',
    end_at: '2026-11-15T06:00:00.000Z',
    setup_notes: 'Projector and cordless microphone needed',
    requested_facilities: [{ name: 'Multimedia Projector', quantity: 1 }],
    submitted_at: '2026-11-10T05:00:00.000Z',
    final_decided_at: null,
    final_decision_note: null,
    applicant_contact_snapshot: {
      full_name: 'Md. Rahman',
      email: 'rahman@student.ruet.ac.bd',
      student_or_staff_id: '2003001',
      user_category: 'student',
    },
    room_owner_snapshot: { unit_name: 'Department of Computer Science & Engineering' },
    organization_snapshot: null,
    room: {
      name: 'CSE Seminar Room 301',
      room_code: 'CSE-SEM-301',
      building: 'CSE Academic Building',
      floor: '3rd',
      capacity: 60,
    },
    timeline: [
      {
        action: 'submitted',
        step_order: 0,
        public_comment: 'Submitted by applicant',
        created_at: '2026-11-10T05:00:00.000Z',
      },
    ],
  }

  it('produces valid PDF bytes for unapproved applications and approved certificates', async () => {
    const pendingPdf = await renderBookingApplicationPdf(basePayload)
    expect(pendingPdf.subarray(0, 5).toString('utf-8')).toBe('%PDF-')
    expect(pendingPdf.byteLength).toBeGreaterThan(1000)

    const approvedPdf = await renderBookingApplicationPdf({
      ...basePayload,
      status: 'approved',
      final_decided_at: '2026-11-11T04:00:00.000Z',
    })
    expect(approvedPdf.subarray(0, 5).toString('utf-8')).toBe('%PDF-')
    expect(approvedPdf.byteLength).toBeGreaterThan(1000)
  })
})

describe('Zero Supabase Migration Verification', () => {
  it('package.json must depend on pg, pdf-lib, and nodemailer with zero @supabase packages', () => {
    const pkg = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf-8')
    ) as { dependencies: Record<string, string>; devDependencies: Record<string, string> }
    const allDeps = { ...pkg.dependencies, ...pkg.devDependencies }

    expect(allDeps.pg).toBeDefined()
    expect(allDeps['pdf-lib']).toBeDefined()
    expect(allDeps.nodemailer).toBeDefined()

    const supabaseDeps = Object.keys(allDeps).filter((k) => k.toLowerCase().includes('supabase'))
    expect(supabaseDeps).toEqual([])
  })

  it('src/ and scripts/ must contain zero supabase imports or references', () => {
    const files = [
      ...walkFiles(path.resolve(process.cwd(), 'src')),
      ...walkFiles(path.resolve(process.cwd(), 'scripts')),
    ]
    const offenders: string[] = []
    for (const f of files) {
      const content = fs.readFileSync(f, 'utf-8')
      if (/supabase/i.test(content)) {
        offenders.push(path.relative(process.cwd(), f))
      }
    }
    expect(offenders).toEqual([])
  })
})

describe('PostgreSQL Seeded & v4 UUID Validation', () => {
  it('accepts deterministic seeded PostgreSQL UUIDs and standard v4 UUIDs while rejecting malformed values', () => {
    const schema = pgUuid()
    expect(schema.safeParse('b0000001-0000-0000-0000-000000000002').success).toBe(true)
    expect(schema.safeParse('c0000001-0000-0000-0000-000000000001').success).toBe(true)
    expect(schema.safeParse(crypto.randomUUID()).success).toBe(true)
    expect(schema.safeParse('not-a-uuid').success).toBe(false)
    expect(schema.safeParse('').success).toBe(false)
  })
})
