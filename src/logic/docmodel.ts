import type { SignatureImage } from './model'

export type Align = 'LEFT' | 'CENTER' | 'RIGHT' | 'JUSTIFY'

export type DocBlock =
  | { t: 'title'; text: string }
  | { t: 'heading'; text: string }
  | { t: 'para'; text: string; bold?: boolean; align?: Align; small?: boolean; italic?: boolean }
  | { t: 'bullet'; text: string; bold?: boolean }
  | { t: 'numbered'; n: number; text: string }
  | { t: 'table'; header: string[]; rows: string[][]; weights: number[]; boldLastRow?: boolean; rightAligned?: number[] }
  | { t: 'spacer' }
  | { t: 'signature'; label: string; image?: SignatureImage | null }
  | { t: 'letterhead'; brand: string; brandSub: string; lines: string[] }
  | { t: 'infobox'; title: string; lines: string[] }
  | { t: 'check'; text: string }

export interface DocModel { title: string; blocks: DocBlock[]; footer?: string }

/** Lightning bolt of the letterhead (normalized coordinates), shared with the Android app. */
export const Brand = {
  RATIO: 0.58,
  BOLT: [[0.62, 0], [0.02, 0.6], [0.42, 0.56], [0.12, 1], [0.98, 0.36], [0.55, 0.4], [0.92, 0]] as [number, number][],
  NAVY: '0F2D6B',
  BLUE: '1F4E9C',
  BOX: 'EEF0F3',
  HEADER: 'E6ECF6',
  split(shortName: string): [string, string] {
    const i = shortName.toLowerCase().indexOf(' sp. z o.o.')
    return i > 0 ? [shortName.slice(0, i).trim(), shortName.slice(i).trim()] : [shortName.trim(), '']
  },
}
