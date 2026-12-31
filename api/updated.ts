import { ensureSchema, getSql, sendError } from './_lib/db.js'
import { endpointRateLimited } from './_lib/security.js'

export const updatedForYear = (value: unknown, year: string) => {
  if (typeof value !== 'string') return null
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return null
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', year: 'numeric' }).format(date) === year ? value : null
}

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
      : await sql`SELECT payload->>'attendanceLastUpdated' AS value FROM yeararchive WHERE year=${requestedYear} LIMIT 1`
    const version = process.env.VERCEL_GIT_COMMIT_SHA || process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_URL || 'development'
    return res.status(200).json({ value: updatedForYear(rows[0]?.value, requestedYear), version })
  } catch (error) { return sendError(res, error) }
}
