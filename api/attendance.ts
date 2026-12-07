import { authorizeMutation, endpointRateLimited, getSessionExpiry } from './_lib/security.js'
import { readMutation } from './_lib/validation.js'
import { ensureSchema, getSql, sendError } from './_lib/db.js'
import { writeAuditLog } from './_lib/audit.js'

const indiaYear = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', year: 'numeric' }).format(new Date())
const indiaMonth = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit' }).format(new Date())
const validYear = (value: unknown) => typeof value === 'string' && /^\d{4}$/u.test(value)
const validDate = (value: unknown, year: string) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/u.test(value) && value.startsWith(`${year}-`) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value
const isCurrentYearDate = (value: unknown) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/u.test(value) && value.slice(0, 4) === indiaYear()
const isPublicAttendanceYear = (year: string) => year === indiaYear() || year === String(Number(indiaYear()) - 1)

type ArchivedMember = { id: string; name: string; role?: string; gender?: string; photo?: string }
type ArchivedAttendance = { memberId: string; date: string; present: boolean }

export const archivedAttendanceSummary = (year: string, members: ArchivedMember[], attendance: ArchivedAttendance[]) => {
  const meetingDates = new Set(attendance.map(record => record.date))
  const months: Record<string, number> = {}
  for (let month = 1; month <= 12; month += 1) {
    const key = `${year}-${String(month).padStart(2, '0')}`
    const records = attendance.filter(record => record.date.startsWith(key))
    if (records.length) months[key] = Math.round(records.filter(record => record.present).length / records.length * 100)
  }
  return {
    activeMembers: members.length,
    meetingsThisMonth: [...meetingDates].filter(date => date.startsWith(`${year}-12`)).length,
    meetingsThisYear: meetingDates.size,
    yearlyPercentage: attendance.length ? Math.round(attendance.filter(record => record.present).length / attendance.length * 100) : 0,
    months,
  }
}

export default async function handler(req: any, res: any) {
  res.setHeader?.('Cache-Control', 'no-store, no-cache, must-revalidate')
  try {
    if (req.method !== 'GET' && !await authorizeMutation(req, res)) return
    const body = req.method === 'GET' ? null : readMutation(req, res, 'attendance')
    if (req.method !== 'GET' && !body) return
    await ensureSchema()
    const sql = getSql()
    if (req.method === 'GET') {
      if (await endpointRateLimited(req, res, 'attendance')) return
      const query = req.query || {}
      const allYears = query.allYears === '1'
      const requestedYear = typeof query.year === 'string' ? query.year : indiaYear()
      const isAdministrator = Boolean(await getSessionExpiry(req))
      if (!validYear(requestedYear)) return res.status(400).json({ error: 'Invalid attendance year.' })
      // Visitors can review the immediately completed year; deeper history is
      // kept in the protected admin archive.
      if ((allYears || !isPublicAttendanceYear(requestedYear)) && !isAdministrator) return res.status(401).json({ error: 'Please sign in as an administrator.' })
      if (!isAdministrator || query.public === '1') {
        if (requestedYear !== indiaYear()) {
          const archived = await sql`SELECT payload, archived_at AS "archivedAt" FROM yeararchive WHERE year=${requestedYear} LIMIT 1`
          const payload = archived[0]?.payload || {}
          const members = Array.isArray(payload.members) ? payload.members as ArchivedMember[] : []
          const attendance = Array.isArray(payload.attendance) ? payload.attendance as ArchivedAttendance[] : []
          const name = typeof query.name === 'string' ? query.name.trim() : ''
          if (name) {
            if (await endpointRateLimited(req, res, 'attendance-search', 30, 60)) return
            const from = query.from
            const to = query.to || from
            if (name.length > 120 || !validDate(from, requestedYear) || !validDate(to, requestedYear) || from > to) return res.status(400).json({ error: 'Enter a valid member name and date range.' })
            const matchingMembers = members.filter(member => member.name.trim().toLocaleLowerCase('en-US') === name.toLocaleLowerCase('en-US'))
            return res.status(200).json({ results: matchingMembers.map(member => {
              const annualRecords = attendance.filter(record => record.memberId === member.id)
              return {
                member: { name: member.name, role: member.role || '', gender: member.gender || '', photo: member.photo || '' },
                records: annualRecords.filter(record => record.date >= from && record.date <= to).map(record => ({ date: record.date, present: record.present })),
                present: annualRecords.filter(record => record.present).length,
                total: annualRecords.length,
              }
            }) })
          }
          return res.status(200).json(archivedAttendanceSummary(requestedYear, members, attendance))
        }
        const name = typeof query.name === 'string' ? query.name.trim() : ''
        if (name) {
          if (await endpointRateLimited(req, res, 'attendance-search', 30, 60)) return
          const from = query.from
          const to = query.to || from
          if (name.length > 120 || !validDate(from, requestedYear) || !validDate(to, requestedYear) || from > to) return res.status(400).json({ error: 'Enter a valid member name and date range.' })
          const members = await sql`SELECT id, name, role, gender, photo FROM members WHERE active_year=${requestedYear} AND LOWER(TRIM(name))=${name.toLocaleLowerCase('en-US')} ORDER BY created_at DESC`
          const results = await Promise.all(members.map(async member => {
            const [records, totals] = await Promise.all([
              sql`SELECT date, present FROM attendance WHERE member_id=${member.id} AND date >= ${from} AND date <= ${to} ORDER BY date DESC`,
              sql`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE present)::int AS present FROM attendance WHERE member_id=${member.id} AND date >= ${`${requestedYear}-01-01`} AND date <= ${`${requestedYear}-12-31`}`,
            ])
            return { member: { name: member.name, role: member.role, gender: member.gender, photo: member.photo }, records, present: totals[0]?.present || 0, total: totals[0]?.total || 0 }
          }))
          return res.status(200).json({ results })
        }
        const [memberCount, meetings, months] = await Promise.all([
          sql`SELECT COUNT(*)::int AS count FROM members WHERE active_year=${requestedYear}`,
          sql`SELECT COUNT(DISTINCT date)::int AS year, COUNT(DISTINCT date) FILTER (WHERE LEFT(date, 7)=${requestedYear === indiaYear() ? indiaMonth() : `${requestedYear}-12`})::int AS month FROM attendance WHERE date >= ${`${requestedYear}-01-01`} AND date <= ${`${requestedYear}-12-31`}`,
          sql`SELECT LEFT(attendance.date, 7) AS month, COUNT(*)::int AS total, COUNT(*) FILTER (WHERE attendance.present)::int AS present FROM attendance INNER JOIN members ON members.id=attendance.member_id WHERE members.active_year=${requestedYear} AND attendance.date >= ${`${requestedYear}-01-01`} AND attendance.date <= ${`${requestedYear}-12-31`} GROUP BY LEFT(attendance.date, 7) ORDER BY month`,
        ])
        const total = months.reduce((sum, row) => sum + Number(row.total), 0)
        const present = months.reduce((sum, row) => sum + Number(row.present), 0)
        return res.status(200).json({
          activeMembers: memberCount[0]?.count || 0,
          meetingsThisMonth: meetings[0]?.month || 0,
          meetingsThisYear: meetings[0]?.year || 0,
          yearlyPercentage: total ? Math.round(present / total * 100) : 0,
          months: Object.fromEntries(months.map(row => [row.month, row.total ? Math.round(Number(row.present) / Number(row.total) * 100) : 0])),
        })
      }
      const rows = allYears
        ? await sql`SELECT attendance.id, attendance.member_id AS "memberId", COALESCE(members.name, attendance.name) AS name, attendance.date, attendance.present, attendance.note FROM attendance LEFT JOIN members ON members.id=attendance.member_id ORDER BY attendance.date DESC, attendance.created_at DESC`
        : isAdministrator
          ? await sql`SELECT attendance.id, attendance.member_id AS "memberId", COALESCE(members.name, attendance.name) AS name, attendance.date, attendance.present, attendance.note FROM attendance LEFT JOIN members ON members.id=attendance.member_id WHERE attendance.date >= ${`${requestedYear}-01-01`} AND attendance.date <= ${`${requestedYear}-12-31`} ORDER BY attendance.date DESC, attendance.created_at DESC`
          : await sql`SELECT attendance.id, attendance.member_id AS "memberId", COALESCE(members.name, attendance.name) AS name, attendance.date, attendance.present, '' AS note FROM attendance LEFT JOIN members ON members.id=attendance.member_id WHERE attendance.date >= ${`${requestedYear}-01-01`} AND attendance.date <= ${`${requestedYear}-12-31`} ORDER BY attendance.date DESC, attendance.created_at DESC`
      return res.status(200).json(rows)
    }
    if (req.method !== 'DELETE' && !isCurrentYearDate(body.date)) return res.status(400).json({ error: 'Attendance can only be saved for the current ministry year.' })
    if (req.method === 'POST') {
      await sql`INSERT INTO attendance (id, member_id, name, date, present, note) VALUES (${body.id}, ${body.memberId}, ${body.name}, ${body.date}, ${body.present}, ${body.note || ''}) ON CONFLICT (member_id, date) DO UPDATE SET name=EXCLUDED.name, present=EXCLUDED.present, note=EXCLUDED.note`
      await writeAuditLog(req, { action: 'save', entity: 'attendance', entityId: body.id, summary: `${body.name} · ${body.date}` })
    } else if (req.method === 'PUT') {
      await sql`UPDATE attendance SET present=${body.present}, note=${body.note || ''} WHERE id=${body.id}`
      await writeAuditLog(req, { action: 'update', entity: 'attendance', entityId: body.id })
    } else if (req.method === 'DELETE') {
      await sql`DELETE FROM attendance WHERE id=${body.id}`
      await writeAuditLog(req, { action: 'delete', entity: 'attendance', entityId: body.id })
    } else return res.status(405).json({ error: 'Method not allowed' })
    // This timestamp belongs to attendance only. Other admin activity must not
    // change the time shown on the public Attendance page.
    await sql`INSERT INTO system_metadata (key, value) VALUES ('attendance_last_updated', ${new Date().toISOString()}) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value`
    return res.status(200).json({ ok: true })
  } catch (error) { return sendError(res, error) }
}
