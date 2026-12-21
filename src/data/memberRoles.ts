const normalizeRole = (role: string) => role.trim().toLocaleLowerCase('en-US').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ')

export const ydmRoleCategories = ['Advisor', 'President', 'Vice President', 'Secretary', 'Joint Secretary', 'Treasurer', 'Program Coordinator', 'Youth Leader', 'YDM Member', 'YDM Child'] as const

export const prizeCategories = [
  'Pastor', ...ydmRoleCategories,
  'Attendance · 1st prize', 'Attendance · 2nd prize',
  'Bible Quiz · 1st prize', 'Bible Quiz · 2nd prize',
  'Bible Reference · 1st prize', 'Bible Reference · 2nd prize',
  'Song Survey · 1st prize', 'Song Survey · 2nd prize',
] as const

export const isCurrentYdmPresident = (role: string) => {
  const normalized = normalizeRole(role)
  return normalized === 'president' || normalized === 'ydm president'
}
