import { ensureSchema, getSql, sendError } from './_lib/db.js'
import { endpointRateLimited } from './_lib/security.js'

export default async function handler(req: any, res: any) {
  res.setHeader?.('Cache-Control', 'public, max-age=30, stale-while-revalidate=120')
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })
  try {
    if (await endpointRateLimited(req, res, 'updated')) return
    await ensureSchema()
    const sql = getSql()
    const currentYear = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', year: 'numeric' }).format(new Date())
    const requestedYear = typeof req.query?.year === 'string' ? req.query.year : currentYear
    if (!/^\d{4}$/u.test(requestedYear) || (requestedYear !== currentYear && requestedYear !== String(Number(currentYear) - 1))) return res.status(400).json({ error: 'Invalid attendance year.' })
    const rows = requestedYear === currentYear
      ? await sql`SELECT value FROM system_metadata WHERE key='attendance_last_updated'`
      : await sql`SELECT COALESCE(payload->>'attendanceLastUpdated', archived_at::text) AS value FROM yeararchive WHERE year=${requestedYear} LIMIT 1`
    const version = process.env.VERCEL_GIT_COMMIT_SHA || process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_URL || 'development'
    return res.status(200).json({ value: rows[0]?.value || null, version })
  } catch (error) { return sendError(res, error) }
}
