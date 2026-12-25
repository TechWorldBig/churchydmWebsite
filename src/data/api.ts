import { AnnualProgram, AttendanceRecord, AudienceParticipantSheet, GalleryPhoto, Member, Prize, ProgramPoint, WeeklyProgram } from './memberStore'

export type AuditLog = {
  id: string
  actor: string
  action: string
  entity: string
  entityId: string
  summary: string
  createdAt: string
}

export type VisitorLocation = {
  country: string
  region: string
  city: string
  latitude: string
  longitude: string
  timezone: string
  device: string
  lastSeenAt: string
  activityCount: number
}

export type AssistantTurn = {
  role: 'user' | 'assistant'
  content: string
}

export type PublicAttendanceSummary = { activeMembers: number; meetingsThisMonth: number; meetingsThisYear: number; yearlyPercentage: number; months: Record<string, number> }
export type PublicAttendanceSearch = { results: Array<{ member: Pick<Member, 'name' | 'role' | 'gender' | 'photo'>; records: Array<Pick<AttendanceRecord, 'date' | 'present'>>; present: number; total: number }> }
export type StorageMetric = { usedBytes: number; limitBytes: number; itemCount?: number }
export type StorageStatus = { blob: StorageMetric | null; database: StorageMetric | null; checkedAt: string; errors: string[] }

const GET_CACHE_MS = 15_000
const responseCache = new Map<string, { expiresAt: number; value: unknown }>()
const pendingRequests = new Map<string, Promise<unknown>>()

const request = async <T>(url: string, options?: RequestInit): Promise<T> => {
  const method = options?.method?.toUpperCase() || 'GET'
  if (method === 'GET') {
    const cached = responseCache.get(url)
    if (cached && cached.expiresAt > Date.now()) return cached.value as T
    const pending = pendingRequests.get(url)
    if (pending) return pending as Promise<T>
  } else responseCache.clear()

  const execute = async () => {
    const response = await fetch(url, { cache: method === 'GET' ? 'default' : 'no-store', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, ...options })
    if (response.status === 401) window.dispatchEvent(new Event('ydm-session-expired'))
    if (!response.ok) {
      const payload = await response.clone().json().catch(() => null) as { error?: unknown } | null
      throw new Error(typeof payload?.error === 'string' && payload.error ? payload.error : `Request failed: ${response.status}`)
    }
    const value = await response.json() as T
    if (method === 'GET') responseCache.set(url, { expiresAt: Date.now() + GET_CACHE_MS, value })
    return value
  }
  const promise = execute()
  if (method === 'GET') pendingRequests.set(url, promise)
  try { return await promise } finally { if (method === 'GET') pendingRequests.delete(url) }
}

export const getMembers = (filters?: { archiveYear?: string; allYears?: boolean }) => { const params = new URLSearchParams(); if (filters?.archiveYear) params.set('archiveYear', filters.archiveYear); if (filters?.allYears) params.set('allYears', '1'); return request<Member[]>(`/api/members${params.toString() ? `?${params}` : ''}`) }
export const getAttendance = (filters?: { year?: string; allYears?: boolean }) => { const params = new URLSearchParams(); if (filters?.year) params.set('year', filters.year); if (filters?.allYears) params.set('allYears', '1'); return request<AttendanceRecord[]>(`/api/attendance${params.toString() ? `?${params}` : ''}`) }
export const getPublicAttendanceSummary = (year: string) => request<PublicAttendanceSummary>(`/api/attendance?public=1&year=${encodeURIComponent(year)}`)
export const searchPublicAttendance = (year: string, name: string, from: string, to?: string) => { const params = new URLSearchParams({ public: '1', year, name, from }); if (to) params.set('to', to); return request<PublicAttendanceSearch>(`/api/attendance?${params}`) }
export const getProgramPoints = (filters?: { name?: string; program?: string; from?: string; to?: string; year?: string; allYears?: boolean }) => { const params = new URLSearchParams(); Object.entries(filters || {}).forEach(([key, value]) => { if (value === true) params.set(key, '1'); else if (typeof value === 'string') { const normalized = value.trim(); if (normalized) params.set(key, normalized) } }); return request<ProgramPoint[]>(`/api/program-points${params.toString() ? `?${params}` : ''}`) }
export const saveProgramPoint = (point: ProgramPoint) => request<{ ok: boolean; id?: string; created?: boolean }>('/api/program-points', { method: 'POST', body: JSON.stringify(point) })
export const updateProgramPoint = (point: ProgramPoint) => request<{ ok: boolean; id?: string; created?: boolean }>('/api/program-points', { method: 'PUT', body: JSON.stringify(point) })
export const deleteProgramPoint = (id: string) => request<{ ok: boolean }>('/api/program-points', { method: 'DELETE', body: JSON.stringify({ id }) })
export const getLastUpdated = (year?: string) => request<{ value: string | null; version: string }>(`/api/updated${year ? `?year=${encodeURIComponent(year)}` : ''}`)
export const getVisitorTotal = () => request<{ total: number }>('/api/visitors')
export const recordVisitor = () => request<{ ok: boolean; ignored?: boolean }>('/api/visitors', { method: 'POST', body: '{}' })
export const getVisitorStats = (date?: string) => request<{ date: string; hours: Array<{ hour: number; count: number; devices: Record<string, number> }>; devices: Array<{ device: string; count: number }>; locations: VisitorLocation[]; dailyNew: number; dailyReturning: number; dailyTraffic: number; total: number }>(`/api/visitors${date ? `?date=${encodeURIComponent(date)}` : ''}`)
export const getAuditLogs = () => request<AuditLog[]>('/api/audit-logs')
export const getStorageStatus = () => request<StorageStatus>('/api/storage-status')
export const createMember = (member: Member) => request<{ ok: boolean }>('/api/members', { method: 'POST', body: JSON.stringify(member) })
export const updateMember = (member: Member) => request<{ ok: boolean }>('/api/members', { method: 'PUT', body: JSON.stringify(member) })
export const deleteMember = (id: string) => request<{ ok: boolean }>('/api/members', { method: 'DELETE', body: JSON.stringify({ id }) })
export const createAttendance = (record: AttendanceRecord) => request<{ ok: boolean }>('/api/attendance', { method: 'POST', body: JSON.stringify(record) })
export const updateAttendance = (record: AttendanceRecord) => request<{ ok: boolean }>('/api/attendance', { method: 'PUT', body: JSON.stringify(record) })
export const deleteAttendance = (id: string) => request<{ ok: boolean }>('/api/attendance', { method: 'DELETE', body: JSON.stringify({ id }) })
export const getGallery = () => request<GalleryPhoto[]>('/api/gallery', { cache: 'default' })
export const createGalleryPhoto = (photo: GalleryPhoto) => request<{ ok: boolean }>('/api/gallery', { method: 'POST', body: JSON.stringify(photo) })
export const updateGalleryPhoto = (photo: GalleryPhoto) => request<{ ok: boolean }>('/api/gallery', { method: 'PUT', body: JSON.stringify(photo) })
export const deleteGalleryPhoto = (id: string) => request<{ ok: boolean }>('/api/gallery', { method: 'DELETE', body: JSON.stringify({ id }) })
export const getWeeklyPrograms = (includeArchived = false) => request<WeeklyProgram[]>(`/api/weekly-programs${includeArchived ? '?includeArchived=1' : ''}`)
export const getYearArchives = () => request<Array<{ year: string; payload: { members: Member[]; attendance: AttendanceRecord[]; points: ProgramPoint[]; weekly: WeeklyProgram[]; prizes?: Prize[] } }>>('/api/year-archive')
export const createWeeklyProgram = (item: WeeklyProgram) => request<{ ok: boolean; id?: string }>('/api/weekly-programs', { method: 'POST', body: JSON.stringify(item) })
export const deleteWeeklyProgram = (id: string) => request<{ ok: boolean }>('/api/weekly-programs', { method: 'DELETE', body: JSON.stringify({ id }) })
export const getAnnualPrograms = () => request<AnnualProgram[]>('/api/year-archive?annualPrograms=1')
export const archiveAnnualProgram = (program: AnnualProgram) => request<{ ok: boolean }>('/api/year-archive', { method: 'POST', body: JSON.stringify({ annualProgram: program }) })
export const deleteAnnualProgram = (id: string) => request<{ ok: boolean }>('/api/year-archive', { method: 'DELETE', body: JSON.stringify({ id }) })
export const getAudienceParticipantSheets = () => request<AudienceParticipantSheet[]>('/api/year-archive?audienceParticipantSheets=1')
export const archiveAudienceParticipantSheet = (sheet: Omit<AudienceParticipantSheet, 'imageUrl' | 'archivedAt'> & { image: string }) => request<{ ok: boolean; sheet: AudienceParticipantSheet }>('/api/year-archive', { method: 'POST', body: JSON.stringify({ audienceParticipantSheet: sheet }) })
export const deleteAudienceParticipantSheet = (id: string) => request<{ ok: boolean }>('/api/year-archive', { method: 'DELETE', body: JSON.stringify({ audienceSheetId: id }) })
export const getPrizes = () => request<Prize[]>('/api/year-archive?prizes=1')
export const createPrize = (prize: Prize) => request<{ ok: boolean }>('/api/year-archive', { method: 'POST', body: JSON.stringify({ prize }) })
export const updatePrize = (prize: Prize) => request<{ ok: boolean }>('/api/year-archive', { method: 'PUT', body: JSON.stringify({ prize }) })
export const deletePrize = (id: string) => request<{ ok: boolean }>('/api/year-archive', { method: 'DELETE', body: JSON.stringify({ prizeId: id }) })
export const askChurchAssistant = (question: string, name: string, language: 'en' | 'ta' | 'ml', history: AssistantTurn[]) => request<{ answer: string }>('/api/assistant', {
  method: 'POST',
  body: JSON.stringify({ question, name, language, history }),
})
export const generateAiAnnualDocument = (type: 'yearly' | 'welcome' | 'thanks', year: string, language: 'en' | 'ta') => request<{ answer: string }>('/api/assistant', { method: 'POST', body: JSON.stringify({ adminReport: true, type, year, language }) })
