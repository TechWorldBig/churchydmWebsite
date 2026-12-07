import { createHash } from 'node:crypto'

type Row = Record<string, any>
const publicId = (...parts: unknown[]) => createHash('sha256').update(parts.map(String).join('\u0000')).digest('hex').slice(0, 16)

export const publicMemberDto = (row: Row) => ({
  id: publicId(row.name, row.role, row.activeYear),
  name: row.name,
  role: row.role,
  gender: row.gender,
  seniority: row.seniority,
  photo: row.photo,
})

export const adminMemberDto = (row: Row) => ({
  ...publicMemberDto(row),
  id: row.id,
  email: row.email,
  phone: row.phone,
  address: row.address,
  dateOfBirth: row.dateOfBirth,
  focus: row.focus,
  photoName: row.photoName,
  activeYear: row.activeYear,
})

export const publicProgramPointDto = (row: Row) => ({
  id: publicId(row.program, row.date, row.questionsAnswered),
  program: row.program,
  seniority: row.seniority,
  date: row.date,
  questionsAnswered: row.questionsAnswered,
})

export const adminProgramPointDto = (row: Row) => ({
  ...publicProgramPointDto(row),
  id: row.id,
  memberId: row.memberId,
  name: row.name,
  seniority: row.seniority,
})

export const publicWeeklyProgramDto = (row: Row) => ({
  id: publicId(row.date, row.serialNo, row.programName, row.memberName),
  date: row.date,
  serialNo: row.serialNo,
  programName: row.programName,
  memberName: row.memberName,
})

export const adminWeeklyProgramDto = (row: Row) => ({
  ...publicWeeklyProgramDto(row),
  id: row.id,
  memberId: row.memberId,
  archivedAt: row.archivedAt,
})

export const publicGalleryPhotoDto = (row: Row) => ({
  id: publicId(row.photo, row.date),
  photo: row.photo,
  date: row.date,
  description: row.description,
})

export const adminGalleryPhotoDto = (row: Row) => ({
  ...publicGalleryPhotoDto(row),
  id: row.id,
})
