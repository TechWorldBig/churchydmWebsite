import { authorizeMutation, endpointRateLimited, getSessionExpiry } from './_lib/security.js'
import { ensureSchema, getSql, sendError } from './_lib/db.js'
import { writeAuditLog } from './_lib/audit.js'

const indiaYear = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', year: 'numeric' }).format(new Date())
const text = (value: unknown, limit: number, required = true) => typeof value === 'string' && value.length <= limit && (!required || Boolean(value.trim()))
const currentYearDate = (value: unknown) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/u.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value && value.slice(0, 4) === indiaYear()

export const validPrize = (value: any) => text(value?.id, 100) && text(value?.memberId, 100) && text(value?.memberName, 120) && text(value?.category, 80) && text(value?.prizeName, 160) && text(value?.place, 80, false) && currentYearDate(value?.date) && text(value?.note, 500, false)

export default async function handler(req: any, res: any) {
  res.setHeader?.('Cache-Control', 'no-store')
  try {
    if (req.method === 'GET') {
      if (await endpointRateLimited(req, res, 'prizes')) return
      if (!await getSessionExpiry(req)) return res.status(401).json({ error: 'Please sign in as an administrator.' })
      await ensureSchema()
      const sql = getSql()
      const rows = await sql`SELECT id,member_id AS "memberId",member_name AS "memberName",category,prize_name AS "prizeName",place,prize_date AS date,note FROM prizes WHERE LEFT(prize_date,4)=${indiaYear()} ORDER BY prize_date DESC, created_at DESC`
      return res.status(200).json(rows)
    }
    if (!['POST', 'PUT', 'DELETE'].includes(req.method)) return res.status(405).json({ error: 'Method not allowed' })
    if (!await authorizeMutation(req, res)) return
    await ensureSchema()
    const sql = getSql()
    const body = req.body || {}
    if (req.method === 'DELETE') {
      if (!text(body.id, 100)) return res.status(400).json({ error: 'A prize ID is required.' })
      const deleted = await sql`DELETE FROM prizes WHERE id=${body.id} RETURNING member_name AS "memberName", prize_name AS "prizeName"`
      if (!deleted[0]) return res.status(404).json({ error: 'Prize not found.' })
      await writeAuditLog(req, { action: 'delete', entity: 'prize', entityId: body.id, summary: `${deleted[0].memberName} · ${deleted[0].prizeName}` })
      return res.status(200).json({ ok: true })
    }
    if (!validPrize(body)) return res.status(400).json({ error: 'Invalid prize data.' })
    if (req.method === 'PUT') {
      const updated = await sql`UPDATE prizes SET member_id=${body.memberId},member_name=${body.memberName.trim()},category=${body.category.trim()},prize_name=${body.prizeName.trim()},place=${body.place.trim()},prize_date=${body.date},note=${body.note.trim()} WHERE id=${body.id} RETURNING id`
      if (!updated[0]) return res.status(404).json({ error: 'Prize not found.' })
    } else {
      await sql`INSERT INTO prizes (id,member_id,member_name,category,prize_name,place,prize_date,note) VALUES (${body.id},${body.memberId},${body.memberName.trim()},${body.category.trim()},${body.prizeName.trim()},${body.place.trim()},${body.date},${body.note.trim()})`
    }
    await writeAuditLog(req, { action: req.method === 'PUT' ? 'update' : 'create', entity: 'prize', entityId: body.id, summary: `${body.memberName} · ${body.category} · ${body.prizeName}` })
    return res.status(200).json({ ok: true })
  } catch (error) { return sendError(res, error) }
}
