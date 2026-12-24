import { authorizeMutation, endpointRateLimited, getSessionExpiry } from './_lib/security.js'
import { ensureSchema, getSql, sendError } from './_lib/db.js'
import { writeAuditLog } from './_lib/audit.js'

const validText = (value: unknown, max: number) => typeof value === 'string' && value.trim().length > 0 && value.length <= max
const optionalText = (value: unknown, max: number) => typeof value === 'string' && value.length <= max
const validDate = (value: unknown) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/u.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value
const indiaYear = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', year: 'numeric' }).format(new Date())
const currentYearDate = (value: unknown) => validDate(value) && (value as string).slice(0, 4) === indiaYear()

export const validPrize = (value: any): boolean => validText(value?.id, 100) && validText(value?.memberId, 100) && validText(value?.memberName, 120) && validText(value?.category, 80) && validText(value?.prizeName, 160) && optionalText(value?.place, 80) && currentYearDate(value?.date) && optionalText(value?.note, 500)

export const validAnnualProgram = (program: any): boolean => {
  const rows = Array.isArray(program?.rows) ? program.rows : []
  return validText(program?.id, 100) && /^\d{4}$/u.test(program?.year) && validDate(program?.date) && program.date.slice(0, 4) === program.year && validText(program?.theme, 300) && validText(program?.themeVerse, 500)
    && rows.length > 0 && rows.length <= 100 && rows.every((row: any, index: number) => row && typeof row === 'object' && !Array.isArray(row) && row.serialNo === index + 1 && validText(row.programName, 200) && validText(row.memberName, 120) && (row.memberRole === undefined || validText(row.memberRole, 100)))
}

export default async function handler(req: any, res: any) {
  res.setHeader?.('Cache-Control', 'no-store')
  try {
    if (req.method === 'DELETE') {
      if (!await authorizeMutation(req, res)) return
      await ensureSchema()
      const sql = getSql()
      const prizeId = typeof req.body?.prizeId === 'string' ? req.body.prizeId.trim() : ''
      if (prizeId) {
        if (!validText(prizeId, 100)) return res.status(400).json({ error: 'Invalid prize ID.' })
        const deleted = await sql`DELETE FROM prizes WHERE id=${prizeId} RETURNING member_name AS "memberName", prize_name AS "prizeName"`
        if (!deleted[0]) return res.status(404).json({ error: 'Prize not found.' })
        await writeAuditLog(req, { action: 'delete', entity: 'prize', entityId: prizeId, summary: `${deleted[0].memberName} · ${deleted[0].prizeName}` })
        return res.status(200).json({ ok: true })
      }
      const id = typeof req.body?.id === 'string' ? req.body.id.trim() : ''
      if (!validText(id, 100)) return res.status(400).json({ error: 'Invalid annual program ID.' })
      const deleted = await sql`DELETE FROM annual_programs WHERE id=${id} RETURNING year, program_date AS "date"`
      if (!deleted[0]) return res.status(404).json({ error: 'Archived annual program not found.' })
      await writeAuditLog(req, { action: 'delete', entity: 'annual_program', entityId: id, summary: `${deleted[0].year} · ${deleted[0].date}` })
      return res.status(200).json({ ok: true })
    }
    if (req.method === 'POST' || req.method === 'PUT') {
      if (!await authorizeMutation(req, res)) return
      await ensureSchema()
      const sql = getSql()
      const payloadSize = Buffer.byteLength(JSON.stringify(req.body ?? null), 'utf8')
      if (payloadSize > 64_000) return res.status(413).json({ error: 'Request too large.' })
      const prize = req.body?.prize
      if (prize) {
        if (!validPrize(prize)) return res.status(400).json({ error: 'Invalid prize data.' })
        if (req.method === 'PUT') {
          const updated = await sql`UPDATE prizes SET member_id=${prize.memberId},member_name=${prize.memberName.trim()},category=${prize.category.trim()},prize_name=${prize.prizeName.trim()},place=${prize.place.trim()},prize_date=${prize.date},note=${prize.note.trim()} WHERE id=${prize.id} RETURNING id`
          if (!updated[0]) return res.status(404).json({ error: 'Prize not found.' })
        } else {
          await sql`INSERT INTO prizes (id,member_id,member_name,category,prize_name,place,prize_date,note) VALUES (${prize.id},${prize.memberId},${prize.memberName.trim()},${prize.category.trim()},${prize.prizeName.trim()},${prize.place.trim()},${prize.date},${prize.note.trim()})`
        }
        await writeAuditLog(req, { action: req.method === 'PUT' ? 'update' : 'create', entity: 'prize', entityId: prize.id, summary: `${prize.memberName} · ${prize.category} · ${prize.prizeName}` })
        return res.status(200).json({ ok: true })
      }
      if (req.method === 'PUT') return res.status(400).json({ error: 'Prize data is required.' })
      const program = req.body?.annualProgram || {}
      if (!validAnnualProgram(program)) return res.status(400).json({ error: 'Invalid annual program data.' })
      await sql`INSERT INTO annual_programs (id, year, program_date, theme, theme_verse, rows) VALUES (${program.id}, ${program.year}, ${program.date}, ${program.theme.trim()}, ${program.themeVerse.trim()}, ${JSON.stringify(program.rows)}::jsonb) ON CONFLICT (id) DO NOTHING`
      await writeAuditLog(req, { action: 'archive', entity: 'annual_program', entityId: program.id, summary: `${program.year} · ${program.date}` })
      return res.status(200).json({ ok: true })
    }
    if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })
    if (await endpointRateLimited(req, res, 'year-archive', 120)) return
    if (!await getSessionExpiry(req)) return res.status(401).json({ error: 'Please sign in as an administrator.' })
    await ensureSchema()
    const sql = getSql()
    if (req.query?.prizes === '1') {
      const prizes = await sql`SELECT id,member_id AS "memberId",member_name AS "memberName",category,prize_name AS "prizeName",place,prize_date AS date,note FROM prizes WHERE LEFT(prize_date,4)=${indiaYear()} ORDER BY prize_date DESC, created_at DESC`
      return res.status(200).json(prizes)
    }
    if (req.query?.annualPrograms === '1') {
      const annualPrograms = await sql`SELECT id, year, program_date AS "date", theme, theme_verse AS "themeVerse", rows, archived_at AS "archivedAt" FROM annual_programs ORDER BY year DESC, program_date DESC, archived_at DESC`
      return res.status(200).json(annualPrograms)
    }
    const year = typeof req.query?.year === 'string' ? req.query.year : ''
    if (year && !/^\d{4}$/u.test(year)) return res.status(400).json({ error: 'Invalid archive year.' })
    const rows = year ? await sql`SELECT year, payload, archived_at AS "archivedAt" FROM yeararchive WHERE year=${year}` : await sql`SELECT year, payload, archived_at AS "archivedAt" FROM yeararchive ORDER BY year DESC`
    return res.status(200).json(rows)
  } catch (error) { return sendError(res, error) }
}
