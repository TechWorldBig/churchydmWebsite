import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Archive, Award, CalendarDays, ClipboardList, Download, Eye, FileText, RefreshCw, Trash2, Trophy, Users } from 'lucide-react'
import { deleteAnnualProgram, deleteAudienceParticipantSheet, getAnnualPrograms, getAudienceParticipantSheets, getYearArchives } from '../data/api'
import { getCertificateAwards, type CertificateAward } from '../data/certificates'
import { downloadHtmlJpg, downloadHtmlPdf } from '../data/pdf'
import { officialLetterheadCss, officialLetterheadHtml, waitAndPrintPopup } from '../data/reportHeader'
import { annualProgramHtml } from '../data/annualProgramPdf'
import { certificateDocument } from './AdminCertificates'
import { memberDetailsReportHtml } from './AdminMemberExport'
import { buildPrizeListPdfHtml } from './AdminPrizes'
import { attendanceReport, finalizePrintableReport, programReport } from './AdminReports'
import archiveArtwork from '../assets/admin-year-archive.avif'
import type { AnnualProgram, AttendanceRecord, AudienceParticipantSheet, Member, Prize, ProgramPoint, WeeklyProgram } from '../data/memberStore'
import { currentYearDateBounds } from '../data/dateBounds'

const yearFrom = (value: string) => value.slice(0, 4)
const escapeHtml = (value: string) => value.replace(/[&<>'"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character] || character)

export default function AdminYearArchive() {
  const currentYear = currentYearDateBounds().min.slice(0, 4)
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([])
  const [points, setPoints] = useState<ProgramPoint[]>([])
  const [members, setMembers] = useState<Member[]>([])
  const [weekly, setWeekly] = useState<WeeklyProgram[]>([])
  const [prizes, setPrizes] = useState<Prize[]>([])
  const [annualPrograms, setAnnualPrograms] = useState<AnnualProgram[]>([])
  const [audienceSheets, setAudienceSheets] = useState<AudienceParticipantSheet[]>([])
  const [selectedYear, setSelectedYear] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [downloading, setDownloading] = useState(false)
  const [downloadingKey, setDownloadingKey] = useState('')
  const [downloadError, setDownloadError] = useState('')
  const [deletingId, setDeletingId] = useState('')
  const [deleteError, setDeleteError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const [archives, savedAnnualPrograms, savedAudienceSheets] = await Promise.all([getYearArchives(), getAnnualPrograms(), getAudienceParticipantSheets()])
      const savedAttendance = archives.flatMap(item => item.payload.attendance || [])
      const savedPoints = archives.flatMap(item => item.payload.points || [])
      const savedMembers = archives.flatMap(item => item.payload.members || [])
      const savedWeekly = archives.flatMap(item => item.payload.weekly || [])
      const savedPrizes = archives.flatMap(item => item.payload.prizes || [])
      setAttendance(savedAttendance)
      setPoints(savedPoints)
      setMembers(savedMembers)
      setWeekly(savedWeekly)
      setPrizes(savedPrizes)
      setAnnualPrograms(savedAnnualPrograms)
      setAudienceSheets(savedAudienceSheets)
    } catch {
      setError('Could not load the year archive. Please refresh and try again.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  const years = useMemo(() => [...new Set([...attendance.map(item => yearFrom(item.date)), ...points.map(item => yearFrom(item.date)), ...members.map(item => item.activeYear || ''), ...weekly.map(item => yearFrom(item.date)), ...prizes.map(item => yearFrom(item.date)), ...annualPrograms.map(item => item.year), ...audienceSheets.map(item => item.year)])]
    .filter(year => /^\d{4}$/u.test(year) && (year < currentYear || annualPrograms.some(item => item.year === year) || audienceSheets.some(item => item.year === year)))
    .sort((left, right) => right.localeCompare(left)), [annualPrograms, attendance, audienceSheets, currentYear, members, points, prizes, weekly])

  useEffect(() => {
    setSelectedYear(current => years.includes(current) ? current : (years[0] || ''))
  }, [years])

  const yearAttendance = useMemo(() => attendance.filter(item => yearFrom(item.date) === selectedYear).sort((left, right) => right.date.localeCompare(left.date) || left.name.localeCompare(right.name)), [attendance, selectedYear])
  const yearPoints = useMemo(() => points.filter(item => yearFrom(item.date) === selectedYear).sort((left, right) => right.date.localeCompare(left.date) || left.name.localeCompare(right.name)), [points, selectedYear])
  const yearMembers = useMemo(() => members.filter(item => item.activeYear === selectedYear).sort((left, right) => left.name.localeCompare(right.name)), [members, selectedYear])
  const yearWeekly = useMemo(() => weekly.filter(item => yearFrom(item.date) === selectedYear).sort((left, right) => right.date.localeCompare(left.date) || left.serialNo - right.serialNo), [selectedYear, weekly])
  const yearPrizes = useMemo(() => prizes.filter(item => yearFrom(item.date) === selectedYear).sort((left, right) => right.date.localeCompare(left.date) || left.memberName.localeCompare(right.memberName)), [prizes, selectedYear])
  const yearAnnualPrograms = useMemo(() => annualPrograms.filter(item => item.year === selectedYear), [annualPrograms, selectedYear])
  const yearAudienceSheets = useMemo(() => audienceSheets.filter(item => item.year === selectedYear), [audienceSheets, selectedYear])
  const yearCertificates = useMemo(() => selectedYear ? getCertificateAwards(yearMembers, yearAttendance, yearPoints, selectedYear) : [], [selectedYear, yearAttendance, yearMembers, yearPoints])
  const present = yearAttendance.filter(item => item.present).length
  const absent = yearAttendance.length - present

  const downloadArchive = async () => {
    if (!selectedYear || downloading) return
    setDownloading(true)
    setDownloadError('')
    const memberRows = yearMembers.map(item => `<tr><td>${escapeHtml(item.name)}</td><td>${escapeHtml(item.role)}</td><td>${escapeHtml(item.seniority || '—')}</td><td>${escapeHtml(item.email || '—')}</td><td>${escapeHtml(item.phone || '—')}</td></tr>`).join('') || '<tr><td colspan="5">No members saved.</td></tr>'
    const attendanceRows = yearAttendance.map(item => `<tr><td>${escapeHtml(item.name)}</td><td>${escapeHtml(item.date)}</td><td>${item.present ? 'Present' : 'Absent'}</td><td>${escapeHtml(item.note || '—')}</td></tr>`).join('') || '<tr><td colspan="4">No attendance records saved.</td></tr>'
    const pointRows = yearPoints.map(item => `<tr><td>${escapeHtml(item.name)}</td><td>${escapeHtml(item.seniority || '—')}</td><td>${escapeHtml(item.program)}</td><td>${escapeHtml(item.date)}</td><td>${item.questionsAnswered}/5</td></tr>`).join('') || '<tr><td colspan="5">No program points saved.</td></tr>'
    const weeklyRows = yearWeekly.map(item => `<tr><td>${escapeHtml(item.date)}</td><td>${item.serialNo}</td><td>${escapeHtml(item.programName)}</td><td>${escapeHtml(item.memberName)}</td></tr>`).join('') || '<tr><td colspan="4">No weekly programs saved.</td></tr>'
    const prizeRows = yearPrizes.map(item => `<tr><td>${escapeHtml(item.memberName)}</td><td>${escapeHtml(item.category)}</td><td>${escapeHtml(item.prizeName)}</td><td>${escapeHtml(item.place || '—')}</td><td>${escapeHtml(item.date)}</td></tr>`).join('') || '<tr><td colspan="5">No prizes saved.</td></tr>'
    const html = `<!doctype html><html><head><meta charset="utf-8"><style>@page{size:A4 portrait;margin:10mm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#172b24;margin:0}.page{border:2px solid #0b5b49;padding:24px;background:#fff}${officialLetterheadCss}.sub{color:#526c62;font-size:11px;text-align:center;margin:0 0 12px}.summary{width:100%;border-collapse:collapse;margin:14px 0}.summary td{border:1px solid #c7dfd4;background:#edf7f1;padding:8px 4px;text-align:center}.summary b{display:block;font-size:18px;color:#071f19}.summary span{font-size:8.5px;text-transform:uppercase;letter-spacing:.6px;color:#526c62}h2{font-size:14px;color:#087f5b;margin:18px 0 6px;border-bottom:1px solid #d8e6df;padding-bottom:4px}table{width:100%;border-collapse:collapse;font-size:10px}th{background:#071f19;color:#fff;text-align:left;padding:6px}td{border-bottom:1px solid #dce8e1;padding:6px;vertical-align:top}thead{display:table-header-group}tr{break-inside:avoid;page-break-inside:avoid}footer{margin-top:18px;border-top:1px solid #c7dfd4;padding-top:8px;color:#526c62;font-size:9px;text-align:center}</style></head><body><main class="page">${officialLetterheadHtml(`Year Archive · ${selectedYear}`, selectedYear)}<div class="sub">Read-only annual member, attendance, program and prize record</div><table class="summary"><tr><td><b>${yearMembers.length}</b><span>Members</span></td><td><b>${present}</b><span>Present</span></td><td><b>${absent}</b><span>Absent</span></td><td><b>${yearPoints.length}</b><span>Program points</span></td><td><b>${yearWeekly.length}</b><span>Weekly programs</span></td><td><b>${yearPrizes.length}</b><span>Prizes</span></td></tr></table><h2>Members</h2><table><thead><tr><th>Name</th><th>Role</th><th>Seniority</th><th>Email</th><th>Phone</th></tr></thead><tbody>${memberRows}</tbody></table><h2>Attendance</h2><table><thead><tr><th>Member</th><th>Date</th><th>Status</th><th>Note</th></tr></thead><tbody>${attendanceRows}</tbody></table><h2>Program points</h2><table><thead><tr><th>Member</th><th>Seniority</th><th>Program</th><th>Date</th><th>Answered</th></tr></thead><tbody>${pointRows}</tbody></table><h2>Weekly programs</h2><table><thead><tr><th>Date</th><th>Sl.No</th><th>Program</th><th>Member</th></tr></thead><tbody>${weeklyRows}</tbody></table><h2>Prizes</h2><table><thead><tr><th>Recipient</th><th>Category</th><th>Prize</th><th>Place</th><th>Date</th></tr></thead><tbody>${prizeRows}</tbody></table><footer>Generated from the protected YDM year archive</footer></main></body></html>`
    try {
      await downloadHtmlPdf(html, `ydm-year-archive-${selectedYear}.pdf`)
    } catch {
      setDownloadError('The archive PDF could not be created. Please try again.')
    } finally {
      setDownloading(false)
    }
  }

  const downloadNamedReport = async (key: string, html: string, filename: string, options?: { selector?: string }) => {
    if (downloadingKey) return
    setDownloadingKey(key)
    setDownloadError('')
    try {
      if (options?.selector) {
        await downloadHtmlPdf(html, filename, 'a4', options.selector)
      } else if (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 600) {
        await downloadHtmlPdf(html, filename)
      } else {
        const popup = window.open('', '_blank')
        if (!popup) { setDownloadError('Allow pop-ups to create this PDF.'); return }
        popup.document.open(); popup.document.write(html); popup.document.close()
        waitAndPrintPopup(popup)
      }
    } catch {
      setDownloadError('The archived PDF could not be created. Please try again.')
    } finally {
      setDownloadingKey('')
    }
  }

  const downloadCertificatePdf = (award: CertificateAward) => {
    setDownloadError('')
    const name = `jsc-ydm-${award.kind}-certificate-${award.year}-${award.member.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.pdf`
    if (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 600) {
      void downloadHtmlPdf(certificateDocument(award), name, 'a4-landscape', '.ydm-certificate').catch(() => setDownloadError('Certificate PDF download failed. Please try again.'))
      return
    }
    const popup = window.open('', '_blank')
    if (!popup) { setDownloadError('Allow pop-ups to create the certificate PDF.'); return }
    popup.document.open(); popup.document.write(certificateDocument(award)); popup.document.close()
    waitAndPrintPopup(popup)
  }

  const downloadCertificateJpg = async (award: CertificateAward) => {
    if (downloadingKey) return
    setDownloadingKey(`cert-jpg-${award.id}`)
    setDownloadError('')
    try {
      const name = `jsc-ydm-${award.kind}-certificate-${award.year}-${award.member.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.jpg`
      await downloadHtmlJpg(certificateDocument(award), name, { width: 1120, height: 792, selector: '.ydm-certificate', scale: 2, quality: 0.94 })
    } catch {
      setDownloadError('Certificate JPG download failed. Please try again.')
    } finally {
      setDownloadingKey('')
    }
  }

  const removeAnnualProgram = async (program: AnnualProgram) => {
    const confirmed = window.confirm(`Permanently delete the archived annual program “${program.theme}” from ${program.date}?\n\nThis will permanently delete it from the database and cannot be undone.`)
    if (!confirmed) return
    setDeletingId(program.id)
    setDeleteError('')
    try {
      await deleteAnnualProgram(program.id)
      setAnnualPrograms(current => current.filter(item => item.id !== program.id))
    } catch {
      setDeleteError('The archived annual program could not be deleted. Please try again.')
    } finally {
      setDeletingId('')
    }
  }

  const removeAudienceSheet = async (sheet: AudienceParticipantSheet) => {
    if (!window.confirm(`Delete the archived sheet for “${sheet.programName}”? This also removes its image from the bucket.`)) return
    setDeletingId(sheet.id)
    setDeleteError('')
    try {
      await deleteAudienceParticipantSheet(sheet.id)
      setAudienceSheets(current => current.filter(item => item.id !== sheet.id))
    } catch {
      setDeleteError('The archived sheet could not be deleted. Please try again.')
    } finally {
      setDeletingId('')
    }
  }

  return <section className="mt-6 rounded-3xl border border-emerald-100 bg-white p-5 shadow-[0_18px_45px_rgba(7,31,25,.08)] sm:p-7">
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex items-center gap-3"><span className="admin-section-art"><img src={archiveArtwork} alt="" /></span><div><p className="eyebrow">Protected history</p><h2 className="text-xl font-black text-slate-900">Year archive</h2><p className="mt-1 max-w-2xl text-sm text-slate-500">Each completed year remains here as a lasting record of the ministry&apos;s journey. Every January in India time, members, attendance, program points, weekly programs, and prizes from the completed year move here as read-only records.</p></div></div>
      <button type="button" onClick={() => void load()} className="secondary-dark-btn shrink-0" disabled={loading}><RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> Refresh</button>
    </div>
    {error && <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-3 text-sm font-semibold text-rose-700">{error}</p>}
    {loading ? <p role="status" className="mt-6 text-sm text-slate-500">Loading archived ministry records…</p> : years.length === 0 ? <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-7 text-center"><Archive className="mx-auto text-emerald-700" size={28} /><p className="mt-3 font-bold">No completed-year records yet</p><p className="mt-1 text-sm text-slate-500">When the calendar moves beyond {currentYear}, the completed year&apos;s members, attendance, program points, weekly programs, and prizes will appear here automatically.</p></div> : <>
      <div className="mt-6 flex flex-wrap items-end gap-3"><label className="field-label max-w-xs">Archived year<select aria-label="Archived year" className="field mt-1" value={selectedYear} onChange={event => setSelectedYear(event.target.value)}>{years.map(year => <option key={year} value={year}>{year}</option>)}</select></label><p className="pb-2 text-sm text-slate-500">Read-only record for {selectedYear}.</p><button type="button" onClick={() => void downloadArchive()} disabled={downloading} className="primary-btn shrink-0"><Download size={17} /> {downloading ? 'Preparing PDF…' : 'Download PDF'}</button></div>
      {downloadError && <p role="alert" className="mt-3 text-sm font-semibold text-rose-700">{downloadError}</p>}
      {deleteError && <p role="alert" className="mt-3 text-sm font-semibold text-rose-700">{deleteError}</p>}
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"><Metric icon={<Users size={18} />} label="Archived members" value={yearMembers.length} /><Metric icon={<CalendarDays size={18} />} label="Attendance records" value={yearAttendance.length} /><Metric icon={<Users size={18} />} label="Present / absent" value={`${present} / ${absent}`} /><Metric icon={<ClipboardList size={18} />} label="Program points" value={yearPoints.length} /><Metric icon={<CalendarDays size={18} />} label="Weekly programs" value={yearWeekly.length} /><Metric icon={<Award size={18} />} label="Prizes" value={yearPrizes.length} /></div>
      <div className="mt-6 rounded-2xl border border-emerald-100 bg-emerald-50/50 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><p className="eyebrow">Archived PDFs &amp; reports</p><h3 className="mt-0.5 text-lg font-black text-slate-900">{selectedYear} printable documents</h3></div>
          <p className="text-xs font-semibold text-slate-500">Generated from protected {selectedYear} archive records</p>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => void downloadNamedReport('prize-list', buildPrizeListPdfHtml(yearMembers, yearAttendance, yearPoints, selectedYear), `ydm-prize-list-${selectedYear}.pdf`, { selector: '.page' })} disabled={Boolean(downloadingKey) || !yearMembers.length} className="primary-btn disabled:cursor-not-allowed disabled:opacity-60"><Trophy size={16} /> {downloadingKey === 'prize-list' ? 'Preparing…' : 'Prize list PDF'}</button>
          <button type="button" onClick={() => void downloadNamedReport('attendance-report', finalizePrintableReport(attendanceReport(yearMembers, yearAttendance, selectedYear)), `jsc-ydm-attendance-report-${selectedYear}.pdf`)} disabled={Boolean(downloadingKey) || !yearAttendance.length} className="secondary-dark-btn disabled:cursor-not-allowed disabled:opacity-60"><FileText size={16} /> {downloadingKey === 'attendance-report' ? 'Preparing…' : 'Attendance report PDF'}</button>
          <button type="button" onClick={() => void downloadNamedReport('program-report', finalizePrintableReport(programReport(yearPoints, selectedYear)), `jsc-ydm-program-points-report-${selectedYear}.pdf`)} disabled={Boolean(downloadingKey) || !yearPoints.length} className="secondary-dark-btn disabled:cursor-not-allowed disabled:opacity-60"><ClipboardList size={16} /> {downloadingKey === 'program-report' ? 'Preparing…' : 'Program points PDF'}</button>
          <button type="button" onClick={() => void downloadNamedReport('member-details', memberDetailsReportHtml(yearMembers, selectedYear), `jsc-ydm-member-details-${selectedYear}.pdf`)} disabled={Boolean(downloadingKey) || !yearMembers.length} className="secondary-dark-btn disabled:cursor-not-allowed disabled:opacity-60"><Users size={16} /> {downloadingKey === 'member-details' ? 'Preparing…' : 'Member details PDF'}</button>
          <Link to="/admin/yearly-report" className="secondary-dark-btn"><FileText size={16} /> Yearly report (EN / TA)</Link>
          <Link to="/admin/annual-speeches" className="secondary-dark-btn"><FileText size={16} /> Speeches (EN / TA)</Link>
        </div>
      </div>
      <ArchiveTable title={`Archived certificates (${yearCertificates.length})`} empty="No qualifying certificates were recorded for this year." count={yearCertificates.length}><table className="w-full min-w-[760px] text-left text-sm"><thead><tr><th>Recipient</th><th>Award</th><th>Category</th><th className="text-right">Downloads</th></tr></thead><tbody>{yearCertificates.map(award => <tr key={award.id}><td className="font-bold">{award.member.name}</td><td>{award.title}</td><td className="capitalize text-slate-600">{award.kind}</td><td><div className="flex justify-end gap-2"><button type="button" onClick={() => void downloadCertificateJpg(award)} disabled={Boolean(downloadingKey)} className="secondary-dark-btn disabled:cursor-not-allowed disabled:opacity-60"><Download size={15} /> {downloadingKey === `cert-jpg-${award.id}` ? 'Creating…' : 'JPG'}</button><button type="button" onClick={() => downloadCertificatePdf(award)} className="primary-btn"><Download size={15} /> PDF</button></div></td></tr>)}</tbody></table></ArchiveTable>
      <ArchiveTable title="Members" empty="No members were saved for this year." count={yearMembers.length}><table className="w-full min-w-[780px] text-left text-sm"><thead><tr><th>Member</th><th>Role</th><th>Seniority</th><th>Email</th><th>Phone</th></tr></thead><tbody>{yearMembers.map(item => <tr key={item.id}><td className="font-bold">{item.name}</td><td>{item.role}</td><td>{item.seniority || '—'}</td><td>{item.email || '—'}</td><td>{item.phone || '—'}</td></tr>)}</tbody></table></ArchiveTable>
      <ArchiveTable title="Attendance" empty="No attendance records were saved for this year." count={yearAttendance.length}><table className="w-full min-w-[620px] text-left text-sm"><thead><tr><th>Member</th><th>Date</th><th>Status</th><th>Note</th></tr></thead><tbody>{yearAttendance.map(item => <tr key={item.id}><td className="font-bold">{item.name}</td><td>{item.date}</td><td><span className={item.present ? 'text-emerald-700' : 'text-rose-700'}>{item.present ? 'Present' : 'Absent'}</span></td><td className="max-w-64 truncate">{item.note || '—'}</td></tr>)}</tbody></table></ArchiveTable>
      <ArchiveTable title="Program points" empty="No program points were saved for this year." count={yearPoints.length}><table className="w-full min-w-[780px] text-left text-sm"><thead><tr><th>Member</th><th>Seniority</th><th>Program</th><th>Date</th><th>Answered</th></tr></thead><tbody>{yearPoints.map(item => <tr key={item.id}><td className="font-bold">{item.name}</td><td>{item.seniority || '—'}</td><td>{item.program}</td><td>{item.date}</td><td>{item.questionsAnswered}/5</td></tr>)}</tbody></table></ArchiveTable>
      <ArchiveTable title="Weekly programs" empty="No weekly programs were saved for this year." count={yearWeekly.length}><table className="w-full min-w-[680px] text-left text-sm"><thead><tr><th>Date</th><th>Sl.No</th><th>Program</th><th>Member</th></tr></thead><tbody>{yearWeekly.map(item => <tr key={item.id}><td>{item.date}</td><td className="font-bold">{item.serialNo}</td><td>{item.programName}</td><td>{item.memberName}</td></tr>)}</tbody></table></ArchiveTable>
      <ArchiveTable title="Prizes" empty="No prizes were saved for this year." count={yearPrizes.length}><table className="w-full min-w-[760px] text-left text-sm"><thead><tr><th>Recipient</th><th>Category</th><th>Prize</th><th>Place</th><th>Date</th><th>Note</th></tr></thead><tbody>{yearPrizes.map(item => <tr key={item.id}><td className="font-bold">{item.memberName}</td><td>{item.category}</td><td>{item.prizeName}</td><td>{item.place || '—'}</td><td>{item.date}</td><td>{item.note || '—'}</td></tr>)}</tbody></table></ArchiveTable>
      <ArchiveTable title="Annual program PDFs" empty="No annual program PDF was moved to this year archive." count={yearAnnualPrograms.length}><table className="w-full min-w-[860px] text-left text-sm"><thead><tr><th>Date</th><th>Theme</th><th>Theme verse</th><th>Programs</th><th className="text-right">Actions</th></tr></thead><tbody>{yearAnnualPrograms.map(item => <tr key={item.id}><td>{item.date}</td><td className="font-bold">{item.theme}</td><td className="max-w-xs text-slate-600">{item.themeVerse || 'Not recorded'}</td><td>{item.rows.length}</td><td><div className="flex justify-end gap-2"><button type="button" onClick={() => void downloadHtmlPdf(annualProgramHtml(item), `ydm-annual-program-${item.year}.pdf`, 'a4', '.page')} className="primary-btn"><Download size={16} /> Download PDF</button><button type="button" onClick={() => void removeAnnualProgram(item)} disabled={Boolean(deletingId)} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-bold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60"><Trash2 size={16} /> {deletingId === item.id ? 'Deleting…' : 'Delete'}</button></div></td></tr>)}</tbody></table></ArchiveTable>
      <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200"><div className="border-b border-slate-100 bg-slate-50 px-5 py-3 font-black">Completed-sheet archive</div>{yearAudienceSheets.length === 0 ? <p className="p-5 text-sm text-slate-500">No completed participant sheets were archived for this year.</p> : <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3">{yearAudienceSheets.map(sheet => <article key={sheet.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50"><img src={sheet.imageUrl} alt={`Completed participant sheet for ${sheet.programName}`} className="h-44 w-full bg-white object-contain" /><div className="p-4"><h4 className="font-black">{sheet.programName}</h4><p className="mt-1 text-xs text-slate-500">{sheet.eventDate}</p><div className="mt-3 flex flex-wrap gap-2"><a href={sheet.imageUrl} target="_blank" rel="noreferrer" className="secondary-dark-btn"><Eye size={16} /> View</a><button type="button" onClick={() => void removeAudienceSheet(sheet)} disabled={Boolean(deletingId)} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 text-sm font-bold text-rose-700 disabled:cursor-not-allowed disabled:opacity-60"><Trash2 size={16} /> {deletingId === sheet.id ? 'Deleting…' : 'Delete'}</button></div></div></article>)}</div>}</div>
    </>}
  </section>
}

function Metric({ icon, label, value }: { icon: ReactNode; label: string; value: string | number }) {
  return <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4"><div className="flex items-center gap-2 text-emerald-700">{icon}<span className="text-xs font-black uppercase tracking-wider text-slate-500">{label}</span></div><p className="mt-3 text-3xl font-black text-slate-900">{value}</p></div>
}

function ArchiveTable({ title, empty, count, children }: { title: string; empty: string; count: number; children: ReactNode }) {
  return <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200"><div className="border-b border-slate-100 bg-slate-50 px-5 py-3 font-black">{title}</div>{count === 0 ? <p className="p-5 text-sm text-slate-500">{empty}</p> : <div className="archive-table overflow-x-auto">{children}</div>}</div>
}
