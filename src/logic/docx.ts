import { Brand, type Align, type DocBlock, type DocModel } from './docmodel'
import { dataUrlToBytes, zip } from './zip'

/** DOCX (Office Open XML) writer – same output as the Android app. */
const NAVY = Brand.NAVY, BLUE = Brand.BLUE, GRAY = '595959'
const PAGE_W = 11906, PAGE_H = 16838, MARGIN = 1134, CONTENT_W = PAGE_W - 2 * MARGIN
const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"'
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'

export function esc(s: string): string {
  let o = ''
  for (const c of s) {
    if (c === '&') o += '&amp;'
    else if (c === '<') o += '&lt;'
    else if (c === '>') o += '&gt;'
    else if (c === '"') o += '&quot;'
    else if (c === "'") o += '&apos;'
    else if (c.charCodeAt(0) >= 0x20 || c === '\t') o += c
  }
  return o
}
const jc = (a: Align) => ({ LEFT: 'left', CENTER: 'center', RIGHT: 'right', JUSTIFY: 'both' })[a]

function rPr(bold: boolean, italic: boolean, size: number, color?: string | null): string {
  let r = '<w:rPr>'
  if (bold) r += '<w:b/><w:bCs/>'
  if (italic) r += '<w:i/><w:iCs/>'
  if (color) r += `<w:color w:val="${color}"/>`
  return r + `<w:sz w:val="${size}"/><w:szCs w:val="${size}"/></w:rPr>`
}
function runs(text: string, bold: boolean, italic: boolean, size: number, color?: string | null): string {
  let s = '<w:r>' + rPr(bold, italic, size, color)
  text.split('\n').forEach((line, i) => {
    if (i > 0) s += '<w:br/>'
    line.split('\t').forEach((part, j) => {
      if (j > 0) s += '<w:tab/>'
      if (part) s += `<w:t xml:space="preserve">${esc(part)}</w:t>`
    })
  })
  return s + '</w:r>'
}
interface P { bold?: boolean; italic?: boolean; size?: number; color?: string | null; align?: Align; before?: number; after?: number; left?: number; hanging?: number; right?: number }
function para(text: string, o: P = {}): string {
  const { bold = false, italic = false, size = 23, color = null, align = 'LEFT', before = 0, after = 160, left = 0, hanging = 0, right = 0 } = o
  let s = `<w:p><w:pPr><w:spacing w:before="${before}" w:after="${after}"/>`
  if (left > 0 || right > 0) s += '<w:ind' + (left > 0 ? ` w:left="${left}" w:hanging="${hanging}"` : '') + (right > 0 ? ` w:right="${right}"` : '') + '/>'
  s += `<w:jc w:val="${jc(align)}"/></w:pPr>` + runs(text, bold, italic, size, color) + '</w:p>'
  return s
}
function inlineImage(rid: string, id: number, name: string, cx: number, cy: number): string {
  return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="${name}"/>` +
    '<wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>' +
    '<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic>' +
    `<pic:nvPicPr><pic:cNvPr id="${id}" name="${name}.png"/><pic:cNvPicPr/></pic:nvPicPr>` +
    `<pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
    `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>` +
    '</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>'
}
const noBorders = () => { const n = 'w:val="nil"'; return `<w:tblBorders><w:top ${n}/><w:left ${n}/><w:bottom ${n}/><w:right ${n}/><w:insideH ${n}/><w:insideV ${n}/></w:tblBorders>` }

function letterhead(h: Extract<DocBlock, { t: 'letterhead' }>, hasLogo: boolean): string {
  const w1 = 700, w2 = 2700, w3 = CONTENT_W - w1 - w2
  let s = `<w:tbl><w:tblPr><w:tblW w:w="${CONTENT_W}" w:type="dxa"/>${noBorders()}<w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr>`
  s += `<w:tblGrid><w:gridCol w:w="${w1}"/><w:gridCol w:w="${w2}"/><w:gridCol w:w="${w3}"/></w:tblGrid><w:tr>`
  s += `<w:tc><w:tcPr><w:tcW w:w="${w1}" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>`
  if (hasLogo) {
    const cx = 330000, cy = Math.round(cx / Brand.RATIO)
    s += '<w:p><w:pPr><w:spacing w:before="0" w:after="0"/><w:jc w:val="left"/></w:pPr>' + inlineImage('rIdLogo', 1, 'Logo', cx, cy) + '</w:p>'
  } else s += '<w:p/>'
  s += `</w:tc><w:tc><w:tcPr><w:tcW w:w="${w2}" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>`
  s += para(h.brand, { bold: true, size: 40, color: NAVY, after: 0 })
  if (h.brandSub) s += para(h.brandSub, { size: 28, color: NAVY, after: 0, align: 'RIGHT', right: 120 })
  s += `</w:tc><w:tc><w:tcPr><w:tcW w:w="${w3}" w:type="dxa"/><w:tcBorders><w:left w:val="single" w:sz="12" w:space="0" w:color="${NAVY}"/></w:tcBorders><w:tcMar><w:left w:w="280" w:type="dxa"/></w:tcMar><w:vAlign w:val="center"/></w:tcPr>`
  h.lines.forEach((l, i) => { s += para(l, { bold: i === 0, size: i === 0 ? 21 : 18, color: i === 0 ? NAVY : '222222', after: 0 }) })
  s += '</w:tc></w:tr></w:tbl>'
  s += `<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="12" w:space="1" w:color="${BLUE}"/></w:pBdr><w:spacing w:before="60" w:after="240"/></w:pPr></w:p>`
  return s
}
function infoBox(b: Extract<DocBlock, { t: 'infobox' }>): string {
  const w = Math.floor(CONTENT_W * 45 / 100)
  let s = `<w:tbl><w:tblPr><w:tblW w:w="${w}" w:type="dxa"/>${noBorders()}<w:shd w:val="clear" w:color="auto" w:fill="${Brand.BOX}"/><w:tblLayout w:type="fixed"/>`
  s += '<w:tblCellMar><w:top w:w="170" w:type="dxa"/><w:left w:w="240" w:type="dxa"/><w:bottom w:w="170" w:type="dxa"/><w:right w:w="240" w:type="dxa"/></w:tblCellMar>'
  s += `</w:tblPr><w:tblGrid><w:gridCol w:w="${w}"/></w:tblGrid><w:tr><w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="${Brand.BOX}"/></w:tcPr>`
  s += para(b.title, { bold: true, size: 22, after: 100 })
  b.lines.forEach((l, i) => { s += para(l, { bold: i === 0, size: i === 0 ? 26 : 22, after: 20 }) })
  return s + '</w:tc></w:tr></w:tbl><w:p><w:pPr><w:spacing w:before="0" w:after="120"/></w:pPr></w:p>'
}
function table(t: Extract<DocBlock, { t: 'table' }>): string {
  const cols = t.header.length
  const tw = t.weights.slice(0, cols).reduce((a, b) => a + b, 0) || cols
  const widths = Array.from({ length: cols }, (_, i) => Math.floor(((t.weights[i] ?? 1) / tw) * CONTENT_W))
  const br = 'w:val="single" w:sz="4" w:space="0" w:color="C3CAD6"'
  let s = `<w:tbl><w:tblPr><w:tblW w:w="${CONTENT_W}" w:type="dxa"/><w:tblBorders><w:top ${br}/><w:left ${br}/><w:bottom ${br}/><w:right ${br}/><w:insideH ${br}/><w:insideV ${br}/></w:tblBorders>`
  s += '<w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="60" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>'
  widths.forEach((w) => { s += `<w:gridCol w:w="${w}"/>` })
  s += '</w:tblGrid>'
  const row = (cells: string[], header: boolean, bold: boolean) => {
    s += '<w:tr>' + (header ? '<w:trPr><w:tblHeader/></w:trPr>' : '')
    for (let i = 0; i < cols; i++) {
      s += `<w:tc><w:tcPr><w:tcW w:w="${widths[i]}" w:type="dxa"/>`
      if (header) s += `<w:shd w:val="clear" w:color="auto" w:fill="${Brand.HEADER}"/>`
      else if (bold) s += `<w:shd w:val="clear" w:color="auto" w:fill="${Brand.BOX}"/>`
      s += '</w:tcPr>' + para(cells[i] ?? '', { bold: header || bold, size: 20, align: t.rightAligned?.includes(i) ? 'RIGHT' : 'LEFT', after: 0, color: header ? NAVY : null }) + '</w:tc>'
    }
    s += '</w:tr>'
  }
  row(t.header, true, true)
  t.rows.forEach((r, i) => row(r, false, !!t.boldLastRow && i === t.rows.length - 1))
  return s + '</w:tbl><w:p><w:pPr><w:spacing w:before="0" w:after="60"/></w:pPr></w:p>'
}
function signature(b: Extract<DocBlock, { t: 'signature' }>): string {
  let s = ''
  const img = b.image
  if (img) {
    const ratio = img.width / img.height
    let cx = 1800000, cy = Math.round(cx / ratio)
    if (cy > 648000) { cy = 648000; cx = Math.round(cy * ratio) }
    s += '<w:p><w:pPr><w:keepNext/><w:spacing w:before="360" w:after="0"/><w:ind w:right="500"/><w:jc w:val="right"/></w:pPr>' + inlineImage('rIdSign', 2, 'Podpis', cx, cy) + '</w:p>'
  }
  s += para('..................................................', { align: 'RIGHT', before: img ? 0 : 720, after: 0, color: GRAY })
  s += para(b.label, { italic: true, align: 'RIGHT', size: 21, right: 700 })
  return s
}
function block(b: DocBlock, hasLogo: boolean): string {
  switch (b.t) {
    case 'title': return para(b.text, { bold: true, size: 44, color: NAVY, align: 'CENTER', before: 360, after: 300 })
    case 'heading': return para(b.text, { bold: true, size: 24, color: NAVY, before: 240, after: 80 })
    case 'para': return para(b.text, { bold: b.bold, italic: b.italic, size: b.small ? 18 : 23, align: b.align ?? 'LEFT', color: b.small ? GRAY : null, after: b.small ? 80 : 160 })
    case 'bullet': return para('•\t' + b.text, { bold: b.bold, left: 567, hanging: 283, after: 60 })
    case 'numbered': return para(`${b.n}.\t` + b.text, { left: 567, hanging: 340, after: 60 })
    case 'table': return table(b)
    case 'spacer': return '<w:p/>'
    case 'signature': return signature(b)
    case 'letterhead': return letterhead(b, hasLogo)
    case 'infobox': return infoBox(b)
    case 'check': return '<w:p><w:pPr><w:spacing w:before="60" w:after="160"/><w:jc w:val="left"/></w:pPr>' +
      '<w:r>' + rPr(false, false, 30, BLUE) + '<w:sym w:font="Wingdings" w:char="F0FE"/></w:r>' +
      '<w:r>' + rPr(false, false, 23, null) + '<w:t xml:space="preserve">  </w:t></w:r>' + runs(b.text, false, false, 23, null) + '</w:p>'
  }
}
export function documentXml(doc: DocModel, hasLogo = false): string {
  let s = `${XML}<w:document ${NS}><w:body>`
  for (const b of doc.blocks) s += block(b, hasLogo)
  s += '<w:sectPr>' + (doc.footer != null ? '<w:footerReference w:type="default" r:id="rIdFooter"/>' : '')
  s += `<w:pgSz w:w="${PAGE_W}" w:h="${PAGE_H}"/><w:pgMar w:top="850" w:right="${MARGIN}" w:bottom="${MARGIN}" w:left="${MARGIN}" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`
  return s
}
function footerXml(text: string): string {
  const side = 2200, mid = CONTENT_W - 2 * side
  const lineCell = (w: number) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr><w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="12" w:space="1" w:color="${BLUE}"/></w:pBdr><w:spacing w:before="0" w:after="0" w:line="120" w:lineRule="exact"/></w:pPr></w:p></w:tc>`
  return `${XML}<w:ftr ${NS}><w:tbl><w:tblPr><w:tblW w:w="${CONTENT_W}" w:type="dxa"/>${noBorders()}<w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="${side}"/><w:gridCol w:w="${mid}"/><w:gridCol w:w="${side}"/></w:tblGrid><w:tr>` +
    lineCell(side) + `<w:tc><w:tcPr><w:tcW w:w="${mid}" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>` +
    para(text, { italic: true, size: 20, color: BLUE, align: 'CENTER', after: 0 }) + '</w:tc>' + lineCell(side) + '</w:tr></w:tbl><w:p/></w:ftr>'
}
const now = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z')
const core = (title: string) => `${XML}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(title)}</dc:title><dc:creator>PracoLog</dc:creator><dc:language>pl-PL</dc:language><dcterms:created xsi:type="dcterms:W3CDTF">${now()}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now()}</dcterms:modified></cp:coreProperties>`
const contentTypes = (footer: boolean) => `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>` +
  (footer ? '<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>' : '') +
  '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>'
const ROOT_RELS = `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>`
const docRels = (footer: boolean, logo: boolean, sign: boolean) => `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>` +
  (footer ? '<Relationship Id="rIdFooter" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>' : '') +
  (logo ? '<Relationship Id="rIdLogo" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/logo.png"/>' : '') +
  (sign ? '<Relationship Id="rIdSign" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/signature.png"/>' : '') + '</Relationships>'
const SETTINGS = `${XML}<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:defaultTabStop w:val="567"/><w:characterSpacingControl w:val="doNotCompress"/></w:settings>`
const STYLES = `${XML}<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="pl-PL" w:eastAsia="en-US" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style><w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:uiPriority w:val="99"/><w:semiHidden/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style></w:styles>`
const APP = `${XML}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><Application>PracoLog</Application></Properties>`

export function writeDocx(doc: DocModel, logoPng: Uint8Array | null = null): Uint8Array {
  const enc = new TextEncoder()
  const hasFooter = doc.footer != null
  const hasLogo = !!logoPng && doc.blocks.some((b) => b.t === 'letterhead')
  const sig = doc.blocks.find((b): b is Extract<DocBlock, { t: 'signature' }> => b.t === 'signature' && !!b.image)?.image ?? null
  const files: { name: string; data: Uint8Array }[] = [
    { name: '[Content_Types].xml', data: enc.encode(contentTypes(hasFooter)) },
    { name: '_rels/.rels', data: enc.encode(ROOT_RELS) },
    { name: 'word/_rels/document.xml.rels', data: enc.encode(docRels(hasFooter, hasLogo, !!sig)) },
    { name: 'word/styles.xml', data: enc.encode(STYLES) },
    { name: 'word/settings.xml', data: enc.encode(SETTINGS) },
    { name: 'docProps/core.xml', data: enc.encode(core(doc.title)) },
    { name: 'docProps/app.xml', data: enc.encode(APP) },
  ]
  if (hasFooter) files.push({ name: 'word/footer1.xml', data: enc.encode(footerXml(doc.footer!)) })
  if (hasLogo) files.push({ name: 'word/media/logo.png', data: logoPng! })
  if (sig) files.push({ name: 'word/media/signature.png', data: dataUrlToBytes(sig.dataUrl) })
  files.push({ name: 'word/document.xml', data: enc.encode(documentXml(doc, hasLogo)) })
  return zip(files)
}
