import { useEffect, useMemo, useState } from 'react'
import { Award, Pencil, Plus, RefreshCw, Trash2, Trophy } from 'lucide-react'
import { createPrize, deletePrize, getMembers, getPrizes, updatePrize } from '../data/api'
import { currentYearDateBounds, todayDate } from '../data/dateBounds'
import { prizeCategories } from '../data/memberRoles'
import type { Member, Prize } from '../data/memberStore'

const blank = { memberId: '', category: '', customCategory: '', prizeName: '', place: '', date: todayDate(), note: '' }

export default function AdminPrizes() {
  const [members, setMembers] = useState<Member[]>([])
  const [prizes, setPrizes] = useState<Prize[]>([])
  const [form, setForm] = useState(blank)
  const [editingId, setEditingId] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const bounds = currentYearDateBounds()
  const year = bounds.min.slice(0, 4)

  const load = async () => {
    setLoading(true); setMessage('')
    try { const [savedMembers, savedPrizes] = await Promise.all([getMembers(), getPrizes()]); setMembers(savedMembers); setPrizes(savedPrizes) }
    catch { setMessage('Could not load prizes. Check the connection and try again.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void load() }, [])

  const selectedCategory = form.category === 'Custom category' ? form.customCategory.trim() : form.category
  const selectedMember = useMemo(() => members.find(item => item.id === form.memberId), [form.memberId, members])
  const categoryOptions = useMemo(() => [...new Set([...prizeCategories, ...members.map(member => member.role.trim()).filter(Boolean)])], [members])
  const reset = () => { setForm({ ...blank, date: todayDate() }); setEditingId('') }
  const save = async () => {
    if (!selectedMember || !selectedCategory || !form.prizeName.trim()) { setMessage('Select a recipient and category, then enter the prize or gift.'); return }
    const prize: Prize = { id: editingId || crypto.randomUUID(), memberId: selectedMember.id, memberName: selectedMember.name, category: selectedCategory, prizeName: form.prizeName.trim(), place: form.place.trim(), date: form.date, note: form.note.trim() }
    setSaving(true); setMessage('')
    try {
      if (editingId) { await updatePrize(prize); setPrizes(current => current.map(item => item.id === prize.id ? prize : item)) }
      else { await createPrize(prize); setPrizes(current => [prize, ...current]) }
      reset(); setMessage(editingId ? 'Prize updated.' : 'Prize added.')
    } catch { setMessage('Could not save the prize. Check the details and try again.') }
    finally { setSaving(false) }
  }
  const edit = (prize: Prize) => {
    const standard = categoryOptions.includes(prize.category)
    setEditingId(prize.id); setForm({ memberId: prize.memberId, category: standard ? prize.category : 'Custom category', customCategory: standard ? '' : prize.category, prizeName: prize.prizeName, place: prize.place, date: prize.date, note: prize.note }); window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const remove = async (prize: Prize) => {
    if (!window.confirm(`Delete “${prize.prizeName}” for ${prize.memberName}?`)) return
    try { await deletePrize(prize.id); setPrizes(current => current.filter(item => item.id !== prize.id)); if (editingId === prize.id) reset(); setMessage('Prize deleted.') }
    catch { setMessage('Could not delete the prize. Please try again.') }
  }

  return <section className="soft-card">
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"><div className="flex items-start gap-3"><span className="grid h-[4.5rem] w-[4.5rem] shrink-0 place-items-center rounded-[1.25rem] border border-amber-200 bg-gradient-to-br from-amber-50 to-[#e3bc62] text-[#6b4e0c] shadow-[0_5px_0_#c99c31,0_12px_18px_rgba(7,31,25,.12)]"><Trophy size={34} /></span><div><p className="eyebrow">Annual recognition</p><h2 className="mt-1 text-2xl font-black">Prize register · {year}</h2><p className="mt-1 max-w-3xl text-sm text-slate-500">Record prizes for the Pastor, YDM office roles, attendance, Bible Quiz, Bible Reference and Song Survey. Completed-year entries move automatically to Year archive in India time.</p></div></div><button type="button" onClick={() => void load()} className="secondary-dark-btn shrink-0" disabled={loading}><RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> Refresh</button></div>
    <div className="mt-6 grid gap-3 rounded-2xl border border-amber-100 bg-amber-50/50 p-4 sm:grid-cols-2 lg:grid-cols-3">
      <label className="field-label">Recipient<select className="field" value={form.memberId} onChange={event => setForm(current => ({ ...current, memberId: event.target.value }))}><option value="">Select saved member</option>{members.map(member => <option key={member.id} value={member.id}>{member.name} · {member.role}</option>)}</select></label>
      <label className="field-label">Prize category<select className="field" value={form.category} onChange={event => setForm(current => ({ ...current, category: event.target.value }))}><option value="">Select category</option>{categoryOptions.map(category => <option key={category}>{category}</option>)}<option>Custom category</option></select></label>
      {form.category === 'Custom category' && <label className="field-label">Custom category<input className="field" maxLength={80} value={form.customCategory} onChange={event => setForm(current => ({ ...current, customCategory: event.target.value }))} /></label>}
      <label className="field-label">Prize / gift<input className="field" maxLength={160} value={form.prizeName} onChange={event => setForm(current => ({ ...current, prizeName: event.target.value }))} placeholder="e.g. Study Bible, trophy, gift" /></label>
      <label className="field-label">Place or rank (optional)<input className="field" maxLength={80} value={form.place} onChange={event => setForm(current => ({ ...current, place: event.target.value }))} placeholder="e.g. First place" /></label>
      <label className="field-label">Award date<input className="field" type="date" min={bounds.min} max={bounds.max} value={form.date} onChange={event => setForm(current => ({ ...current, date: event.target.value }))} /></label>
      <label className="field-label sm:col-span-2 lg:col-span-3">Note (optional)<input className="field" maxLength={500} value={form.note} onChange={event => setForm(current => ({ ...current, note: event.target.value }))} placeholder="Size, sponsor, purchase status or presentation note" /></label>
      <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-3"><button type="button" onClick={() => void save()} disabled={saving} className="primary-btn"><Plus size={17} /> {saving ? 'Saving…' : editingId ? 'Save changes' : 'Add prize'}</button>{editingId && <button type="button" onClick={reset} className="secondary-dark-btn">Cancel</button>}</div>
    </div>
    {message && <p role="status" className="mt-4 text-sm font-semibold text-emerald-800">{message}</p>}
    <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200" tabIndex={0} aria-label="Current year prizes"><table className="w-full min-w-[860px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-[.1em] text-slate-500"><tr><th className="px-4 py-3">Recipient</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Prize</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Note</th><th className="px-4 py-3 text-right">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">{prizes.length ? prizes.map(prize => <tr key={prize.id}><td className="px-4 py-4 font-bold">{prize.memberName}</td><td className="px-4 py-4"><span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800"><Award size={13} />{prize.category}</span></td><td className="px-4 py-4">{prize.prizeName}{prize.place && <span className="block text-xs text-slate-500">{prize.place}</span>}</td><td className="px-4 py-4 text-slate-500">{prize.date}</td><td className="max-w-56 truncate px-4 py-4 text-slate-500">{prize.note || '—'}</td><td className="px-4 py-4"><div className="flex justify-end gap-1"><button type="button" aria-label={`Edit prize for ${prize.memberName}`} onClick={() => edit(prize)} className="rounded-lg p-2 text-slate-400 hover:bg-emerald-50 hover:text-emerald-700"><Pencil size={16} /></button><button type="button" aria-label={`Delete prize for ${prize.memberName}`} onClick={() => void remove(prize)} className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-700"><Trash2 size={16} /></button></div></td></tr>) : <tr><td colSpan={6} className="px-5 py-14 text-center text-sm text-slate-400">No prizes recorded for {year} yet.</td></tr>}</tbody></table></div>
  </section>
}
