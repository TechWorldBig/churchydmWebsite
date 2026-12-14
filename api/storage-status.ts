import { list } from '@vercel/blob'
import { getSql, sendError } from './_lib/db.js'
import { endpointRateLimited, getSessionExpiry } from './_lib/security.js'

const DEFAULT_LIMIT_BYTES = 1_000_000_000
const CACHE_MS = 5 * 60 * 1000

type StorageMetric = { usedBytes: number; limitBytes: number; itemCount?: number }
type StorageStatus = { blob: StorageMetric | null; database: StorageMetric | null; checkedAt: string; errors: string[] }

let cached: { expiresAt: number; value: StorageStatus } | null = null

const storageLimit = (name: string) => {
  const configured = Number(process.env[name])
  return Number.isFinite(configured) && configured > 0 ? Math.floor(configured) : DEFAULT_LIMIT_BYTES
}

async function blobUsage(): Promise<StorageMetric> {
  let cursor: string | undefined
  let usedBytes = 0
  let itemCount = 0
  do {
    const page = await list({ cursor, limit: 1000 })
    for (const blob of page.blobs) usedBytes += blob.size
    itemCount += page.blobs.length
    cursor = page.hasMore ? page.cursor : undefined
  } while (cursor)
  return { usedBytes, limitBytes: storageLimit('BLOB_STORAGE_LIMIT_BYTES'), itemCount }
}

async function databaseUsage(): Promise<StorageMetric> {
  const rows = await getSql()`SELECT pg_database_size(current_database())::text AS bytes`
  const usedBytes = Number(rows[0]?.bytes)
  if (!Number.isFinite(usedBytes) || usedBytes < 0) throw new Error('Database size is unavailable')
  return { usedBytes, limitBytes: storageLimit('DATABASE_STORAGE_LIMIT_BYTES') }
}

async function readStorageStatus(): Promise<StorageStatus> {
  if (cached && cached.expiresAt > Date.now()) return cached.value
  const [blobResult, databaseResult] = await Promise.allSettled([blobUsage(), databaseUsage()])
  const errors: string[] = []
  if (blobResult.status === 'rejected') errors.push('Blob storage usage is temporarily unavailable.')
  if (databaseResult.status === 'rejected') errors.push('Database usage is temporarily unavailable.')
  const value = {
    blob: blobResult.status === 'fulfilled' ? blobResult.value : null,
    database: databaseResult.status === 'fulfilled' ? databaseResult.value : null,
    checkedAt: new Date().toISOString(),
    errors,
  }
  cached = { expiresAt: Date.now() + CACHE_MS, value }
  return value
}

export default async function handler(req: any, res: any) {
  res.setHeader?.('Cache-Control', 'private, max-age=60')
  try {
    if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })
    if (await endpointRateLimited(req, res, 'storage-status', 30)) return
    if (!await getSessionExpiry(req)) return res.status(401).json({ error: 'Please sign in as an administrator.' })
    return res.status(200).json(await readStorageStatus())
  } catch (error) {
    return sendError(res, error)
  }
}
