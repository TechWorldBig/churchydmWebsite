import { expect, test } from '@playwright/test'
import { archivedAttendanceSummary } from '../api/attendance'

test('archived attendance keeps member, meeting and percentage totals', () => {
  const summary = archivedAttendanceSummary('2025', [{ id: 'mary', name: 'Mary' }, { id: 'john', name: 'John' }], [
    { memberId: 'mary', date: '2025-01-05', present: true },
    { memberId: 'john', date: '2025-01-05', present: false },
    { memberId: 'mary', date: '2025-12-07', present: true },
    { memberId: 'john', date: '2025-12-07', present: true },
  ])

  expect(summary).toEqual({
    activeMembers: 2,
    meetingsThisMonth: 1,
    meetingsThisYear: 2,
    yearlyPercentage: 75,
    months: { '2025-01': 50, '2025-12': 100 },
  })
})
