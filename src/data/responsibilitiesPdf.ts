import { officialLetterheadCss, officialLetterheadHtml } from './reportHeader'

export type ResponsibilityRow = { serialNo: number; memberName: string; responsibility: string }

const escapeHtml = (value: string) => value.replace(/[&<>'"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character] || character)

export function responsibilitiesHtml(year: string, rows: ResponsibilityRow[]) {
  const tableRows = rows.map(row => `<tr><td>${row.serialNo}</td><td>${escapeHtml(row.memberName)}</td><td>${escapeHtml(row.responsibility)}</td></tr>`).join('')
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
@page{size:A4 portrait;margin:10mm}*{box-sizing:border-box}body{margin:0;background:#fff;font-family:"Segoe UI",Arial,sans-serif;color:#12352d}.page{min-height:1040px;border:1px solid #c9a64a;padding:28px 34px 26px;background:linear-gradient(180deg,#f6fbf8 0,#fff 220px)}${officialLetterheadCss}.title{text-align:center;margin:22px 0 6px;font-family:Georgia,"Times New Roman",serif;font-size:29px}.subtitle{text-align:center;margin:0 0 24px;color:#58736c;font-size:12px}table{width:100%;border-collapse:collapse;font-size:12px}th{background:#0b5b49;color:#fff;text-align:left;padding:10px 12px;font-size:10px;letter-spacing:.65px;text-transform:uppercase}th:first-child,td:first-child{width:70px;text-align:center}td{border:1px solid #d8e2de;padding:11px 12px;vertical-align:top}tbody tr:nth-child(even){background:#f7faf8}.signatures{display:flex;justify-content:space-between;gap:28px;margin-top:90px;padding:0 8px}.signature{width:160px;border-top:1px solid #688078;padding-top:7px;text-align:center;font-size:10px;font-weight:700;color:#315a50}.footer{margin-top:28px;text-align:center;font-size:8px;letter-spacing:.8px;text-transform:uppercase;color:#82958f}
</style></head><body><main class="page">${officialLetterheadHtml('Responsibilities', year)}<h1 class="title">Responsibilities</h1><p class="subtitle">Youth Divine Movement · ${escapeHtml(year)}</p><table><thead><tr><th>Sl. No.</th><th>Member name</th><th>Responsibility</th></tr></thead><tbody>${tableRows}</tbody></table><div class="signatures"><div class="signature">YDM President</div><div class="signature">Pastor</div></div><div class="footer">JSC Youth Divine Movement · Responsibilities ${escapeHtml(year)}</div></main></body></html>`
}
