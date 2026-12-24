import { useEffect, useMemo, useState } from 'react'
import { Archive, Download, Plus, Trash2 } from 'lucide-react'
import { archiveAnnualProgram, getMembers } from '../data/api'
import { annualProgramHtml } from '../data/annualProgramPdf'
import { downloadHtmlPdf } from '../data/pdf'
import type { AnnualProgramRow, Member } from '../data/memberStore'
import { currentYearDateBounds, todayDate } from '../data/dateBounds'

const emptyRow = (): AnnualProgramRow => ({ serialNo: 1, programName: '', memberName: '', memberRole: '' })
type CustomName = { memberId: string; teamText: string }

export default function AdminAnnualProgram() {
  const yearBounds = currentYearDateBounds()
  const initialDate = todayDate()
  const [date, setDate] = useState(initialDate)
  const [theme, setTheme] = useState('')
  const [themeVerse, setThemeVerse] = useState('')
  const [rows, setRows] = useState<AnnualProgramRow[]>([emptyRow()])
  const [customNameRows, setCustomNameRows] = useState<Set<number>>(() => new Set())
  const [customNames, setCustomNames] = useState<Record<number, CustomName>>({})
  const [members, setMembers] = useState<Member[]>([])
  const [archiveAfterDownload, setArchiveAfterDownload] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const year = date.slice(0, 4)
  const memberOptions = useMemo(() => [...members].sort((left, right) => left.name.localeCompare(right.name)), [members])

  useEffect(() => { void getMembers().then(setMembers).catch(() => setMessage('Saved members could not be loaded. You can still type member names.')) }, [])

  const updateRow = (index: number, field: 'programName' | 'memberName' | 'memberRole', value: string) => setRows(current => current.map((row, rowIndex) => rowIndex === index ? { ...row, [field]: value } : row))
  const addRow = () => setRows(current => [...current, { ...emptyRow(), serialNo: current.length + 1 }])
  const removeRow = (index: number) => {
    setRows(current => current.filter((_, rowIndex) => rowIndex !== index).map((row, rowIndex) => ({ ...row, serialNo: rowIndex + 1 })))
    setCustomNameRows(current => new Set([...current].filter(rowIndex => rowIndex !== index).map(rowIndex => rowIndex > index ? rowIndex - 1 : rowIndex)))
    setCustomNames(current => Object.fromEntries(Object.entries(current).flatMap(([key, value]) => { const rowIndex = Number(key); return rowIndex === index ? [] : [[rowIndex > index ? rowIndex - 1 : rowIndex, value]] })))
  }
  const chooseMemberName = (index: number, value: string) => {
    if (value === '__custom__') {
      setCustomNameRows(current => new Set(current).add(index))
      setCustomNames(current => ({ ...current, [index]: { memberId: '', teamText: 'and her team' } }))
      setRows(current => current.map((row, rowIndex) => rowIndex === index ? { ...row, memberName: '', memberRole: '' } : row))
      return
    }
    setCustomNameRows(current => { const next = new Set(current); next.delete(index); return next })
    const [memberName = '', memberRole = ''] = value.split('\u0000')
    setRows(current => current.map((row, rowIndex) => rowIndex === index ? { ...row, memberName, memberRole } : row))
  }
  const updateCustomName = (index: number, field: keyof CustomName, value: string) => {
    const next = { ...(customNames[index] || { memberId: '', teamText: 'and her team' }), [field]: value }
    setCustomNames(current => ({ ...current, [index]: next }))
    const member = members.find(item => item.id === next.memberId)
    setRows(current => current.map((row, rowIndex) => rowIndex === index ? { ...row, memberName: member ? `${member.name.trim()} ${next.teamText.trim()}`.trim().slice(0, 120) : '', memberRole: member?.role.trim() || '' } : row))
  }

  const download = async () => {
    if (busy) return
    const cleanRows = rows.map(row => ({ ...row, programName: row.programName.trim(), memberName: row.memberName.trim(), memberRole: row.memberRole?.trim() || '' }))
    if (!date || !theme.trim() || !themeVerse.trim() || cleanRows.some(row => !row.programName || !row.memberName)) { setMessage('Enter the date, annual theme, theme verse, program name, and member name for every row.'); return }
    const program = { id: crypto.randomUUID(), year, date, theme: theme.trim(), themeVerse: themeVerse.trim(), rows: cleanRows }
    setBusy(true); setMessage('')
    try {
      if (archiveAfterDownload) await archiveAnnualProgram(program)
      await downloadHtmlPdf(annualProgramHtml(program), `ydm-annual-program-${year}.pdf`, 'a4', '.page')
      setMessage(archiveAfterDownload ? `PDF downloaded and moved to the ${year} Year archive.` : 'Annual program PDF downloaded.')
    } catch { setMessage(archiveAfterDownload ? 'The PDF could not be archived or downloaded. Please try again.' : 'The PDF could not be downloaded. Please try again.') }
    finally { setBusy(false) }
  }

  return <section className="soft-card mt-6">
    <div><p className="eyebrow">Annual program</p><h2 className="mt-1 text-2xl font-black">Prepare annual program</h2><p className="mt-1 text-sm text-slate-500">Add the yearly theme, its scripture verse, and the program list, then download the formal PDF.</p></div>
    <div className="mt-6 grid gap-4 md:grid-cols-[220px_1fr]">
      <label className="field-label">Date of program<input type="date" min={yearBounds.min} max={yearBounds.max} value={date} onChange={event => setDate(event.target.value)} className="field" /></label>
      <label className="field-label">Theme of {year}<input value={theme} onChange={event => setTheme(event.target.value)} className="field" maxLength={300} placeholder="Enter the annual theme" /></label>
    </div>
    <label className="field-label mt-4">Theme verse<textarea value={themeVerse} onChange={event => setThemeVerse(event.target.value)} className="field min-h-24 resize-y" maxLength={500} placeholder="Example: “Let all that you do be done in love.” — 1 Corinthians 16:14" /></label>
    <div className="mt-6 max-w-full overflow-x-auto rounded-2xl border border-slate-200" tabIndex={0} aria-label="Annual program entries table. Swipe or use Shift and mouse wheel to view all columns."><table className="w-full min-w-[840px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500"><tr><th className="w-20 px-4 py-3">Sl.No</th><th className="px-4 py-3">Name of program</th><th className="px-4 py-3">Member name</th><th className="px-4 py-3">YDM role</th><th className="w-16 px-4 py-3"><span className="sr-only">Action</span></th></tr></thead><tbody className="divide-y divide-slate-100">{rows.map((row, index) => { const selectedCustomMember = members.find(member => member.id === customNames[index]?.memberId); return <tr key={index}><td className="px-4 py-3 text-center font-black">{row.serialNo}</td><td className="px-4 py-3"><input aria-label={`Program name ${row.serialNo}`} value={row.programName} onChange={event => updateRow(index, 'programName', event.target.value)} className="field" maxLength={200} /></td><td className="px-4 py-3">{customNameRows.has(index) ? <div className="grid gap-2"><select autoFocus aria-label={`Team leader ${row.serialNo}`} value={customNames[index]?.memberId || ''} onChange={event => updateCustomName(index, 'memberId', event.target.value)} className="field"><option value="">Select the person</option>{memberOptions.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}</select><input aria-label={`Team wording ${row.serialNo}`} value={customNames[index]?.teamText || ''} onChange={event => updateCustomName(index, 'teamText', event.target.value)} className="field" maxLength={60} placeholder="and her team" /></div> : <select aria-label={`Member name ${row.serialNo}`} value={`${row.memberName}\u0000${row.memberRole || ''}`} onChange={event => chooseMemberName(index, event.target.value)} className="field"><option value={'\u0000'}>Select a member</option>{memberOptions.map(member => <option key={member.id} value={`${member.name}\u0000${member.role}`}>{member.name}</option>)}<option value="__custom__">Customize…</option></select>}{customNameRows.has(index) && <button type="button" className="mt-2 text-xs font-bold text-emerald-800 underline underline-offset-2" onClick={() => chooseMemberName(index, '\u0000')}>Choose one saved member</button>}</td><td className="px-4 py-3 font-semibold text-slate-700">{selectedCustomMember?.role || row.memberRole || '—'}</td><td className="px-4 py-3"><button type="button" aria-label={`Remove row ${row.serialNo}`} title="Remove row" disabled={rows.length === 1} onClick={() => removeRow(index)} className="inline-grid min-h-11 min-w-11 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-30"><Trash2 size={17} /></button></td></tr> })}</tbody></table></div>
    <button type="button" onClick={addRow} disabled={rows.length >= 100} className="secondary-dark-btn mt-4"><Plus size={17} /> Add program row</button>
    <div className="mt-7 flex flex-col gap-4 border-t border-slate-200 pt-5 sm:flex-row sm:items-center sm:justify-between"><label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-sm font-bold text-emerald-900"><input type="checkbox" checked={archiveAfterDownload} onChange={event => setArchiveAfterDownload(event.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-emerald-700" /><span><span className="flex items-center gap-2"><Archive size={16} /> Move to Year archive</span><span className="mt-1 block text-xs font-normal text-emerald-800">When checked, this PDF record is saved under {year} after download.</span></span></label><button type="button" onClick={() => void download()} disabled={busy} className="primary-btn shrink-0 justify-center"><Download size={17} /> {busy ? 'Preparing PDF…' : 'Download PDF'}</button></div>
    {message && <p role="status" className={`mt-4 text-sm font-semibold ${message.includes('could not') || message.startsWith('Enter') ? 'text-rose-700' : 'text-emerald-700'}`}>{message}</p>}
  </section>
}
