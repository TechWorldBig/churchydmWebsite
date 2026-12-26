import { useEffect, useMemo, useState } from 'react'
import { Download, Plus, Trash2 } from 'lucide-react'
import { getMembers } from '../data/api'
import { downloadHtmlPdf } from '../data/pdf'
import { responsibilitiesHtml, type ResponsibilityRow } from '../data/responsibilitiesPdf'
import type { Member } from '../data/memberStore'

const emptyRow = (serialNo: number): ResponsibilityRow => ({ serialNo, memberName: '', responsibility: '' })

export default function AdminResponsibilities() {
  const [year, setYear] = useState(String(new Date().getFullYear()))
  const [rows, setRows] = useState<ResponsibilityRow[]>([emptyRow(1)])
  const [members, setMembers] = useState<Member[]>([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const memberOptions = useMemo(() => [...members].sort((left, right) => left.name.localeCompare(right.name)), [members])

  useEffect(() => { void getMembers().then(setMembers).catch(() => setMessage('Saved members could not be loaded. You can still type member names.')) }, [])

  const updateRow = (index: number, field: 'memberName' | 'responsibility', value: string) => setRows(current => current.map((row, rowIndex) => rowIndex === index ? { ...row, [field]: value } : row))
  const addRow = () => setRows(current => [...current, emptyRow(current.length + 1)])
  const removeRow = (index: number) => setRows(current => current.filter((_, rowIndex) => rowIndex !== index).map((row, rowIndex) => ({ ...row, serialNo: rowIndex + 1 })))

  const download = async () => {
    if (busy) return
    const cleanRows = rows.map(row => ({ ...row, memberName: row.memberName.trim(), responsibility: row.responsibility.trim() }))
    if (!/^\d{4}$/.test(year) || cleanRows.some(row => !row.memberName || !row.responsibility)) { setMessage('Enter a four-digit year, member name, and responsibility for every row.'); return }
    setBusy(true); setMessage('')
    try { await downloadHtmlPdf(responsibilitiesHtml(year, cleanRows), `ydm-responsibilities-${year}.pdf`, 'a4', '.page'); setMessage('Responsibilities PDF downloaded.') }
    catch { setMessage('The PDF could not be downloaded. Please try again.') }
    finally { setBusy(false) }
  }

  return <section className="soft-card mt-6">
    <div><p className="eyebrow">Ministry responsibilities</p><h2 className="mt-1 text-2xl font-black">Prepare responsibilities list</h2><p className="mt-1 text-sm text-slate-500">Assign each member a responsibility and download the formal list as a PDF.</p></div>
    <label className="field-label mt-6 max-w-56">Year<input aria-label="Responsibilities year" inputMode="numeric" value={year} onChange={event => setYear(event.target.value.replace(/\D/g, '').slice(0, 4))} className="field" /></label>
    <div className="mt-6 max-w-full overflow-x-auto rounded-2xl border border-slate-200" tabIndex={0} aria-label="Responsibilities table. Swipe or use Shift and mouse wheel to view all columns."><table className="w-full min-w-[720px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500"><tr><th className="w-20 px-4 py-3">Sl.No</th><th className="px-4 py-3">Member name</th><th className="px-4 py-3">Responsibility</th><th className="w-16 px-4 py-3"><span className="sr-only">Action</span></th></tr></thead><tbody className="divide-y divide-slate-100">{rows.map((row, index) => <tr key={row.serialNo}><td className="px-4 py-3 text-center font-black">{row.serialNo}</td><td className="px-4 py-3"><input aria-label={`Member name ${row.serialNo}`} list="responsibility-members" value={row.memberName} onChange={event => updateRow(index, 'memberName', event.target.value)} className="field" maxLength={120} placeholder="Select or type a member" /></td><td className="px-4 py-3"><input aria-label={`Responsibility ${row.serialNo}`} value={row.responsibility} onChange={event => updateRow(index, 'responsibility', event.target.value)} className="field" maxLength={200} placeholder="Enter responsibility" /></td><td className="px-4 py-3"><button type="button" aria-label={`Remove row ${row.serialNo}`} title="Remove row" disabled={rows.length === 1} onClick={() => removeRow(index)} className="inline-grid min-h-11 min-w-11 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-30"><Trash2 size={17} /></button></td></tr>)}</tbody></table></div>
    <datalist id="responsibility-members">{memberOptions.map(member => <option key={member.id} value={member.name} />)}</datalist>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><button type="button" onClick={addRow} disabled={rows.length >= 100} className="secondary-dark-btn"><Plus size={17} /> Add responsibility row</button><button type="button" onClick={() => void download()} disabled={busy} className="primary-btn justify-center"><Download size={17} /> {busy ? 'Preparing PDF…' : 'Download PDF'}</button></div>
    {message && <p role="status" className={`mt-4 text-sm font-semibold ${message.includes('could not') || message.startsWith('Enter') ? 'text-rose-700' : 'text-emerald-700'}`}>{message}</p>}
  </section>
}
