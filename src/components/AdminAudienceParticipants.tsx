import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react'
import { Archive, Download, Eye, FileUp, Trash2 } from 'lucide-react'
import { archiveAudienceParticipantSheet, deleteAudienceParticipantSheet, getAudienceParticipantSheets } from '../data/api'
import { audienceParticipantsHtml } from '../data/audienceParticipantsPdf'
import { downloadHtmlPdf } from '../data/pdf'
import type { AudienceParticipantSheet } from '../data/memberStore'
import { currentYearDateBounds, todayDate } from '../data/dateBounds'

const readImage = (file: File) => new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(file) })

export default function AdminAudienceParticipants() {
  const bounds = currentYearDateBounds()
  const [programNames, setProgramNames] = useState(() => Array(5).fill('') as string[])
  const [eventDate, setEventDate] = useState(todayDate())
  const [uploadYear, setUploadYear] = useState(() => String(new Date().getFullYear()))
  const [moveToArchive, setMoveToArchive] = useState(false)
  const [image, setImage] = useState('')
  const [imageName, setImageName] = useState('')
  const [sheets, setSheets] = useState<AudienceParticipantSheet[]>([])
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const year = eventDate.slice(0, 4)
  const updateProgramName = (index: number, value: string) => setProgramNames(current => current.map((name, position) => position === index ? value : name))
  const groupedSheets = useMemo(() => [...sheets.reduce((groups, sheet) => { const items = groups.get(sheet.year) || []; items.push(sheet); groups.set(sheet.year, items); return groups }, new Map<string, AudienceParticipantSheet[]>())].sort(([left], [right]) => right.localeCompare(left)), [sheets])

  const load = () => { setLoading(true); return getAudienceParticipantSheets().then(setSheets).catch(() => setMessage('Archived sheets could not be loaded. Please refresh and try again.')).finally(() => setLoading(false)) }
  useEffect(() => { void load() }, [])

  const chooseImage = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (file.size > 2_000_000 || !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) { setMessage('Choose a JPG, PNG, WebP or GIF image under 2 MB.'); event.target.value = ''; return }
    try { setImage(await readImage(file)); setImageName(file.name); setMessage('') } catch { setMessage('The image could not be read. Choose it again.') }
  }

  const downloadBlank = async () => {
    if (programNames.some(name => !name.trim())) { setMessage('Enter all five program names before downloading the form.'); return }
    setBusy(true); setMessage('')
    try { await downloadHtmlPdf(audienceParticipantsHtml(programNames.map(name => name.trim()), year), `audience-participants-${year}.pdf`, 'a4', '.page'); setMessage('Participant form downloaded.') }
    catch { setMessage('The participant form could not be downloaded. Please try again.') }
    finally { setBusy(false) }
  }

  const upload = async () => {
    const cleanYear = uploadYear.trim()
    if (!image) { setMessage('Choose the completed sheet image.'); return }
    if (!/^\d{4}$/.test(cleanYear)) { setMessage('Enter a valid 4-digit year.'); return }
    if (!moveToArchive) { setMessage('Tick Move to archive before uploading.'); return }
    const enteredPrograms = programNames.map(name => name.trim()).filter(Boolean)
    const fileLabel = imageName.replace(/\.[^.]+$/, '').trim() || `Completed Sheet ${cleanYear}`
    const sheetProgramName = (enteredPrograms.length ? enteredPrograms.join(' · ') : fileLabel).slice(0, 200)
    const sheetDate = eventDate.startsWith(`${cleanYear}-`) ? eventDate : `${cleanYear}-01-01`
    setBusy(true); setMessage('')
    try {
      const result = await archiveAudienceParticipantSheet({ id: crypto.randomUUID(), year: cleanYear, programName: sheetProgramName, eventDate: sheetDate, image })
      setSheets(current => [result.sheet, ...current]); setImage(''); setImageName(''); setMoveToArchive(false); if (inputRef.current) inputRef.current.value = ''
      setMessage(`Completed sheet uploaded to the ${cleanYear} archive.`)
    } catch { setMessage('The completed sheet could not be uploaded. Please try again.') }
    finally { setBusy(false) }
  }

  const remove = async (sheet: AudienceParticipantSheet) => {
    if (!window.confirm(`Delete the archived sheet for “${sheet.programName}”? This also removes its image from the bucket.`)) return
    setBusy(true); setMessage('')
    try { await deleteAudienceParticipantSheet(sheet.id); setSheets(current => current.filter(item => item.id !== sheet.id)); setMessage('Archived sheet deleted.') }
    catch { setMessage('The archived sheet could not be deleted. Please try again.') }
    finally { setBusy(false) }
  }

  const isError = message.includes('could not') || message.startsWith('Enter') || message.startsWith('Choose') || message.startsWith('Tick')
  return <div className="grid gap-6">
    <section className="soft-card mt-6">
      <div><p className="eyebrow">Annual Day register</p><h2 className="mt-1 text-2xl font-black">Audience program participants</h2><p className="mt-1 max-w-2xl text-sm text-slate-500">Download five branded tables, each with five blank rows. After the event, photograph or scan the completed sheets and upload each image to the archive.</p></div>
      <div className="mt-6 grid gap-4 md:grid-cols-2">{programNames.map((name, index) => <label className="field-label" key={index}>Program name {index + 1}<input value={name} onChange={event => updateProgramName(index, event.target.value)} className="field" maxLength={200} placeholder={index === 0 ? 'Example: Bible Quiz for Audience' : `Enter program ${index + 1}`} /></label>)}<label className="field-label">Event date<input type="date" min={bounds.min} max={bounds.max} value={eventDate} onChange={event => setEventDate(event.target.value)} className="field" /></label></div>
      <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="border-b-2 border-amber-400 bg-emerald-950 px-5 py-4 text-center text-white"><p className="font-serif text-lg font-bold">Jehovah Salvation Church, Kollemcode</p><p className="text-xs text-emerald-100">Annual Day Program · {year}</p></div><div className="space-y-5 p-5">{programNames.map((name, tableIndex) => <div key={tableIndex}><p className="mb-2 text-sm font-bold">Program name: <span className="font-normal">{name || '____________________________'}</span></p><div className="grid grid-cols-[minmax(100px,18%)_1fr] text-sm">{['Serial number', "Participant's name"].map(heading => <div key={heading} className="border bg-emerald-700 p-3 font-bold text-white">{heading}</div>)}{Array.from({ length: 10 }, (_, index) => <div className="min-h-12 border" key={index}></div>)}</div></div>)}<div className="flex justify-between gap-4 px-2 pt-10 text-sm font-bold sm:px-10"><span className="w-52 border-t border-slate-700 pt-2 text-center">YDM President signature</span><span className="w-52 border-t border-slate-700 pt-2 text-center">Pastor signature</span></div></div></div>
      <p className="mt-3 text-xs text-slate-500">The single-page PDF has one five-row table for each program name.</p>
      <button type="button" onClick={() => void downloadBlank()} disabled={busy} className="primary-btn mt-5"><Download size={17} /> Download five-table PDF</button>
    </section>
    <section className="soft-card">
      <div className="flex items-start gap-3"><span className="icon-box"><FileUp size={20} /></span><div><h2 className="text-xl font-black">Upload completed sheet</h2><p className="mt-1 text-sm text-slate-500">Images are stored in the connected bucket and listed below by year.</p></div></div>
      <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_160px]">
        <label className="field-label">Completed sheet image<input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={event => void chooseImage(event)} className="field file:mr-4 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-2 file:font-bold file:text-emerald-800" /></label>
        <label className="field-label">Year<input type="text" inputMode="numeric" maxLength={4} value={uploadYear} onChange={event => setUploadYear(event.target.value.replace(/\D/g, ''))} className="field" placeholder="2026" /></label>
      </div>
      {imageName && <p className="mt-2 text-xs font-semibold text-emerald-700">Ready to upload: {imageName}</p>}
      <label className="mt-4 inline-flex cursor-pointer items-center gap-2.5 text-sm font-bold text-slate-700"><input type="checkbox" checked={moveToArchive} onChange={event => setMoveToArchive(event.target.checked)} className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600" /> Move to archive</label>
      <div><button type="button" onClick={() => void upload()} disabled={busy || !image} className="primary-btn mt-4"><Archive size={17} /> {busy ? 'Working…' : 'Upload to archive'}</button></div>
      {message && <p role="status" className={`mt-4 text-sm font-semibold ${isError ? 'text-rose-700' : 'text-emerald-700'}`}>{message}</p>}
    </section>
    <section className="soft-card"><div><p className="eyebrow">Protected records</p><h2 className="mt-1 text-xl font-black">Completed-sheet archive</h2></div>{loading ? <p role="status" className="mt-5 text-sm text-slate-500">Loading archived sheets…</p> : groupedSheets.length === 0 ? <p className="mt-5 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-500">No completed participant sheets have been uploaded yet.</p> : <div className="mt-5 grid gap-5">{groupedSheets.map(([archiveYear, items]) => <div key={archiveYear}><h3 className="mb-3 text-lg font-black text-emerald-900">{archiveYear} archive</h3><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{items.map(sheet => <article key={sheet.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50"><img src={sheet.imageUrl} alt={`Completed participant sheet for ${sheet.programName}`} className="h-44 w-full bg-white object-contain" /><div className="p-4"><h4 className="font-black">{sheet.programName}</h4><p className="mt-1 text-xs text-slate-500">{sheet.eventDate}</p><div className="mt-3 flex flex-wrap gap-2"><a href={sheet.imageUrl} target="_blank" rel="noreferrer" className="secondary-dark-btn"><Eye size={16} /> View</a><button type="button" onClick={() => void remove(sheet)} disabled={busy} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 text-sm font-bold text-rose-700"><Trash2 size={16} /> Delete</button></div></div></article>)}</div></div>)}</div>}</section>
  </div>
}
