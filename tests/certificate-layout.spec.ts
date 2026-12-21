import { expect, test, type Locator } from '@playwright/test'
import { createMockState, installApiMocks } from './support/mockData'

const year = String(new Date().getFullYear())

async function inspectCertificate(certificate: Locator, expectedStars: number, screenshotPath: string) {
  await expect(certificate).toBeVisible()
  await expect(certificate.locator('.ydm-cert-ornament')).toHaveCount(2)
  await expect(certificate.locator('.ydm-cert-kicker')).toHaveCount(0)
  await expect(certificate.locator('.ydm-cert-ministry')).toHaveText('Jehovah Salvation Church Kollemcode')
  await expect(certificate.locator('.ydm-cert-movement')).toHaveText('Youth Divine Movement')
  await expect(certificate.locator('.ydm-cert-year')).toHaveText(year)
  await expect(certificate.locator('.ydm-cert-badge')).toHaveCount(expectedStars ? 1 : 0)
  if (expectedStars) await expect(certificate.locator('.ydm-cert-badge')).toHaveAttribute('aria-label', `${expectedStars === 1 ? 'One' : 'Two'} star award badge`)

  const layout = await certificate.evaluate(root => {
    const box = (selector: string) => root.querySelector(selector)!.getBoundingClientRect()
    const frame = root.getBoundingClientRect()
    const firstOrnament = box('.ydm-cert-ornament')
    const ministry = box('.ydm-cert-ministry')
    const location = box('.ydm-cert-location')
    const name = box('.ydm-cert-name')
    const secondOrnament = root.querySelectorAll('.ydm-cert-ornament')[1].getBoundingClientRect()
    const badge = root.querySelector('.ydm-cert-badge')?.getBoundingClientRect()
    const reason = box('.ydm-cert-reason')
    const detail = box('.ydm-cert-detail')
    const footer = box('.ydm-cert-bottom')
    return {
      frame: { left: frame.left, right: frame.right, top: frame.top, bottom: frame.bottom },
      ministryBottom: ministry.bottom,
      locationTop: location.top,
      locationBottom: location.bottom,
      firstOrnamentTop: firstOrnament.top,
      name: { left: name.left, right: name.right, top: name.top, bottom: name.bottom },
      secondOrnament: { top: secondOrnament.top, bottom: secondOrnament.bottom },
      badge: badge && { left: badge.left, top: badge.top, bottom: badge.bottom },
      reasonTop: reason.top,
      detailBottom: detail.bottom,
      footerTop: footer.top,
      footerBottom: footer.bottom,
    }
  })
  expect(layout.locationTop).toBeGreaterThanOrEqual(layout.ministryBottom)
  expect(layout.firstOrnamentTop).toBeGreaterThanOrEqual(layout.locationBottom)
  expect(layout.secondOrnament.top).toBeGreaterThanOrEqual(layout.name.bottom - 2)
  expect(layout.reasonTop).toBeGreaterThanOrEqual(layout.secondOrnament.bottom - 2)
  expect(layout.detailBottom).toBeLessThan(layout.footerTop)
  expect(layout.footerBottom).toBeLessThanOrEqual(layout.frame.bottom)
  if (layout.badge) {
    expect(layout.badge.left).toBeGreaterThanOrEqual(layout.name.right)
    expect(layout.badge.top).toBeLessThan(layout.name.bottom)
    expect(layout.badge.bottom).toBeGreaterThan(layout.name.top)
    expect(layout.badge.left).toBeGreaterThan(layout.frame.left)
  }
  await certificate.screenshot({ path: screenshotPath, animations: 'disabled' })
}

test('every certificate layout has clear spacing and correct award badge', async ({ page }, testInfo) => {
  const state = createMockState()
  state.adminAuthenticated = true
  state.members = [
    { ...state.members[0], id: 'first', name: 'Ebi S Paul', role: 'YDM Member', seniority: 'Junior' },
    { ...state.members[1], id: 'second', name: 'Abish', role: 'YDM Member', seniority: 'Junior' },
    { ...state.members[0], id: 'leader', name: 'Jayan Raj', role: 'YDM Joint Secretary', seniority: 'Senior' },
  ]
  state.attendance = [
    { id: 'a1', memberId: 'first', name: 'Ebi S Paul', date: `${year}-09-15`, present: true, note: '' },
    { id: 'a2', memberId: 'second', name: 'Abish', date: `${year}-09-15`, present: false, note: '' },
  ]
  await installApiMocks(page, state)
  await page.route('**/api/program-points', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify([
    ...(['Bible Quiz', 'Bible Reference', 'Song Survey'] as const).map((program, index) => ({ id: `first-${index}`, memberId: 'first', name: 'Ebi S Paul', seniority: 'Junior', program, date: `${year}-09-15`, questionsAnswered: 5 })),
    { id: 'second-quiz', memberId: 'second', name: 'Abish', seniority: 'Junior', program: 'Bible Quiz', date: `${year}-09-15`, questionsAnswered: 3 },
  ]) }))
  await page.goto('/admin/certificates')
  const section = page.getByRole('region', { name: 'Certificates' })
  await expect(section.getByText('5 certificates ready')).toBeVisible({ timeout: 60_000 })

  await inspectCertificate(section.locator('.ydm-certificate').first(), 1, testInfo.outputPath('perfect-attendance.png'))
  await section.getByRole('button', { name: /Ebi S Paul First place.*Bible Quiz/ }).click()
  await inspectCertificate(section.locator('.ydm-certificate').first(), 1, testInfo.outputPath('first-place.png'))
  await section.getByRole('button', { name: /Abish Second place/ }).click()
  await inspectCertificate(section.locator('.ydm-certificate').first(), 2, testInfo.outputPath('second-place.png'))
  await inspectCertificate(section.locator('.ydm-certificate--leadership'), 0, testInfo.outputPath('leadership.png'))
  await inspectCertificate(section.locator('.ydm-certificate').last(), 1, testInfo.outputPath('overall-champion.png'))
})
