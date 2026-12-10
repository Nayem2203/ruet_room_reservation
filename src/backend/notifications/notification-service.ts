import 'server-only'
import nodemailer from 'nodemailer'
import { query, queryOne } from '@/backend/db/pool'

export interface EnqueueNotificationInput {
  recipientUserId: string
  eventType: string
  title: string
  body: string
  payload?: Record<string, unknown>
  idempotencyKey?: string
  channels?: ('in_app' | 'email')[]
}

export async function enqueueNotification(input: EnqueueNotificationInput): Promise<void> {
  const prefs = await queryOne<{
    notify_in_app: boolean
    notify_email: boolean
  }>(
    'SELECT notify_in_app, notify_email FROM public.profiles WHERE id = $1 LIMIT 1',
    [input.recipientUserId]
  )

  const channels = input.channels ?? ['in_app', 'email']
  const payloadJson = JSON.stringify(input.payload ?? {})

  for (const ch of channels) {
    if (ch === 'in_app' && prefs && prefs.notify_in_app === false) continue
    if (ch === 'email' && prefs && prefs.notify_email === false) continue

    const idemKey = input.idempotencyKey ? `${input.idempotencyKey}:${ch}` : null
    await query(
      `INSERT INTO public.notifications (
         recipient_user_id, channel, event_type, title, body, payload, idempotency_key, status
       ) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8)
       ON CONFLICT (idempotency_key) DO NOTHING`,
      [
        input.recipientUserId,
        ch,
        input.eventType,
        input.title,
        input.body,
        payloadJson,
        idemKey,
        ch === 'in_app' ? 'sent' : 'pending',
      ]
    )
  }
}

export async function processEmailQueue(limit = 25): Promise<{
  processed: number
  sent: number
  failed: number
  mode: 'smtp' | 'dev_log'
}> {
  const smtpHost = process.env.SMTP_HOST
  const smtpPort = Number(process.env.SMTP_PORT || 587)
  const smtpUser = process.env.SMTP_USER
  const smtpPass = process.env.SMTP_PASS
  const emailFrom = process.env.EMAIL_FROM || 'noreply@ruet.ac.bd'

  const hasSmtp = Boolean(smtpHost && smtpUser && smtpPass)

  const transporter = hasSmtp
    ? nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: { user: smtpUser, pass: smtpPass },
      })
    : null

  const { rows: pending } = await query<{
    id: string
    title: string
    body: string
    attempt_count: number
    email_normalized: string
  }>(
    `SELECT n.id, n.title, n.body, n.attempt_count, p.email_normalized
     FROM public.notifications n
     JOIN public.profiles p ON p.id = n.recipient_user_id
     WHERE n.channel = 'email'
       AND n.status IN ('pending', 'failed')
       AND n.attempt_count < 5
       AND (n.next_retry_at IS NULL OR n.next_retry_at <= NOW())
     ORDER BY n.created_at ASC
     LIMIT $1`,
    [limit]
  )

  let sent = 0
  let failed = 0

  for (const item of pending) {
    try {
      if (transporter) {
        await transporter.sendMail({
          from: emailFrom,
          to: item.email_normalized,
          subject: `[RUET Rooms] ${item.title}`,
          text: item.body,
        })
      } else {
        console.info(`[EMAIL_DEV_DISPATCH] To=${item.email_normalized} Subject="${item.title}"`)
      }

      await query(
        `UPDATE public.notifications
         SET status = 'sent', sent_at = NOW(), attempt_count = attempt_count + 1, failure_reason = NULL
         WHERE id = $1`,
        [item.id]
      )
      sent++
    } catch (err) {
      const nextAttempts = item.attempt_count + 1
      const backoffMinutes = Math.pow(2, nextAttempts) * 2
      const reason = err instanceof Error ? err.message.slice(0, 300) : 'Email delivery error'

      await query(
        `UPDATE public.notifications
         SET status = 'failed',
             attempt_count = $2,
             next_retry_at = NOW() + ($3 || ' minutes')::interval,
             failure_reason = $4
         WHERE id = $1`,
        [item.id, nextAttempts, backoffMinutes, reason]
      )
      failed++
    }
  }

  return {
    processed: pending.length,
    sent,
    failed,
    mode: hasSmtp ? 'smtp' : 'dev_log',
  }
}
