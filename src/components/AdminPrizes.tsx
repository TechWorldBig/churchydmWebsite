import { useEffect, useMemo, useState } from 'react'
import { Award, BookOpen, CalendarCheck2, Download, Music, RefreshCw, ShieldCheck, Trophy, Users } from 'lucide-react'
import { getAttendance, getMembers, getProgramPoints } from '../data/api'
import { currentYearDateBounds } from '../data/dateBounds'
import { getCertificateAwards } from '../data/certificates'
import { ydmRoleCategories } from '../data/memberRoles'
import { downloadHtmlPdf } from '../data/pdf'
import { formatPercentage } from '../data/programPoints'
import type { AttendanceRecord, Member, ProgramPoint } from '../data/memberStore'

const PROGRAMS = ['Bible Quiz', 'Bible Reference', 'Song Survey'] as const
type ProgramName = typeof PROGRAMS[number]

type RolePrizeEntry = {
  id: string
  member: Member
  role: string
}

type AttendancePrizeEntry = {
  id: string
  member: Member
  rank: 1 | 2
  present: number
  totalMeetings: number
  percentage: number
}

type ProgramPrizeEntry = {
  id: string
  member: Member
  program: ProgramName
  rank: 1 | 2
  level: string
  score: number
}

const ROLE_ORDER = ['Pastor', ...ydmRoleCategories.filter(role => role !== 'YDM Member' && role !== 'YDM Child')]
const LEVEL_ORDER = ['Kutties', 'Junior', 'Senior']

const normalizeRole = (role: string) =>
  role.trim().toLowerCase().replace(/[-_/]+/g, ' ').replace(/\s+/g, ' ').replace(/^ydm\s+/u, '')

const isExcludedRole = (role: string) => {
  const normalized = normalizeRole(role)
  return !normalized || normalized === 'member' || normalized === 'members' || normalized === 'child' || normalized === 'children' || normalized.includes('children')
}

const roleSortIndex = (role: string) => {
  const normalized = normalizeRole(role)
  const index = ROLE_ORDER.findIndex(item => normalizeRole(item) === normalized)
  return index === -1 ? ROLE_ORDER.length : index
}

const levelSortIndex = (level: string) => {
  const index = LEVEL_ORDER.findIndex(item => item.toLowerCase() === level.trim().toLowerCase())
  return index === -1 ? LEVEL_ORDER.length : index
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>'"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character] || character)

function getRoleEntries(members: Member[]): RolePrizeEntry[] {
  return members
    .filter(member => !isExcludedRole(member.role))
    .map(member => ({ id: `role-${member.id}`, member, role: member.role.trim() }))
    .sort((a, b) => roleSortIndex(a.role) - roleSortIndex(b.role) || a.role.localeCompare(b.role) || a.member.name.localeCompare(b.member.name))
}

function getAttendanceWinners(members: Member[], records: AttendanceRecord[], year: string): { totalMeetings: number; winners: AttendancePrizeEntry[] } {
  const yearRecords = records.filter(record => record.date.startsWith(`${year}-`))
  const meetingDates = [...new Set(yearRecords.map(record => record.date))]
  if (!meetingDates.length) return { totalMeetings: 0, winners: [] }

  const byMemberDate = new Map<string, boolean>()
  for (const record of yearRecords) {
    byMemberDate.set(`${record.memberId}|${record.date}`, record.present)
  }

  const ranked = members.map(member => {
    let present = 0
    for (const date of meetingDates) {
      if (byMemberDate.get(`${member.id}|${date}`) === true) present += 1
    }
    return { member, present }
  })
    .filter(entry => entry.present > 0)
    .sort((a, b) => b.present - a.present || a.member.name.localeCompare(b.member.name) || a.member.id.localeCompare(b.member.id))

  const distinctCounts = [...new Set(ranked.map(entry => entry.present))].slice(0, 2)
  const winners: AttendancePrizeEntry[] = []
  for (const entry of ranked) {
    const rank = distinctCounts.indexOf(entry.present) + 1
    if (rank !== 1 && rank !== 2) continue
    winners.push({
      id: `attendance-${year}-${entry.member.id}`,
      member: entry.member,
      rank,
      present: entry.present,
      totalMeetings: meetingDates.length,
      percentage: (entry.present / meetingDates.length) * 100,
    })
  }
  return { totalMeetings: meetingDates.length, winners }
}

function getProgramWinners(members: Member[], records: AttendanceRecord[], points: ProgramPoint[], year: string): Record<ProgramName, ProgramPrizeEntry[]> {
  const grouped: Record<ProgramName, ProgramPrizeEntry[]> = {
    'Bible Quiz': [],
    'Bible Reference': [],
    'Song Survey': [],
  }
  const awards = getCertificateAwards(members, records, points, year)
  for (const award of awards) {
    if (award.kind !== 'program') continue
    const rank: 1 | 2 | null = award.title.startsWith('First place · ') ? 1 : award.title.startsWith('Second place · ') ? 2 : null
    if (!rank) continue
    const program = award.title.replace(/^(First|Second) place · /u, '') as ProgramName
    if (!PROGRAMS.includes(program)) continue
    const scoreMatch = /^(\d+)/u.exec(award.detail)
    grouped[program].push({
      id: award.id,
      member: award.member,
      program,
      rank,
      level: award.member.seniority || 'General',
      score: scoreMatch ? Number(scoreMatch[1]) : 0,
    })
  }
  for (const program of PROGRAMS) {
    grouped[program].sort((a, b) =>
      levelSortIndex(a.level) - levelSortIndex(b.level)
      || a.level.localeCompare(b.level)
      || a.rank - b.rank
      || b.score - a.score
      || a.member.name.localeCompare(b.member.name),
    )
  }
  return grouped
}

function placeBadge(rank: 1 | 2) {
  return rank === 1
    ? <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-black text-amber-800"><Trophy size={12} /> 1st</span>
    : <span className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-xs font-black text-slate-700"><Award size={12} /> 2nd</span>
}

function buildPrizeListHtml(params: {
  year: string
  roles: RolePrizeEntry[]
  attendance: AttendancePrizeEntry[]
  totalMeetings: number
  programs: Record<ProgramName, ProgramPrizeEntry[]>
}) {
  const { year, roles, attendance, totalMeetings, programs } = params
  const generatedOn = new Intl.DateTimeFormat('en-IN', { dateStyle: 'long', timeZone: 'Asia/Kolkata' }).format(new Date())
  const totalCount = roles.length + attendance.length + PROGRAMS.reduce((sum, name) => sum + programs[name].length, 0)

  const rankPill = (rank: 1 | 2) =>
    rank === 1
      ? '<span class="badge first">1st Prize</span>'
      : '<span class="badge second">2nd Prize</span>'

  const roleRows = roles.length
    ? roles.map((item, idx) => `<tr><td class="num">${idx + 1}</td><td><b>${escapeHtml(item.role)}</b></td><td>${escapeHtml(item.member.name)}</td><td>${escapeHtml(item.member.seniority || '—')}</td></tr>`).join('')
    : '<tr><td colspan="4" class="empty">No YDM role holders recorded.</td></tr>'

  const attendanceRows = attendance.length
    ? attendance.map(item => `<tr><td class="place">${rankPill(item.rank)}</td><td><b>${escapeHtml(item.member.name)}</b></td><td>${escapeHtml(item.member.seniority || '—')}</td><td>${item.present} / ${item.totalMeetings} meetings (${formatPercentage(item.percentage)})</td></tr>`).join('')
    : `<tr><td colspan="4" class="empty">No attendance records found for ${escapeHtml(year)}.</td></tr>`

  const programSections = PROGRAMS.map(name => {
    const entries = programs[name]
    const rows = entries.length
      ? entries.map(item => `<tr><td class="place">${rankPill(item.rank)}</td><td><b>${escapeHtml(item.member.name)}</b></td><td>${escapeHtml(item.level)}</td><td>${item.score} point${item.score === 1 ? '' : 's'}</td></tr>`).join('')
      : `<tr><td colspan="4" class="empty">No ${escapeHtml(name)} winners for ${escapeHtml(year)}.</td></tr>`
    return `<section class="block"><h2>${escapeHtml(name)} · 1st &amp; 2nd Prize <span>${entries.length}</span></h2><table><thead><tr><th class="place">Place</th><th>Member name</th><th>Group</th><th>Points</th></tr></thead><tbody>${rows}</tbody></table></section>`
  }).join('')

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
@page{size:A4 portrait;margin:10mm}*{box-sizing:border-box}body{margin:0;background:#fff;font-family:"Segoe UI",Arial,sans-serif;color:#12352d}
.page{position:relative;border:1.5px solid #c9a64a;padding:26px 30px;background:linear-gradient(180deg,#f6fbf8 0,#fff 180px)}
.page:before{content:"";position:absolute;inset:6px;border:1px solid #e8d9a8;pointer-events:none}
.header{display:grid;grid-template-columns:72px 1fr 72px;align-items:center;gap:14px;padding-bottom:14px;border-bottom:2px solid #0b5b49}
.logo{width:68px;height:68px;object-fit:contain}
.identity{text-align:center}
.praise{font-size:10px;font-weight:800;letter-spacing:1.8px;text-transform:uppercase;color:#8b6a1c}
.church{margin-top:4px;font-family:Georgia,"Times New Roman",serif;font-size:19px;font-weight:700;color:#071f19}
.ministry{margin-top:2px;font-size:10px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:#0b5b49}
.year-mark{text-align:right;font-family:Georgia,"Times New Roman",serif;font-size:26px;font-weight:700;color:#0b5b49}
h1{margin:16px 0 4px;text-align:center;font-family:Georgia,"Times New Roman",serif;font-size:24px;color:#071f19}
.subtitle{margin:0 0 16px;text-align:center;font-size:11px;color:#526c62}
.summary{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin-bottom:18px}
.metric{background:#edf7f1;border:1px solid #c7dfd4;padding:8px 6px;text-align:center;border-radius:6px}
.metric b{display:block;font-size:18px;color:#071f19}.metric span{display:block;font-size:8px;text-transform:uppercase;letter-spacing:.6px;color:#526c62;margin-top:2px}
.block{margin-top:16px;break-inside:avoid}
h2{display:flex;justify-content:space-between;align-items:center;margin:0 0 6px;padding:6px 10px;background:#071f19;color:#fff;font-size:11.5px;letter-spacing:.5px;text-transform:uppercase;border-radius:4px 4px 0 0}
h2 span{background:#e3bc62;color:#071f19;padding:1px 7px;border-radius:99px;font-size:10px;font-weight:800}
table{width:100%;border-collapse:collapse;font-size:10.5px}
th{background:#edf7f1;color:#12352d;text-align:left;padding:6px 9px;border:1px solid #d5e2dc;font-size:9px;letter-spacing:.5px;text-transform:uppercase}
td{border:1px solid #dce6e1;padding:6px 9px;vertical-align:middle}
tbody tr:nth-child(even){background:#f9fbfa}
.num{width:42px;text-align:center;color:#526c62}
.place{width:96px}
.badge{display:inline-block;padding:2px 8px;border-radius:99px;font-size:9px;font-weight:800;letter-spacing:.3px;text-transform:uppercase}
.badge.first{background:#fef3c7;border:1px solid #d97706;color:#92400e}
.badge.second{background:#f1f5f9;border:1px solid #94a3b8;color:#334155}
.empty{text-align:center;color:#64748b;font-style:italic;padding:10px}
.signatures{display:flex;justify-content:space-between;gap:40px;margin-top:42px;padding:0 10px;break-inside:avoid}
.sig{width:170px;border-top:1px solid #315a50;padding-top:6px;text-align:center;font-size:10px;font-weight:700;color:#315a50}
footer{margin-top:18px;border-top:1px solid #d5e2dc;padding-top:8px;text-align:center;font-size:8.5px;color:#64748b;letter-spacing:.4px}
</style></head><body><main class="page">
<header class="header"><img class="logo" src="/annual-program-logo.png" alt="JSC YDM logo"><div class="identity"><div class="praise">Praise the Lord</div><div class="church">JSC Church, Kollemcode</div><div class="ministry">Youth Divine Movement</div></div><div class="year-mark">${escapeHtml(year)}</div></header>
<h1>Annual Prize List</h1>
<p class="subtitle">YDM Roles, Attendance (1st &amp; 2nd), Bible Quiz, Bible Reference &amp; Song Survey · ${totalMeetings} recorded meeting${totalMeetings === 1 ? '' : 's'}</p>
<div class="summary">
<div class="metric"><b>${roles.length}</b><span>YDM Roles</span></div>
<div class="metric"><b>${attendance.length}</b><span>Attendance</span></div>
<div class="metric"><b>${programs['Bible Quiz'].length}</b><span>Bible Quiz</span></div>
<div class="metric"><b>${programs['Bible Reference'].length}</b><span>Reference</span></div>
<div class="metric"><b>${programs['Song Survey'].length}</b><span>Song Survey</span></div>
<div class="metric"><b>${totalCount}</b><span>Total</span></div>
</div>
<section class="block"><h2>YDM Roles <span>${roles.length}</span></h2><table><thead><tr><th class="num">#</th><th>Role</th><th>Member name</th><th>Group</th></tr></thead><tbody>${roleRows}</tbody></table></section>
<section class="block"><h2>Attendance · 1st &amp; 2nd Prize <span>${attendance.length}</span></h2><table><thead><tr><th class="place">Place</th><th>Member name</th><th>Group</th><th>Attendance</th></tr></thead><tbody>${attendanceRows}</tbody></table></section>
${programSections}
<div class="signatures"><div class="sig">YDM President</div><div class="sig">Church Pastor</div></div>
<footer>JSC Youth Divine Movement · Annual Prize List ${escapeHtml(year)} · Generated on ${escapeHtml(generatedOn)}</footer>
</main></body></html>`
}

export default function AdminPrizes() {
  const currentYear = currentYearDateBounds().min.slice(0, 4)
  const [members, setMembers] = useState<Member[]>([])
  const [records, setRecords] = useState<AttendanceRecord[]>([])
  const [points, setPoints] = useState<ProgramPoint[]>([])
  const [year, setYear] = useState(currentYear)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [downloading, setDownloading] = useState(false)
  const [downloadError, setDownloadError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const [savedMembers, savedRecords, savedPoints] = await Promise.all([getMembers(), getAttendance(), getProgramPoints()])
      setMembers(savedMembers)
      setRecords(savedRecords)
      setPoints(savedPoints)
    } catch {
      setError('Could not load prize list data. Check the connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  const years = useMemo(
    () => [...new Set([year, currentYear, ...records.map(row => row.date.slice(0, 4)), ...points.map(row => row.date.slice(0, 4))])].filter(value => /^\d{4}$/u.test(value)).sort((a, b) => b.localeCompare(a)),
    [currentYear, points, records, year],
  )

  const roleEntries = useMemo(() => getRoleEntries(members), [members])
  const { totalMeetings, winners: attendanceWinners } = useMemo(() => getAttendanceWinners(members, records, year), [members, records, year])
  const programWinners = useMemo(() => getProgramWinners(members, records, points, year), [members, records, points, year])
  const totalPrizes = roleEntries.length + attendanceWinners.length + PROGRAMS.reduce((sum, name) => sum + programWinners[name].length, 0)

  const handleDownloadPdf = async () => {
    if (downloading) return
    setDownloading(true)
    setDownloadError('')
    try {
      const html = buildPrizeListHtml({
        year,
        roles: roleEntries,
        attendance: attendanceWinners,
        totalMeetings,
        programs: programWinners,
      })
      await downloadHtmlPdf(html, `ydm-prize-list-${year}.pdf`, 'a4')
    } catch {
      setDownloadError('The prize list PDF could not be created. Please try again.')
    } finally {
      setDownloading(false)
    }
  }

  return (
    <section className="soft-card" aria-labelledby="admin-prize-list-title">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="grid h-[4.5rem] w-[4.5rem] shrink-0 place-items-center rounded-[1.25rem] border border-amber-200 bg-gradient-to-br from-amber-50 to-[#e3bc62] text-[#6b4e0c] shadow-[0_5px_0_#c99c31,0_12px_18px_rgba(7,31,25,.12)]">
            <Trophy size={34} />
          </span>
          <div>
            <p className="eyebrow">Annual recognition</p>
            <h2 id="admin-prize-list-title" className="mt-1 text-2xl font-black">Prize list · {year}</h2>
            <p className="mt-1 max-w-3xl text-sm text-slate-500">
              Automatic summary of all YDM office roles and the 1st &amp; 2nd place winners in Attendance, Bible Quiz, Bible Reference and Song Survey.
            </p>
          </div>
        </div>
        <button type="button" onClick={() => void load()} className="secondary-dark-btn shrink-0" disabled={loading}>
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      <div className="mt-5 flex flex-wrap items-end gap-3">
        <label className="field-label max-w-[180px]">
          Year
          <select className="field mt-1" value={year} onChange={event => setYear(event.target.value)}>
            {years.map(value => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
        <p className="pb-2 text-sm text-slate-500">
          Equal scores share the same place. Program winners are grouped by Kutties, Junior and Senior.
        </p>
      </div>

      {error && <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-3 text-sm font-semibold text-rose-700">{error}</p>}

      {loading ? (
        <p role="status" className="mt-8 text-sm text-slate-500">Loading prize list…</p>
      ) : error ? null : (
        <>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <SummaryCard icon={<ShieldCheck size={17} />} label="YDM Roles" value={roleEntries.length} />
            <SummaryCard icon={<CalendarCheck2 size={17} />} label="Attendance" value={attendanceWinners.length} />
            <SummaryCard icon={<BookOpen size={17} />} label="Bible Quiz" value={programWinners['Bible Quiz'].length} />
            <SummaryCard icon={<BookOpen size={17} />} label="Bible Reference" value={programWinners['Bible Reference'].length} />
            <SummaryCard icon={<Music size={17} />} label="Song Survey" value={programWinners['Song Survey'].length} />
            <SummaryCard icon={<Users size={17} />} label="Total Entries" value={totalPrizes} highlight />
          </div>

          <div className="mt-7 space-y-6">
            <PrizeTableCard
              title="YDM Roles"
              subtitle="All current ministry office holders and leadership roles"
              count={roleEntries.length}
              icon={<ShieldCheck size={18} />}
              empty="No YDM role holders are saved yet."
              ariaLabel="YDM roles prize list"
            >
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-[.1em] text-slate-500">
                  <tr>
                    <th className="w-14 px-4 py-3 text-center">#</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Member name</th>
                    <th className="px-4 py-3">Group</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {roleEntries.map((item, index) => (
                    <tr key={item.id}>
                      <td className="px-4 py-3 text-center font-semibold text-slate-400">{index + 1}</td>
                      <td className="px-4 py-3 font-bold text-emerald-900">{item.role}</td>
                      <td className="px-4 py-3 font-bold text-slate-900">{item.member.name}</td>
                      <td className="px-4 py-3 text-slate-600">{item.member.seniority || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </PrizeTableCard>

            <PrizeTableCard
              title="Attendance · 1st & 2nd"
              subtitle={`Top two attendance totals out of ${totalMeetings} recorded meeting${totalMeetings === 1 ? '' : 's'} in ${year}`}
              count={attendanceWinners.length}
              icon={<CalendarCheck2 size={18} />}
              empty={`No attendance records found for ${year}.`}
              ariaLabel="Attendance 1st and 2nd prize list"
            >
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-[.1em] text-slate-500">
                  <tr>
                    <th className="w-28 px-4 py-3">Place</th>
                    <th className="px-4 py-3">Member name</th>
                    <th className="px-4 py-3">Group</th>
                    <th className="px-4 py-3">Attendance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {attendanceWinners.map(item => (
                    <tr key={item.id}>
                      <td className="px-4 py-3">{placeBadge(item.rank)}</td>
                      <td className="px-4 py-3 font-bold text-slate-900">{item.member.name}</td>
                      <td className="px-4 py-3 text-slate-600">{item.member.seniority || '—'}</td>
                      <td className="px-4 py-3 text-slate-700">{item.present} / {item.totalMeetings} meetings ({formatPercentage(item.percentage)})</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </PrizeTableCard>

            {PROGRAMS.map(programName => {
              const entries = programWinners[programName]
              const icon = programName === 'Song Survey' ? <Music size={18} /> : <BookOpen size={18} />
              return (
                <PrizeTableCard
                  key={programName}
                  title={`${programName} · 1st & 2nd`}
                  subtitle={`First and second place winners in ${programName} for ${year}`}
                  count={entries.length}
                  icon={icon}
                  empty={`No ${programName} winners recorded for ${year}.`}
                  ariaLabel={`${programName} 1st and 2nd prize list`}
                >
                  <table className="w-full min-w-[600px] text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase tracking-[.1em] text-slate-500">
                      <tr>
                        <th className="w-28 px-4 py-3">Place</th>
                        <th className="px-4 py-3">Member name</th>
                        <th className="px-4 py-3">Group</th>
                        <th className="px-4 py-3">Points</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {entries.map(item => (
                        <tr key={item.id}>
                          <td className="px-4 py-3">{placeBadge(item.rank)}</td>
                          <td className="px-4 py-3 font-bold text-slate-900">{item.member.name}</td>
                          <td className="px-4 py-3 text-slate-600">{item.level}</td>
                          <td className="px-4 py-3 font-semibold text-emerald-900">{item.score} point{item.score === 1 ? '' : 's'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </PrizeTableCard>
              )
            })}
          </div>

          <div className="mt-8 flex flex-col gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/60 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-black text-slate-900">Download full prize list ({year})</p>
              <p className="mt-0.5 text-sm text-slate-600">
                Includes {roleEntries.length} YDM role{roleEntries.length === 1 ? '' : 's'}, Attendance, Bible Quiz, Bible Reference and Song Survey (1st &amp; 2nd).
              </p>
            </div>
            <button type="button" onClick={() => void handleDownloadPdf()} disabled={downloading || totalPrizes === 0} className="primary-btn shrink-0 disabled:cursor-not-allowed disabled:opacity-60">
              <Download size={17} /> {downloading ? 'Preparing PDF…' : 'Download PDF'}
            </button>
          </div>
          {downloadError && <p role="alert" className="mt-3 text-sm font-semibold text-rose-700">{downloadError}</p>}
        </>
      )}
    </section>
  )
}

function SummaryCard({ icon, label, value, highlight = false }: { icon: React.ReactNode; label: string; value: number; highlight?: boolean }) {
  return (
    <div className={`rounded-2xl border p-4 ${highlight ? 'border-amber-200 bg-amber-50/70' : 'border-slate-100 bg-slate-50'}`}>
      <div className={`flex items-center gap-2 ${highlight ? 'text-amber-700' : 'text-emerald-700'}`}>
        {icon}
        <span className="text-xs font-black uppercase tracking-wider text-slate-500">{label}</span>
      </div>
      <p className="mt-2.5 text-3xl font-black text-slate-900">{value}</p>
    </div>
  )
}

function PrizeTableCard({
  title,
  subtitle,
  count,
  icon,
  empty,
  ariaLabel,
  children,
}: {
  title: string
  subtitle: string
  count: number
  icon: React.ReactNode
  empty: string
  ariaLabel: string
  children: React.ReactNode
}) {
  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/80 px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-800">{icon}</span>
          <div>
            <h3 className="text-base font-black text-slate-900">{title}</h3>
            <p className="text-xs text-slate-500">{subtitle}</p>
          </div>
        </div>
        <span className="rounded-full bg-white px-3 py-1 text-xs font-black text-emerald-800 ring-1 ring-emerald-200">{count}</span>
      </header>
      {count === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-slate-400">{empty}</p>
      ) : (
        <div className="overflow-x-auto" tabIndex={0} aria-label={ariaLabel}>
          {children}
        </div>
      )}
    </article>
  )
}
