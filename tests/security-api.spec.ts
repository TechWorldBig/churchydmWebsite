import { neonConfig } from '@neondatabase/serverless'
import bcrypt from 'bcryptjs'
import { createHash } from 'node:crypto'
import { expect, test } from '@playwright/test'
import auth from '../api/auth'
import visitors, { isAutomatedVisitor, validVisitorDate } from '../api/visitors'
import members from '../api/members'
import attendance from '../api/attendance'
import gallery from '../api/gallery'
import programPoints from '../api/program-points'
import weeklyPrograms, { currentIndiaYearDate, validWeeklyProgramDate } from '../api/weekly-programs'
import { validAnnualProgram } from '../api/year-archive'
import { updatedForYear } from '../api/updated'
import { clientIp, endpointRateLimited, hashClientIp, isJsonContentType, sameOriginMutation, sameSecret, sessionCookie, sessionToken } from '../api/_lib/security'
import { parseImageData, readMutation } from '../api/_lib/validation'
import { adminGalleryPhotoDto, adminMemberDto, publicGalleryPhotoDto, publicMemberDto, publicProgramPointDto, publicWeeklyProgramDto } from '../api/_lib/dto'

test('attendance update timestamps only appear in their India calendar year', () => {
  const value = '2026-12-31T19:00:00.000Z'
  expect(updatedForYear(value, '2027')).toBe(value)
  expect(updatedForYear(value, '2026')).toBeNull()
  expect(updatedForYear('invalid', '2027')).toBeNull()
})

function request(method = 'POST', body: unknown = {}) {
  const result = { status: 200, body: null as any, headers: {} as Record<string, string> }
  return {
    req: { method, body, headers: { host: 'example.test', origin: 'https://example.test', 'content-type': 'application/json', cookie: '' } },
    res: {
      status(status: number) { result.status = status; return this },
      json(body: unknown) { result.body = body; return body },
      setHeader(name: string, value: string) { result.headers[name] = value },
      end() { return undefined },
    },
    result,
  }
}

for (const [name, handler] of [['members', members], ['attendance', attendance], ['gallery', gallery], ['program points', programPoints], ['weekly programs', weeklyPrograms]] as const) {
  for (const method of ['POST', 'PUT', 'DELETE']) {
    test(`${name} ${method} rejects unauthenticated writes before accessing the database`, async () => {
      const call = request(method, { id: 'test-id' })
      await handler(call.req, call.res)
      expect(call.result.status).toBe(401)
      expect(call.result.headers['Cache-Control']).toBe('no-store')
    })
  }
  test(`${name} rejects cross-origin writes`, async () => {
    const call = request()
    call.req.headers.origin = 'https://attacker.test'
    await handler(call.req, call.res)
    expect(call.result.status).toBe(403)
  })
}

for (const [name, handler, query] of [
  ['member history', members, { allYears: '1' }],
  ['program point history', programPoints, {}],
  ['weekly program archive', weeklyPrograms, { includeArchived: '1' }],
] as const) {
  test(`${name} rejects unauthenticated reads before accessing the database`, async () => {
    const call = request('GET')
    ;(call.req as any).query = query
    await handler(call.req, call.res)
    expect(call.result.status).toBe(401)
  })
}

test('admin cookie is HttpOnly, Secure, host-scoped and SameSite in production', () => {
  const previous = process.env.NODE_ENV
  process.env.NODE_ENV = 'production'
  try {
    const cookie = sessionCookie('a'.repeat(64))
    expect(cookie).toContain('__Host-ydm-session=')
    expect(cookie).toContain('HttpOnly')
    expect(cookie).toContain('Secure')
    expect(cookie).toContain('SameSite=Strict')
    expect(cookie).toContain('Priority=High')
    expect(cookie).not.toContain('Domain=')
    expect(sessionCookie('', 0)).toContain('Max-Age=0')
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV
    else process.env.NODE_ENV = previous
  }
})

test('security boundaries reject spoofed hosts, untrusted proxy IPs and JSON lookalike media types', () => {
  expect(sameOriginMutation({ headers: { origin: 'https://evil.example', host: 'ydm.example', 'x-forwarded-host': 'evil.example' } })).toBe(false)
  expect(sameOriginMutation({ headers: { origin: 'https://ydm.example', host: 'ydm.example', 'x-forwarded-host': 'evil.example' } })).toBe(true)
  expect(isJsonContentType('application/json')).toBe(true)
  expect(isJsonContentType('application/json; charset=UTF-8')).toBe(true)
  expect(isJsonContentType('application/jsonp')).toBe(false)
  expect(isJsonContentType('application/json; charset=iso-8859-1')).toBe(false)
  const previousVercel = process.env.VERCEL
  delete process.env.VERCEL
  expect(clientIp({ headers: { 'x-real-ip': '203.0.113.10', 'x-forwarded-for': '198.51.100.5' }, socket: { remoteAddress: '127.0.0.1' } })).toBe('127.0.0.1')
  process.env.VERCEL = '1'
  expect(clientIp({ headers: { 'x-real-ip': '203.0.113.10', 'x-forwarded-for': '198.51.100.5' }, socket: { remoteAddress: '127.0.0.1' } })).toBe('203.0.113.10')
  if (previousVercel === undefined) delete process.env.VERCEL
  else process.env.VERCEL = previousVercel
})

test('rejects malformed cookies and compares secrets without length-dependent errors', () => {
  const call = request()
  call.req.headers.cookie = 'ydm-session=forged'
  expect(sessionToken(call.req)).toBeNull()
  expect(sameSecret('correct-secret', 'correct-secret')).toBe(true)
  expect(sameSecret('short', 'different-long-secret')).toBe(false)
})

test('unauthenticated session check reveals no credentials', async () => {
  const session = request('GET')
  await auth(session.req, session.res)
  expect(session.result.body).toEqual({ authenticated: false, expiresAt: null, retryAfter: 0 })
})

test('response DTOs expose only the fields needed by each client', () => {
  const row = { id: '1', memberId: 'member-1', name: 'Friend', role: 'Member', gender: 'Male', seniority: 'Junior', photo: 'photo', email: 'private@example.test', phone: 'secret', address: 'private', dateOfBirth: '2000-01-01', focus: 'private', photoName: 'private.jpg', activeYear: '2026', program: 'Bible Quiz', date: '2026-01-01', questionsAnswered: 4, serialNo: 1, programName: 'Quiz', memberName: 'Friend', archivedAt: '2026-02-01', passwordHash: 'never-return' }
  for (const dto of [publicMemberDto(row), publicProgramPointDto(row), publicWeeklyProgramDto(row), publicGalleryPhotoDto(row)]) {
    expect(dto.id).toMatch(/^[a-f0-9]{16}$/u)
    expect(dto.id).not.toBe(row.id)
    expect(dto).not.toHaveProperty('memberId')
    expect(dto).not.toHaveProperty('email')
    expect(dto).not.toHaveProperty('phone')
    expect(dto).not.toHaveProperty('address')
    expect(dto).not.toHaveProperty('passwordHash')
  }
  expect(publicMemberDto(row)).toEqual({ id: expect.any(String), name: 'Friend', role: 'Member', gender: 'Male', seniority: 'Junior', photo: 'photo' })
  expect(publicProgramPointDto(row)).toEqual({ id: expect.any(String), program: 'Bible Quiz', seniority: 'Junior', date: '2026-01-01', questionsAnswered: 4 })
  expect(publicWeeklyProgramDto(row)).toEqual({ id: expect.any(String), date: '2026-01-01', serialNo: 1, programName: 'Quiz', memberName: 'Friend' })
  expect(publicGalleryPhotoDto(row)).toEqual({ id: expect.any(String), photo: 'photo', date: '2026-01-01', description: undefined })
  expect(adminMemberDto(row).id).toBe(row.id)
  expect(adminGalleryPhotoDto(row).id).toBe(row.id)
  expect(adminMemberDto(row)).not.toHaveProperty('passwordHash')
})

test('rejects cross-origin login and malformed JSON', async () => {
  const crossOrigin = request()
  crossOrigin.req.headers.origin = 'https://attacker.test'
  await auth(crossOrigin.req, crossOrigin.res)
  expect(crossOrigin.result.status).toBe(403)
  const malformed = request('POST', '{broken')
  await auth(malformed.req, malformed.res)
  expect(malformed.result.status).toBe(400)
})

test('visitor tracking rejects cross-origin writes before database access', async () => {
  const call = request('POST')
  call.req.headers.origin = 'https://attacker.test'
  await visitors(call.req, call.res)
  expect(call.result.status).toBe(403)
})

test('visitor analytics identifies impossible dates and ignores recognized automation before database access', async () => {
  expect(validVisitorDate('2026-11-10')).toBe(true)
  expect(validVisitorDate('2026-02-29')).toBe(false)
  expect(validVisitorDate('2026-99-99')).toBe(false)
  expect(isAutomatedVisitor('Mozilla/5.0 HeadlessChrome/141.0')).toBe(true)
  expect(isAutomatedVisitor('Mozilla/5.0 Chrome/141.0 Safari/537.36')).toBe(false)

  const bot = request('POST')
  ;(bot.req.headers as Record<string, string>)['user-agent'] = 'Mozilla/5.0 HeadlessChrome/141.0'
  await visitors(bot.req, bot.res)
  expect(bot.result.status).toBe(200)
  expect(bot.result.body).toEqual({ ok: true, ignored: true })
  expect(bot.result.headers['Set-Cookie']).toBeUndefined()
})

test('weekly programs reject impossible dates and use the India ministry year', () => {
  const indiaYear = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', year: 'numeric' }).format(new Date())
  expect(validWeeklyProgramDate(`${indiaYear}-02-30`)).toBe(false)
  expect(validWeeklyProgramDate(`${indiaYear}-12-31`)).toBe(true)
  expect(currentIndiaYearDate(`${indiaYear}-12-31`)).toBe(true)
  expect(currentIndiaYearDate(`${Number(indiaYear) - 1}-12-31`)).toBe(false)
})

test('shared endpoint limiter returns retry guidance after the route limit', async () => {
  const saved = { VERCEL: process.env.VERCEL, DATABASE_URL: process.env.DATABASE_URL, POSTGRES_URL: process.env.POSTGRES_URL }
  delete process.env.VERCEL; delete process.env.DATABASE_URL; delete process.env.POSTGRES_URL
  try {
    const first = request('GET')
    expect(await endpointRateLimited(first.req, first.res, 'security-test-route', 2, 60)).toBe(false)
    const second = request('GET')
    expect(await endpointRateLimited(second.req, second.res, 'security-test-route', 2, 60)).toBe(false)
    const third = request('GET')
    expect(await endpointRateLimited(third.req, third.res, 'security-test-route', 2, 60)).toBe(true)
    expect(third.result.status).toBe(429)
    expect(third.result.headers['Retry-After']).toBe('60')
    expect(third.result.headers['X-RateLimit-Limit']).toBe('2')
  } finally {
    for (const [key, value] of Object.entries(saved)) { if (value === undefined) delete process.env[key]; else process.env[key] = value }
  }
})

test('admin sign-in stays disabled without configured bootstrap credentials', async () => {
  const previous = process.env.ADMIN_PASSWORD
  delete process.env.ADMIN_PASSWORD
  try {
    const call = request('POST', { username: 'admin', password: 'anything' })
    await auth(call.req, call.res)
    expect(call.result.status).toBe(503)
    expect(call.result.headers['Set-Cookie']).toBeUndefined()
  } finally { if (previous !== undefined) process.env.ADMIN_PASSWORD = previous }
})

test('rejects executable images and invalid attendance dates', () => {
  const image = request('POST', { id: 'photo', date: '2026-01-01', photo: 'data:image/svg+xml;base64,PHN2Zz4=' })
  expect(readMutation(image.req, image.res, 'gallery')).toBeNull()
  expect(image.result.status).toBe(400)
  const publicBlob = request('PUT', { id: 'photo', date: '2026-01-01', photo: 'https://example.public.blob.vercel-storage.com/gallery/photo.jpg' })
  expect(readMutation(publicBlob.req, publicBlob.res, 'gallery')).not.toBeNull()
  const privateBlob = request('PUT', { id: 'photo', date: '2026-01-01', photo: 'https://example.private.blob.vercel-storage.com/gallery/photo.jpg' })
  expect(readMutation(privateBlob.req, privateBlob.res, 'gallery')).toBeNull()
  expect(privateBlob.result.status).toBe(400)
  const record = request('POST', { id: 'record', memberId: 'member', name: 'Friend', date: '2026-02-30', present: true })
  expect(readMutation(record.req, record.res, 'attendance')).toBeNull()
  expect(record.result.status).toBe(400)
})

test('rejects oversized member metadata and malformed annual program archives', () => {
  const member = request('POST', { id: 'member', name: 'Friend', photoName: 'x'.repeat(256) })
  expect(readMutation(member.req, member.res, 'members')).toBeNull()
  expect(member.result.status).toBe(400)

  const valid = { id: 'annual-2026', year: '2026', date: '2026-12-31', theme: 'Serve the Lord', themeVerse: 'As for me and my house, we will serve the Lord. — Joshua 24:15', rows: [{ serialNo: 1, programName: 'Bible Quiz', memberName: 'Friend' }] }
  expect(validAnnualProgram(valid)).toBe(true)
  expect(validAnnualProgram({ ...valid, themeVerse: '' })).toBe(false)
  expect(validAnnualProgram({ ...valid, date: '2026-02-30' })).toBe(false)
  expect(validAnnualProgram({ ...valid, rows: [{ ...valid.rows[0], programName: 'x'.repeat(201) }] })).toBe(false)
})

test('public attendance returns aggregates instead of member-level records', async () => {
  const originalFetch = neonConfig.fetchFunction
  const previousDatabaseUrl = process.env.DATABASE_URL
  process.env.DATABASE_URL = 'postgresql://test:test@database.example.test/test'
  neonConfig.fetchFunction = async (_url, init) => {
    const { query } = JSON.parse(String(init?.body))
    let fields: Array<{ name: string; dataTypeID: number }> = []
    let rows: string[][] = []
    if (query.startsWith('INSERT INTO api_rate_limits')) { fields = [{ name: 'count', dataTypeID: 23 }]; rows = [['1']] }
    if (query.startsWith('SELECT COUNT(*)::int AS count FROM members')) { fields = [{ name: 'count', dataTypeID: 23 }]; rows = [['2']] }
    if (query.startsWith('SELECT COUNT(DISTINCT date)::int AS year')) { fields = [{ name: 'year', dataTypeID: 23 }, { name: 'month', dataTypeID: 23 }]; rows = [['3', '1']] }
    if (query.startsWith('SELECT LEFT(attendance.date, 7)')) { fields = [{ name: 'month', dataTypeID: 25 }, { name: 'total', dataTypeID: 23 }, { name: 'present', dataTypeID: 23 }]; rows = [['2026-11', '4', '3']] }
    return new Response(JSON.stringify({ fields, rows }))
  }
  try {
    const call = request('GET')
    ;(call.req as any).query = { year: '2026' }
    await attendance(call.req, call.res)
    expect(call.result.status).toBe(200)
    expect(call.result.body).toEqual({ activeMembers: 2, meetingsThisMonth: 1, meetingsThisYear: 3, yearlyPercentage: 75, months: { '2026-11': 75 } })
    expect(JSON.stringify(call.result.body)).not.toContain('memberId')
    expect(JSON.stringify(call.result.body)).not.toContain('name')
  } finally {
    neonConfig.fetchFunction = originalFetch
    if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL
    else process.env.DATABASE_URL = previousDatabaseUrl
  }
})

test('accepts only declared raster image formats with matching binary signatures', () => {
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL9WQAAAABJRU5ErkJggg=='
  expect(parseImageData(png)).not.toBeNull()
  expect(parseImageData('data:image/png;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==')).toBeNull()
})

test('uses purpose-scoped keyed hashes for IP-derived records', () => {
  const previous = process.env.IP_HASH_SECRET
  process.env.IP_HASH_SECRET = 'test-keyed-ip-hash-secret'
  try {
    const ip = '203.0.113.10'
    expect(hashClientIp(ip, 'visitor-analytics')).not.toBe(createHash('sha256').update(ip).digest('hex'))
    expect(hashClientIp(ip, 'visitor-analytics')).not.toBe(hashClientIp(ip, 'audit-log'))
  } finally { if (previous === undefined) delete process.env.IP_HASH_SECRET; else process.env.IP_HASH_SECRET = previous }
})

test('login uses a bcrypt password_hash in Neon, rate limits attempts, and creates revocable sessions', async () => {
  const originalFetch = neonConfig.fetchFunction
  const originalEnv = { DATABASE_URL: process.env.DATABASE_URL, ADMIN_USERNAME: process.env.ADMIN_USERNAME, ADMIN_PASSWORD: process.env.ADMIN_PASSWORD }
  process.env.DATABASE_URL = 'postgresql://test:test@database.example.test/test'
  process.env.ADMIN_USERNAME = 'test-admin'
  process.env.ADMIN_PASSWORD = 'long-test-password-123456'
  const sessions = new Map<string, { username: string; version: string; expires: string }>()
  const rateLimits = new Map<string, number>()
  const rateLimitExpiries = new Map<string, string>()
  let passwordHash = ''
  const mutations: string[] = []
  neonConfig.fetchFunction = async (_url, init) => {
    const { query, params } = JSON.parse(String(init?.body))
    let fields: Array<{ name: string; dataTypeID: number }> = []
    let rows: string[][] = []
    if (query.startsWith('INSERT INTO api_rate_limits')) {
      const count = (rateLimits.get(params[0]) || 0) + 1
      rateLimits.set(params[0], count)
      const expires = rateLimitExpiries.get(params[0]) || new Date(Date.now() + 7_200_000).toISOString()
      rateLimitExpiries.set(params[0], expires)
      fields = [{ name: 'count', dataTypeID: 23 }, { name: 'expires_at', dataTypeID: 25 }]
      rows = [[String(count), expires]]
    }
    if (query.startsWith('SELECT expires_at FROM api_rate_limits')) {
      fields = [{ name: 'expires_at', dataTypeID: 25 }]
      if ((rateLimits.get(params[0]) || 0) >= 5) rows = [[rateLimitExpiries.get(params[0])!]]
    }
    if (query.startsWith('DELETE FROM api_rate_limits WHERE bucket')) { rateLimits.delete(params[0]); rateLimitExpiries.delete(params[0]) }
    if (query.startsWith('SELECT password_hash FROM admin_credentials')) {
      fields = [{ name: 'password_hash', dataTypeID: 25 }]
      if (passwordHash) rows = [[passwordHash]]
    }
    if (query.startsWith('INSERT INTO admin_credentials')) passwordHash = params[1]
    if (query.startsWith('SELECT username, password_hash FROM admin_credentials')) {
      fields = [{ name: 'username', dataTypeID: 25 }, { name: 'password_hash', dataTypeID: 25 }]
      if (passwordHash) rows = [['test-admin', passwordHash]]
    }
    if (query.startsWith('INSERT INTO admin_sessions')) sessions.set(params[0], { username: params[1], version: params[2], expires: params[3] })
    if (query.startsWith('SELECT expires_at, username, credential_version')) {
      const stored = sessions.get(params[0])
      fields = [{ name: 'expires_at', dataTypeID: 25 }, { name: 'username', dataTypeID: 25 }, { name: 'credential_version', dataTypeID: 25 }]
      if (stored && Date.parse(stored.expires) > Date.now()) rows = [[stored.expires, stored.username, stored.version]]
    }
    if (query.startsWith('DELETE FROM admin_sessions WHERE token_hash')) sessions.delete(params[0])
    if (query.startsWith('DELETE FROM members')) mutations.push(params[0])
    return new Response(JSON.stringify({ fields, rows }))
  }
  try {
    const invalid = request('POST', { username: 'test-admin', password: 'incorrect-password' })
    await auth(invalid.req, invalid.res)
    expect(invalid.result.status).toBe(401)
    const signIn = request('POST', { username: 'test-admin', password: process.env.ADMIN_PASSWORD })
    await auth(signIn.req, signIn.res)
    expect(signIn.result.status).toBe(200)
    expect(signIn.result.body.authenticated).toBe(true)
    expect(await bcrypt.compare(process.env.ADMIN_PASSWORD!, passwordHash)).toBe(true)
    const cookie = signIn.result.headers['Set-Cookie'].split(';')[0]
    expect([...sessions.keys()]).not.toContain(cookie.split('=')[1])
    const mutation = request('DELETE', { id: 'test-member' })
    mutation.req.headers.cookie = cookie
    await members(mutation.req, mutation.res)
    expect(mutation.result.status).toBe(200)
    expect(mutations).toEqual(['test-member'])
    passwordHash = await bcrypt.hash('rotated-test-password-123456', 12)
    const rotated = request('GET'); rotated.req.headers.cookie = cookie
    await auth(rotated.req, rotated.res)
    expect(rotated.result.body.authenticated).toBe(false)
    const logout = request('DELETE'); logout.req.headers.cookie = cookie
    await auth(logout.req, logout.res)
    expect(logout.result.status).toBe(200)
    expect(sessions.size).toBe(0)
    const replay = request('DELETE', { id: 'test-member' }); replay.req.headers.cookie = cookie
    await members(replay.req, replay.res)
    expect(replay.result.status).toBe(401)
    expect(mutations).toHaveLength(1)
    for (let index = 0; index < 4; index += 1) {
      const failed = request('POST', { username: 'test-admin', password: 'bad-password' })
      await auth(failed.req, failed.res)
      expect(failed.result.status).toBe(401)
    }
    const fifthFailure = request('POST', { username: 'test-admin', password: 'bad-password' })
    await auth(fifthFailure.req, fifthFailure.res)
    expect(fifthFailure.result.status).toBe(429)
    expect(fifthFailure.result.headers['Retry-After']).toBe('7200')
    expect(fifthFailure.result.body.retryAfter).toBe(7200)
    const loginBucket = hashClientIp('unknown', 'admin-login-failures')
    expect(rateLimits.get(loginBucket)).toBe(5)
    const correctDuringLock = request('POST', { username: 'test-admin', password: process.env.ADMIN_PASSWORD })
    await auth(correctDuringLock.req, correctDuringLock.res)
    expect(correctDuringLock.result.status).toBe(429)
    const refreshedLock = request('GET')
    await auth(refreshedLock.req, refreshedLock.res)
    expect(rateLimits.get(loginBucket)).toBe(5)
    expect(refreshedLock.result.body.retryAfter).toBeGreaterThan(0)
  } finally {
    neonConfig.fetchFunction = originalFetch
    for (const [key, value] of Object.entries(originalEnv)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
})
