/**
 * Signature photo → clean ink on transparent background (same algorithm as Android SignatureCore).
 * Works on RGBA pixel arrays (ImageData.data).
 */
export const INK = [0x14, 0x24, 0x4f]

const lum = (r: number, g: number, b: number) => ((r * 299 + g * 587 + b * 114) / 1000) | 0

function slide(src: Int32Array, w: number, h: number, r: number, horizontal: boolean, max: boolean): Int32Array {
  const out = new Int32Array(src.length)
  const lines = horizontal ? h : w, len = horizontal ? w : h
  const buf = new Int32Array(len), dq = new Int32Array(len)
  for (let line = 0; line < lines; line++) {
    for (let i = 0; i < len; i++) buf[i] = horizontal ? src[line * w + i] : src[i * w + line]
    let head = 0, tail = 0, next = 0
    for (let i = 0; i < len; i++) {
      const hi = Math.min(len - 1, i + r)
      while (next <= hi) {
        const v = buf[next]
        while (tail > head && (max ? buf[dq[tail - 1]] <= v : buf[dq[tail - 1]] >= v)) tail--
        dq[tail++] = next++
      }
      while (dq[head] < i - r) head++
      const res = buf[dq[head]]
      if (horizontal) out[line * w + i] = res; else out[i * w + line] = res
    }
  }
  return out
}

export function closing(l: Int32Array, w: number, h: number, r: number): Int32Array {
  const d = slide(slide(l, w, h, r, true, true), w, h, r, false, true)
  return slide(slide(d, w, h, r, true, false), w, h, r, false, false)
}

export interface CleanResult { rgba: Uint8ClampedArray; width: number; height: number; inkPixels: number }

export function cleanSignature(rgba: Uint8ClampedArray | Uint8Array, width: number, height: number, sensitivity = 0.5): CleanResult | null {
  const n = width * height
  const L = new Int32Array(n)
  for (let i = 0; i < n; i++) L[i] = lum(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2])
  const r = Math.max(6, Math.floor(Math.max(width, height) / 80))
  const paper = closing(L, width, height, r)
  const s = Math.min(1, Math.max(0, sensitivity))
  const start = 0.93 - 0.13 * s, full = start - 0.3
  const alpha = new Int32Array(n)
  for (let i = 0; i < n; i++) {
    const ratio = L[i] / Math.max(40, paper[i])
    if (ratio < start) {
      const a = Math.floor(Math.min(1, Math.max(0, (start - ratio) / (start - full))) * 255)
      if (a > 24) alpha[i] = a
    }
  }
  // connected components: drop specks and anything touching the photo border
  const label = new Int32Array(n), stack = new Int32Array(n)
  const keep: boolean[] = [false]
  const minSize = Math.max(25, Math.floor(n / 20000))
  let next = 0
  for (let s0 = 0; s0 < n; s0++) {
    if (alpha[s0] === 0 || label[s0] !== 0) continue
    next++
    let sp = 0, size = 0, border = false
    stack[sp++] = s0; label[s0] = next
    while (sp > 0) {
      const p = stack[--sp]
      size++
      const x = p % width, y = (p / width) | 0
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) border = true
      if (x > 0 && alpha[p - 1] && !label[p - 1]) { label[p - 1] = next; stack[sp++] = p - 1 }
      if (x < width - 1 && alpha[p + 1] && !label[p + 1]) { label[p + 1] = next; stack[sp++] = p + 1 }
      if (y > 0 && alpha[p - width] && !label[p - width]) { label[p - width] = next; stack[sp++] = p - width }
      if (y < height - 1 && alpha[p + width] && !label[p + width]) { label[p + width] = next; stack[sp++] = p + width }
    }
    keep.push(size >= minSize && !border)
  }
  let minX = width, minY = height, maxX = -1, maxY = -1, count = 0
  for (let i = 0; i < n; i++) {
    if (!alpha[i]) continue
    if (!keep[label[i]]) { alpha[i] = 0; continue }
    if (alpha[i] > 90) {
      count++
      const x = i % width, y = (i / width) | 0
      if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y
    }
  }
  if (count < 20 || maxX < 0) return null
  const pad = Math.max(4, Math.floor(Math.max(maxX - minX, maxY - minY) * 0.03))
  const x0 = Math.max(0, minX - pad), y0 = Math.max(0, minY - pad)
  const x1 = Math.min(width - 1, maxX + pad), y1 = Math.min(height - 1, maxY + pad)
  const w = x1 - x0 + 1, h = y1 - y0 + 1
  const out = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = alpha[(y0 + y) * width + x0 + x]
    if (a) { const o = (y * w + x) * 4; out[o] = INK[0]; out[o + 1] = INK[1]; out[o + 2] = INK[2]; out[o + 3] = a }
  }
  return { rgba: out, width: w, height: h, inkPixels: count }
}
