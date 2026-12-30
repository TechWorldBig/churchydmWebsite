import { officialLetterheadCss, officialLetterheadHtml } from './reportHeader'
import type { AttendanceRecord, Member, Prize, ProgramPoint, WeeklyProgram } from './memberStore'

const esc = (value: unknown) =>
  String(value ?? '').replace(/[&<>'"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character] || character)

type SectionSpec = {
  title: string
  headers: string[]
  widths: string[]
  rows: string[][]
  emptyText: string
}

const ARCHIVE_PDF_STYLES = `
@page{size:A4 portrait;margin:0}
*{box-sizing:border-box}
body{margin:0;padding:0;background:#fff;color:#172b24;font-family:"Segoe UI",Arial,sans-serif}
.page{position:relative;width:794px;height:1122px;padding:24px 36px 46px;overflow:hidden;background:#fff;border:2px solid #0b5b49}
.inner-border{position:absolute;top:7px;right:7px;bottom:7px;left:7px;border:1px solid #c9a64a;pointer-events:none}
.page-content{position:relative}
${officialLetterheadCss}
.jsc-lh-rule{margin:7px 0 8px}
.sub{color:#526c62;font-size:10.5px;text-align:center;margin:0 0 10px}
table.mini-header{width:100%;border-collapse:collapse;border-bottom:2px solid #c9a64a;margin:0 0 10px}
table.mini-header td{border:0;padding:0 0 5px;font-size:10.5px;color:#0b5b49;vertical-align:middle}
.mini-title{font-weight:800;color:#071f19}
.mini-right{text-align:right;color:#64748b;font-size:9.5px}
table.summary{width:100%;border-collapse:collapse;margin:0 0 10px;table-layout:fixed}
table.summary td{border:1px solid #c7dfd4;background:#edf7f1;padding:6px 4px;text-align:center}
table.summary b{display:block;font-size:16px;color:#071f19;line-height:1.15}
table.summary span{display:block;font-size:8px;font-weight:700;text-transform:uppercase;letter-spacing:.45px;color:#526c62;margin-top:2px}
.sec-heading{font-size:11.5px;font-weight:800;color:#087f5b;margin:10px 0 4px;padding-bottom:3px;border-bottom:1.5px solid #0b5b49}
.sec-heading.first-on-page{margin-top:0}
table.data{width:100%;border-collapse:collapse;table-layout:fixed;font-size:8.6px;line-height:1.28}
table.data th{background:#071f19;color:#fff;text-align:left;padding:4px 5px;font-size:7.8px;font-weight:700;text-transform:uppercase;letter-spacing:.35px;border:1px solid #071f19}
table.data td{border:1px solid #dce8e1;padding:3px 5px;vertical-align:top;color:#1f2f2a;overflow-wrap:anywhere}
table.data tbody tr:nth-child(even) td{background:#f7fbf9}
table.data td.status-present{color:#087f5b;font-weight:700}
table.data td.status-absent{color:#be123c;font-weight:700}
.empty-cell{color:#64748b;font-style:italic;text-align:center;padding:8px 5px !important}
table.page-footer{position:absolute;bottom:16px;left:36px;width:722px;border-collapse:collapse;border-top:1px solid #d5e2dc}
table.page-footer td{border:0;padding:4px 0 0;font-size:8.5px;color:#64748b}
.pf-right{text-align:right;font-weight:700;color:#0b5b49;width:100px}
`

const renderTable = (headers: string[], widths: string[], rowsHtml: string) =>
  `<table class="data"><colgroup>${widths.map(w => `<col style="width:${w}">`).join('')}</colgroup><thead><tr>${headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rowsHtml}</tbody></table>`

const renderRow = (cells: string[], highlightStatus = false) =>
  `<tr>${cells.map((cell, idx) => {
    if (highlightStatus && idx === 2) {
      const cls = cell === 'Present' ? 'status-present' : 'status-absent'
      return `<td class="${cls}">${esc(cell)}</td>`
    }
    return `<td>${esc(cell)}</td>`
  }).join('')}</tr>`

export function buildYearArchivePdfHtml(params: {
  year: string
  members: Member[]
  attendance: AttendanceRecord[]
  points: ProgramPoint[]
  weekly: WeeklyProgram[]
  prizes: Prize[]
}) {
  const { year, members, attendance, points, weekly, prizes } = params
  const present = attendance.filter(item => item.present).length
  const absent = attendance.length - present
  const generatedOn = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date())

  const sections: SectionSpec[] = [
    {
      title: `Members (${members.length})`,
      headers: ['Name', 'Role', 'Seniority', 'Email', 'Phone'],
      widths: ['24%', '19%', '12%', '28%', '17%'],
      rows: members.map(item => [item.name, item.role, item.seniority || '—', item.email || '—', item.phone || '—']),
      emptyText: 'No members saved.',
    },
    {
      title: `Attendance (${attendance.length})`,
      headers: ['Member', 'Date', 'Status', 'Note'],
      widths: ['30%', '16%', '12%', '42%'],
      rows: attendance.map(item => [item.name, item.date, item.present ? 'Present' : 'Absent', item.note || '—']),
      emptyText: 'No attendance records saved.',
    },
    {
      title: `Program points (${points.length})`,
      headers: ['Member', 'Seniority', 'Program', 'Date', 'Answered'],
      widths: ['29%', '13%', '26%', '17%', '15%'],
      rows: points.map(item => [item.name, item.seniority || '—', item.program, item.date, `${item.questionsAnswered}/5`]),
      emptyText: 'No program points saved.',
    },
    {
      title: `Weekly programs (${weekly.length})`,
      headers: ['Date', 'Sl.No', 'Program', 'Member'],
      widths: ['17%', '10%', '43%', '30%'],
      rows: weekly.map(item => [item.date, String(item.serialNo), item.programName, item.memberName]),
      emptyText: 'No weekly programs saved.',
    },
    {
      title: `Prizes (${prizes.length})`,
      headers: ['Recipient', 'Category', 'Prize', 'Place', 'Date'],
      widths: ['25%', '22%', '24%', '13%', '16%'],
      rows: prizes.map(item => [item.memberName, item.category, item.prizeName, item.place || '—', item.date]),
      emptyText: 'No prizes saved.',
    },
  ]

  const firstHeader = `${officialLetterheadHtml(`Year Archive · ${year}`, year)}
    <div class="sub">Read-only annual member, attendance, program and prize record</div>
    <table class="summary"><tr>
      <td><b>${members.length}</b><span>Members</span></td>
      <td><b>${present}</b><span>Present</span></td>
      <td><b>${absent}</b><span>Absent</span></td>
      <td><b>${points.length}</b><span>Program points</span></td>
      <td><b>${weekly.length}</b><span>Weekly programs</span></td>
      <td><b>${prizes.length}</b><span>Prizes</span></td>
    </tr></table>`

  const miniHeader = `<table class="mini-header"><tr>
      <td><span class="mini-title">Year Archive &middot; ${esc(year)}</span> &middot; Continued</td>
      <td class="mini-right">Jehovah Salvation Church &middot; Youth Divine Movement</td>
    </tr></table>`

  // Measure real heights in a hidden 794px iframe so no row splits and no page overflows
  const INNER_H = 1122 - 4 - 24 - 46 // border(4) + top(24) + bottom(46)
  const SAFETY_PX = 8
  let firstMax = 880
  let nextMax = 1000
  let sectionHeadingH = 26
  let sectionHeadTopMargin = 10
  const tableHeaderHeights = sections.map(() => 22)
  const rowHeights: number[][] = sections.map(s => s.rows.map(() => 18))

  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;height:1122px;border:0;opacity:0;pointer-events:none'
  document.body.appendChild(frame)
  try {
    const doc = frame.contentDocument
    if (doc) {
      const sampleSections = sections.map((sec, si) => {
        const isAtt = si === 1
        const bodyRows = sec.rows.length
          ? sec.rows.map(cells => renderRow(cells, isAtt)).join('')
          : `<tr><td colspan="${sec.headers.length}" class="empty-cell">${esc(sec.emptyText)}</td></tr>`
        return `<div data-s="${si}"><div class="sec-heading${si === 0 ? ' first-on-page' : ''}" data-sh="${si}">${esc(sec.title)}</div>${renderTable(sec.headers, sec.widths, bodyRows)}</div>`
      }).join('')
      doc.open()
      doc.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${ARCHIVE_PDF_STYLES}</style></head><body><div class="page" style="height:auto;overflow:visible"><div class="page-content"><div data-m="first" style="display:flow-root">${firstHeader}</div><div data-m="next" style="display:flow-root">${miniHeader}</div>${sampleSections}</div></div></body></html>`)
      doc.close()
      const rectH = (el: Element | null | undefined) => el?.getBoundingClientRect().height || 0
      const firstH = Math.ceil(rectH(doc.querySelector('[data-m="first"]')))
      const nextH = Math.ceil(rectH(doc.querySelector('[data-m="next"]')))
      if (firstH > 0) firstMax = INNER_H - firstH - SAFETY_PX
      if (nextH > 0) nextMax = INNER_H - nextH - SAFETY_PX
      const headingEl = doc.querySelector('[data-sh="0"]')
      if (headingEl) sectionHeadingH = Math.ceil(rectH(headingEl)) + 4
      sections.forEach((_, si) => {
        const wrap = doc.querySelector(`[data-s="${si}"]`)
        if (!wrap) return
        const thead = wrap.querySelector('thead')
        if (thead) tableHeaderHeights[si] = Math.ceil(rectH(thead))
        const trs = [...wrap.querySelectorAll('tbody tr')]
        rowHeights[si] = trs.map(tr => rectH(tr) || 18)
      })
    }
  } finally {
    frame.remove()
  }

  // Paginate sections & rows cleanly without splitting any row
  const pages: string[][] = [[]]
  let used = 0
  const maxFor = (index: number) => (index === 0 ? firstMax : nextMax)
  const startNewPage = () => {
    pages.push([])
    used = 0
  }

  sections.forEach((sec, si) => {
    const isAtt = si === 1
    const theadH = tableHeaderHeights[si]
    const totalRows = sec.rows.length
    let rowIdx = 0

    if (totalRows === 0) {
      const topGap = pages[pages.length - 1].length === 0 ? 0 : sectionHeadTopMargin
      const emptyRowH = rowHeights[si][0] || 26
      const needed = topGap + sectionHeadingH + theadH + emptyRowH
      if (pages[pages.length - 1].length > 0 && used + needed > maxFor(pages.length - 1)) startNewPage()
      const isFirstOnPage = pages[pages.length - 1].length === 0
      const emptyHtml = `<tr><td colspan="${sec.headers.length}" class="empty-cell">${esc(sec.emptyText)}</td></tr>`
      pages[pages.length - 1].push(
        `<div class="sec-heading${isFirstOnPage ? ' first-on-page' : ''}">${esc(sec.title)}</div>${renderTable(sec.headers, sec.widths, emptyHtml)}`,
      )
      used += (isFirstOnPage ? 0 : sectionHeadTopMargin) + sectionHeadingH + theadH + emptyRowH
      return
    }

    let isContinuation = false
    while (rowIdx < totalRows) {
      const topGap = pages[pages.length - 1].length === 0 ? 0 : sectionHeadTopMargin
      const minNeeded = topGap + sectionHeadingH + theadH + (rowHeights[si][rowIdx] || 18)
      if (pages[pages.length - 1].length > 0 && used + minNeeded > maxFor(pages.length - 1)) {
        startNewPage()
      }
      const isFirstOnPage = pages[pages.length - 1].length === 0
      const headingCost = (isFirstOnPage ? 0 : sectionHeadTopMargin) + sectionHeadingH + theadH
      const availForRows = maxFor(pages.length - 1) - used - headingCost

      let takenHeight = 0
      const chunkRows: string[] = []
      while (rowIdx < totalRows) {
        const rh = rowHeights[si][rowIdx] || 18
        if (chunkRows.length > 0 && takenHeight + rh > availForRows) break
        chunkRows.push(renderRow(sec.rows[rowIdx], isAtt))
        takenHeight += rh
        rowIdx++
      }

      const headingLabel = isContinuation ? `${sec.title} (continued)` : sec.title
      pages[pages.length - 1].push(
        `<div class="sec-heading${isFirstOnPage ? ' first-on-page' : ''}">${esc(headingLabel)}</div>${renderTable(sec.headers, sec.widths, chunkRows.join(''))}`,
      )
      used += headingCost + takenHeight
      isContinuation = true
    }
  })

  const totalPages = pages.length
  const renderedPages = pages.map((blocks, index) => {
    const isFirst = index === 0
    return `<article class="page">
      <div class="inner-border"></div>
      <div class="page-content">${isFirst ? firstHeader : miniHeader}${blocks.join('')}</div>
      <table class="page-footer"><tr>
        <td>JSC Youth Divine Movement &middot; Year Archive ${esc(year)} &middot; Generated on ${esc(generatedOn)}</td>
        <td class="pf-right">Page ${index + 1} of ${totalPages}</td>
      </tr></table>
    </article>`
  }).join('')

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${ARCHIVE_PDF_STYLES}</style></head><body>${renderedPages}</body></html>`
}
