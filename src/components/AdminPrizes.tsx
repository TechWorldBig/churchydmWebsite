import { useEffect, useMemo, useState } from 'react'
import { AlertCircle, Award, BookOpen, CalendarCheck2, Download, Music, RefreshCw, ShieldCheck, Smile, Trophy, Users } from 'lucide-react'
import { getAttendance, getMembers, getProgramPoints } from '../data/api'
import { currentYearDateBounds } from '../data/dateBounds'
import { getCertificateAwards } from '../data/certificates'
import { ydmRoleCategories } from '../data/memberRoles'
import { downloadHtmlPdf } from '../data/pdf'
import { formatPercentage } from '../data/programPoints'
import type { AttendanceRecord, Member, ProgramPoint } from '../data/memberStore'
import churchEmblem from '../assets/jsc-kollemcode-emblem-transparent.png'
import ydmLogo from '../assets/jsc-ydm-logo-certificate.png'

const PROGRAMS = ['Bible Quiz', 'Bible Reference', 'Song Survey'] as const
type ProgramName = typeof PROGRAMS[number]

type RolePrizeEntry = {
  id: string
  name: string
  role: string
  seniority: string
  isPastor: boolean
  present: number
  totalMeetings: number
  percentage: number | null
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

const ROLE_ORDER = ['Pastor', ...ydmRoleCategories]
const LEVEL_ORDER = ['Kutties', 'Junior', 'Senior']
const MIN_ACTIVE_ATTENDANCE_PCT = 29.4

const normalizeRole = (role: string) =>
  role.trim().toLowerCase().replace(/[-_/]+/g, ' ').replace(/\s+/g, ' ').replace(/^ydm\s+/u, '')

const isPastorRole = (role: string) => normalizeRole(role) === 'pastor'
const isKutties = (seniority: string) => seniority.trim().toLowerCase() === 'kutties'
const isYdmChild = (member: Member) => {
  const role = normalizeRole(member.role)
  return role === 'child' || role === 'children' || role.includes('child') || isKutties(member.seniority)
}

const roleSortIndex = (role: string) => {
  const normalized = normalizeRole(role)
  const exactIndex = ROLE_ORDER.findIndex(item => normalizeRole(item) === normalized)
  if (exactIndex !== -1) return exactIndex
  // Place unknown custom office roles right before YDM Member / YDM Child
  const memberIndex = ROLE_ORDER.indexOf('YDM Member')
  return memberIndex === -1 ? ROLE_ORDER.length : memberIndex - 0.5
}

const levelSortIndex = (level: string) => {
  const index = LEVEL_ORDER.findIndex(item => item.toLowerCase() === level.trim().toLowerCase())
  return index === -1 ? LEVEL_ORDER.length : index
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>'"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character] || character)

function buildAttendanceIndex(records: AttendanceRecord[], year: string) {
  const yearRecords = records.filter(record => record.date.startsWith(`${year}-`))
  const meetingDates = [...new Set(yearRecords.map(record => record.date))]
  const byMemberDate = new Map<string, boolean>()
  for (const record of yearRecords) {
    byMemberDate.set(`${record.memberId}|${record.date}`, record.present)
  }
  const presentFor = (memberId: string) => {
    let present = 0
    for (const date of meetingDates) {
      if (byMemberDate.get(`${memberId}|${date}`) === true) present += 1
    }
    return present
  }
  return { totalMeetings: meetingDates.length, presentFor }
}

function getRoleEntries(members: Member[], records: AttendanceRecord[], year: string): RolePrizeEntry[] {
  const { totalMeetings, presentFor } = buildAttendanceIndex(records, year)
  const entries: RolePrizeEntry[] = members.filter(member => !isYdmChild(member)).map(member => {
    const role = member.role.trim() || 'YDM Member'
    const isPastor = isPastorRole(role)
    const present = isPastor ? 0 : presentFor(member.id)
    const percentage = isPastor || totalMeetings === 0 ? null : (present / totalMeetings) * 100
    return {
      id: `role-${member.id}`,
      name: member.name,
      role,
      seniority: member.seniority || '',
      isPastor,
      present,
      totalMeetings: isPastor ? 0 : totalMeetings,
      percentage,
    }
  })

  if (!entries.some(entry => entry.isPastor)) {
    entries.unshift({
      id: 'role-pastor-default',
      name: 'Pastor Finny',
      role: 'Pastor',
      seniority: '',
      isPastor: true,
      present: 0,
      totalMeetings: 0,
      percentage: null,
    })
  }

  const groupOrder = (entry: RolePrizeEntry) => {
    if (entry.isPastor) return 0
    const group = entry.seniority.trim().toLowerCase()
    if (group === 'senior') return 1
    if (group === 'junior') return 2
    return 3
  }

  return entries.sort((a, b) =>
    groupOrder(a) - groupOrder(b)
    || roleSortIndex(a.role) - roleSortIndex(b.role)
    || a.role.localeCompare(b.role)
    || ((b.percentage ?? -1) - (a.percentage ?? -1))
    || a.name.localeCompare(b.name),
  )
}

function getAttendanceWinners(members: Member[], records: AttendanceRecord[], year: string): { totalMeetings: number; winners: AttendancePrizeEntry[] } {
  const { totalMeetings, presentFor } = buildAttendanceIndex(records, year)
  if (!totalMeetings) return { totalMeetings: 0, winners: [] }

  const ranked = members
    .filter(member => !isPastorRole(member.role) && !isKutties(member.seniority))
    .map(member => ({ member, present: presentFor(member.id) }))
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
      totalMeetings,
      percentage: (entry.present / totalMeetings) * 100,
    })
  }
  return { totalMeetings, winners }
}

function getChildrenEntries(members: Member[]): Member[] {
  return members
    .filter(isYdmChild)
    .sort((a, b) => a.name.localeCompare(b.name))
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

type PdfSection = {
  title: string
  count: number
  headers: Array<{ label: string; className?: string }>
  rows: string[]
  emptyText: string
}

function buildPrizeListHtml(params: {
  year: string
  roles: RolePrizeEntry[]
  belowThreshold: RolePrizeEntry[]
  attendance: AttendancePrizeEntry[]
  totalMeetings: number
  programs: Record<ProgramName, ProgramPrizeEntry[]>
  children: Member[]
}) {
  const { year, roles, belowThreshold, attendance, totalMeetings, programs, children } = params
  const generatedOn = new Intl.DateTimeFormat('en-IN', { dateStyle: 'long', timeZone: 'Asia/Kolkata' }).format(new Date())
  const totalCount = roles.length + belowThreshold.length + attendance.length + PROGRAMS.reduce((sum, name) => sum + programs[name].length, 0) + children.length

  const rankPill = (rank: 1 | 2) =>
    rank === 1
      ? '<span class="badge first">1st Prize</span>'
      : '<span class="badge second">2nd Prize</span>'

  const sections: PdfSection[] = [
    {
      title: 'YDM Roles & Active Members',
      count: roles.length,
      headers: [
        { label: '#', className: 'col-num' },
        { label: 'Role', className: 'col-role' },
        { label: 'Member Name' },
        { label: 'Group', className: 'col-group' },
        { label: 'Attendance %', className: 'col-pct' },
      ],
      rows: roles.map((item, idx) => {
        const attendanceCell = item.isPastor || item.percentage === null
          ? '—'
          : `<b>${formatPercentage(item.percentage)}</b> <span class="muted">(${item.present}/${item.totalMeetings})</span>`
        return `<tr><td class="col-num">${idx + 1}</td><td class="col-role"><b>${escapeHtml(item.role)}</b></td><td>${escapeHtml(item.name)}</td><td class="col-group">${escapeHtml(item.seniority || '—')}</td><td class="col-pct">${attendanceCell}</td></tr>`
      }),
      emptyText: 'No YDM roles or active members recorded.',
    },
    {
      title: `Attendance Below ${MIN_ACTIVE_ATTENDANCE_PCT}%`,
      count: belowThreshold.length,
      headers: [
        { label: '#', className: 'col-num' },
        { label: 'Role', className: 'col-role' },
        { label: 'Member Name' },
        { label: 'Group', className: 'col-group' },
        { label: 'Attendance %', className: 'col-pct' },
      ],
      rows: belowThreshold.map((item, idx) =>
        `<tr><td class="col-num">${idx + 1}</td><td class="col-role"><b>${escapeHtml(item.role)}</b></td><td>${escapeHtml(item.name)}</td><td class="col-group">${escapeHtml(item.seniority || '—')}</td><td class="col-pct"><b>${formatPercentage(item.percentage ?? 0)}</b> <span class="muted">(${item.present}/${item.totalMeetings})</span></td></tr>`),
      emptyText: `No members below ${MIN_ACTIVE_ATTENDANCE_PCT}% attendance for ${escapeHtml(year)}.`,
    },
    {
      title: 'Attendance · 1st & 2nd Prize (Excl. Kutties)',
      count: attendance.length,
      headers: [
        { label: 'Place', className: 'col-place' },
        { label: 'Member Name' },
        { label: 'Group', className: 'col-group' },
        { label: 'Attendance', className: 'col-score' },
      ],
      rows: attendance.map(item =>
        `<tr><td class="col-place">${rankPill(item.rank)}</td><td><b>${escapeHtml(item.member.name)}</b></td><td class="col-group">${escapeHtml(item.member.seniority || '—')}</td><td class="col-score">${item.present} / ${item.totalMeetings} (${formatPercentage(item.percentage)})</td></tr>`),
      emptyText: `No attendance records found for ${escapeHtml(year)}.`,
    },
    ...PROGRAMS.map(name => ({
      title: `${name} · 1st & 2nd Prize`,
      count: programs[name].length,
      headers: [
        { label: 'Place', className: 'col-place' },
        { label: 'Member Name' },
        { label: 'Group', className: 'col-group' },
        { label: 'Points', className: 'col-score' },
      ],
      rows: programs[name].map(item =>
        `<tr><td class="col-place">${rankPill(item.rank)}</td><td><b>${escapeHtml(item.member.name)}</b></td><td class="col-group">${escapeHtml(item.level)}</td><td class="col-score"><b>${item.score}</b> point${item.score === 1 ? '' : 's'}</td></tr>`),
      emptyText: `No ${escapeHtml(name)} winners for ${escapeHtml(year)}.`,
    })),
    {
      title: 'YDM Children',
      count: children.length,
      headers: [
        { label: '#', className: 'col-num' },
        { label: 'Child Name' },
        { label: 'Role', className: 'col-role' },
        { label: 'Group', className: 'col-group' },
      ],
      rows: children.map((child, idx) =>
        `<tr><td class="col-num">${idx + 1}</td><td><b>${escapeHtml(child.name)}</b></td><td class="col-role">${escapeHtml(child.role || 'YDM Child')}</td><td class="col-group">${escapeHtml(child.seniority || '—')}</td></tr>`),
      emptyText: 'No YDM children recorded.',
    },
  ]

  const PDF_STYLES = `
@page{size:A4 portrait;margin:0}
*{box-sizing:border-box}
body{margin:0;padding:0;background:#fff;font-family:"Segoe UI",Arial,sans-serif;color:#142f28}
.page{position:relative;width:794px;height:1122px;overflow:hidden;background:#ffffff;border:2px solid #0b5b49;padding:20px 28px 42px}
.inner-border{position:absolute;top:7px;right:7px;bottom:7px;left:7px;border:1px solid #d4b25c;pointer-events:none}
.accent-bar{height:4px;background:#0b5b49;margin:0 0 10px}
.page-content{position:relative}
table.letterhead{width:100%;border-collapse:collapse;border:0}
table.letterhead td{border:0;padding:0;vertical-align:middle}
.lh-logo{width:70px;text-align:left}
.lh-right{text-align:right}
.lh-logo img{width:60px;height:60px;object-fit:contain;display:inline-block}
.lh-center{text-align:center;padding:0 10px}
.praise{font-size:9.5px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:#8b6a1c}
.church{margin-top:3px;font-family:Georgia,"Times New Roman",serif;font-size:18.5px;font-weight:700;color:#071f19;line-height:1.18}
.ministry{margin-top:2px;font-size:9.5px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:#0b5b49}
table.mini-header{width:100%;border-collapse:collapse;border:0;margin-bottom:2px}
table.mini-header td{border:0;padding:0 0 4px;font-size:10.5px;color:#0b5b49;vertical-align:middle}
.mini-right{text-align:right;color:#647870 !important;font-size:9.5px !important;width:240px}
.gold-rule{height:2px;background:#d4b25c;margin:7px 0 9px}
h1{margin:0 0 3px;text-align:center;font-family:Georgia,"Times New Roman",serif;font-size:22px;font-weight:700;color:#071f19;line-height:1.18}
.subtitle{margin:0 0 10px;text-align:center;font-size:10px;line-height:1.35;color:#526c62}
table.summary{width:100%;border-collapse:collapse;margin:0 0 12px}
table.summary td{width:12.5%;border:1px solid #c9ddd4;background:#f3f9f6;padding:6px 2px;text-align:center}
table.summary td.summary-total{background:#fef9e7;border-color:#d4b25c}
table.summary b{display:block;font-size:16px;font-weight:800;color:#071f19;line-height:1.1}
table.summary span{display:block;margin-top:2px;font-size:7px;font-weight:700;text-transform:uppercase;letter-spacing:.35px;color:#526c62}
.block{margin-bottom:8px}
.block-head{display:table;width:100%;background:#071f19;color:#ffffff;padding:5px 10px;border-bottom:2px solid #d4b25c}
.block-title{display:table-cell;vertical-align:middle;font-size:10.5px;font-weight:800;letter-spacing:.7px;text-transform:uppercase;line-height:1.2}
.block-count{display:table-cell;vertical-align:middle;text-align:right;width:44px;font-size:9.5px;font-weight:800;color:#f3d27a}
table{width:100%;border-collapse:collapse;font-size:10.5px;table-layout:fixed}
th{background:#edf5f1;color:#12352d;text-align:left;padding:3px 8px 5px;border:1px solid #cfdcd6;font-size:8.5px;font-weight:800;letter-spacing:.55px;text-transform:uppercase;line-height:1.2}
td{border:1px solid #d9e4de;padding:3px 8px 5px;vertical-align:middle;line-height:1.25;color:#1d352e;word-wrap:break-word}
tbody tr:nth-child(even){background:#f8fbfa}
.col-num{width:38px;text-align:center;color:#64748b}
.col-role{width:155px;color:#0b5b49}
.col-place{width:100px;text-align:center}
.col-group{width:95px}
.col-pct{width:138px;text-align:right;white-space:nowrap}
.col-score{width:146px}
.muted{color:#647870;font-size:9px;font-weight:400}
.badge{display:inline-block;padding:1.5px 7px 2.5px;border-radius:4px;font-size:8.5px;font-weight:800;letter-spacing:.35px;text-transform:uppercase;line-height:1.25}
.badge.first{background:#fef3c7;border:1px solid #d97706;color:#92400e}
.badge.second{background:#f1f5f9;border:1px solid #94a3b8;color:#334155}
.empty{text-align:center;color:#64748b;font-style:italic;padding:8px}
table.signatures{position:absolute;bottom:48px;left:28px;right:28px;width:734px;border-collapse:collapse;margin:0}
table.signatures td{border:0;padding:0;text-align:center;width:40%}
table.signatures td.sig-gap{width:20%}
.sig-line{border-top:1.5px solid #0b5b49;padding-top:6px;font-size:10.5px;font-weight:700;color:#12352d;letter-spacing:.4px}
table.page-footer{position:absolute;bottom:18px;left:28px;right:28px;width:734px;border-collapse:collapse;border-top:1px solid #d5e2dc}
table.page-footer td{border:0;padding:4px 0 2px;font-size:8.5px;color:#647870;letter-spacing:.2px}
.pf-right{text-align:right;font-weight:700;color:#0b5b49 !important;width:90px}
`

  const fullHeader = `
    <div class="accent-bar"></div>
    <table class="letterhead"><tr>
      <td class="lh-logo"><img src="${escapeHtml(churchEmblem)}" alt="Church emblem"></td>
      <td class="lh-center">
        <div class="praise">Praise the Lord</div>
        <div class="church">Jehovah Salvation Church, Kollemcode</div>
        <div class="ministry">Youth Divine Movement</div>
      </td>
      <td class="lh-logo lh-right"><img src="${escapeHtml(ydmLogo)}" alt="YDM logo"></td>
    </tr></table>
    <div class="gold-rule"></div>
    <h1>Annual Prize List &middot; ${escapeHtml(year)}</h1>
    <p class="subtitle">Pastor, YDM Roles &amp; Active Members (${MIN_ACTIVE_ATTENDANCE_PCT}%+), Below ${MIN_ACTIVE_ATTENDANCE_PCT}%, Attendance (1st &amp; 2nd), Bible Quiz, Bible Reference, Song Survey &amp; YDM Children &middot; ${totalMeetings} recorded meeting${totalMeetings === 1 ? '' : 's'}</p>
    <table class="summary"><tr>
      <td><b>${roles.length}</b><span>Roles (${MIN_ACTIVE_ATTENDANCE_PCT}%+)</span></td>
      <td><b>${belowThreshold.length}</b><span>Below ${MIN_ACTIVE_ATTENDANCE_PCT}%</span></td>
      <td><b>${attendance.length}</b><span>Attendance</span></td>
      <td><b>${programs['Bible Quiz'].length}</b><span>Bible Quiz</span></td>
      <td><b>${programs['Bible Reference'].length}</b><span>Reference</span></td>
      <td><b>${programs['Song Survey'].length}</b><span>Song Survey</span></td>
      <td><b>${children.length}</b><span>YDM Children</span></td>
      <td class="summary-total"><b>${totalCount}</b><span>Total</span></td>
    </tr></table>`

  const miniHeader = `
    <div class="accent-bar"></div>
    <table class="mini-header"><tr>
      <td><b>JSC YDM &middot; Annual Prize List ${escapeHtml(year)}</b></td>
      <td class="mini-right">Kollemcode &middot; Youth Divine Movement</td>
    </tr></table>
    <div class="gold-rule"></div>`

  const signatures = `
    <table class="signatures"><tr>
      <td><div class="sig-line">YDM President</div></td>
      <td class="sig-gap"></td>
      <td><div class="sig-line">Church Pastor</div></td>
    </tr></table>`

  const renderBlock = (section: PdfSection, rowsSlice: string[], continued: boolean) => {
    const head = section.headers.map(h => `<th${h.className ? ` class="${h.className}"` : ''}>${escapeHtml(h.label)}</th>`).join('')
    const body = rowsSlice.length
      ? rowsSlice.join('')
      : `<tr><td colspan="${section.headers.length}" class="empty">${section.emptyText}</td></tr>`
    const suffix = continued ? ' (continued)' : ''
    return `<section class="block"><div class="block-head"><span class="block-title">${escapeHtml(section.title)}${suffix}</span><span class="block-count">${section.count}</span></div><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></section>`
  }

  const presentationSections = sections.filter((section, index) => index !== 1 && index !== 2 && section.count > 0)
  const presentationContent = `${miniHeader}<h1>Prize Presentation List &middot; ${escapeHtml(year)}</h1><p class="subtitle">YDM roles and active members, Bible Quiz, Bible Reference, Song Survey and YDM children</p>${presentationSections.length ? presentationSections.map(section => renderBlock(section, section.rows, false)).join('') : '<p class="empty">No eligible prize entries recorded.</p>'}`

  // Measure real rendered pixel heights in a hidden 794px iframe so every page fills cleanly without gaps
  const BLOCK_GAP = 8
  const SAFETY_PX = 4
  const INNER_PAGE_H = 1122 - 4 - 20 - 42 // height - top/bottom borders - top/bottom padding
  let firstPageMax = 840
  let nextPageMax = 1000
  let signatureReserve = 38
  let presentationHeight = 0
  const sectionMeasures = sections.map(section => ({
    chromeH: 48,
    emptyH: 30,
    rowHeights: section.rows.map(() => 22),
  }))

  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;height:1122px;border:0;opacity:0;pointer-events:none'
  document.body.appendChild(frame)
  try {
    const doc = frame.contentDocument
    if (doc) {
      const blocksMarkup = sections.map((section, idx) =>
        `<div data-m-sec="${idx}">${renderBlock(section, section.rows, false)}</div>`).join('')
      doc.open()
      doc.write(`<!doctype html><html><head><meta charset="utf-8"><style>${PDF_STYLES}</style></head><body><div class="page" style="height:auto;overflow:visible"><div class="page-content"><div data-m="full" style="display:flow-root">${fullHeader}</div><div data-m="mini" style="display:flow-root">${miniHeader}</div>${blocksMarkup}<div data-m="presentation" style="display:flow-root">${presentationContent}</div><div data-m="sig" style="display:flow-root">${signatures.replace('class="signatures"', 'class="signatures" style="position:static;width:100%"')}</div></div></div></body></html>`)
      doc.close()

      const measureOuter = (el: Element | null) => {
        if (!el) return 0
        const rect = el.getBoundingClientRect()
        const style = doc.defaultView?.getComputedStyle(el)
        const mt = parseFloat(style?.marginTop || '0') || 0
        const mb = parseFloat(style?.marginBottom || '0') || 0
        return rect.height + mt + mb
      }

      const fullEl = doc.querySelector('[data-m="full"]')
      const miniEl = doc.querySelector('[data-m="mini"]')
      const sigEl = doc.querySelector('[data-m="sig"]')
      presentationHeight = measureOuter(doc.querySelector('[data-m="presentation"]'))

      const fullH = measureOuter(fullEl)
      const miniH = measureOuter(miniEl)
      if (fullH > 0) firstPageMax = INNER_PAGE_H - fullH - SAFETY_PX
      if (miniH > 0) nextPageMax = INNER_PAGE_H - miniH - SAFETY_PX
      const sigH = measureOuter(sigEl)
      if (sigH > 0) {
        // Signatures sit at bottom: 48px (4px above .page-content bottom); reserve only the overhang + 12px gap
        signatureReserve = Math.max(0, (48 + sigH) - 44) + 12
      }

      sections.forEach((section, idx) => {
        const wrapper = doc.querySelector(`[data-m-sec="${idx}"]`)
        if (!wrapper) return
        const headH = wrapper.querySelector('.block-head')?.getBoundingClientRect().height || 26
        const theadH = wrapper.querySelector('thead')?.getBoundingClientRect().height || 22
        const rows = [...wrapper.querySelectorAll('tbody tr')]
        sectionMeasures[idx] = {
          chromeH: headH + theadH,
          emptyH: rows[0]?.getBoundingClientRect().height || 30,
          rowHeights: section.rows.length
            ? rows.map(row => row.getBoundingClientRect().height)
            : [],
        }
      })
    }
  } finally {
    frame.remove()
  }

  const pageChunks: string[][] = [[]]
  let usedHeight = 0
  const pageMax = (index: number) => (index === 0 ? firstPageMax : nextPageMax)

  const pushNewPage = () => {
    pageChunks.push([])
    usedHeight = 0
  }

  sections.forEach((section, secIdx) => {
    const measure = sectionMeasures[secIdx]
    const currentIdx = () => pageChunks.length - 1

    if (!section.rows.length) {
      const gap = pageChunks[currentIdx()].length > 0 ? BLOCK_GAP : 0
      const needed = gap + measure.chromeH + measure.emptyH
      if (pageChunks[currentIdx()].length > 0 && usedHeight + needed > pageMax(currentIdx())) {
        pushNewPage()
      }
      pageChunks[currentIdx()].push(renderBlock(section, [], false))
      usedHeight += (pageChunks[currentIdx()].length > 1 ? BLOCK_GAP : 0) + measure.chromeH + measure.emptyH
      return
    }

    let offset = 0
    while (offset < section.rows.length) {
      const idx = currentIdx()
      const maxH = pageMax(idx)
      const gap = pageChunks[idx].length > 0 ? BLOCK_GAP : 0
      let blockH = gap + measure.chromeH
      let end = offset

      while (end < section.rows.length) {
        const nextRowH = measure.rowHeights[end]
        if (usedHeight + blockH + nextRowH > maxH) break
        blockH += nextRowH
        end += 1
      }

      if (end === offset) {
        if (pageChunks[idx].length > 0) {
          pushNewPage()
          continue
        }
        // Always place at least one row on an empty page
        blockH += measure.rowHeights[end]
        end += 1
      }

      pageChunks[idx].push(renderBlock(section, section.rows.slice(offset, end), offset > 0))
      usedHeight += blockH
      offset = end

      if (offset < section.rows.length) {
        pushNewPage()
      }
    }
  })

  // Ensure signature block clears the last table cleanly on the final page
  if (usedHeight + signatureReserve > pageMax(pageChunks.length - 1)) {
    pushNewPage()
  }

  const totalPages = pageChunks.length + 1
  const pagesHtml = pageChunks.map((blocks, index) => {
    const isFirst = index === 0
    const isLast = index === pageChunks.length - 1
    return `<article class="page">
      <div class="inner-border"></div>
      <div class="page-content">
        ${isFirst ? fullHeader : miniHeader}
        ${blocks.join('')}
      </div>
      ${isLast ? signatures : ''}
      <table class="page-footer"><tr>
        <td>JSC Youth Divine Movement &middot; Annual Prize List ${escapeHtml(year)} &middot; Generated on ${escapeHtml(generatedOn)}</td>
        <td class="pf-right">Page ${index + 1} of ${totalPages}</td>
      </tr></table>
    </article>`
  }).join('')

  const presentationMaxHeight = INNER_PAGE_H - signatureReserve - SAFETY_PX
  const presentationScale = presentationHeight > presentationMaxHeight ? presentationMaxHeight / presentationHeight : 1
  const presentationPage = `<article class="page">
    <div class="inner-border"></div>
    <div class="page-content" style="transform:scale(${presentationScale});transform-origin:top left;width:${100 / presentationScale}%">${presentationContent}</div>
    ${signatures}
    <table class="page-footer"><tr>
      <td>JSC Youth Divine Movement &middot; Prize Presentation List ${escapeHtml(year)} &middot; Generated on ${escapeHtml(generatedOn)}</td>
      <td class="pf-right">Page ${totalPages} of ${totalPages}</td>
    </tr></table>
  </article>`

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${PDF_STYLES}</style></head><body>${pagesHtml}${presentationPage}</body></html>`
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

  const allRoleEntries = useMemo(() => getRoleEntries(members, records, year), [members, records, year])
  const roleEntries = useMemo(
    () => allRoleEntries.filter(entry => entry.isPastor || entry.percentage === null || entry.percentage >= MIN_ACTIVE_ATTENDANCE_PCT),
    [allRoleEntries],
  )
  const belowThresholdEntries = useMemo(
    () => allRoleEntries
      .filter(entry => !entry.isPastor && entry.percentage !== null && entry.percentage < MIN_ACTIVE_ATTENDANCE_PCT)
      .sort((a, b) => (b.percentage ?? 0) - (a.percentage ?? 0) || a.name.localeCompare(b.name)),
    [allRoleEntries],
  )
  const { totalMeetings, winners: attendanceWinners } = useMemo(() => getAttendanceWinners(members, records, year), [members, records, year])
  const programWinners = useMemo(() => getProgramWinners(members, records, points, year), [members, records, points, year])
  const childrenEntries = useMemo(() => getChildrenEntries(members), [members])
  const totalPrizes = roleEntries.length + belowThresholdEntries.length + attendanceWinners.length + PROGRAMS.reduce((sum, name) => sum + programWinners[name].length, 0) + childrenEntries.length

  const handleDownloadPdf = async () => {
    if (downloading) return
    setDownloading(true)
    setDownloadError('')
    try {
      const html = buildPrizeListHtml({
        year,
        roles: roleEntries,
        belowThreshold: belowThresholdEntries,
        attendance: attendanceWinners,
        totalMeetings,
        programs: programWinners,
        children: childrenEntries,
      })
      await downloadHtmlPdf(html, `ydm-prize-list-${year}.pdf`, 'a4', '.page')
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
              Includes Pastor (without attendance %), all YDM roles and active members with total attendance percentage, plus 1st &amp; 2nd place winners in Attendance, Bible Quiz, Bible Reference and Song Survey.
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
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <SummaryCard icon={<ShieldCheck size={17} />} label={`Roles (${MIN_ACTIVE_ATTENDANCE_PCT}%+)`} value={roleEntries.length} />
            <SummaryCard icon={<AlertCircle size={17} />} label={`Below ${MIN_ACTIVE_ATTENDANCE_PCT}%`} value={belowThresholdEntries.length} />
            <SummaryCard icon={<CalendarCheck2 size={17} />} label="Attendance" value={attendanceWinners.length} />
            <SummaryCard icon={<BookOpen size={17} />} label="Bible Quiz" value={programWinners['Bible Quiz'].length} />
            <SummaryCard icon={<BookOpen size={17} />} label="Bible Reference" value={programWinners['Bible Reference'].length} />
            <SummaryCard icon={<Music size={17} />} label="Song Survey" value={programWinners['Song Survey'].length} />
            <SummaryCard icon={<Smile size={17} />} label="YDM Children" value={childrenEntries.length} />
            <SummaryCard icon={<Users size={17} />} label="Total Entries" value={totalPrizes} highlight />
          </div>

          <div className="mt-7 space-y-6">
            <PrizeTableCard
              title="YDM Roles & Active Members"
              subtitle={`Pastor (without percentage) and active YDM roles & members with ${MIN_ACTIVE_ATTENDANCE_PCT}% or higher attendance (${totalMeetings} recorded meeting${totalMeetings === 1 ? '' : 's'} in ${year})`}
              count={roleEntries.length}
              icon={<ShieldCheck size={18} />}
              empty="No YDM roles or active members meet this threshold yet."
              ariaLabel="YDM roles and active members prize list"
            >
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-[.1em] text-slate-500">
                  <tr>
                    <th className="w-14 px-4 py-3 text-center">#</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Member name</th>
                    <th className="px-4 py-3">Group</th>
                    <th className="px-4 py-3 text-right">Attendance %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {roleEntries.map((item, index) => (
                    <tr key={item.id}>
                      <td className="px-4 py-3 text-center font-semibold text-slate-400">{index + 1}</td>
                      <td className="px-4 py-3 font-bold text-emerald-900">{item.role}</td>
                      <td className="px-4 py-3 font-bold text-slate-900">{item.name}</td>
                      <td className="px-4 py-3 text-slate-600">{item.seniority || '—'}</td>
                      <td className="px-4 py-3 text-right">
                        {item.isPastor || item.percentage === null ? (
                          <span className="text-slate-400">—</span>
                        ) : (
                          <span className="inline-flex items-baseline gap-1.5">
                            <span className="font-black text-emerald-900">{formatPercentage(item.percentage)}</span>
                            <span className="text-xs text-slate-500">({item.present}/{item.totalMeetings})</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </PrizeTableCard>

            <PrizeTableCard
              title={`Attendance Below ${MIN_ACTIVE_ATTENDANCE_PCT}%`}
              subtitle={`Members with total attendance below ${MIN_ACTIVE_ATTENDANCE_PCT}% out of ${totalMeetings} recorded meeting${totalMeetings === 1 ? '' : 's'} in ${year}`}
              count={belowThresholdEntries.length}
              icon={<AlertCircle size={18} />}
              empty={`No members are below ${MIN_ACTIVE_ATTENDANCE_PCT}% attendance in ${year}.`}
              ariaLabel={`Attendance below ${MIN_ACTIVE_ATTENDANCE_PCT}% list`}
            >
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-[.1em] text-slate-500">
                  <tr>
                    <th className="w-14 px-4 py-3 text-center">#</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Member name</th>
                    <th className="px-4 py-3">Group</th>
                    <th className="px-4 py-3 text-right">Attendance %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {belowThresholdEntries.map((item, index) => (
                    <tr key={item.id}>
                      <td className="px-4 py-3 text-center font-semibold text-slate-400">{index + 1}</td>
                      <td className="px-4 py-3 font-bold text-slate-700">{item.role}</td>
                      <td className="px-4 py-3 font-bold text-slate-900">{item.name}</td>
                      <td className="px-4 py-3 text-slate-600">{item.seniority || '—'}</td>
                      <td className="px-4 py-3 text-right">
                        <span className="inline-flex items-baseline gap-1.5">
                          <span className="font-black text-rose-700">{formatPercentage(item.percentage ?? 0)}</span>
                          <span className="text-xs text-slate-500">({item.present}/{item.totalMeetings})</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </PrizeTableCard>

            <PrizeTableCard
              title="Attendance · 1st & 2nd"
              subtitle={`Top two attendance totals (excluding Kutties) out of ${totalMeetings} recorded meeting${totalMeetings === 1 ? '' : 's'} in ${year}`}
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

            <PrizeTableCard
              title="YDM Children"
              subtitle="List of all YDM children included at the end of the prize list PDF"
              count={childrenEntries.length}
              icon={<Smile size={18} />}
              empty="No YDM children are saved yet."
              ariaLabel="YDM children list"
            >
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-[.1em] text-slate-500">
                  <tr>
                    <th className="w-14 px-4 py-3 text-center">#</th>
                    <th className="px-4 py-3">Child name</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Group</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {childrenEntries.map((child, index) => (
                    <tr key={child.id}>
                      <td className="px-4 py-3 text-center font-semibold text-slate-400">{index + 1}</td>
                      <td className="px-4 py-3 font-bold text-slate-900">{child.name}</td>
                      <td className="px-4 py-3 font-semibold text-emerald-900">{child.role || 'YDM Child'}</td>
                      <td className="px-4 py-3 text-slate-600">{child.seniority || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </PrizeTableCard>
          </div>

          <div className="mt-8 flex flex-col gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/60 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div><p className="font-black text-slate-900">Download full prize list ({year})</p><p className="mt-1 text-xs text-slate-600">Includes a separate presentation page without members below {MIN_ACTIVE_ATTENDANCE_PCT}% or attendance 1st and 2nd prizes.</p></div>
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
