export type Member = {
  id: string
  name: string
  role: string
  email: string
  phone: string
  address: string
  gender: string
  seniority: 'Kutties' | 'Junior' | 'Senior' | ''
  dateOfBirth: string
  focus: string
  photo: string
  photoName?: string
  activeYear?: string
}

export type AttendanceRecord = {
  id: string
  memberId: string
  name: string
  date: string
  present: boolean
  note: string
}

export type ProgramPoint = { id: string; memberId: string; name: string; program: string; seniority: 'Kutties' | 'Junior' | 'Senior' | ''; date: string; questionsAnswered: number }

export type GalleryPhoto = {
  id: string
  photo: string
  date: string
  description: string
}

export type WeeklyProgram = { id: string; date: string; serialNo: number; programName: string; memberId: string; memberName: string; archivedAt?: string | null }

export type AnnualProgramRow = { serialNo: number; programName: string; memberName: string; memberRole?: string }
export type AnnualProgram = { id: string; year: string; date: string; theme: string; themeVerse: string; rows: AnnualProgramRow[]; archivedAt?: string }
export type AudienceParticipantSheet = { id: string; year: string; programName: string; eventDate: string; imageUrl: string; archivedAt?: string }

export type Prize = { id: string; memberId: string; memberName: string; category: string; prizeName: string; place: string; date: string; note: string }
