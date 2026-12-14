import { useEffect, useState } from 'react'
import { Cloud, Database, HardDrive } from 'lucide-react'
import { getStorageStatus, type StorageMetric, type StorageStatus } from '../data/api'

const formatBytes = (bytes: number) => {
  if (bytes < 1_000) return `${bytes} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1000)), units.length)
  return `${(bytes / 1000 ** exponent).toFixed(exponent > 2 ? 2 : 1)} ${units[exponent - 1]}`
}

function UsageRing({ label, metric, tone, icon }: { label: string; metric: StorageMetric | null; tone: 'emerald' | 'gold'; icon: React.ReactNode }) {
  const percentage = metric ? Math.min(100, Math.max(0, metric.usedBytes / metric.limitBytes * 100)) : 0
  const displayPercentage = metric ? Math.round(metric.usedBytes / metric.limitBytes * 100) : 0
  const stroke = tone === 'emerald' ? '#087f5b' : '#c89522'
  return <article className="flex min-w-0 flex-col items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center">
    <div className="relative h-28 w-28 shrink-0" role="img" aria-label={metric ? `${label}: ${displayPercentage}% used, ${formatBytes(metric.usedBytes)} out of ${formatBytes(metric.limitBytes)}` : `${label} usage unavailable`}>
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="60" cy="60" r="48" fill="none" stroke="#e8eeeb" strokeWidth="10" />
        <circle cx="60" cy="60" r="48" fill="none" stroke={stroke} strokeWidth="10" strokeLinecap="round" pathLength="100" strokeDasharray={`${percentage} 100`} />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center"><span className="text-2xl font-black text-slate-900">{metric ? `${displayPercentage}%` : '—'}</span><span className="text-[10px] font-bold text-slate-500">filled</span></div>
    </div>
    <div className="min-w-0 text-center sm:text-left">
      <div className="flex items-center justify-center gap-2 sm:justify-start"><span className={`grid h-9 w-9 place-items-center rounded-xl ${tone === 'emerald' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{icon}</span><h3 className="font-black text-slate-900">{label}</h3></div>
      {metric ? <><p className="mt-3 text-sm font-bold text-slate-700">{formatBytes(metric.usedBytes)} of {formatBytes(metric.limitBytes)}</p><p className="mt-1 text-xs text-slate-500">{formatBytes(Math.max(0, metric.limitBytes - metric.usedBytes))} remaining{metric.itemCount === undefined ? '' : ` · ${metric.itemCount} stored file${metric.itemCount === 1 ? '' : 's'}`}</p></> : <p className="mt-3 text-sm text-rose-700">Usage could not be loaded.</p>}
    </div>
  </article>
}

export default function AdminStorageOverview() {
  const [status, setStatus] = useState<StorageStatus | null>(null)
  const [error, setError] = useState('')
  useEffect(() => { void getStorageStatus().then(setStatus).catch(() => setError('Storage usage could not be loaded.')) }, [])
  return <section className="soft-card mb-5" aria-labelledby="storage-overview-title">
    <div className="mb-5 flex items-start gap-3"><span className="icon-box"><HardDrive size={19} /></span><div><h2 id="storage-overview-title" className="font-black">Storage overview</h2><p className="mt-1 text-xs text-slate-500">Current file and database space used by this website.</p></div></div>
    {error ? <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm font-semibold text-rose-700">{error}</p> : status ? <><div className="grid gap-4 lg:grid-cols-2"><UsageRing label="Blob storage" metric={status.blob} tone="gold" icon={<Cloud size={18} />} /><UsageRing label="Database" metric={status.database} tone="emerald" icon={<Database size={18} />} /></div>{status.errors.length > 0 && <p role="status" className="mt-3 text-xs text-amber-700">{status.errors.join(' ')}</p>}</> : <div className="grid gap-4 lg:grid-cols-2" role="status" aria-label="Loading storage usage"><div className="h-36 animate-pulse rounded-2xl bg-slate-100" /><div className="h-36 animate-pulse rounded-2xl bg-slate-100" /></div>}
  </section>
}
