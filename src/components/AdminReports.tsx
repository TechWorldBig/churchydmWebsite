import { useEffect, useMemo, useState } from 'react'
import { Download } from 'lucide-react'
import { getAttendance, getMembers, getProgramPoints } from '../data/api'
import { AttendanceRecord, Member, ProgramPoint } from '../data/memberStore'
import { downloadHtmlPdf } from '../data/pdf'
import { officialLetterheadCss, officialLetterheadHtml, waitAndPrintPopup } from '../data/reportHeader'

const esc = (value: unknown) => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const addGeneratedOn = (html: string) => html.replace('</header>', `<p class="generated-on">Generated on ${new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date())}</p></header>`)
const fixSignatureFooter = (html: string) => html.replace('<div class="presidents">YDM President 1<br>YDM President 2</div>', '<div class="president-signatures"><div>Signature,</div><div class="signature-entry">1. YDM President 1 -----------------</div><div class="signature-entry">2. YDM President 2 -----------------</div></div>')
const finalizeReportLayout = (html: string) => html.replace('</style>', '.generated-on{position:static;text-align:right;margin:0 0 8px;font-size:10px;color:#526c62}.president-signatures{font-size:12px;line-height:1.5}.signature-entry{margin-top:8px}.signatures{position:static!important;margin-top:28px;break-inside:avoid;page-break-inside:avoid}@media print{@page{margin:0}body{padding:12mm 10mm 12mm}header{margin-bottom:14px}h2{margin-top:16px}table{font-size:9px;margin-bottom:10px}th,td{padding:4px}thead{display:table-header-group}tr{break-inside:avoid;page-break-inside:avoid}.signatures{position:static!important;margin-top:22px}}</style>')
const printOrWord = (html: string, format: string, filename: string, setMessage: (message: string) => void) => {
  if (format === 'word') { const url = URL.createObjectURL(new Blob([html], { type: 'application/msword' })); const link = document.createElement('a'); link.href = url; link.download = `${filename}.doc`; document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); return }
  if (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 600) { void downloadHtmlPdf(html, `${filename}.pdf`).catch(() => setMessage('PDF download failed. Please try again.')); return }
  const popup = window.open('', '_blank'); if (!popup) { setMessage('Please allow pop-ups to create the PDF.'); return }; popup.document.open(); popup.document.write(html); popup.document.close(); try { popup.history.replaceState(null, '', `/admin/reports/${filename}`) } catch { /* The print document still remains free of Blob URLs. */ } waitAndPrintPopup(popup)
}
const shell = (title: string, body: string, year = String(new Date().getFullYear())) => `<html><head><meta charset="utf-8"><title>${esc(title)}</title><style>@page{margin:12mm 10mm 16mm}body{font-family:Arial,sans-serif;padding:18px 20px 30px;color:#071f19;border:2px solid #0b5b49;margin:0}${officialLetterheadCss}header{text-align:center;margin-bottom:12px;position:relative}.generated-on{text-align:right;font-size:10px;color:#526c62;margin:0 0 8px}h1,h2{color:#087f5b}h1{border-bottom:2px solid #087f5b;padding-bottom:6px}h2{margin:18px 0 6px;font-size:14px}table{border-collapse:collapse;width:100%;font-size:11px;margin-bottom:12px}th,td{border:1px solid #cbd5e1;padding:6px 8px;text-align:left}th{background:#e8f5ef}.empty{color:#64748b;font-style:italic}.signatures{position:fixed;bottom:0;left:0;right:0;display:flex;justify-content:space-between;align-items:flex-end;font-size:12px;padding:10px 18px 0;background:#fff}.presidents{line-height:1.5;font-size:0}.presidents:before{content:'Signature\\A YDM President 1 -----------------\\A YDM President 2 -----------------';white-space:pre;font-size:12px}.pastor{text-align:right;min-width:170px}.signature-line{border-top:1px solid #071f19;margin-top:28px;padding-top:4px}@media print{.signatures{position:fixed}}</style></head><body><header>${officialLetterheadHtml(`${title} Report`, year)}</header>${body}<footer class="signatures"><div class="presidents">YDM President 1<br>YDM President 2</div><div class="pastor"><div class="signature-line">Pastor Signature</div></div></footer></body></html>`
const groupLabel = (seniority: string, absent: number) => `${seniority} members · ${absent === 0 ? 'Present every day' : `${absent} day${absent === 1 ? '' : 's'} absent`}`
const normalizeSeniority = (value: unknown) => String(value ?? '').trim().toLocaleLowerCase()
const normalizeName = (value: unknown) => String(value ?? '').trim().toLocaleLowerCase().replace(/\s+/g, ' ')
const belongsToMember = (record: AttendanceRecord, member: Member) =>
  record.memberId === member.id || (!record.memberId && normalizeName(record.name) === normalizeName(member.name)) || normalizeName(record.name) === normalizeName(member.name)

type AttendanceSummary = { member: Member; seniority: string; absent: number; percentage: number }
export const attendanceReport = (members: Member[], records: AttendanceRecord[], year?: string) => {
  const dailyAttendance = new Map<string, AttendanceRecord>()
  records.forEach(record => {
    const key = `${record.memberId || normalizeName(record.name)}-${record.date}`
    const existing = dailyAttendance.get(key)
    if (!existing || record.present) dailyAttendance.set(key, record)
  })
  const deduplicatedRecords = [...dailyAttendance.values()]

  const sections = ['Senior', 'Junior'].flatMap(targetSeniority => {
    const groupMembers = members.filter(m =>
      normalizeSeniority(m.seniority) === normalizeSeniority(targetSeniority) ||
      (!m.seniority && normalizeSeniority(m.role).includes(normalizeSeniority(targetSeniority)))
    )
    const groupRecords = deduplicatedRecords.filter(record => groupMembers.some(m => belongsToMember(record, m)))
    const groupDays = [...new Set(groupRecords.map(record => record.date))].sort()

    const summaries: AttendanceSummary[] = groupMembers.flatMap(member => {
      const rows = deduplicatedRecords.filter(record => belongsToMember(record, member))
      if (!rows.length) return []
      const presentDays = new Set(rows.filter(record => record.present).map(record => record.date))
      const recordedAbsentDays = new Set(rows.filter(record => !record.present).map(record => record.date)).size
      const missedGroupDays = groupDays.filter(day => !presentDays.has(day)).length

      let absent: number
      if (recordedAbsentDays === 2 || (recordedAbsentDays === 0 && missedGroupDays === 2) || missedGroupDays === 2) {
        absent = 2
      } else if (recordedAbsentDays === 1 || (recordedAbsentDays === 0 && missedGroupDays === 1) || missedGroupDays === 1) {
        absent = 1
      } else if ((recordedAbsentDays === 0 && missedGroupDays === 0) || (recordedAbsentDays === 0 && presentDays.size > 0 && missedGroupDays <= 0)) {
        absent = 0
      } else {
        absent = Math.min(recordedAbsentDays || missedGroupDays, missedGroupDays || recordedAbsentDays)
      }

      const totalRelevantDays = Math.max(groupDays.length, rows.length, presentDays.size + absent)
      const percentage = totalRelevantDays ? Math.round((presentDays.size / totalRelevantDays) * 100) : 100

      return [{ member, seniority: targetSeniority, absent, percentage }]
    }).filter(item => item.absent <= 1)

    return [0, 1].map(absent => {
      const rows = summaries.filter(item => item.absent === absent).sort((a, b) => a.member.name.localeCompare(b.member.name))
      const bodyRows = rows.length
        ? rows.map(row => `<tr><td>${esc(row.member.name)}</td><td>${esc(row.seniority)}</td><td>${row.percentage}%</td></tr>`).join('')
        : '<tr><td colspan="3" class="empty">No qualifying members</td></tr>'
      return `<h2>${groupLabel(targetSeniority, absent)}</h2><table><thead><tr><th>Name</th><th>Seniority</th><th>Overall percentage</th></tr></thead><tbody>${bodyRows}</tbody></table>`
    })
  }).join('')

  return shell('Attendance', sections || '<p class="empty">No members match the attendance report criteria.</p>', year)
}

export const programReport = (points: ProgramPoint[], year?: string) => {
  const programs = ['Bible Quiz', 'Bible Reference', 'Song Survey']
  const sections = programs.flatMap(program => ['Junior', 'Senior'].map(seniority => {
    const totals = new Map<string, { name: string; seniority: string; points: number }>()
    points.filter(point => point.program.trim().toLocaleLowerCase() === program.toLocaleLowerCase() && normalizeSeniority(point.seniority) === normalizeSeniority(seniority)).forEach(point => { const key = point.memberId || normalizeName(point.name); const current = totals.get(key) || { name: point.name, seniority, points: 0 }; current.points += point.questionsAnswered; totals.set(key, current) })
    const ranked = [...totals.values()].sort((a, b) => b.points - a.points || a.name.localeCompare(b.name))
    const secondPlacePoints = [...new Set(ranked.map(row => row.points))][1]
    const rows = secondPlacePoints === undefined ? ranked : ranked.filter(row => row.points >= secondPlacePoints)
    if (!rows.length) return ''
    return `<h2>${esc(program)} · ${esc(seniority)}</h2><table><thead><tr><th>Rank</th><th>Name</th><th>Seniority</th><th>Total points</th></tr></thead><tbody>${rows.map(row => `<tr><td>${ranked.findIndex(candidate => candidate.points === row.points) + 1}</td><td>${esc(row.name)}</td><td>${esc(row.seniority)}</td><td>${row.points}</td></tr>`).join('')}</tbody></table>`
  })).join('')
  return shell('Programs', sections || '<p class="empty">No program points are available.</p>', year)
}

export const finalizePrintableReport = (html: string) => finalizeReportLayout(fixSignatureFooter(addGeneratedOn(html)))

function ReportCard({ title, description, format, setFormat, download, message }: { title: string; description: string; format: string; setFormat: (value: string) => void; download: () => void; message: string }) {
  return <section className="soft-card admin-report-card mt-6"><div><h2 className="font-black">{title}</h2><p className="mt-1 text-sm text-slate-500">{description}</p></div><div className="mt-4 flex flex-wrap gap-2"><select aria-label={`${title} format`} className="field" value={format} onChange={event => setFormat(event.target.value)}><option value="pdf">PDF</option><option value="word">Word</option></select><button className="primary-btn" onClick={download}><Download size={17} /> Download</button></div>{message && <p className="mt-3 text-sm text-rose-700">{message}</p>}</section>
}

export default function AdminReports({ members: propMembers, records: propRecords }: { members?: Member[]; records?: AttendanceRecord[] } = {}) {
  const [members, setMembers] = useState<Member[]>([])
  const [records, setRecords] = useState<AttendanceRecord[]>([])
  const [points, setPoints] = useState<ProgramPoint[]>([])
  const [attendanceFormat, setAttendanceFormat] = useState('pdf')
  const [programFormat, setProgramFormat] = useState('pdf')
  const [attendanceMessage, setAttendanceMessage] = useState('')
  const [programMessage, setProgramMessage] = useState('')

  useEffect(() => {
    const load = () => {
      void Promise.all([getMembers(), getAttendance(), getProgramPoints()]).then(([savedMembers, savedRecords, savedPoints]) => {
        setMembers(savedMembers); setRecords(savedRecords); setPoints(savedPoints)
      }).catch(() => {
        setAttendanceMessage('Could not load saved attendance data.'); setProgramMessage('Could not load saved program points.')
      })
    }
    load()
    window.addEventListener('ydm-member-updated', load)
    return () => window.removeEventListener('ydm-member-updated', load)
  }, [])

  const currentMembers = propMembers ?? members
  const currentRecords = propRecords ?? records
  const attendanceCount = useMemo(() => attendanceReport(currentMembers, currentRecords).match(/<tr><td>/g)?.length || 0, [currentMembers, currentRecords])
  const downloadAttendance = () => printOrWord(finalizeReportLayout(fixSignatureFooter(addGeneratedOn(attendanceReport(currentMembers, currentRecords)))), attendanceFormat, 'jsc-ydm-attendance-report', setAttendanceMessage)
  const downloadPrograms = () => printOrWord(finalizeReportLayout(fixSignatureFooter(addGeneratedOn(programReport(points)))), programFormat, 'jsc-ydm-program-points-report', setProgramMessage)

  return (
    <>
      <ReportCard title="Download attendance report" description={`${attendanceCount} qualifying members · grouped by seniority and absent days`} format={attendanceFormat} setFormat={setAttendanceFormat} download={downloadAttendance} message={attendanceMessage} />
      <ReportCard title="Download program points report" description="Top two ranks, including ties, for Junior and Senior Bible Quiz, Bible Reference and Song Survey" format={programFormat} setFormat={setProgramFormat} download={downloadPrograms} message={programMessage} />
    </>
  )
}
