import type { YenAmount } from "./amount.js"
import { JAPANESE_AMOUNT_LIMIT, KANJI_DIGITS, LARGE_UNITS, SMALL_UNITS } from "./numerals.js"

export type YenInput = YenAmount | string

export interface ParseYenOptions {
  /** Allow surrounding whitespace as defined by String.prototype.trim. */
  trim?: boolean
}

export type ParseYenFailureReason =
  | "empty"
  | "invalid_type"
  | "invalid_number"
  | "unsafe_integer"
  | "invalid_format"

export type ParseYenResult =
  | { ok: true; value: bigint }
  | { ok: false; reason: ParseYenFailureReason }

function normalizeWidth(value: string): string {
  return value.replace(/[０-９＋－￥（），−]/gu, (character) => {
    if (character === "￥") return "¥"
    if (character === "−") return "-"
    return String.fromCharCode(character.charCodeAt(0) - 0xfee0)
  })
}

function positionalDigits(value: string): string | undefined {
  if (/^[0-9]+$/u.test(value)) return value
  if (!/^[〇零一二三四五六七八九]+$/u.test(value)) return undefined
  return value.replace(/./gu, (character) => String(character === "零" ? 0 : KANJI_DIGITS.indexOf(character)))
}

// A large-unit coefficient is a single nonzero four-place group. Inside a
// group, a positional tail must fit below the last explicit small unit.
function parseGroup(value: string): number | undefined {
  let previousUnit = 10_000
  let total = 0
  let start = 0
  for (const match of value.matchAll(/[千百十]/gu)) {
    const marker = match.index
    const unit = SMALL_UNITS.find(([symbol]) => symbol === match[0])![1]
    const token = value.slice(start, marker)
    if (unit >= previousUnit || token.length > 1) return undefined
    const coefficient = token === "" ? "1" : positionalDigits(token)
    if (coefficient === undefined || coefficient === "0") return undefined
    total += Number(coefficient) * unit
    previousUnit = unit
    start = marker + 1
  }
  const tail = value.slice(start)
  if (tail === "") return total || undefined
  if (tail.length > 4) return undefined
  const digits = positionalDigits(tail)
  if (digits === undefined || digits.startsWith("0")) return undefined
  const remainder = Number(digits)
  return remainder < previousUnit ? total + remainder : undefined
}

function parseNumeral(value: string): bigint | undefined {
  if (/^[1-9][0-9]{0,2}(?:,[0-9]{3})+$/u.test(value)) return BigInt(value.replace(/,/gu, ""))
  const plain = positionalDigits(value)
  if (plain !== undefined) return BigInt(plain)

  let previousUnit = JAPANESE_AMOUNT_LIMIT
  let total = 0n
  let start = 0
  for (const match of value.matchAll(/[兆億万]/gu)) {
    const marker = match.index
    const unit = LARGE_UNITS.find(([symbol]) => symbol === match[0])![1]
    const group = parseGroup(value.slice(start, marker))
    if (unit >= previousUnit || group === undefined) return undefined
    total += BigInt(group) * unit
    previousUnit = unit
    start = marker + 1
  }
  if (start > 0 && start === value.length) return total
  const tail = parseGroup(value.slice(start))
  return tail === undefined ? undefined : total + BigInt(tail)
}

export function tryParseYen(value: unknown, options: ParseYenOptions = {}): ParseYenResult {
  if (typeof value === "bigint") return { ok: true, value }
  if (typeof value === "number") {
    if (!Number.isInteger(value)) return { ok: false, reason: "invalid_number" }
    if (!Number.isSafeInteger(value)) return { ok: false, reason: "unsafe_integer" }
    return { ok: true, value: BigInt(value) }
  }
  if (typeof value !== "string") return { ok: false, reason: "invalid_type" }

  let text = normalizeWidth(options.trim ? value.trim() : value)
  if (text === "") return { ok: false, reason: "empty" }
  let negative = false
  if (text.startsWith("(") && text.endsWith(")")) {
    negative = true
    text = text.slice(1, -1)
  } else {
    const sign = /^(マイナス|[-+])/u.exec(text)?.[0]
    if (sign !== undefined) {
      negative = sign !== "+"
      text = text.slice(sign.length)
    }
  }
  if (text.startsWith("¥")) text = text.slice(1)
  else if (text.endsWith("円")) text = text.slice(0, -1)

  const amount = parseNumeral(text)
  if (amount === undefined) return { ok: false, reason: "invalid_format" }
  return { ok: true, value: negative ? -amount : amount }
}

export function parseYen(value: YenInput, options?: ParseYenOptions): bigint {
  const result = tryParseYen(value, options)
  if (result.ok) return result.value
  if (result.reason === "unsafe_integer") throw new RangeError("Use bigint or text for an unsafe integer amount")
  throw new TypeError(`Invalid yen amount (${result.reason})`)
}
