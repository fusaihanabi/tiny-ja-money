export const KANJI_DIGITS = "〇一二三四五六七八九"

export const LARGE_UNITS = [
  ["兆", 1_000_000_000_000n],
  ["億", 100_000_000n],
  ["万", 10_000n],
] as const

export const SMALL_UNITS = [
  ["千", 1000],
  ["百", 100],
  ["十", 10],
] as const

export const JAPANESE_AMOUNT_LIMIT = 10_000_000_000_000_000n
