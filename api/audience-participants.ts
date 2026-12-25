import { del, put } from '@vercel/blob'
import { randomUUID } from 'node:crypto'
import { ensureSchema, getSql, sendError } from './_lib/db.js'
import { authorizeMutation, endpointRateLimited, getSessionExpiry } from './_lib/security.js'
import { parseImageData } from './_lib/validation.js'
import { writeAuditLog } from './_lib/audit.js'

const blobUrl = /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//iu
const extensions = { png: 'png', jpeg: 'jpg', webp: 'webp', gif: 'gif' } as const
const validId = (value: unknown) => typeof value === 'string' && value.trim().length > 0 && value.length <= 100
const validProgramName = (value: unknown) => typeof value === 'string' && value.trim().length > 0 && value.length <= 200
const validDate = (value: unknown) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/u.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value

export default async function handler(req: any, res: any) {
  res.setHeader?.('Cache-Control', 'no-store')
  try {
    if (req.method === 'GET') {
      if (await endpointRateLimited(req, res, 'audience-participants', 120)) return
      if (!await getSessionExpiry(req)) return res.status(401).json({ error: 'Please sign in as an administrator.' })
      await ensureSchema()
      const rows = await getSql()`SELECT id,year,program_name AS "programName",event_date AS "eventDate",image_url AS "imageUrl",archived_at AS "archivedAt" FROM audience_participant_sheets ORDER BY year DESC,event_date DESC,archived_at DESC`
      return res.status(200).json(rows)
    }
    if (req.method !== 'POST' && req.method !== 'DELETE') return res.status(405).json({ error: 'Method not allowed' })
    if (!await authorizeMutation(req, res)) return
    await ensureSchema()
    const sql = getSql()
    if (req.method === 'DELETE') {
      const id = req.body?.id
      if (!validId(id)) return res.status(400).json({ error: 'Invalid archived sheet ID.' })
      const deleted = await sql`DELETE FROM audience_participant_sheets WHERE id=${id.trim()} RETURNING image_url AS "imageUrl",program_name AS "programName",year`
      if (!deleted[0]) return res.status(404).json({ error: 'Archived sheet not found.' })
      if (blobUrl.test(deleted[0].imageUrl)) { try { await del(deleted[0].imageUrl) } catch { console.error('Participant sheet Blob cleanup failed') } }
      await writeAuditLog(req, { action: 'delete', entity: 'audience_participant_sheet', entityId: id.trim(), summary: `${deleted[0].year} · ${deleted[0].programName}` })
      return res.status(200).json({ ok: true })
    }
    const { id, programName, eventDate, image } = req.body || {}
    const imageData = parseImageData(image)
    if (!validId(id) || !validProgramName(programName) || !validDate(eventDate) || !imageData) return res.status(400).json({ error: 'Enter a program name and date, then choose a JPG, PNG, WebP or GIF image under 2 MB.' })
    const year = eventDate.slice(0, 4)
    const uploaded = await put(`annual-day-participants/${year}/${id.trim()}-${randomUUID()}.${extensions[imageData.type]}`, imageData.bytes, { access: 'public', contentType: `image/${imageData.type}`, addRandomSuffix: false, cacheControlMaxAge: 31_536_000 })
    try {
      const inserted = await sql`INSERT INTO audience_participant_sheets (id,year,program_name,event_date,image_url) VALUES (${id.trim()},${year},${programName.trim()},${eventDate},${uploaded.url}) RETURNING id,year,program_name AS "programName",event_date AS "eventDate",image_url AS "imageUrl",archived_at AS "archivedAt"`
      await writeAuditLog(req, { action: 'archive', entity: 'audience_participant_sheet', entityId: id.trim(), summary: `${year} · ${programName.trim()}` })
      return res.status(200).json({ ok: true, sheet: inserted[0] })
    } catch (error) {
      try { await del(uploaded.url) } catch { console.error('Participant sheet Blob rollback failed') }
      throw error
    }
  } catch (error) { return sendError(res, error) }
}
