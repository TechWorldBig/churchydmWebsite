const churchEmblem = new URL('../assets/jsc-kollemcode-emblem-transparent.png', import.meta.url).href
const ydmLogo = new URL('../assets/jsc-ydm-logo-certificate.png', import.meta.url).href

const escapeHtml = (value: string) =>
  value.replace(/[&<>'"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character] || character)

export const officialLetterheadCss = `
.jsc-letterhead{width:100%;border-collapse:collapse;border:0;margin:0}
.jsc-letterhead td{border:0!important;padding:0!important;vertical-align:middle!important;background:transparent!important}
.jsc-lh-logo{width:70px;text-align:left}
.jsc-lh-right{text-align:right}
.jsc-lh-logo img{width:60px;height:60px;object-fit:contain;display:inline-block}
.jsc-lh-center{text-align:center;padding:0 10px!important}
.jsc-lh-praise{font-size:9.5px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:#8b6a1c;margin:0}
.jsc-lh-church{margin:3px 0 0;font-family:Georgia,"Times New Roman",serif;font-size:18px;font-weight:700;color:#071f19;line-height:1.18}
.jsc-lh-ministry{margin:2px 0 0;font-size:9.5px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:#0b5b49}
.jsc-lh-title{margin:6px 0 0;font-size:12px;font-weight:700;color:#12352d}
.jsc-lh-rule{height:2px;background:#d4b25c;margin:9px 0 14px}
`

export function officialLetterheadHtml(subtitle?: string, year?: string) {
  const movement = year ? `Youth Divine Movement · ${year}` : 'Youth Divine Movement'
  return `<table class="jsc-letterhead"><tr><td class="jsc-lh-logo"><img src="${escapeHtml(churchEmblem)}" alt="Jehovah Salvation Church emblem"></td><td class="jsc-lh-center"><p class="jsc-lh-praise">Praise the Lord</p><p class="jsc-lh-church">Jehovah Salvation Church, Kollemcode</p><p class="jsc-lh-ministry">${escapeHtml(movement)}</p>${subtitle ? `<p class="jsc-lh-title">${escapeHtml(subtitle)}</p>` : ''}</td><td class="jsc-lh-logo jsc-lh-right"><img src="${escapeHtml(ydmLogo)}" alt="YDM logo"></td></tr></table><div class="jsc-lh-rule"></div>`
}

export function waitAndPrintPopup(popup: Window) {
  const images = [...popup.document.images]
  void Promise.all(
    images.map(image =>
      image.complete
        ? Promise.resolve()
        : new Promise<void>(resolve => {
            image.onload = () => resolve()
            image.onerror = () => resolve()
          })
    )
  ).then(() => {
    setTimeout(() => {
      if (!popup.closed) {
        popup.focus()
        popup.print()
      }
    }, 100)
  })
}
