import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import { formatCampusDateTime, formatFloor } from '@/shared/booking/utils'

export interface PdfBookingPayload {
  id: string
  request_code: string
  status: string
  booking_mode: 'individual' | 'organization'
  event_title: string
  purpose: string
  expected_attendees: number
  start_at: string
  end_at: string
  setup_notes: string | null
  requested_facilities?: { name: string; quantity?: number }[]
  submitted_at: string | null
  final_decided_at: string | null
  final_decision_note: string | null
  applicant_contact_snapshot: {
    full_name?: string
    email?: string
    student_or_staff_id?: string | null
    user_category?: string
  } | null
  room_owner_snapshot: {
    unit_name?: string
  } | null
  organization_snapshot: {
    name?: string
    slug?: string
    applicant_org_role?: string
  } | null
  room: {
    name: string
    room_code: string
    building: string
    floor: string
    capacity: number
  }
  timeline: {
    action: string
    step_order: number
    public_comment: string | null
    created_at: string
  }[]
  template?: {
    id: string | null
    name: string
    version: number
    recipient_title: string
    header_text: string
    body_template: string | null
    footer_text: string
  }
}

function wrapText(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const words = text.replace(/\r?\n/g, ' ').split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let current = ''

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate
    } else {
      if (current) lines.push(current)
      current = word
    }
  }
  if (current) lines.push(current)
  return lines.length ? lines : ['—']
}

export async function renderBookingApplicationPdf(data: PdfBookingPayload): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create()
  const page = pdfDoc.addPage([595.28, 841.89]) // A4 portrait
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)

  const margin = 44
  const contentWidth = page.getWidth() - margin * 2
  let y = page.getHeight() - 46

  const isApproved = data.status === 'approved'
  const templateName = data.template?.name || 'RUET Standard Facility Allocation Form'
  const templateVersion = data.template?.version ?? 1
  const headerText =
    data.template?.header_text || 'RAJSHAHI UNIVERSITY OF ENGINEERING & TECHNOLOGY (RUET)'
  const recipientTitle =
    data.template?.recipient_title ||
    data.room_owner_snapshot?.unit_name ||
    'Directorate of Students Welfare (DSW) & Estate Office'
  const footerText =
    data.template?.footer_text ||
    'Generated via RUET Room Reservation Portal. This application is NOT valid as proof of approval unless marked APPROVED.'

  const drawText = (
    text: string,
    x: number,
    yPos: number,
    size = 10,
    bold = false,
    color = rgb(0.08, 0.1, 0.16)
  ) => {
    page.drawText(text, {
      x,
      y: yPos,
      size,
      font: bold ? fontBold : fontRegular,
      color,
    })
  }

  const drawSectionHeader = (title: string) => {
    y -= 10
    page.drawRectangle({
      x: margin,
      y: y - 4,
      width: contentWidth,
      height: 18,
      color: rgb(0.94, 0.96, 0.99),
    })
    drawText(title.toUpperCase(), margin + 8, y + 1, 9, true, rgb(0.11, 0.3, 0.84))
    y -= 18
  }

  const drawKeyValue = (label: string, value: string, targetPage: PDFPage = page) => {
    const labelWidth = 145
    targetPage.drawText(label, {
      x: margin + 6,
      y,
      size: 9.5,
      font: fontBold,
      color: rgb(0.28, 0.33, 0.41),
    })
    const lines = wrapText(value || '—', fontRegular, 9.5, contentWidth - labelWidth - 12)
    for (const line of lines) {
      targetPage.drawText(line, {
        x: margin + labelWidth,
        y,
        size: 9.5,
        font: fontRegular,
        color: rgb(0.06, 0.09, 0.16),
      })
      y -= 13
    }
  }

  // Header
  drawText(headerText, margin, y, 12.5, true, rgb(0.03, 0.1, 0.24))
  y -= 15
  drawText('Rajshahi-6204, Bangladesh  |  Official Campus Facility Allocation Document', margin, y, 9, false, rgb(0.35, 0.4, 0.48))
  y -= 12
  page.drawLine({
    start: { x: margin, y },
    end: { x: margin + contentWidth, y },
    thickness: 1.5,
    color: rgb(0.08, 0.14, 0.28),
  })
  y -= 18

  // Status Banner (explicitly separates application from approval)
  const bannerColor = isApproved ? rgb(0.9, 0.98, 0.93) : rgb(1.0, 0.97, 0.9)
  const bannerBorder = isApproved ? rgb(0.08, 0.5, 0.24) : rgb(0.7, 0.33, 0.04)
  const bannerTitle = isApproved
    ? 'OFFICIAL BOOKING APPROVAL CERTIFICATE — CONFIRMED'
    : `APPLICATION DOCUMENT — NOT YET APPROVED (${data.status.toUpperCase()})`

  page.drawRectangle({
    x: margin,
    y: y - 22,
    width: contentWidth,
    height: 32,
    color: bannerColor,
    borderColor: bannerBorder,
    borderWidth: 1,
  })
  drawText(bannerTitle, margin + 10, y - 5, 9.5, true, bannerBorder)
  drawText(`Tracking Code: ${data.request_code}`, margin + 10, y - 17, 8.5, true, rgb(0.1, 0.12, 0.18))
  drawText(
    `Generated: ${formatCampusDateTime(new Date().toISOString())} (Asia/Dhaka)`,
    margin + 250,
    y - 17,
    8.5,
    false,
    rgb(0.3, 0.35, 0.42)
  )
  y -= 36

  // Addressed To & Template Metadata
  drawKeyValue('To:', recipientTitle)
  drawKeyValue('Template:', `${templateName} (v${templateVersion})`)

  // Section 1: Applicant & Mode
  drawSectionHeader('1. Applicant & Representation Details')
  drawKeyValue('Applicant Name:', data.applicant_contact_snapshot?.full_name || '—')
  drawKeyValue('Email Address:', data.applicant_contact_snapshot?.email || '—')
  drawKeyValue('Student / Staff ID:', data.applicant_contact_snapshot?.student_or_staff_id || 'Not provided')
  drawKeyValue(
    'Booking Mode:',
    data.booking_mode === 'organization'
      ? `On behalf of Organization (${data.organization_snapshot?.name || 'Verified Org'})`
      : 'Individual Academic Booking'
  )
  if (data.booking_mode === 'organization' && data.organization_snapshot?.applicant_org_role) {
    drawKeyValue('Authorized Role:', data.organization_snapshot.applicant_org_role)
  }

  // Section 2: Facility & Schedule
  drawSectionHeader('2. Facility & Scheduled Time Window (Asia/Dhaka)')
  drawKeyValue('Room / Facility:', `${data.room.name} (${data.room.room_code})`)
  drawKeyValue('Location:', `${data.room.building}, ${formatFloor(data.room.floor)}`)
  drawKeyValue('Owner Authority:', data.room_owner_snapshot?.unit_name || '—')
  drawKeyValue('Expected Attendees:', `${data.expected_attendees} (Room Capacity: ${data.room.capacity})`)
  drawKeyValue('Start Time:', formatCampusDateTime(data.start_at))
  drawKeyValue('End Time:', formatCampusDateTime(data.end_at))

  // Section 3: Event & Logistics
  drawSectionHeader('3. Event Details & Required Facilities')
  drawKeyValue('Event Title:', data.event_title)
  drawKeyValue('Purpose:', data.purpose)
  if (data.requested_facilities && data.requested_facilities.length > 0) {
    const listStr = data.requested_facilities
      .map((f) => `${f.name}${f.quantity ? ` (x${f.quantity})` : ''}`)
      .join(', ')
    drawKeyValue('Requested Facilities:', listStr)
  }
  if (data.setup_notes) {
    drawKeyValue('Setup / Notes:', data.setup_notes)
  }
  if (data.template?.body_template) {
    drawKeyValue('Official Notice:', data.template.body_template)
  }

  // Section 4: Public Review Log
  if (data.timeline.length > 0 && y > 170) {
    drawSectionHeader('4. Review & Status History')
    for (const item of data.timeline.slice(-5)) {
      if (y < 120) break
      const line = `${formatCampusDateTime(item.created_at)} — ${item.action.toUpperCase()}${
        item.public_comment ? `: ${item.public_comment}` : ''
      }`
      const wrapped = wrapText(line, fontRegular, 8.5, contentWidth - 12)
      for (const w of wrapped) {
        drawText(w, margin + 6, y, 8.5, false, rgb(0.2, 0.25, 0.33))
        y -= 11
      }
    }
  }

  // Online Electronic Verification block near bottom
  const sigY = 64
  page.drawRectangle({
    x: margin,
    y: sigY,
    width: contentWidth,
    height: 44,
    color: rgb(0.96, 0.97, 0.99),
    borderColor: rgb(0.76, 0.8, 0.86),
    borderWidth: 0.75,
  })
  drawText(
    'ELECTRONICALLY VERIFIED RECORD — NO PHYSICAL SIGNATURE REQUIRED',
    margin + 10,
    sigY + 30,
    8.5,
    true,
    rgb(0.06, 0.14, 0.28)
  )
  drawText(
    `Submitted Online By: ${data.applicant_contact_snapshot?.full_name || 'Applicant'}  |  Tracking Code: ${data.request_code}`,
    margin + 10,
    sigY + 18,
    8,
    false,
    rgb(0.2, 0.25, 0.33)
  )
  drawText(
    `Authorization: ${isApproved ? 'APPROVED ONLINE' : 'PENDING ONLINE APPROVAL'}  |  Portal: RUET Room Reservation System`,
    margin + 10,
    sigY + 7,
    8,
    false,
    isApproved ? rgb(0.08, 0.45, 0.22) : rgb(0.55, 0.3, 0.04)
  )

  // Footer disclaimer
  const footerLines = wrapText(footerText, fontRegular, 7.5, contentWidth)
  let fy = 42
  for (const fl of footerLines) {
    drawText(fl, margin, fy, 7.5, false, rgb(0.42, 0.47, 0.55))
    fy -= 10
  }

  const bytes = await pdfDoc.save()
  return Buffer.from(bytes)
}
