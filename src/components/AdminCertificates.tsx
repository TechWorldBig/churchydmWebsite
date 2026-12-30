import { useEffect, useMemo, useState } from 'react'
import { Download, RefreshCw } from 'lucide-react'
import { getAttendance, getMembers, getProgramPoints, getYearArchives } from '../data/api'
import { getCertificateAwards, type CertificateAward } from '../data/certificates'
import { downloadHtmlJpg, downloadHtmlPdf } from '../data/pdf'
import type { AttendanceRecord, Member, ProgramPoint } from '../data/memberStore'
import churchEmblem from '../assets/jsc-kollemcode-emblem-transparent.png'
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
.ydm-certificate::before{inset:1.25cqw;z-index:0;border:3px solid #0d5b46;box-shadow:inset 0 0 0 2px #d2ae54,inset 0 0 0 7px rgba(255,253,247,.92);background:conic-gradient(from 90deg at 0 0,transparent 0 25%,rgba(8,127,91,.2) 25% 32%,transparent 32% 100%),conic-gradient(from 180deg at 100% 0,transparent 0 25%,rgba(8,127,91,.2) 25% 32%,transparent 32% 100%),conic-gradient(from 0deg at 0 100%,transparent 0 25%,rgba(8,127,91,.2) 25% 32%,transparent 32% 100%),conic-gradient(from 270deg at 100% 100%,transparent 0 25%,rgba(8,127,91,.2) 25% 32%,transparent 32% 100%)}
.ydm-certificate::after{inset:2.25cqw;z-index:0;border:1px solid rgba(185,151,70,.75);background:linear-gradient(135deg,#0d6b50 0 1.2cqw,transparent 1.25cqw) top left/6cqw 6cqw no-repeat,linear-gradient(225deg,#0d6b50 0 1.2cqw,transparent 1.25cqw) top right/6cqw 6cqw no-repeat,linear-gradient(45deg,#0d6b50 0 1.2cqw,transparent 1.25cqw) bottom left/6cqw 6cqw no-repeat,linear-gradient(315deg,#0d6b50 0 1.2cqw,transparent 1.25cqw) bottom right/6cqw 6cqw no-repeat}
.ydm-certificate>header,.ydm-certificate>.ydm-cert-main,.ydm-certificate>footer{position:relative;z-index:1}
.ydm-cert-top{position:relative;padding:3.6cqw 10cqw 0}
.ydm-cert-emblem,.ydm-cert-logo{position:absolute;top:3.8cqw;width:10cqw;height:10cqw;object-fit:contain}
.ydm-cert-emblem{left:5.6cqw}
.ydm-cert-logo{right:5.6cqw}
.ydm-cert-ministry{margin:1.05cqw 0 0;color:#087f5b;font-size:2.85cqw;font-weight:700;letter-spacing:.025em;line-height:1.18;text-transform:uppercase}
.ydm-cert-movement{margin:.55cqw 0 0;color:#087f5b;font-size:1.85cqw;font-weight:700;letter-spacing:.08em;line-height:1.2;text-transform:uppercase}
.ydm-cert-year{margin:.8cqw 0 0;color:#087f5b;font:700 1.45cqw Arial,sans-serif;letter-spacing:.18em;text-align:center}
.ydm-cert-praise{margin:1.8cqw 0 0;font-size:1.75cqw;font-weight:700;letter-spacing:.08em}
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
.ydm-cert-detail{display:inline-block;margin:.8cqw 0 0;padding:.65cqw 2cqw;border:1.5px solid #b99746;border-radius:99px;color:#087f5b;font:700 1.6cqw Arial,sans-serif;letter-spacing:.05em}
.ydm-cert-bottom{display:flex;justify-content:space-between;align-items:flex-end;gap:5cqw;margin-top:auto;padding:0 7cqw 3cqw}
.ydm-cert-signature{width:24%;padding-top:.7cqw;border-top:1px solid #071f19;color:#071f19;font:700 1.35cqw Arial,sans-serif;text-align:left}
.ydm-cert-signature:last-child{text-align:right}
.ydm-certificate--leadership{border-color:#102a43;background:linear-gradient(135deg,#fcfaff 0%,#ede7f6 52%,#d8cbe9 100%);color:#392358;box-shadow:inset 0 0 0 3px #d4af37,inset 0 0 0 12px rgba(252,250,255,.9),inset 0 0 0 13px #102a43}
.ydm-certificate--leadership::before{border-color:#2e1a4d;box-shadow:inset 0 0 0 2px #d4af37,inset 0 0 0 7px rgba(252,250,255,.9);background:radial-gradient(ellipse 8cqw 6cqw at 0 0,rgba(57,35,88,.15),transparent 72%),radial-gradient(ellipse 8cqw 6cqw at 100% 0,rgba(57,35,88,.15),transparent 72%),radial-gradient(ellipse 8cqw 6cqw at 0 100%,rgba(57,35,88,.15),transparent 72%),radial-gradient(ellipse 8cqw 6cqw at 100% 100%,rgba(57,35,88,.15),transparent 72%)}
.ydm-certificate--leadership::after{border-color:rgba(212,175,55,.78);background:linear-gradient(135deg,#392358 0 1.65cqw,#d4af37 1.7cqw 2.05cqw,transparent 2.1cqw) top left/7cqw 7cqw no-repeat,linear-gradient(225deg,#392358 0 1.65cqw,#d4af37 1.7cqw 2.05cqw,transparent 2.1cqw) top right/7cqw 7cqw no-repeat,linear-gradient(45deg,#392358 0 1.65cqw,#d4af37 1.7cqw 2.05cqw,transparent 2.1cqw) bottom left/7cqw 7cqw no-repeat,linear-gradient(315deg,#392358 0 1.65cqw,#d4af37 1.7cqw 2.05cqw,transparent 2.1cqw) bottom right/7cqw 7cqw no-repeat}
.ydm-certificate--leadership .ydm-cert-ministry,.ydm-certificate--leadership .ydm-cert-movement,.ydm-certificate--leadership .ydm-cert-year,.ydm-certificate--leadership .ydm-cert-reference,.ydm-certificate--leadership .ydm-cert-name,.ydm-certificate--leadership .ydm-cert-title{color:#392358}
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
  return `<article class="ydm-certificate${themeClass}" aria-label="Certificate for ${escapeHtml(award.member.name)}"><header class="ydm-cert-top"><p class="ydm-cert-praise">PRAISE THE LORD</p><p class="ydm-cert-verse">“${verse}”</p><p class="ydm-cert-reference">Colossians 3:23</p><p class="ydm-cert-ministry">Jehovah Salvation Church Kollemcode</p><p class="ydm-cert-movement">Youth Divine Movement</p><p class="ydm-cert-year">${escapeHtml(award.year)}</p><img class="ydm-cert-emblem" src="${escapeHtml(churchEmblem)}" alt="Jehovah Salvation Church Kollemcode emblem"><img class="ydm-cert-logo" src="${escapeHtml(ydmLogo)}" alt="YDM logo"></header><div class="ydm-cert-main">${certificateOrnament}<h2 class="ydm-cert-title">Certificate</h2><p class="ydm-cert-intro">Proudly presented to</p>${recipient}${certificateOrnament}<p class="ydm-cert-reason">${escapeHtml(award.reason)}</p><p class="ydm-cert-detail">${escapeHtml(award.title)}</p></div><footer class="ydm-cert-bottom"><div class="ydm-cert-signature">YDM President<br>Signature</div><div class="ydm-cert-signature">Church Pastor<br>Signature</div></footer></article>`
}

export function certificateDocument(award: CertificateAward) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(award.member.name)} · ${escapeHtml(award.title)} · JSC YDM</title><style>@page{size:A4 landscape;margin:0}*{box-sizing:border-box}body{margin:0;background:#fff}${certificateCss}</style></head><body>${certificateMarkup(award)}</body></html>`
}

const toFixedPxCss = (css: string, widthPx: number) =>
  css.replace(/(-?\d*\.?\d+)cqw/g, (_, value) => `${(Number(value) * widthPx / 100).toFixed(2)}px`)

const certificateOrnamentDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
  `<svg viewBox="0 0 800 112" width="800" height="112" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="#b99746" stroke-width="4"><path d="M18 56h154c45 0 78-10 112-32 24 5 40 15 61 26 18 9 30 7 55 7M782 56H628c-45 0-78-10-112-32-24 5-40 15-61 26-18 9-30 7-55 7"/><path d="M400 14c10 20 22 32 41 42-19 10-31 22-41 42-10-20-22-32-41-42 19-10 31-22 41-42Z"/></g><g fill="#b99746"><circle cx="18" cy="56" r="6"/><circle cx="782" cy="56" r="6"/><circle cx="400" cy="56" r="8"/><path d="M282 24c-14-20-34-18-52-7 17 4 28 10 36 20M518 24c14-20 34-18 52-7-17 4-28 10-36 20M323 43c-7-22-28-25-49-19 16 8 26 16 32 29M477 43c7-22 28-25 49-19-16 8-26 16-32 29M282 88c-14 20-34 18-52 7 17-4 28-10 36-20M518 88c14 20 34 18 52 7-17-4-28-10-36-20M323 69c-7 22-28 25-49 19 16-8 26-16 32-29M477 69c7 22 28 25 49 19-16-8-26-16-32-29"/></g></svg>`,
)}`

const certificateFrameDataUrl = (isLeadership: boolean) => {
  const w = 1120
  const h = 792
  const svg = isLeadership
    ? `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fcfaff"/>
            <stop offset="52%" stop-color="#ede7f6"/>
            <stop offset="100%" stop-color="#d8cbe9"/>
          </linearGradient>
          <radialGradient id="cg" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#392358" stop-opacity="0.18"/>
            <stop offset="75%" stop-color="#392358" stop-opacity="0.06"/>
            <stop offset="100%" stop-color="#392358" stop-opacity="0"/>
          </radialGradient>
          <clipPath id="innerClip"><rect x="27" y="27" width="${w - 54}" height="${h - 54}"/></clipPath>
          <clipPath id="artClip"><rect x="36" y="36" width="${w - 72}" height="${h - 72}"/></clipPath>
        </defs>
        <rect width="${w}" height="${h}" fill="#102a43"/>
        <rect x="10" y="10" width="${w - 20}" height="${h - 20}" fill="#d4af37"/>
        <rect x="13" y="13" width="${w - 26}" height="${h - 26}" fill="#fcfaff"/>
        <rect x="22" y="22" width="${w - 44}" height="${h - 44}" fill="#102a43"/>
        <rect x="23" y="23" width="${w - 46}" height="${h - 46}" fill="url(#bg)"/>
        <g clip-path="url(#innerClip)">
          <rect x="25" y="25" width="${w - 50}" height="${h - 50}" fill="none" stroke="#2e1a4d" stroke-width="3"/>
          <rect x="28" y="28" width="${w - 56}" height="${h - 56}" fill="none" stroke="#d4af37" stroke-width="2"/>
          <rect x="30" y="30" width="${w - 60}" height="${h - 60}" fill="none" stroke="#fcfaff" stroke-opacity="0.92" stroke-width="5"/>
          <ellipse cx="27" cy="27" rx="92" ry="70" fill="url(#cg)"/>
          <ellipse cx="${w - 27}" cy="27" rx="92" ry="70" fill="url(#cg)"/>
          <ellipse cx="27" cy="${h - 27}" rx="92" ry="70" fill="url(#cg)"/>
          <ellipse cx="${w - 27}" cy="${h - 27}" rx="92" ry="70" fill="url(#cg)"/>
        </g>
        <g clip-path="url(#artClip)">
          <polygon points="36,36 74,36 36,74" fill="#392358"/>
          <polygon points="36,74 74,36 81,36 36,81" fill="#d4af37"/>
          <polygon points="${w - 36},36 ${w - 74},36 ${w - 36},74" fill="#392358"/>
          <polygon points="${w - 36},74 ${w - 74},36 ${w - 81},36 ${w - 36},81" fill="#d4af37"/>
          <polygon points="36,${h - 36} 74,${h - 36} 36,${h - 74}" fill="#392358"/>
          <polygon points="36,${h - 74} 74,${h - 36} 81,${h - 36} 36,${h - 81}" fill="#d4af37"/>
          <polygon points="${w - 36},${h - 36} ${w - 74},${h - 36} ${w - 36},${h - 74}" fill="#392358"/>
          <polygon points="${w - 36},${h - 74} ${w - 74},${h - 36} ${w - 81},${h - 36} ${w - 36},${h - 81}" fill="#d4af37"/>
        </g>
        <rect x="36" y="36" width="${w - 72}" height="${h - 72}" fill="none" stroke="#d4af37" stroke-opacity="0.78" stroke-width="1.2"/>
      </svg>`
    : `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fffdf7"/>
            <stop offset="52%" stop-color="#fff8e7"/>
            <stop offset="100%" stop-color="#f3e5c8"/>
          </linearGradient>
          <clipPath id="innerClip"><rect x="27" y="27" width="${w - 54}" height="${h - 54}"/></clipPath>
          <clipPath id="artClip"><rect x="36" y="36" width="${w - 72}" height="${h - 72}"/></clipPath>
        </defs>
        <rect width="${w}" height="${h}" fill="#071f19"/>
        <rect x="10" y="10" width="${w - 20}" height="${h - 20}" fill="#e3bc62"/>
        <rect x="13" y="13" width="${w - 26}" height="${h - 26}" fill="#fffdf7"/>
        <rect x="22" y="22" width="${w - 44}" height="${h - 44}" fill="#c4a04d"/>
        <rect x="23" y="23" width="${w - 46}" height="${h - 46}" fill="url(#bg)"/>
        <g clip-path="url(#innerClip)">
          <circle cx="27" cy="27" r="95" fill="#087f5b" fill-opacity="0.16"/>
          <circle cx="27" cy="27" r="70" fill="none" stroke="#087f5b" stroke-opacity="0.22" stroke-width="1.5"/>
          <circle cx="${w - 27}" cy="27" r="95" fill="#087f5b" fill-opacity="0.16"/>
          <circle cx="${w - 27}" cy="27" r="70" fill="none" stroke="#087f5b" stroke-opacity="0.22" stroke-width="1.5"/>
          <circle cx="27" cy="${h - 27}" r="95" fill="#087f5b" fill-opacity="0.16"/>
          <circle cx="27" cy="${h - 27}" r="70" fill="none" stroke="#087f5b" stroke-opacity="0.22" stroke-width="1.5"/>
          <circle cx="${w - 27}" cy="${h - 27}" r="95" fill="#087f5b" fill-opacity="0.16"/>
          <circle cx="${w - 27}" cy="${h - 27}" r="70" fill="none" stroke="#087f5b" stroke-opacity="0.22" stroke-width="1.5"/>
          <rect x="25" y="25" width="${w - 50}" height="${h - 50}" fill="none" stroke="#0d5b46" stroke-width="3"/>
          <rect x="28" y="28" width="${w - 56}" height="${h - 56}" fill="none" stroke="#d2ae54" stroke-width="2"/>
          <rect x="30" y="30" width="${w - 60}" height="${h - 60}" fill="none" stroke="#fffdf7" stroke-opacity="0.92" stroke-width="5"/>
        </g>
        <g clip-path="url(#artClip)">
          <polygon points="36,36 62,36 36,62" fill="#0d6b50"/>
          <polygon points="36,62 62,36 66,36 36,66" fill="#d2ae54"/>
          <polygon points="${w - 36},36 ${w - 62},36 ${w - 36},62" fill="#0d6b50"/>
          <polygon points="${w - 36},62 ${w - 62},36 ${w - 66},36 ${w - 36},66" fill="#d2ae54"/>
          <polygon points="36,${h - 36} 62,${h - 36} 36,${h - 62}" fill="#0d6b50"/>
          <polygon points="36,${h - 62} 62,${h - 36} 66,${h - 36} 36,${h - 66}" fill="#d2ae54"/>
          <polygon points="${w - 36},${h - 36} ${w - 62},${h - 36} ${w - 36},${h - 62}" fill="#0d6b50"/>
          <polygon points="${w - 36},${h - 62} ${w - 62},${h - 36} ${w - 66},${h - 36} ${w - 36},${h - 66}" fill="#d2ae54"/>
        </g>
        <rect x="36" y="36" width="${w - 72}" height="${h - 72}" fill="none" stroke="#b99746" stroke-opacity="0.78" stroke-width="1.2"/>
      </svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

const certificateCanvasDocument = (award: CertificateAward) => {
  const widthPx = 1120
  const heightPx = 792
  const isLeadership = award.kind === 'appreciation'
  const pxCss = toFixedPxCss(certificateCss, widthPx)
    .replace('container-type:inline-size;', '')
    .replace(/aspect-ratio:[^;]+;/, `width:${widthPx}px;height:${heightPx}px;`)
    .replace(/background:conic-gradient\([^;]+;/, '')
    .replace(/background:radial-gradient\([^;]+;/, '')
    .replace(/mix-blend-mode:multiply/, 'mix-blend-mode:normal')
  const frameUrl = certificateFrameDataUrl(isLeadership)
  const markup = certificateMarkup(award).replaceAll(
    certificateOrnament,
    `<img class="ydm-cert-ornament" src="${certificateOrnamentDataUrl}" alt="">`,
  )
  const canvasFixes = `
    .ydm-certificate{width:${widthPx}px!important;height:${heightPx}px!important;min-width:0!important;aspect-ratio:auto!important;display:block!important;position:relative!important;border:0!important;box-shadow:none!important;background:#fff!important}
    .ydm-certificate::before,.ydm-certificate::after{display:none!important;content:none!important}
    .ydm-cert-frame-bg{position:absolute!important;top:0!important;left:0!important;width:${widthPx}px!important;height:${heightPx}px!important;z-index:0!important;display:block!important;pointer-events:none!important}
    .ydm-certificate>header,.ydm-certificate>.ydm-cert-main{position:relative!important;z-index:1!important}
    .ydm-cert-top{padding:44px 112px 0!important}
    .ydm-cert-emblem,.ydm-cert-logo{top:46px!important}
    .ydm-cert-main{margin:12px 0 0!important;padding:0 67px!important}
    .ydm-cert-ornament{display:block!important;width:440px!important;height:62px!important;margin:0 auto 4px!important;object-fit:contain!important}
    .ydm-cert-name + .ydm-cert-ornament,.ydm-cert-name-row + .ydm-cert-ornament{width:380px!important;height:52px!important;margin:18px auto 8px!important}
    .ydm-cert-title{margin:4px 0 14px!important;line-height:1.1!important}
    .ydm-cert-intro{margin:0 0 8px!important}
    .ydm-cert-name{margin:10px auto 4px!important}
    .ydm-cert-name-row{position:relative!important;display:block!important;width:90%!important;margin:0 auto!important;padding:0 195px!important;text-align:center!important}
    .ydm-cert-name-row .ydm-cert-name{margin:10px auto 4px!important}
    .ydm-cert-badge{position:absolute!important;right:0!important;top:-66px!important;transform:none!important;width:176px!important;height:176px!important}
    .ydm-cert-reason{margin:4px auto 0!important}
    .ydm-cert-detail{display:inline-block!important;margin:14px 0 0!important;padding:2px 24px 12px!important;line-height:1.1!important;vertical-align:middle!important}
    .ydm-cert-bottom{position:absolute!important;z-index:1!important;left:0!important;right:0!important;bottom:48px!important;display:table!important;width:100%!important;padding:0 84px!important;margin:0!important}
    .ydm-cert-signature{display:table-cell!important;width:27%!important;border-top:0!important;padding:0!important;vertical-align:bottom!important;font-size:15px!important;line-height:1.35!important}
    .ydm-cert-signature:first-child{text-align:left!important}
    .ydm-cert-signature:last-child{text-align:right!important}
    .ydm-cert-sig-spacer{display:table-cell!important;width:46%!important}
    .ydm-cert-sig-line{display:inline-block!important;width:240px!important;border-top:1.5px solid #071f19!important;padding-top:8px!important}
    .ydm-certificate--leadership .ydm-cert-sig-line{border-top-color:#392358!important}
  `
  const fixedMarkup = markup
    .replace(
      /(<article class="ydm-certificate[^"]*"[^>]*>)/,
      `$1<img class="ydm-cert-frame-bg" src="${frameUrl}" alt="">`,
    )
    .replace(
      '<footer class="ydm-cert-bottom"><div class="ydm-cert-signature">YDM President<br>Signature</div><div class="ydm-cert-signature">Church Pastor<br>Signature</div></footer>',
      '<footer class="ydm-cert-bottom"><div class="ydm-cert-signature"><span class="ydm-cert-sig-line">YDM President<br>Signature</span></div><div class="ydm-cert-sig-spacer"></div><div class="ydm-cert-signature"><span class="ydm-cert-sig-line">Church Pastor<br>Signature</span></div></footer>',
    )
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;padding:0;width:${widthPx}px;height:${heightPx}px;background:#fff;overflow:hidden}${pxCss}${canvasFixes}</style></head><body>${fixedMarkup}</body></html>`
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
      const [savedMembers, savedRecords, savedPoints, archives] = await Promise.all([getMembers(), getAttendance(), getProgramPoints(), getYearArchives().catch(() => [])])
      const byId = <T extends { id: string }>(items: T[]) => [...new Map(items.map(item => [item.id, item])).values()]
      setMembers(byId([...savedMembers, ...archives.flatMap(item => item.payload.members || [])]))
      setRecords(byId([...savedRecords, ...archives.flatMap(item => item.payload.attendance || [])]))
      setPoints(byId([...savedPoints, ...archives.flatMap(item => item.payload.points || [])]))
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
  const [downloadingJpgId, setDownloadingJpgId] = useState('')

  const certBaseName = (award: CertificateAward) =>
    `jsc-ydm-${award.kind}-certificate-${award.member.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`

  const download = (award: CertificateAward) => {
    setError('')
    if (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 600) { void downloadHtmlPdf(certificateCanvasDocument(award), `${certBaseName(award)}.pdf`, 'a4-landscape', '.ydm-certificate').catch(() => setError('PDF download failed. Please try again.')); return }
    const popup = window.open('', '_blank')
    if (!popup) { setError('Allow pop-ups for this site, then try Download PDF again.'); return }
    popup.document.open(); popup.document.write(certificateDocument(award)); popup.document.close()
    const images = [...popup.document.images]
    void Promise.all(images.map(image => image.complete ? Promise.resolve() : new Promise<void>(resolve => { image.onload = () => resolve(); image.onerror = () => resolve() })))
      .then(() => { if (!popup.closed) { popup.focus(); popup.print() } })
  }

  const downloadJpg = async (award: CertificateAward) => {
    setError('')
    setDownloadingJpgId(award.id)
    try {
      await downloadHtmlJpg(certificateDocument(award), `${certBaseName(award)}.jpg`, {
        width: 1120,
        height: 792,
        selector: '.ydm-certificate',
        scale: 2,
        quality: 0.94,
        fallbackHtml: certificateCanvasDocument(award),
      })
    } catch {
      setError('JPG download failed. Please try again.')
    } finally {
      setDownloadingJpgId('')
    }
  }

  return <section className="soft-card admin-certificates" aria-labelledby="admin-certificates-title">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="flex items-start gap-3"><span className="admin-section-art admin-section-art-light shrink-0"><img src={certificateArtwork} alt="" /></span><div><p className="eyebrow">Recognition</p><h2 id="admin-certificates-title" className="mt-1 text-2xl font-black">Certificates</h2><p className="mt-1 text-sm text-slate-500">Honour the young people who showed faithfulness in attendance and gave their best in Bible Quiz, Bible Reference and Song Survey.</p></div></div>
      <button type="button" onClick={() => void refresh()} disabled={loading} className="secondary-dark-btn disabled:cursor-not-allowed disabled:opacity-60"><RefreshCw size={17} /> Refresh results</button>
    </div>
    <div className="mt-5 grid gap-3 sm:grid-cols-[180px_220px_1fr]"><label className="field-label">Year<select className="field" value={year} onChange={event => { setYear(event.target.value); setSelectedId('') }}>{years.map(value => <option key={value} value={value}>{value}</option>)}</select></label><label className="field-label">Award type<select className="field" value={filter} onChange={event => { setFilter(event.target.value as typeof filter); setSelectedId('') }}><option value="all">All certificates</option><option value="attendance">Perfect attendance</option><option value="program">Program awards</option></select></label><p className="self-end text-sm text-slate-500">Perfect attendance applies to Junior and Senior members (excluding Kutties) who were present at every recorded meeting in the selected year. Program honours are based on total points within each seniority group, and members with equal scores share the same place.</p></div>
    {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    {loading ? <p role="status" className="mt-6 text-sm text-slate-500">Loading eligible members…</p> : error ? null : !visibleAwards.length ? <p className="mt-6 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-sm text-slate-600">No eligible certificates for {year}. Add attendance or program points, then refresh results.</p> : <>
      <p className="mt-6 text-sm font-bold text-slate-700">{visibleAwards.length} certificate{visibleAwards.length === 1 ? '' : 's'} ready</p>
      <div className="mt-3 grid gap-5 lg:grid-cols-[minmax(240px,320px)_minmax(0,1fr)]">
        <div className="max-h-[36rem] space-y-2 overflow-y-auto pr-1" aria-label="Eligible certificate recipients">{visibleAwards.map(award => <button type="button" key={award.id} onClick={() => setSelectedId(award.id)} aria-pressed={selected?.id === award.id} className={`w-full cursor-pointer rounded-2xl border p-4 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${selected?.id === award.id ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200 bg-white hover:border-emerald-300 hover:bg-slate-50'}`}><span className="block font-black text-slate-900">{award.member.name}</span><span className="mt-1 block text-sm font-semibold text-emerald-800">{award.title}</span><span className="mt-1 block text-xs text-slate-500">{award.detail}</span></button>)}</div>
        {selected && <div className="min-w-0"><div className="overflow-x-auto rounded-2xl border border-slate-200 bg-slate-50 p-2" tabIndex={0} aria-label="Certificate preview. Scroll horizontally to see the full certificate."><style>{certificateCss}</style><div dangerouslySetInnerHTML={{ __html: certificateMarkup(selected) }} /></div><div className="mt-4 flex flex-wrap justify-end gap-2"><button type="button" onClick={() => void downloadJpg(selected)} disabled={downloadingJpgId === selected.id} className="secondary-dark-btn disabled:cursor-not-allowed disabled:opacity-60"><Download size={17} /> {downloadingJpgId === selected.id ? 'Creating JPG…' : 'Download JPG'}</button><button type="button" onClick={() => download(selected)} className="primary-btn"><Download size={17} /> Download PDF</button></div></div>}
      </div>
    </>}
    {!loading && !error && <section className="mt-8 rounded-3xl border border-emerald-100 bg-emerald-50/60 p-5" aria-labelledby="admin-appreciation-title">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3"><span className="admin-section-art admin-section-art-light shrink-0"><img src={leadershipArtwork} alt="" /></span><div><p className="eyebrow">Year-end recognition</p><h3 id="admin-appreciation-title" className="mt-1 text-xl font-black text-slate-900">Leadership &amp; service appreciation</h3><p className="mt-1 max-w-3xl text-sm text-slate-600">Thank the leaders and office holders whose prayer, guidance and willing service strengthened the ministry throughout the year. This recognition is reserved for leadership roles, so YDM Members and YDM Children are not included.</p></div></div>
        <p className="rounded-full bg-white px-3 py-2 text-xs font-bold text-emerald-800">{appreciationAwards.length} certificate{appreciationAwards.length === 1 ? '' : 's'} ready</p>
      </div>
      {!appreciationAwards.length ? <p className="mt-5 rounded-2xl border border-dashed border-emerald-200 bg-white/70 p-5 text-sm text-slate-600">No named leaders or office holders are available for {year} yet.</p> : <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(240px,320px)_minmax(0,1fr)]">
        <div className="max-h-[28rem] space-y-2 overflow-y-auto pr-1" aria-label="Leadership appreciation recipients">{appreciationAwards.map(award => <button type="button" key={award.id} onClick={() => setSelectedAppreciationId(award.id)} aria-pressed={selectedAppreciation?.id === award.id} className={`w-full cursor-pointer rounded-2xl border p-4 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${selectedAppreciation?.id === award.id ? 'border-emerald-600 bg-white' : 'border-emerald-100 bg-white/70 hover:border-emerald-300 hover:bg-white'}`}><span className="block font-black text-slate-900">{award.member.name}</span><span className="mt-1 block text-sm font-semibold text-emerald-800">{award.member.role}</span><span className="mt-1 block text-xs text-slate-500">{award.detail}</span></button>)}</div>
        {selectedAppreciation && <div className="min-w-0"><div className="overflow-x-auto rounded-2xl border border-emerald-100 bg-white p-2" tabIndex={0} aria-label="Leadership appreciation certificate preview. Scroll horizontally to see the full certificate."><style>{certificateCss}</style><div dangerouslySetInnerHTML={{ __html: certificateMarkup(selectedAppreciation) }} /></div><div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-slate-500">This certificate recognizes faithful leadership and service throughout the selected year.</p><div className="flex flex-wrap gap-2"><button type="button" onClick={() => void downloadJpg(selectedAppreciation)} disabled={downloadingJpgId === selectedAppreciation.id} className="secondary-dark-btn disabled:cursor-not-allowed disabled:opacity-60"><Download size={17} /> {downloadingJpgId === selectedAppreciation.id ? 'Creating JPG…' : 'Download JPG'}</button><button type="button" onClick={() => download(selectedAppreciation)} className="primary-btn"><Download size={17} /> Download appreciation PDF</button></div></div></div>}
      </div>}
    </section>}
    {!loading && !error && <section className="mt-8 rounded-3xl border border-amber-100 bg-amber-50/60 p-5" aria-labelledby="admin-overall-title">
      <div className="flex flex-wrap items-start justify-between gap-4"><div className="flex items-start gap-3"><span className="admin-section-art admin-section-art-dark shrink-0"><img src={championArtwork} alt="" /></span><div><p className="eyebrow">Highest achievement</p><h3 id="admin-overall-title" className="mt-1 text-xl font-black text-slate-900">Overall champion award</h3><p className="mt-1 max-w-3xl text-sm text-slate-600">Celebrate any member who was present at every recorded meeting and earned first place in Bible Quiz, Bible Reference and Song Survey—a rare example of faithfulness, discipline and love for God&apos;s Word.</p></div></div><p className="rounded-full bg-white px-3 py-2 text-xs font-bold text-amber-800">{overallAwards.length} champion{overallAwards.length === 1 ? '' : 's'} ready</p></div>
      {!overallAwards.length ? <p className="mt-5 rounded-2xl border border-dashed border-amber-200 bg-white/70 p-5 text-sm text-slate-600">No overall champion qualifies for {year} yet.</p> : <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(240px,320px)_minmax(0,1fr)]"><div className="space-y-2" aria-label="Overall champion recipients">{overallAwards.map(award => <button type="button" key={award.id} onClick={() => setSelectedOverallId(award.id)} aria-pressed={selectedOverall?.id === award.id} className={`w-full rounded-2xl border p-4 text-left transition ${selectedOverall?.id === award.id ? 'border-amber-500 bg-white' : 'border-amber-100 bg-white/70 hover:border-amber-300 hover:bg-white'}`}><span className="block font-black text-slate-900">{award.member.name}</span><span className="mt-1 block text-sm font-semibold text-amber-800">{award.title}</span><span className="mt-1 block text-xs text-slate-500">{award.detail}</span></button>)}</div>{selectedOverall && <div className="min-w-0"><div className="overflow-x-auto rounded-2xl border border-amber-100 bg-white p-2" tabIndex={0} aria-label="Overall champion certificate preview. Scroll horizontally to see the full certificate."><style>{certificateCss}</style><div dangerouslySetInnerHTML={{ __html: certificateMarkup(selectedOverall) }} /></div><div className="mt-4 flex flex-wrap justify-end gap-2"><button type="button" onClick={() => void downloadJpg(selectedOverall)} disabled={downloadingJpgId === selectedOverall.id} className="secondary-dark-btn disabled:cursor-not-allowed disabled:opacity-60"><Download size={17} /> {downloadingJpgId === selectedOverall.id ? 'Creating JPG…' : 'Download JPG'}</button><button type="button" onClick={() => download(selectedOverall)} className="primary-btn"><Download size={17} /> Download champion PDF</button></div></div>}</div>}
    </section>}
  </section>
}
