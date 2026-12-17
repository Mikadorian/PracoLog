import { jsPDF } from 'jspdf'
import { Brand, type Align, type DocBlock, type DocModel } from './docmodel'

/** A4 PDF renderer – same layout as the Android PdfWriter. */
export interface PdfFonts { regular: Uint8Array; bold: Uint8Array; italic: Uint8Array }

const PAGE_W = 595.28, PAGE_H = 841.89, MARGIN = 50, TOP = 40
const CONTENT_W = PAGE_W - 2 * MARGIN
const BOTTOM = PAGE_H - MARGIN - 24
type RGB = [number, number, number]
const hex = (h: string): RGB => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
const NAVY = hex(Brand.NAVY), BLUE = hex(Brand.BLUE), GRAY: RGB = [0x59, 0x59, 0x59], INK: RGB = [0x22, 0x22, 0x22]
const HEADER_FILL: RGB = [0xe6, 0xec, 0xf6], BOX_FILL: RGB = [0xee, 0xf0, 0xf3], BORDER: RGB = [0xc3, 0xca, 0xd6]

function b64(bytes: Uint8Array): string {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

type Style = 'normal' | 'bold' | 'italic'

export function writePdf(doc: DocModel, fonts: PdfFonts): ArrayBuffer {
  const pdf = new jsPDF({ unit: 'pt', format: 'a4', compress: true })
  pdf.addFileToVFS('DejaVu.ttf', b64(fonts.regular)); pdf.addFont('DejaVu.ttf', 'DejaVu', 'normal')
  pdf.addFileToVFS('DejaVu-B.ttf', b64(fonts.bold)); pdf.addFont('DejaVu-B.ttf', 'DejaVu', 'bold')
  pdf.addFileToVFS('DejaVu-I.ttf', b64(fonts.italic)); pdf.addFont('DejaVu-I.ttf', 'DejaVu', 'italic')
  pdf.setProperties({ title: doc.title, creator: 'PracoLog' })

  let y = TOP
  let pageNo = 1
  const font = (size: number, style: Style = 'normal', color: RGB = INK) => {
    pdf.setFont('DejaVu', style); pdf.setFontSize(size); pdf.setTextColor(...color)
  }
  const width = (t: string) => pdf.getTextWidth(t)
  const finishPage = () => {
    const yl = PAGE_H - MARGIN + 4
    if (doc.footer) {
      font(8.5, 'italic', BLUE)
      const tw = width(doc.footer)
      const x = (PAGE_W - tw) / 2
      pdf.text(doc.footer, x, yl + 3)
      pdf.setDrawColor(...BLUE); pdf.setLineWidth(1.1)
      pdf.line(MARGIN, yl, x - 10, yl); pdf.line(x + tw + 10, yl, PAGE_W - MARGIN, yl)
    }
    font(7.5, 'normal', GRAY)
    pdf.text(String(pageNo), PAGE_W - MARGIN - width(String(pageNo)), PAGE_H - MARGIN + 20)
  }
  const newPage = () => { finishPage(); pdf.addPage(); pageNo++; y = TOP }
  const ensure = (h: number) => { if (y + h > BOTTOM) newPage() }

  const wrap = (text: string, maxW: number): string[] => {
    const out: string[] = []
    for (const raw of text.split('\n')) {
      if (!raw) { out.push(''); continue }
      let line = ''
      for (const word of raw.split(' ')) {
        const cand = line ? `${line} ${word}` : word
        if (width(cand) <= maxW) line = cand
        else {
          if (line) out.push(line)
          let w = word
          while (width(w) > maxW && w.length > 1) {
            let cut = w.length
            while (cut > 1 && width(w.slice(0, cut)) > maxW) cut--
            out.push(w.slice(0, cut)); w = w.slice(cut)
          }
          line = w
        }
      }
      out.push(line)
    }
    return out
  }

  const text = (t: string, size: number, style: Style, color: RGB, align: Align, after: number, indent = 0, marker?: string) => {
    font(size, style, color)
    const w = CONTENT_W - indent
    const lines = wrap(t, w)
    const lh = size * 1.4
    lines.forEach((line, i) => {
      ensure(lh)
      font(size, style, color)
      const base = y + size
      if (i === 0 && marker) pdf.text(marker, MARGIN + 4, base)
      const x = align === 'CENTER' ? MARGIN + indent + (w - width(line)) / 2
        : align === 'RIGHT' ? MARGIN + indent + w - width(line) : MARGIN + indent
      pdf.text(line, x, base)
      y += lh
    })
    y += after
  }

  const drawBolt = (x: number, top: number, h: number) => {
    const w = h * Brand.RATIO
    const pts = Brand.BOLT.map(([px, py]) => [x + px * w, top + py * h])
    const rel = pts.slice(1).map((p, i) => [p[0] - pts[i][0], p[1] - pts[i][1]])
    pdf.setFillColor(...BLUE)
    pdf.lines(rel, pts[0][0], pts[0][1], [1, 1], 'F', true)
  }

  const letterhead = (h: Extract<DocBlock, { t: 'letterhead' }>) => {
    const lineH = 11.6
    const height = Math.max(h.lines.length * lineH, 56)
    const top = y
    const boltH = 52
    drawBolt(MARGIN, top + (height - boltH) / 2, boltH)
    const bx = MARGIN + boltH * Brand.RATIO + 6
    font(20, 'bold', NAVY)
    const brandW = width(h.brand)
    const brandY = top + height / 2 - (h.brandSub ? 2 : -6)
    pdf.text(h.brand, bx, brandY)
    if (h.brandSub) { font(13.5, 'normal', NAVY); pdf.text(h.brandSub, bx + brandW - width(h.brandSub), brandY + 17) }
    const dx = Math.max(bx + brandW + 14, MARGIN + 190)
    pdf.setDrawColor(...NAVY); pdf.setLineWidth(1.4); pdf.line(dx, top, dx, top + height)
    let ly = top + (height - h.lines.length * lineH) / 2
    h.lines.forEach((l, i) => {
      if (i === 0) font(9.5, 'bold', NAVY); else font(8.2, 'normal', INK)
      ly += lineH
      pdf.text(l, dx + 12, ly - 2.5)
    })
    y = top + height + 8
    pdf.setDrawColor(...BLUE); pdf.setLineWidth(1.4); pdf.line(MARGIN, y, MARGIN + CONTENT_W, y)
    y += 16
  }

  const infoBox = (b: Extract<DocBlock, { t: 'infobox' }>) => {
    const pad = 12, w = CONTENT_W * 0.45
    font(12.5, 'bold')
    const lines: { t: string; size: number; style: Style }[] = []
    b.lines.forEach((l, i) => {
      const size = i === 0 ? 12.5 : 10.5
      const style: Style = i === 0 ? 'bold' : 'normal'
      font(size, style)
      wrap(l, w - 2 * pad).forEach((t) => lines.push({ t, size, style }))
    })
    const h = pad + 10.5 * 1.6 + lines.reduce((a, l) => a + l.size * 1.4, 0) + pad
    ensure(h + 10)
    pdf.setFillColor(...BOX_FILL); pdf.roundedRect(MARGIN, y, w, h, 5, 5, 'F')
    let yy = y + pad + 10.5
    font(10.5, 'bold'); pdf.text(b.title, MARGIN + pad, yy)
    yy += 10.5 * 0.6
    for (const l of lines) { yy += l.size * 1.4; font(l.size, l.style); pdf.text(l.t, MARGIN + pad, yy - l.size * 0.3) }
    y += h + 14
  }

  const table = (t: Extract<DocBlock, { t: 'table' }>) => {
    const cols = t.header.length
    const total = t.weights.slice(0, cols).reduce((a, b) => a + b, 0) || cols
    const widths = Array.from({ length: cols }, (_, i) => CONTENT_W * ((t.weights[i] ?? 1) / total))
    const pad = 4, size = 9
    const drawRow = (cells: string[], header: boolean, bold: boolean) => {
      const style: Style = header || bold ? 'bold' : 'normal'
      font(size, style, header ? NAVY : INK)
      const wrapped = widths.map((w, i) => wrap(cells[i] ?? '', w - 2 * pad))
      const lh = size * 1.4
      const h = Math.max(1, ...wrapped.map((w) => w.length)) * lh + 2 * pad
      if (y + h > BOTTOM) { newPage(); if (!header) drawRow(t.header, true, true); font(size, style, header ? NAVY : INK) }
      if (header || bold) { pdf.setFillColor(...(header ? HEADER_FILL : BOX_FILL)); pdf.rect(MARGIN, y, CONTENT_W, h, 'F') }
      pdf.setDrawColor(...BORDER); pdf.setLineWidth(0.6)
      let x = MARGIN
      for (let i = 0; i < cols; i++) {
        pdf.rect(x, y, widths[i], h, 'S')
        font(size, style, header ? NAVY : INK)
        wrapped[i].forEach((line, li) => {
          const base = y + pad + li * lh + size
          const tx = t.rightAligned?.includes(i) ? x + widths[i] - pad - width(line) : x + pad
          pdf.text(line, tx, base)
        })
        x += widths[i]
      }
      y += h
    }
    ensure(40)
    drawRow(t.header, true, true)
    t.rows.forEach((r, i) => drawRow(r, false, !!t.boldLastRow && i === t.rows.length - 1))
    y += 8
  }

  for (const b of doc.blocks) {
    switch (b.t) {
      case 'title': y += 14; text(b.text, 20, 'bold', NAVY, 'CENTER', 16); break
      case 'heading': y += 8; ensure(40); text(b.text, 11.5, 'bold', NAVY, 'LEFT', 5); break
      case 'para': text(b.text, b.small ? 8 : 10.5, b.bold ? 'bold' : b.italic ? 'italic' : 'normal', b.small ? GRAY : INK, b.align ?? 'LEFT', b.small ? 4 : 8); break
      case 'bullet': text(b.text, 10.5, b.bold ? 'bold' : 'normal', INK, 'LEFT', 3, 18, '•'); break
      case 'numbered': text(b.text, 10.5, 'normal', INK, 'LEFT', 3, 20, `${b.n}.`); break
      case 'table': table(b); break
      case 'spacer': y += 10; break
      case 'letterhead': letterhead(b); break
      case 'infobox': infoBox(b); break
      case 'check': {
        ensure(24)
        const box = 14, top = y + 2
        pdf.setFillColor(...BLUE); pdf.roundedRect(MARGIN, top, box, box, 2.5, 2.5, 'F')
        pdf.setDrawColor(255, 255, 255); pdf.setLineWidth(1.8); pdf.setLineCap('round')
        pdf.lines([[2.8, 3], [5, -6.4]], MARGIN + 3.2, top + 7.4, [1, 1], 'S', false)
        pdf.setLineCap('butt')
        font(11, 'normal'); pdf.text(b.text, MARGIN + box + 8, top + box - 2.5)
        y += box + 12
        break
      }
      case 'signature': {
        const dots = '.........................................................'
        font(10, 'normal', GRAY)
        const dotsW = width(dots)
        const img = b.image
        ensure(img ? 110 : 70)
        if (img) {
          y += 16
          let w = 140, h = w / (img.width / img.height)
          if (h > 52) { h = 52; w = h * img.width / img.height }
          const cx = MARGIN + CONTENT_W - dotsW / 2
          pdf.addImage(img.dataUrl, 'PNG', cx - w / 2, y, w, h)
          y += h - 4
        } else y += 40
        text(dots, 10, 'normal', GRAY, 'RIGHT', 2)
        font(10, 'italic', INK)
        pdf.text(b.label, MARGIN + CONTENT_W - dotsW / 2 - width(b.label) / 2, y + 10)
        y += 10 * 1.5 + 6
        break
      }
    }
  }
  finishPage()
  return pdf.output('arraybuffer')
}
