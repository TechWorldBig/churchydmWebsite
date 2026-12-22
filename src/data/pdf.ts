export async function downloadHtmlPdf(html: string, filename: string, format: 'a4' | 'card' | 'a4-landscape' = 'a4', pageSelector?: string) {
  const [{ jsPDF }, { default: html2canvas }] = await Promise.all([import('jspdf'), import('html2canvas')])
  const isCard = format === 'card'
  const isLandscape = isCard || format === 'a4-landscape'
  const pdf = new jsPDF({ orientation: isLandscape ? 'landscape' : 'portrait', unit: 'mm', format: isCard ? [85.6, 54] : 'a4' })
  const viewportWidth = isCard ? 420 : isLandscape ? 1120 : 794
  const viewportHeight = isCard ? 265 : isLandscape ? 790 : 1122
  const contentWidth = isCard ? 85.6 : isLandscape ? 267 : 190
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText = `position:fixed;left:-10000px;top:0;width:${viewportWidth}px;height:${viewportHeight}px;border:0;opacity:0;pointer-events:none`
  document.body.appendChild(frame)
  try {
    const frameDocument = frame.contentDocument
    if (!frameDocument) throw new Error('PDF preview could not be created')
    frameDocument.open(); frameDocument.write(html); frameDocument.close()
    await Promise.all([...frameDocument.images].map(image => image.complete ? Promise.resolve() : new Promise<void>(resolve => { image.onload = () => resolve(); image.onerror = () => resolve() })))
    await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
    const pages = pageSelector ? [...frameDocument.querySelectorAll<HTMLElement>(pageSelector)] : [frameDocument.body]
    if (!pages.length) throw new Error('PDF page content could not be found')
    for (const [index, page] of pages.entries()) {
      if (index > 0) pdf.addPage()
      if (pageSelector) {
        const canvas = await html2canvas(page, { scale: isCard ? 2 : 1.5, useCORS: true, backgroundColor: '#ffffff', windowWidth: viewportWidth, windowHeight: viewportHeight })
        const pageWidth = pdf.internal.pageSize.getWidth()
        const pageHeight = pdf.internal.pageSize.getHeight()
        const inset = isCard ? 0 : 10
        const scale = Math.min((pageWidth - inset * 2) / canvas.width, (pageHeight - inset * 2) / canvas.height)
        const width = canvas.width * scale
        const height = canvas.height * scale
        pdf.addImage(canvas.toDataURL('image/png'), 'PNG', (pageWidth - width) / 2, (pageHeight - height) / 2, width, height, undefined, 'FAST')
        continue
      }
      await new Promise<void>((resolve, reject) => {
        pdf.html(page, { x: isCard ? 0 : 10, y: isCard ? 0 : 10, width: contentWidth, windowWidth: viewportWidth, autoPaging: isLandscape ? false : 'text', margin: isCard ? 0 : [0, 0, 0, 0], callback: () => resolve(), html2canvas: { scale: isCard ? 2 : 1.25, useCORS: true, backgroundColor: '#ffffff' } }).catch(reject)
      })
    }
    pdf.save(filename)
  } finally { frame.remove() }
}

export async function renderHtmlForeignObjectCanvas(
  html: string,
  options: { width: number; height: number; selector: string; scale: number },
): Promise<HTMLCanvasElement> {
  const { width, height, selector, scale } = options
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const node = doc.querySelector(selector)
  if (!node) throw new Error('Target element could not be found')
  const styleText = [...doc.querySelectorAll('style')].map(s => s.textContent || '').join('\n')
  const images = [...node.querySelectorAll('img')]
  await Promise.all(
    images.map(async img => {
      const src = img.getAttribute('src')
      if (!src || src.startsWith('data:')) return
      const response = await fetch(src, { credentials: 'same-origin' })
      if (!response.ok) throw new Error(`Image failed to load: ${src}`)
      const blob = await response.blob()
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = () => reject(new Error('Image read failed'))
        reader.readAsDataURL(blob)
      })
      img.setAttribute('src', dataUrl)
    }),
  )
  const serialized = new XMLSerializer().serializeToString(node)
  const safeCss = styleText.replace(/\]\]>/g, ']]&gt;')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${width}px;height:${height}px;margin:0;padding:0;background:#fff"><style><![CDATA[${safeCss}]]></style>${serialized}</div></foreignObject></svg>`
  const svgImg = new Image()
  await new Promise<void>((resolve, reject) => {
    svgImg.onload = () => resolve()
    svgImg.onerror = () => reject(new Error('SVG foreignObject render failed'))
    svgImg.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  })
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas context unavailable')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(svgImg, 0, 0, canvas.width, canvas.height)
  return canvas
}

const triggerCanvasJpgDownload = async (canvas: HTMLCanvasElement, filename: string, quality: number) => {
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', quality))
  const url = blob ? URL.createObjectURL(blob) : canvas.toDataURL('image/jpeg', quality)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  if (blob) setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function downloadHtmlJpg(
  html: string,
  filename: string,
  options: { width?: number; height?: number; selector?: string; scale?: number; quality?: number; fallbackHtml?: string } = {},
) {
  const { width = 1120, height = 792, selector, scale = 2, quality = 0.94, fallbackHtml } = options
  // Primary: render the exact browser/PDF HTML via SVG foreignObject for pixel-for-pixel fidelity
  if (selector) {
    try {
      const exactCanvas = await renderHtmlForeignObjectCanvas(html, { width, height, selector, scale })
      await triggerCanvasJpgDownload(exactCanvas, filename, quality)
      return
    } catch {
      /* Fall back to html2canvas below for browsers that restrict SVG foreignObject canvas export. */
    }
  }
  const { default: html2canvas } = await import('html2canvas')
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText = `position:fixed;left:-10000px;top:0;width:${width}px;height:${height}px;border:0;opacity:0;pointer-events:none`
  document.body.appendChild(frame)
  try {
    const frameDocument = frame.contentDocument
    if (!frameDocument) throw new Error('JPG preview could not be created')
    frameDocument.open(); frameDocument.write(fallbackHtml || html); frameDocument.close()
    await Promise.all([...frameDocument.images].map(image => image.complete ? Promise.resolve() : new Promise<void>(resolve => { image.onload = () => resolve(); image.onerror = () => resolve() })))
    // Remove pure/near-white background on images marked for multiply blending since html2canvas ignores mix-blend-mode
    for (const img of frameDocument.querySelectorAll<HTMLImageElement>('img.ydm-cert-badge--image')) {
      try {
        const off = document.createElement('canvas')
        off.width = img.naturalWidth || img.width
        off.height = img.naturalHeight || img.height
        if (!off.width || !off.height) continue
        const ctx = off.getContext('2d')
        if (!ctx) continue
        ctx.drawImage(img, 0, 0, off.width, off.height)
        const data = ctx.getImageData(0, 0, off.width, off.height)
        const px = data.data
        for (let i = 0; i < px.length; i += 4) {
          const r = px[i], g = px[i + 1], b = px[i + 2]
          if (r > 238 && g > 238 && b > 238) {
            px[i + 3] = 0
          } else if (r > 215 && g > 215 && b > 215) {
            const whiteness = (r + g + b) / 3
            px[i + 3] = Math.round(px[i + 3] * Math.max(0, (245 - whiteness) / 30))
          }
        }
        ctx.putImageData(data, 0, 0)
        img.src = off.toDataURL('image/png')
        img.style.mixBlendMode = 'normal'
      } catch { /* Keep original image if canvas manipulation is blocked. */ }
    }
    await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
    const target = selector ? frameDocument.querySelector<HTMLElement>(selector) : frameDocument.body
    if (!target) throw new Error('JPG content could not be found')
    const canvas = await html2canvas(target, { scale, useCORS: true, backgroundColor: '#ffffff', width, height, windowWidth: width, windowHeight: height })
    await triggerCanvasJpgDownload(canvas, filename, quality)
  } finally { frame.remove() }
}
