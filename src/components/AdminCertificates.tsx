import { useEffect, useMemo, useState } from 'react'
import { Download, RefreshCw } from 'lucide-react'
import { getAttendance, getMembers, getProgramPoints } from '../data/api'
import { getCertificateAwards, type CertificateAward } from '../data/certificates'
import { downloadHtmlPdf } from '../data/pdf'
import type { AttendanceRecord, Member, ProgramPoint } from '../data/memberStore'
import churchEmblem from '../assets/jsc-kollemcode-emblem.webp'
import ydmLogo from '../assets/jsc-ydm-logo-certificate.png'
import firstPrizeBadge from '../assets/certificate-first-prize-badge.png'
import secondPrizeBadge from '../assets/certificate-second-prize-badge.png'
import certificateArtwork from '../assets/admin-certificate-3d.jpg'
import leadershipArtwork from '../assets/admin-leadership-service.jpg'
import championArtwork from '../assets/admin-overall-champion.png'

const verse = 'And whatsoever ye do, do it heartily, as to the Lord, and not unto men;'
const certificateBadge = (starCount: 1 | 2) => {
  const badgeSrc = starCount === 1 ? firstPrizeBadge : secondPrizeBadge
  const label = starCount === 1 ? 'One star award badge' : 'Two star award badge'
  const alt = starCount === 1 ? '1st Prize award badge' : '2nd Prize award badge'
  return `<img class="ydm-cert-badge ydm-cert-badge--image" src="${escapeHtml(badgeSrc)}" alt="${alt}" aria-label="${label}">`
}
const escapeHtml = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')
const certificateOrnament = `<svg class="ydm-cert-ornament" viewBox="0 0 800 112" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="currentColor" stroke-width="4"><path d="M18 56h154c45 0 78-10 112-32 24 5 40 15 61 26 18 9 30 7 55 7M782 56H628c-45 0-78-10-112-32-24 5-40 15-61 26-18 9-30 7-55 7"/><path d="M400 14c10 20 22 32 41 42-19 10-31 22-41 42-10-20-22-32-41-42 19-10 31-22 41-42Z"/></g><g fill="currentColor"><circle cx="18" cy="56" r="6"/><circle cx="782" cy="56" r="6"/><circle cx="400" cy="56" r="8"/><path d="M282 24c-14-20-34-18-52-7 17 4 28 10 36 20M518 24c14-20 34-18 52-7-17 4-28 10-36 20M323 43c-7-22-28-25-49-19 16 8 26 16 32 29M477 43c7-22 28-25 49-19-16 8-26 16-32 29M282 88c-14 20-34 18-52 7 17-4 28-10 36-20M518 88c14 20 34 18 52 7-17-4-28-10-36-20M323 69c-7 22-28 25-49 19 16-8 26-16 32-29M477 69c7 22 28 25 49 19-16-8-26-16-32-29"/></g></svg>`

const certificateCss = `
.ydm-certificate{container-type:inline-size;position:relative;isolation:isolate;display:flex;flex-direction:column;aspect-ratio:297/210;min-width:640px;overflow:hidden;border:10px solid #071f19;background:linear-gradient(135deg,#fffdf7 0%,#fff8e7 52%,#f3e5c8 100%);color:#087f5b;font-family:Georgia,'Times New Roman',serif;text-align:center;box-shadow:inset 0 0 0 3px #e3bc62,inset 0 0 0 12px rgba(255,253,247,.88),inset 0 0 0 13px #c4a04d}
.ydm-certificate::before,.ydm-certificate::after{content:'';position:absolute;pointer-events:none}
.ydm-certificate::before{inset:1.25cqw;z-index:0;border:3px solid #0d5b46;box-shadow:inset 0 0 0 2px #d2ae54,inset 0 0 0 7px rgba(255,253,247,.92);background:radial-gradient(circle at 3.2cqw 3.2cqw,#d2ae54 0 .5cqw,transparent .54cqw),radial-gradient(circle at calc(100% - 3.2cqw) 3.2cqw,#d2ae54 0 .5cqw,transparent .54cqw),radial-gradient(circle at 3.2cqw calc(100% - 3.2cqw),#d2ae54 0 .5cqw,transparent .54cqw),radial-gradient(circle at calc(100% - 3.2cqw) calc(100% - 3.2cqw),#d2ae54 0 .5cqw,transparent .54cqw),conic-gradient(from 90deg at 0 0,transparent 0 25%,rgba(8,127,91,.2) 25% 32%,transparent 32% 100%),conic-gradient(from 180deg at 100% 0,transparent 0 25%,rgba(8,127,91,.2) 25% 32%,transparent 32% 100%),conic-gradient(from 0deg at 0 100%,transparent 0 25%,rgba(8,127,91,.2) 25% 32%,transparent 32% 100%),conic-gradient(from 270deg at 100% 100%,transparent 0 25%,rgba(8,127,91,.2) 25% 32%,transparent 32% 100%)}
.ydm-certificate::after{inset:2.25cqw;z-index:0;border:1px solid rgba(185,151,70,.75);background:linear-gradient(135deg,#0d6b50 0 1.2cqw,transparent 1.25cqw) top left/6cqw 6cqw no-repeat,linear-gradient(225deg,#0d6b50 0 1.2cqw,transparent 1.25cqw) top right/6cqw 6cqw no-repeat,linear-gradient(45deg,#0d6b50 0 1.2cqw,transparent 1.25cqw) bottom left/6cqw 6cqw no-repeat,linear-gradient(315deg,#0d6b50 0 1.2cqw,transparent 1.25cqw) bottom right/6cqw 6cqw no-repeat}
.ydm-certificate>header,.ydm-certificate>.ydm-cert-main,.ydm-certificate>footer{position:relative;z-index:1}
.ydm-cert-top{position:relative;padding:3.6cqw 10cqw 0}
.ydm-cert-emblem,.ydm-cert-logo{position:absolute;top:3.8cqw;width:10cqw;height:10cqw;object-fit:contain}
.ydm-cert-emblem{left:5.6cqw;mix-blend-mode:multiply}
.ydm-cert-logo{right:5.6cqw}
.ydm-cert-ministry{margin:1.1cqw 0 0;color:#087f5b;font-size:2.3cqw;font-weight:700;letter-spacing:.04em;line-height:1.18;text-transform:uppercase}
.ydm-cert-location{margin:1.15cqw 0 0;color:#087f5b;font:700 1.7cqw Arial,sans-serif;letter-spacing:.16em;text-transform:uppercase}
.ydm-cert-praise{margin:2cqw 0 0;font-size:2.35cqw;font-weight:700;letter-spacing:.04em}
.ydm-cert-verse{max-width:75%;margin:1.15cqw auto 0;color:#39534a;font-size:1.55cqw;line-height:1.5;font-style:italic}
.ydm-cert-reference{margin:.5cqw 0 0;color:#087f5b;font:700 1.15cqw Arial,sans-serif;letter-spacing:.13em;text-transform:uppercase}
.ydm-cert-all-works{display:none}
.ydm-cert-main{margin:.35cqw 0 1.2cqw;padding:0 6cqw}
.ydm-cert-ornament{position:static;display:block;width:48%;height:5.7cqw;margin:0 auto .25cqw;color:#b99746}
.ydm-cert-name + .ydm-cert-ornament,.ydm-cert-name-row + .ydm-cert-ornament{width:40%;height:4.3cqw;margin:.1cqw auto .25cqw}
.ydm-cert-title{margin:.35cqw 0 .7cqw;color:#087f5b;font-size:4.7cqw;line-height:1.02;letter-spacing:.025em;text-transform:uppercase}
.ydm-cert-intro{margin:0;color:#53665d;font:1.5cqw Arial,sans-serif}
.ydm-cert-name{max-width:85%;margin:1.1cqw auto .2cqw;color:#087f5b;font-size:4cqw;font-weight:700;line-height:1.1;overflow-wrap:anywhere}
.ydm-cert-name-row{position:relative;display:flex;justify-content:center;align-items:center;width:90%;margin:0 auto;padding:0 19cqw}
.ydm-cert-name-row .ydm-cert-name{max-width:100%;margin:1.1cqw 0 .2cqw}
.ydm-cert-badge{position:absolute;right:0;top:50%;transform:translateY(-50%);display:block;width:18cqw;height:18cqw;overflow:visible}
.ydm-cert-badge--image{object-fit:contain;mix-blend-mode:multiply}
.ydm-cert-reason{max-width:78%;margin:0 auto;color:#223c32;font-size:1.8cqw;line-height:1.45}
.ydm-cert-detail{display:inline-block;margin:.8cqw 0 0;padding:.55cqw 1.5cqw;border:1px solid #b99746;border-radius:99px;color:#087f5b;font:700 1.25cqw Arial,sans-serif;letter-spacing:.05em}
.ydm-cert-bottom{display:flex;justify-content:space-between;align-items:flex-end;gap:5cqw;margin-top:auto;padding:0 7cqw 3cqw}
.ydm-cert-signature{width:24%;padding-top:.7cqw;border-top:1px solid #071f19;color:#071f19;font:700 1.35cqw Arial,sans-serif;text-align:left}
.ydm-cert-signature:last-child{text-align:right}
.ydm-certificate--leadership{border-color:#102a43;background:linear-gradient(135deg,#fcfaff 0%,#ede7f6 52%,#d8cbe9 100%);color:#392358;box-shadow:inset 0 0 0 3px #d4af37,inset 0 0 0 12px rgba(252,250,255,.9),inset 0 0 0 13px #102a43}
.ydm-certificate--leadership::before{border-color:#2e1a4d;box-shadow:inset 0 0 0 2px #d4af37,inset 0 0 0 7px rgba(252,250,255,.9);background:radial-gradient(circle at 3.2cqw 3.2cqw,#d4af37 0 .5cqw,transparent .54cqw),radial-gradient(circle at calc(100% - 3.2cqw) 3.2cqw,#d4af37 0 .5cqw,transparent .54cqw),radial-gradient(circle at 3.2cqw calc(100% - 3.2cqw),#d4af37 0 .5cqw,transparent .54cqw),radial-gradient(circle at calc(100% - 3.2cqw) calc(100% - 3.2cqw),#d4af37 0 .5cqw,transparent .54cqw),conic-gradient(from 90deg at 0 0,transparent 0 24%,rgba(57,35,88,.24) 24% 34%,transparent 34% 100%),conic-gradient(from 180deg at 100% 0,transparent 0 24%,rgba(57,35,88,.24) 24% 34%,transparent 34% 100%),conic-gradient(from 0deg at 0 100%,transparent 0 24%,rgba(57,35,88,.24) 24% 34%,transparent 34% 100%),conic-gradient(from 270deg at 100% 100%,transparent 0 24%,rgba(57,35,88,.24) 24% 34%,transparent 34% 100%)}
.ydm-certificate--leadership::after{border-color:rgba(212,175,55,.78);background:linear-gradient(135deg,#392358 0 1.65cqw,#d4af37 1.7cqw 2.05cqw,transparent 2.1cqw) top left/7cqw 7cqw no-repeat,linear-gradient(225deg,#392358 0 1.65cqw,#d4af37 1.7cqw 2.05cqw,transparent 2.1cqw) top right/7cqw 7cqw no-repeat,linear-gradient(45deg,#392358 0 1.65cqw,#d4af37 1.7cqw 2.05cqw,transparent 2.1cqw) bottom left/7cqw 7cqw no-repeat,linear-gradient(315deg,#392358 0 1.65cqw,#d4af37 1.7cqw 2.05cqw,transparent 2.1cqw) bottom right/7cqw 7cqw no-repeat}
.ydm-certificate--leadership .ydm-cert-ministry,.ydm-certificate--leadership .ydm-cert-location,.ydm-certificate--leadership .ydm-cert-reference,.ydm-certificate--leadership .ydm-cert-name,.ydm-certificate--leadership .ydm-cert-title{color:#392358}
.ydm-certificate--leadership .ydm-cert-verse,.ydm-certificate--leadership .ydm-cert-intro{color:#5b4778}
.ydm-certificate--leadership .ydm-cert-reason{color:#392358}
.ydm-certificate--leadership .ydm-cert-ornament{color:#b99746}
.ydm-certificate--leadership .ydm-cert-detail{border-color:#b99746;color:#392358;background:rgba(255,253,247,.55)}
.ydm-certificate--leadership .ydm-cert-signature{border-color:#392358;color:#392358}
@media print{html,body{width:297mm;height:210mm;margin:0!important;padding:0!important;background:#fff!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}.ydm-certificate{width:297mm;height:210mm;min-width:0;aspect-ratio:auto;box-shadow:inset 0 0 0 3px #e3bc62,inset 0 0 0 12px #fffdf7,inset 0 0 0 13px #c4a04d;break-inside:avoid}.ydm-certificate--leadership{box-shadow:inset 0 0 0 3px #d4af37,inset 0 0 0 12px #fcfaff,inset 0 0 0 13px #102a43}}
`

export function certificateMarkup(award: CertificateAward) {
  const themeClass = award.kind === 'appreciation' ? ' ydm-certificate--leadership' : ''
  const starCount = award.kind === 'appreciation' ? 0 : award.kind === 'program' && award.title.startsWith('Second place') ? 2 : 1
  const recipient = starCount
    ? `<div class="ydm-cert-name-row"><p class="ydm-cert-name">${escapeHtml(award.member.name)}</p>${certificateBadge(starCount as 1 | 2)}</div>`
    : `<p class="ydm-cert-name">${escapeHtml(award.member.name)}</p>`
  return `<article class="ydm-certificate${themeClass}" aria-label="Certificate for ${escapeHtml(award.member.name)}"><header class="ydm-cert-top"><p class="ydm-cert-praise">PRAISE THE LORD</p><p class="ydm-cert-verse">“${verse}”</p><p class="ydm-cert-reference">Colossians 3:23</p><p class="ydm-cert-ministry">Jehovah Salvation Church Youth Divine Movement</p><p class="ydm-cert-location">Kollemcode ${escapeHtml(award.year)}</p><img class="ydm-cert-emblem" src="${escapeHtml(churchEmblem)}" alt="Jehovah Salvation Church Kollemcode emblem"><img class="ydm-cert-logo" src="${escapeHtml(ydmLogo)}" alt="YDM logo"></header><div class="ydm-cert-main">${certificateOrnament}<h2 class="ydm-cert-title">Certificate</h2><p class="ydm-cert-intro">Proudly presented to</p>${recipient}${certificateOrnament}<p class="ydm-cert-reason">${escapeHtml(award.reason)}</p><p class="ydm-cert-detail">${escapeHtml(award.title)}</p></div><footer class="ydm-cert-bottom"><div class="ydm-cert-signature">YDM President<br>Signature</div><div class="ydm-cert-signature">Church Pastor<br>Signature</div></footer></article>`
}

export function certificateDocument(award: CertificateAward) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(award.member.name)} · ${escapeHtml(award.title)} · JSC YDM</title><style>@page{size:A4 landscape;margin:0}*{box-sizing:border-box}body{margin:0;background:#fff}${certificateCss}</style></head><body>${certificateMarkup(award)}</body></html>`
}

export default function AdminCertificates() {
  const [members, setMembers] = useState<Member[]>([])
  const [records, setRecords] = useState<AttendanceRecord[]>([])
  const [points, setPoints] = useState<ProgramPoint[]>([])
  const [year, setYear] = useState(String(new Date().getFullYear()))
  const [filter, setFilter] = useState<'all' | 'attendance' | 'program'>('all')
  const [selectedId, setSelectedId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const refresh = async () => {
    setLoading(true); setError('')
    try {
      const [savedMembers, savedRecords, savedPoints] = await Promise.all([getMembers(), getAttendance(), getProgramPoints()])
      setMembers(savedMembers); setRecords(savedRecords); setPoints(savedPoints)
    } catch { setMembers([]); setRecords([]); setPoints([]); setSelectedId(''); setError('Could not load certificate data. Check the connection and try again.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void refresh() }, [])

  const years = useMemo(() => [...new Set([year, String(new Date().getFullYear()), ...records.map(row => row.date.slice(0, 4)), ...points.map(row => row.date.slice(0, 4))])].sort().reverse(), [records, points, year])
  const awards = useMemo(() => getCertificateAwards(members, records, points, year), [members, records, points, year])
  const standardAwards = awards.filter(award => award.kind !== 'appreciation' && award.kind !== 'overall')
  const appreciationAwards = awards.filter(award => award.kind === 'appreciation')
  const overallAwards = awards.filter(award => award.kind === 'overall')
  const visibleAwards = standardAwards.filter(award => filter === 'all' || award.kind === filter)
  const selected = visibleAwards.find(award => award.id === selectedId) || visibleAwards[0]
  const [selectedAppreciationId, setSelectedAppreciationId] = useState('')
  const selectedAppreciation = appreciationAwards.find(award => award.id === selectedAppreciationId) || appreciationAwards[0]
  const [selectedOverallId, setSelectedOverallId] = useState('')
  const selectedOverall = overallAwards.find(award => award.id === selectedOverallId) || overallAwards[0]

  const download = (award: CertificateAward) => {
    if (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 600) { void downloadHtmlPdf(certificateDocument(award), `jsc-ydm-${award.kind}-certificate-${award.member.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.pdf`).catch(() => setError('PDF download failed. Please try again.')); return }
    const popup = window.open('', '_blank')
    if (!popup) { setError('Allow pop-ups for this site, then try Download PDF again.'); return }
    popup.document.open(); popup.document.write(certificateDocument(award)); popup.document.close()
    const images = [...popup.document.images]
    void Promise.all(images.map(image => image.complete ? Promise.resolve() : new Promise<void>(resolve => { image.onload = () => resolve(); image.onerror = () => resolve() })))
      .then(() => { if (!popup.closed) { popup.focus(); popup.print() } })
  }

  return <section className="soft-card admin-certificates" aria-labelledby="admin-certificates-title">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="flex items-start gap-3"><span className="admin-section-art admin-section-art-light shrink-0"><img src={certificateArtwork} alt="" /></span><div><p className="eyebrow">Recognition</p><h2 id="admin-certificates-title" className="mt-1 text-2xl font-black">Certificates</h2><p className="mt-1 text-sm text-slate-500">Honour the young people who showed faithfulness in attendance and gave their best in Bible Quiz, Bible Reference and Song Survey.</p></div></div>
      <button type="button" onClick={() => void refresh()} disabled={loading} className="secondary-dark-btn disabled:cursor-not-allowed disabled:opacity-60"><RefreshCw size={17} /> Refresh results</button>
    </div>
    <div className="mt-5 grid gap-3 sm:grid-cols-[180px_220px_1fr]"><label className="field-label">Year<select className="field" value={year} onChange={event => { setYear(event.target.value); setSelectedId('') }}>{years.map(value => <option key={value} value={value}>{value}</option>)}</select></label><label className="field-label">Award type<select className="field" value={filter} onChange={event => { setFilter(event.target.value as typeof filter); setSelectedId('') }}><option value="all">All certificates</option><option value="attendance">Perfect attendance</option><option value="program">Program awards</option></select></label><p className="self-end text-sm text-slate-500">Perfect attendance means being present at every recorded meeting in the selected year. Program honours are based on total points within each seniority group, and members with equal scores share the same place.</p></div>
    {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    {loading ? <p role="status" className="mt-6 text-sm text-slate-500">Loading eligible members…</p> : error ? null : !visibleAwards.length ? <p className="mt-6 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-sm text-slate-600">No eligible certificates for {year}. Add attendance or program points, then refresh results.</p> : <>
      <p className="mt-6 text-sm font-bold text-slate-700">{visibleAwards.length} certificate{visibleAwards.length === 1 ? '' : 's'} ready</p>
      <div className="mt-3 grid gap-5 lg:grid-cols-[minmax(240px,320px)_minmax(0,1fr)]">
        <div className="max-h-[36rem] space-y-2 overflow-y-auto pr-1" aria-label="Eligible certificate recipients">{visibleAwards.map(award => <button type="button" key={award.id} onClick={() => setSelectedId(award.id)} aria-pressed={selected?.id === award.id} className={`w-full cursor-pointer rounded-2xl border p-4 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${selected?.id === award.id ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200 bg-white hover:border-emerald-300 hover:bg-slate-50'}`}><span className="block font-black text-slate-900">{award.member.name}</span><span className="mt-1 block text-sm font-semibold text-emerald-800">{award.title}</span><span className="mt-1 block text-xs text-slate-500">{award.detail}</span></button>)}</div>
        {selected && <div className="min-w-0"><div className="overflow-x-auto rounded-2xl border border-slate-200 bg-slate-50 p-2" tabIndex={0} aria-label="Certificate preview. Scroll horizontally to see the full certificate."><style>{certificateCss}</style><div dangerouslySetInnerHTML={{ __html: certificateMarkup(selected) }} /></div><div className="mt-4 flex justify-end"><button type="button" onClick={() => download(selected)} className="primary-btn"><Download size={17} /> Download PDF</button></div></div>}
      </div>
    </>}
    {!loading && !error && <section className="mt-8 rounded-3xl border border-emerald-100 bg-emerald-50/60 p-5" aria-labelledby="admin-appreciation-title">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3"><span className="admin-section-art admin-section-art-light shrink-0"><img src={leadershipArtwork} alt="" /></span><div><p className="eyebrow">Year-end recognition</p><h3 id="admin-appreciation-title" className="mt-1 text-xl font-black text-slate-900">Leadership &amp; service appreciation</h3><p className="mt-1 max-w-3xl text-sm text-slate-600">Thank the leaders and office holders whose prayer, guidance and willing service strengthened the ministry throughout the year. This recognition is reserved for leadership roles, so YDM Members and YDM Children are not included.</p></div></div>
        <p className="rounded-full bg-white px-3 py-2 text-xs font-bold text-emerald-800">{appreciationAwards.length} certificate{appreciationAwards.length === 1 ? '' : 's'} ready</p>
      </div>
      {!appreciationAwards.length ? <p className="mt-5 rounded-2xl border border-dashed border-emerald-200 bg-white/70 p-5 text-sm text-slate-600">No named leaders or office holders are available for {year} yet.</p> : <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(240px,320px)_minmax(0,1fr)]">
        <div className="max-h-[28rem] space-y-2 overflow-y-auto pr-1" aria-label="Leadership appreciation recipients">{appreciationAwards.map(award => <button type="button" key={award.id} onClick={() => setSelectedAppreciationId(award.id)} aria-pressed={selectedAppreciation?.id === award.id} className={`w-full cursor-pointer rounded-2xl border p-4 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${selectedAppreciation?.id === award.id ? 'border-emerald-600 bg-white' : 'border-emerald-100 bg-white/70 hover:border-emerald-300 hover:bg-white'}`}><span className="block font-black text-slate-900">{award.member.name}</span><span className="mt-1 block text-sm font-semibold text-emerald-800">{award.member.role}</span><span className="mt-1 block text-xs text-slate-500">{award.detail}</span></button>)}</div>
        {selectedAppreciation && <div className="min-w-0"><div className="overflow-x-auto rounded-2xl border border-emerald-100 bg-white p-2" tabIndex={0} aria-label="Leadership appreciation certificate preview. Scroll horizontally to see the full certificate."><style>{certificateCss}</style><div dangerouslySetInnerHTML={{ __html: certificateMarkup(selectedAppreciation) }} /></div><div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-slate-500">This certificate recognizes faithful leadership and service throughout the selected year.</p><button type="button" onClick={() => download(selectedAppreciation)} className="primary-btn"><Download size={17} /> Download appreciation PDF</button></div></div>}
      </div>}
    </section>}
    {!loading && !error && <section className="mt-8 rounded-3xl border border-amber-100 bg-amber-50/60 p-5" aria-labelledby="admin-overall-title">
      <div className="flex flex-wrap items-start justify-between gap-4"><div className="flex items-start gap-3"><span className="admin-section-art admin-section-art-dark shrink-0"><img src={championArtwork} alt="" /></span><div><p className="eyebrow">Highest achievement</p><h3 id="admin-overall-title" className="mt-1 text-xl font-black text-slate-900">Overall champion award</h3><p className="mt-1 max-w-3xl text-sm text-slate-600">Celebrate any member who was present at every recorded meeting and earned first place in Bible Quiz, Bible Reference and Song Survey—a rare example of faithfulness, discipline and love for God&apos;s Word.</p></div></div><p className="rounded-full bg-white px-3 py-2 text-xs font-bold text-amber-800">{overallAwards.length} champion{overallAwards.length === 1 ? '' : 's'} ready</p></div>
      {!overallAwards.length ? <p className="mt-5 rounded-2xl border border-dashed border-amber-200 bg-white/70 p-5 text-sm text-slate-600">No overall champion qualifies for {year} yet.</p> : <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(240px,320px)_minmax(0,1fr)]"><div className="space-y-2" aria-label="Overall champion recipients">{overallAwards.map(award => <button type="button" key={award.id} onClick={() => setSelectedOverallId(award.id)} aria-pressed={selectedOverall?.id === award.id} className={`w-full rounded-2xl border p-4 text-left transition ${selectedOverall?.id === award.id ? 'border-amber-500 bg-white' : 'border-amber-100 bg-white/70 hover:border-amber-300 hover:bg-white'}`}><span className="block font-black text-slate-900">{award.member.name}</span><span className="mt-1 block text-sm font-semibold text-amber-800">{award.title}</span><span className="mt-1 block text-xs text-slate-500">{award.detail}</span></button>)}</div>{selectedOverall && <div className="min-w-0"><div className="overflow-x-auto rounded-2xl border border-amber-100 bg-white p-2" tabIndex={0} aria-label="Overall champion certificate preview. Scroll horizontally to see the full certificate."><style>{certificateCss}</style><div dangerouslySetInnerHTML={{ __html: certificateMarkup(selectedOverall) }} /></div><div className="mt-4 flex justify-end"><button type="button" onClick={() => download(selectedOverall)} className="primary-btn"><Download size={17} /> Download champion PDF</button></div></div>}</div>}
    </section>}
  </section>
}
