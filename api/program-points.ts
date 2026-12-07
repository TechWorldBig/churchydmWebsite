import { authorizeMutation, endpointRateLimited, getSessionExpiry } from './_lib/security.js'
import { ensureSchema, getSql, sendError } from './_lib/db.js'
import { writeAuditLog } from './_lib/audit.js'
import { adminProgramPointDto, publicProgramPointDto } from './_lib/dto.js'

const validDate = (value: unknown) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/u.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value
const indiaYear = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', year: 'numeric' }).format(new Date())
const currentYearDate = (value: unknown) => validDate(value) && (value as string).slice(0, 4) === indiaYear()
const queryText = (value: unknown) => typeof value === 'string' ? value.trim() : ''
const allowedPrograms = new Set(['Bible Reference', 'Bible Quiz', 'Song Survey'])

export default async function handler(req: any, res: any) {
  res.setHeader?.('Cache-Control', 'no-store, no-cache, must-revalidate')
  try {
    if (req.method === 'GET') {
      if (await endpointRateLimited(req, res, 'program-points')) return
      const query = req.query || {}
      const isPublicSearch = Boolean(query.name)
      if (!isPublicSearch && !await getSessionExpiry(req)) return res.status(401).json({ error: 'Please sign in as an administrator.' })
      await ensureSchema()
      const sql = getSql()
      if (!isPublicSearch) { const year = queryText(query.year) || indiaYear(); const allYears = query.allYears === '1'; if (!allYears && !/^\d{4}$/u.test(year)) return res.status(400).json({ error: 'Invalid program points year.' }); const rows = allYears ? await sql`SELECT DISTINCT ON (member_id, program, date) id, member_id AS "memberId", name, program, seniority, date, questions_answered AS "questionsAnswered" FROM program_points ORDER BY member_id, program, date, created_at ASC, id ASC` : await sql`SELECT DISTINCT ON (member_id, program, date) id, member_id AS "memberId", name, program, seniority, date, questions_answered AS "questionsAnswered" FROM program_points WHERE date >= ${`${year}-01-01`} AND date <= ${`${year}-12-31`} ORDER BY member_id, program, date, created_at ASC, id ASC`; return res.status(200).json(rows.map(adminProgramPointDto)) }
      const name = queryText(query.name)
      const selectedProgram = queryText(query.program)
      const from = queryText(query.from)
      const to = queryText(query.to)
      if (!name || name.length > 100 || !from || (selectedProgram && !allowedPrograms.has(selectedProgram)) || !currentYearDate(from) || (to && !currentYearDate(to)) || (from && to && to < from)) return res.status(400).json({ error: 'Invalid program points search range.' })
      const throughDate = to || from
      const rows = await sql`SELECT DISTINCT ON (member_id, program, date) id, member_id AS "memberId", name, program, seniority, date, questions_answered AS "questionsAnswered" FROM program_points WHERE LOWER(TRIM(name)) = LOWER(TRIM(${name})) AND (${selectedProgram} = '' OR TRIM(program) = TRIM(${selectedProgram})) AND (${from} = '' OR date >= ${from}) AND date <= ${throughDate} ORDER BY member_id, program, date, created_at DESC`
      return res.status(200).json(rows.map(publicProgramPointDto))
    }
    if (!['POST', 'PUT', 'DELETE'].includes(req.method)) return res.status(405).json({ error: 'Method not allowed' })
    if (!await authorizeMutation(req, res)) return
    await ensureSchema()
    const sql = getSql()
    const body = req.body || {}
    if (req.method === 'DELETE') {
      if (typeof body.id !== 'string' || !body.id.trim() || body.id.length > 100) return res.status(400).json({ error: 'A program point id is required.' })
      const deleted = await sql`DELETE FROM program_points WHERE id=${body.id} RETURNING id`
      if (!deleted[0]) return res.status(404).json({ error: 'Program point was not found.' })
      await writeAuditLog(req, { action: 'delete', entity: 'program_point', entityId: body.id })
      return res.status(200).json({ ok: true })
    }
    if (typeof body.id !== 'string' || !body.id.trim() || body.id.length > 100 || typeof body.memberId !== 'string' || !body.memberId.trim() || body.memberId.length > 100 || typeof body.name !== 'string' || !body.name.trim() || body.name.length > 100 || !allowedPrograms.has(body.program) || !['', 'Kutties', 'Junior', 'Senior'].includes(body.seniority) || !currentYearDate(body.date) || !Number.isInteger(body.questionsAnswered) || body.questionsAnswered < 0 || body.questionsAnswered > 5) return res.status(400).json({ error: 'Invalid program point data' })
    if (req.method === 'PUT') {
      const duplicate = await sql`SELECT id FROM program_points WHERE member_id=${body.memberId} AND program=${body.program} AND date=${body.date} AND id<>${body.id} LIMIT 1`
      if (duplicate[0]) return res.status(409).json({ error: 'A program point already exists for this member, program, and date.' })
      const updated = await sql`UPDATE program_points SET member_id=${body.memberId}, name=${body.name.trim()}, program=${body.program}, seniority=${body.seniority}, date=${body.date}, questions_answered=${body.questionsAnswered}, score=${body.questionsAnswered} WHERE id=${body.id} RETURNING id`
      if (!updated[0]) return res.status(404).json({ error: 'Program point was not found.' })
      await writeAuditLog(req, { action: 'update', entity: 'program_point', entityId: body.id, summary: `${body.name} · ${body.program} · ${body.date}` })
      return res.status(200).json({ ok: true, id: body.id })
    }
    const existing = await sql`SELECT id FROM program_points WHERE member_id=${body.memberId} AND program=${body.program} AND date=${body.date} ORDER BY created_at DESC LIMIT 1`
    const id = existing[0]?.id || body.id
    if (existing[0]) await sql`UPDATE program_points SET name=${body.name}, seniority=${body.seniority}, questions_answered=${body.questionsAnswered}, score=${body.questionsAnswered} WHERE id=${id}`
    else await sql`INSERT INTO program_points (id, member_id, name, program, seniority, date, questions_answered, score) VALUES (${id}, ${body.memberId}, ${body.name}, ${body.program}, ${body.seniority}, ${body.date}, ${body.questionsAnswered}, ${body.questionsAnswered})`
    await writeAuditLog(req, { action: existing[0] ? 'update' : 'create', entity: 'program_point', entityId: id, summary: `${body.name} · ${body.program} · ${body.date}` })
    return res.status(200).json({ ok: true, id, created: !existing[0] })
  } catch (error) { return sendError(res, error) }
}
