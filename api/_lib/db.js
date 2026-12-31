import { neon } from '@neondatabase/serverless'

let schemaPromise
let memberGenderPromise

export function getSql() {
  const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL || (process.env.PGHOST && process.env.PGUSER && process.env.PGPASSWORD && process.env.PGDATABASE
  ? `postgresql://${encodeURIComponent(process.env.PGUSER)}:${encodeURIComponent(process.env.PGPASSWORD)}@${process.env.PGHOST}/${process.env.PGDATABASE}?sslmode=require`
  : '')
  if (!connectionString) throw new Error('DATABASE_URL or POSTGRES_URL is not configured')
  return neon(connectionString)
}

export async function ensureSchema() {
  if (schemaPromise) return schemaPromise

  const sql = getSql()
  schemaPromise = (async () => {
    await sql`
    CREATE TABLE IF NOT EXISTS members (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'YDM Member',
      email TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      gender TEXT NOT NULL DEFAULT '',
      seniority TEXT NOT NULL DEFAULT '',
      date_of_birth TEXT NOT NULL DEFAULT '',
      focus TEXT NOT NULL DEFAULT '',
      photo TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
    `
    await sql`ALTER TABLE members ADD COLUMN IF NOT EXISTS gender TEXT NOT NULL DEFAULT ''`
    await sql`ALTER TABLE members ADD COLUMN IF NOT EXISTS seniority TEXT NOT NULL DEFAULT ''`
    await sql`ALTER TABLE members ADD COLUMN IF NOT EXISTS photo_name TEXT NOT NULL DEFAULT ''`
    await sql`ALTER TABLE members ADD COLUMN IF NOT EXISTS active_year TEXT NOT NULL DEFAULT ''`
    await sql`CREATE TABLE IF NOT EXISTS yeararchive (year TEXT PRIMARY KEY, payload JSONB NOT NULL, archived_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`
    await sql`
    CREATE TABLE IF NOT EXISTS attendance (
      id TEXT PRIMARY KEY,
      member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      date TEXT NOT NULL,
      present BOOLEAN NOT NULL DEFAULT TRUE,
      note TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(member_id, date)
    )
    `
    await sql`CREATE TABLE IF NOT EXISTS program_points (id TEXT PRIMARY KEY, member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE, name TEXT NOT NULL, program TEXT NOT NULL, seniority TEXT NOT NULL DEFAULT '', date TEXT NOT NULL, questions_answered INTEGER NOT NULL DEFAULT 0 CHECK (questions_answered >= 0 AND questions_answered <= 5), score INTEGER NOT NULL DEFAULT 0 CHECK (score >= 0 AND score <= 5), created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`
    await sql`ALTER TABLE program_points ADD COLUMN IF NOT EXISTS seniority TEXT NOT NULL DEFAULT ''`
    await sql`ALTER TABLE program_points ADD COLUMN IF NOT EXISTS questions_answered INTEGER NOT NULL DEFAULT 0`
    await sql`DELETE FROM program_points duplicate USING program_points original WHERE duplicate.member_id = original.member_id AND duplicate.program = original.program AND duplicate.date = original.date AND (duplicate.created_at, duplicate.id) > (original.created_at, original.id)`
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS program_points_member_program_date_idx ON program_points (member_id, program, date)`
    await sql`CREATE TABLE IF NOT EXISTS weekly_programs (id TEXT PRIMARY KEY, date TEXT NOT NULL, serial_no INTEGER NOT NULL CHECK (serial_no >= 1 AND serial_no <= 15), program_name TEXT NOT NULL, member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE, member_name TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), UNIQUE(date, serial_no))`
    await sql`ALTER TABLE weekly_programs ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ`
    await sql`CREATE TABLE IF NOT EXISTS annual_programs (id TEXT PRIMARY KEY, year TEXT NOT NULL, program_date TEXT NOT NULL, theme TEXT NOT NULL, rows JSONB NOT NULL, archived_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`
    await sql`ALTER TABLE annual_programs ADD COLUMN IF NOT EXISTS theme_verse TEXT NOT NULL DEFAULT ''`
    await sql`CREATE TABLE IF NOT EXISTS audience_participant_sheets (id TEXT PRIMARY KEY, year TEXT NOT NULL, program_name TEXT NOT NULL, event_date TEXT NOT NULL, image_url TEXT NOT NULL, archived_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`
    await sql`CREATE INDEX IF NOT EXISTS audience_participant_sheets_year_date_idx ON audience_participant_sheets (year DESC, event_date DESC, archived_at DESC)`
    await sql`CREATE TABLE IF NOT EXISTS prizes (id TEXT PRIMARY KEY, member_id TEXT NOT NULL, member_name TEXT NOT NULL, category TEXT NOT NULL, prize_name TEXT NOT NULL, place TEXT NOT NULL DEFAULT '', prize_date TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`
    await sql`CREATE INDEX IF NOT EXISTS prizes_date_created_idx ON prizes (prize_date DESC, created_at DESC)`
    await sql`
    CREATE TABLE IF NOT EXISTS system_metadata (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )
    `
    await sql`INSERT INTO system_metadata (key, value) VALUES ('total_website_visitors', '0') ON CONFLICT (key) DO NOTHING`
    await sql`
    CREATE TABLE IF NOT EXISTS website_visitor_ips (
      ip_hash TEXT PRIMARY KEY,
      country TEXT NOT NULL DEFAULT '',
      region TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      latitude TEXT NOT NULL DEFAULT '',
      longitude TEXT NOT NULL DEFAULT '',
      timezone TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
    `
    await sql`ALTER TABLE website_visitor_ips ADD COLUMN IF NOT EXISTS country TEXT NOT NULL DEFAULT ''`
    await sql`ALTER TABLE website_visitor_ips ADD COLUMN IF NOT EXISTS region TEXT NOT NULL DEFAULT ''`
    await sql`ALTER TABLE website_visitor_ips ADD COLUMN IF NOT EXISTS city TEXT NOT NULL DEFAULT ''`
    await sql`ALTER TABLE website_visitor_ips ADD COLUMN IF NOT EXISTS latitude TEXT NOT NULL DEFAULT ''`
    await sql`ALTER TABLE website_visitor_ips ADD COLUMN IF NOT EXISTS longitude TEXT NOT NULL DEFAULT ''`
    await sql`ALTER TABLE website_visitor_ips ADD COLUMN IF NOT EXISTS timezone TEXT NOT NULL DEFAULT ''`
    await sql`
    CREATE TABLE IF NOT EXISTS website_visitor_hours (
      hour_key TEXT NOT NULL,
      ip_hash TEXT NOT NULL,
      device_type TEXT NOT NULL DEFAULT 'unknown',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (hour_key, ip_hash)
    )
    `
    await sql`ALTER TABLE website_visitor_hours ADD COLUMN IF NOT EXISTS device_type TEXT NOT NULL DEFAULT 'unknown'`
    await sql`ALTER TABLE website_visitor_hours ADD COLUMN IF NOT EXISTS country TEXT NOT NULL DEFAULT ''`
    await sql`ALTER TABLE website_visitor_hours ADD COLUMN IF NOT EXISTS region TEXT NOT NULL DEFAULT ''`
    await sql`ALTER TABLE website_visitor_hours ADD COLUMN IF NOT EXISTS city TEXT NOT NULL DEFAULT ''`
    await sql`ALTER TABLE website_visitor_hours ADD COLUMN IF NOT EXISTS latitude TEXT NOT NULL DEFAULT ''`
    await sql`ALTER TABLE website_visitor_hours ADD COLUMN IF NOT EXISTS longitude TEXT NOT NULL DEFAULT ''`
    await sql`ALTER TABLE website_visitor_hours ADD COLUMN IF NOT EXISTS timezone TEXT NOT NULL DEFAULT ''`
    await sql`
    CREATE TABLE IF NOT EXISTS website_visitors (
      visitor_hash TEXT PRIMARY KEY,
      ip_hash TEXT NOT NULL DEFAULT '',
      country TEXT NOT NULL DEFAULT '',
      region TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      latitude TEXT NOT NULL DEFAULT '',
      longitude TEXT NOT NULL DEFAULT '',
      timezone TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
    `
    await sql`
    CREATE TABLE IF NOT EXISTS website_visitor_activity (
      hour_key TEXT NOT NULL,
      visitor_hash TEXT NOT NULL,
      ip_hash TEXT NOT NULL DEFAULT '',
      device_type TEXT NOT NULL DEFAULT 'unknown',
      country TEXT NOT NULL DEFAULT '',
      region TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      latitude TEXT NOT NULL DEFAULT '',
      longitude TEXT NOT NULL DEFAULT '',
      timezone TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (hour_key, visitor_hash)
    )
    `
    // Preserve pre-browser-ID analytics as transitional identities. The first
    // browser seen from that IP claims the identity without increasing totals.
    await sql`INSERT INTO website_visitors (visitor_hash, ip_hash, country, region, city, latitude, longitude, timezone, created_at, last_seen_at)
      SELECT 'legacy-ip:' || ip_hash, ip_hash, country, region, city, latitude, longitude, timezone, created_at, created_at
      FROM website_visitor_ips legacy
      WHERE NOT EXISTS (SELECT 1 FROM website_visitors current WHERE current.ip_hash=legacy.ip_hash)
      ON CONFLICT (visitor_hash) DO NOTHING`
    await sql`INSERT INTO website_visitor_activity (hour_key, visitor_hash, ip_hash, device_type, country, region, city, latitude, longitude, timezone, created_at)
      SELECT legacy.hour_key, 'legacy-ip:' || legacy.ip_hash, legacy.ip_hash, legacy.device_type, legacy.country, legacy.region, legacy.city, legacy.latitude, legacy.longitude, legacy.timezone, legacy.created_at
      FROM website_visitor_hours legacy
      WHERE EXISTS (SELECT 1 FROM website_visitors current WHERE current.visitor_hash='legacy-ip:' || legacy.ip_hash)
      ON CONFLICT (hour_key, visitor_hash) DO NOTHING`
    await sql`CREATE INDEX IF NOT EXISTS website_visitors_ip_hash_idx ON website_visitors (ip_hash)`
    await sql`CREATE INDEX IF NOT EXISTS website_visitor_activity_created_idx ON website_visitor_activity (created_at DESC)`
    await sql`
    CREATE TABLE IF NOT EXISTS gallery_photos (
      id TEXT PRIMARY KEY,
      photo TEXT NOT NULL,
      date TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
    `
    await sql`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor TEXT NOT NULL DEFAULT '',
      action TEXT NOT NULL,
      entity TEXT NOT NULL,
      entity_id TEXT NOT NULL DEFAULT '',
      summary TEXT NOT NULL DEFAULT '',
      ip_hash TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
    `
    await sql`CREATE INDEX IF NOT EXISTS audit_logs_created_at_idx ON audit_logs (created_at DESC)`
    await sql`ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS ip_address TEXT NOT NULL DEFAULT ''`
    await sql`CREATE INDEX IF NOT EXISTS attendance_date_created_idx ON attendance (date DESC, created_at DESC)`
    await sql`CREATE INDEX IF NOT EXISTS gallery_photos_date_created_idx ON gallery_photos (date DESC, created_at DESC)`
    await sql`CREATE INDEX IF NOT EXISTS visitor_hours_created_at_idx ON website_visitor_hours (created_at DESC)`
    const activeYear = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', year: 'numeric' }).format(new Date())
    await sql`UPDATE members SET active_year = ${activeYear} WHERE active_year = ''`
    // Annual rollover is deliberately idempotent. Historical ministry rows are
    // copied into one protected snapshot before their live rows are removed.
    // This keeps year-scoped active tables current-year-only and prevents FK
    // cascades from losing attendance/points when old members are retired.
    // Gallery photos are intentionally permanent public content. Restore any
    // photos captured by an earlier archive version while retaining the snapshot.
    await sql`INSERT INTO gallery_photos (id,photo,date,description)
      SELECT photo.id,photo.photo,photo.date,photo.description
      FROM yeararchive archive
      CROSS JOIN LATERAL jsonb_to_recordset(COALESCE(archive.payload->'gallery','[]'::jsonb)) AS photo(id TEXT,photo TEXT,date TEXT,description TEXT)
      ON CONFLICT (id) DO NOTHING`
    const previousYears = await sql`SELECT DISTINCT year FROM (
      SELECT active_year AS year FROM members WHERE active_year <> ${activeYear}
      UNION SELECT LEFT(date, 4) FROM attendance WHERE LEFT(date, 4) <> ${activeYear}
      UNION SELECT LEFT(date, 4) FROM program_points WHERE LEFT(date, 4) <> ${activeYear}
      UNION SELECT LEFT(date, 4) FROM weekly_programs WHERE LEFT(date, 4) <> ${activeYear}
      UNION SELECT LEFT(prize_date, 4) FROM prizes WHERE LEFT(prize_date, 4) <> ${activeYear}
    ) years WHERE year ~ '^[0-9]{4}$' AND year < ${activeYear}`
    for (const row of previousYears) {
      const year = String(row.year)
      const exists = await sql`SELECT 1 FROM yeararchive WHERE year=${year}`
      if (exists[0]) {
        // A year archive may already have been created from attendance or
        // program points before weekly programs for that year are processed.
        // Merge those rows into the existing protected payload instead of
        // leaving completed-year programs in the active table.
        const weekly = await sql`SELECT id,date,serial_no AS "serialNo",program_name AS "programName",member_id AS "memberId",member_name AS "memberName",archived_at AS "archivedAt" FROM weekly_programs WHERE LEFT(date,4)=${year}`
        if (weekly.length) {
          const weeklyPayload = JSON.stringify(weekly)
          await sql`UPDATE yeararchive SET payload=jsonb_set(payload, '{weekly}', COALESCE(payload->'weekly', '[]'::jsonb) || ${weeklyPayload}::jsonb) WHERE year=${year}`
          await sql`DELETE FROM weekly_programs WHERE LEFT(date,4)=${year}`
        }
        const prizes = await sql`SELECT id,member_id AS "memberId",member_name AS "memberName",category,prize_name AS "prizeName",place,prize_date AS date,note FROM prizes WHERE LEFT(prize_date,4)=${year}`
        if (prizes.length) {
          await sql`UPDATE yeararchive SET payload=jsonb_set(payload, '{prizes}', COALESCE(payload->'prizes', '[]'::jsonb) || ${JSON.stringify(prizes)}::jsonb) WHERE year=${year}`
          await sql`DELETE FROM prizes WHERE LEFT(prize_date,4)=${year}`
        }
        continue
      }
      const [members, attendance, points, weekly, prizes, attendanceUpdated] = await Promise.all([
        sql`SELECT id,name,role,email,phone,address,gender,seniority,date_of_birth AS "dateOfBirth",focus,photo,photo_name AS "photoName",active_year AS "activeYear" FROM members WHERE active_year=${year}`,
        sql`SELECT id,member_id AS "memberId",name,date,present,note FROM attendance WHERE LEFT(date,4)=${year}`,
        sql`SELECT id,member_id AS "memberId",name,program,seniority,date,questions_answered AS "questionsAnswered",score FROM program_points WHERE LEFT(date,4)=${year}`,
        sql`SELECT id,date,serial_no AS "serialNo",program_name AS "programName",member_id AS "memberId",member_name AS "memberName",archived_at AS "archivedAt" FROM weekly_programs WHERE LEFT(date,4)=${year}`,
        sql`SELECT id,member_id AS "memberId",member_name AS "memberName",category,prize_name AS "prizeName",place,prize_date AS date,note FROM prizes WHERE LEFT(prize_date,4)=${year}`,
        sql`SELECT value FROM system_metadata WHERE key='attendance_last_updated'`,
      ])
      const lastUpdated = attendanceUpdated[0]?.value
      const updatedDate = typeof lastUpdated === 'string' ? new Date(lastUpdated) : null
      const attendanceLastUpdated = updatedDate && Number.isFinite(updatedDate.getTime()) && new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', year: 'numeric' }).format(updatedDate) === year ? lastUpdated : null
      const payload = JSON.stringify({ year, members, attendance, points, weekly, prizes, attendanceLastUpdated, certificates: { source: 'attendance-and-program-points' }, cakeCover: { year } })
      await sql`INSERT INTO yeararchive (year,payload) VALUES (${year},${payload}::jsonb)`
      await sql`DELETE FROM attendance WHERE LEFT(date,4)=${year}`
      await sql`DELETE FROM program_points WHERE LEFT(date,4)=${year}`
      await sql`DELETE FROM weekly_programs WHERE LEFT(date,4)=${year}`
      await sql`DELETE FROM prizes WHERE LEFT(prize_date,4)=${year}`
      await sql`DELETE FROM members WHERE active_year=${year}`
    }
  })().catch((error) => {
    schemaPromise = undefined
    throw error
  })

  return schemaPromise
}

export async function ensureMemberGenderColumn() {
  // Member reads are also a normal entry point, so they must trigger the
  // same year-boundary rollover as every other database endpoint.
  await ensureSchema()
  if (memberGenderPromise) return memberGenderPromise
  const sql = getSql()
  const activeYear = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', year: 'numeric' }).format(new Date())
  memberGenderPromise = (async () => {
    await sql`ALTER TABLE members ADD COLUMN IF NOT EXISTS gender TEXT NOT NULL DEFAULT ''`
    await sql`ALTER TABLE members ADD COLUMN IF NOT EXISTS active_year TEXT NOT NULL DEFAULT ''`
    // Existing members belong to the active ministry year at the time this
    // annual archive feature is introduced. Future years receive their own tag.
    await sql`UPDATE members SET active_year = ${activeYear} WHERE active_year = ''`
  })().catch((error) => {
    memberGenderPromise = undefined
    throw error
  })
  return memberGenderPromise
}

export function sendError(res, error) {
  console.error('Database request failed')
  res.status(500).json({ error: 'Database request failed' })
}
