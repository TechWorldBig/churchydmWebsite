import { officialLetterheadCss, officialLetterheadHtml } from './reportHeader'

const escapeHtml = (value: string) => value.replace(/[&<>'"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character] || character)

export function audienceParticipantsHtml(programNames: string[], year: string) {
  const rows = Array.from({ length: 5 }, () => '<tr><td></td><td></td></tr>').join('')
  const tables = programNames.map(programName => `<section class="program"><p class="program-name">Program name: <span>${escapeHtml(programName)}</span></p><table class="participants"><thead><tr><th>Serial number</th><th>Participant&apos;s name</th></tr></thead><tbody>${rows}</tbody></table></section>`).join('')
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@page{size:A4 portrait;margin:11mm}*{box-sizing:border-box}
body{margin:0;color:#102a24;font-family:Arial,sans-serif}
.page{width:190mm;height:274mm;border:2px solid #0b5b49;padding:16px;background:#fff}
${officialLetterheadCss}
.document-title{text-align:center;margin:2px 0 8px;font-family:Georgia,"Times New Roman",serif;font-size:18px;color:#071f19}
.program-name{margin:0 0 2mm;font-size:11px;font-weight:700}
.program-name span{font-weight:400}
.program{margin:0 0 2mm}
table.participants{width:100%;border-collapse:collapse;table-layout:fixed;margin:0}
.participants th{background:#007e60;color:#fff;padding:3px 10px;font-size:10px;text-align:left;height:6mm}
.participants th:first-child{width:115px}
.participants td{border:1px solid #172b24;height:5.2mm}
.signatures{display:flex;justify-content:space-between;margin:16mm 12px 0}
.signature{width:190px;border-top:1px solid #172b24;padding-top:7px;text-align:center;font-size:11px;font-weight:700}
.footer{margin-top:9px;text-align:center;color:#667b74;font-size:9px}
</style></head><body><main class="page">${officialLetterheadHtml('Annual Day Program · Audience Participants', year)}<h1 class="document-title">Audience Participant Register</h1>${tables}<div class="signatures"><div class="signature">YDM President signature</div><div class="signature">Pastor signature</div></div><p class="footer">Annual Day Program · ${escapeHtml(year)}</p></main></body></html>`
}
