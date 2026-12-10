import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

export type StorageBucket =
  | 'verification-documents'
  | 'application-templates'
  | 'generated-applications'
  | 'payment-receipts'

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
])

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024 // 10 MB

export function getStorageRoot(): string {
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.STORAGE_ROOT || './storage')
}

export function resolveBucketPath(bucket: StorageBucket, relativePath: string): string {
  if (!relativePath || relativePath.includes('\0')) {
    throw new Error('Invalid storage path')
  }
  const normalized = relativePath.replace(/\\/g, '/').replace(/^\/+/, '')
  if (normalized.split('/').some((seg) => seg === '..' || seg === '.')) {
    throw new Error('Path traversal detected in storage path')
  }

  const bucketRoot = path.resolve(/*turbopackIgnore: true*/ getStorageRoot(), bucket)
  const resolved = path.resolve(/*turbopackIgnore: true*/ bucketRoot, normalized)

  if (resolved !== bucketRoot && !resolved.startsWith(bucketRoot + path.sep)) {
    throw new Error('Path traversal outside bucket boundary')
  }

  return resolved
}

export function validateFileMagicBytes(buffer: Buffer, declaredMime: string): boolean {
  if (buffer.length < 4) return false

  if (declaredMime === 'application/pdf') {
    // %PDF
    return buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46
  }
  if (declaredMime === 'image/png') {
    // 89 50 4E 47
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47
  }
  if (declaredMime === 'image/jpeg') {
    // FF D8 FF
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
  }
  return false
}

export function validateUploadInput(
  buffer: Buffer,
  mimeType: string,
  originalFilename: string
): { ext: string; sizeBytes: number; sha256: string } {
  if (buffer.length === 0) {
    throw new Error('Uploaded file is empty')
  }
  if (buffer.length > MAX_UPLOAD_BYTES) {
    throw new Error('File exceeds the maximum allowed size of 10 MB')
  }
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    throw new Error('Unsupported file type. Allowed types: PDF, PNG, JPEG')
  }
  if (!validateFileMagicBytes(buffer, mimeType)) {
    throw new Error('File content does not match its declared MIME type')
  }

  const ext =
    mimeType === 'application/pdf'
      ? 'pdf'
      : mimeType === 'image/png'
      ? 'png'
      : 'jpg'

  const safeOriginal = path.basename(originalFilename || `upload.${ext}`)
  if (!safeOriginal) {
    throw new Error('Invalid filename')
  }

  const sha256 = createHash('sha256').update(buffer).digest('hex')
  return { ext, sizeBytes: buffer.length, sha256 }
}

export async function savePrivateFile(
  bucket: StorageBucket,
  subFolder: string,
  buffer: Buffer,
  ext: string
): Promise<{ storagePath: string; fileHash: string }> {
  const safeSub = subFolder.replace(/[^a-zA-Z0-9_-]/g, '')
  const filename = `${randomUUID()}.${ext}`
  const relativePath = safeSub ? `${safeSub}/${filename}` : filename
  const fullPath = resolveBucketPath(bucket, relativePath)

  await fs.promises.mkdir(path.dirname(fullPath), { recursive: true })
  await fs.promises.writeFile(fullPath, buffer)

  const fileHash = createHash('sha256').update(buffer).digest('hex')
  return {
    storagePath: `${bucket}/${relativePath}`,
    fileHash,
  }
}

export async function readPrivateFile(fullStoragePath: string): Promise<Buffer> {
  const parts = fullStoragePath.replace(/\\/g, '/').split('/')
  const bucket = parts[0] as StorageBucket
  const rest = parts.slice(1).join('/')

  if (!['verification-documents', 'application-templates', 'generated-applications', 'payment-receipts'].includes(bucket)) {
    throw new Error('Invalid storage bucket')
  }

  const resolved = resolveBucketPath(bucket, rest)
  return fs.promises.readFile(resolved)
}

function getSigningSecret(): string {
  return process.env.SESSION_SECRET || 'ruet-dev-only-session-secret-change-in-production'
}

export function signStorageToken(documentId: string, ttlSeconds = 60): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds
  const payload = `${documentId}.${exp}`
  const sig = createHmac('sha256', getSigningSecret()).update(payload).digest('hex')
  return `${payload}.${sig}`
}

export function verifyStorageToken(token: string, expectedDocumentId: string): boolean {
  const parts = token.split('.')
  if (parts.length !== 3) return false
  const [docId, expStr, providedSig] = parts
  if (docId !== expectedDocumentId) return false

  const exp = Number(expStr)
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return false
  }

  const expectedSig = createHmac('sha256', getSigningSecret())
    .update(`${docId}.${expStr}`)
    .digest('hex')

  try {
    const a = Buffer.from(providedSig, 'hex')
    const b = Buffer.from(expectedSig, 'hex')
    if (a.length !== b.length) return false
    return timingSafeEqual(a, b)
  } catch {
    return false
  }
}
