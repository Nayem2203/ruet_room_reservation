import { describe, it, expect, vi } from 'vitest'
vi.mock('server-only', () => ({}))
import { GET } from '@/app/api/health/route'

describe('Health Check Endpoint', () => {
  it('should return 200 OK with safe system status and zero secrets', async () => {
    const response = await GET()
    expect(response.status).toBe(200)

    const data = await response.json()
    expect(data.status).toBe('healthy')
    expect(data.system).toBe('RUET Room Reservation System')
    expect(data.version).toBe('0.1.0')
    expect(data.timezone).toBeDefined()
    expect(data.timestamp).toBeDefined()

    // Assert absolutely NO secrets or credentials in the response
    const payloadStr = JSON.stringify(data)
    expect(payloadStr).not.toContain('key')
    expect(payloadStr).not.toContain('secret')
    expect(payloadStr).not.toContain('password')
    expect(payloadStr).not.toContain('token')
  })
})
