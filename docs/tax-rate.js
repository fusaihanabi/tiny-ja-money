import { abs } from "./lib/amount.js"
import { parseAsciiDecimal } from "./lib/decimal.js"

export function parseTaxRateInput(value) {
  const text = value.trim().replace(/[０-９．＋－％]/gu, (character) => String.fromCharCode(character.charCodeAt(0) - 0xfee0))
  if (!text.endsWith("%")) return text

  const parts = parseAsciiDecimal(text.slice(0, -1))
  if (parts === undefined) throw new TypeError("Expected a decimal percentage")
  const [coefficient, scale] = parts
  const decimalPlaces = scale + 2
  const digits = abs(coefficient).toString().padStart(decimalPlaces + 1, "0")
  const sign = coefficient < 0n ? "-" : ""
  return `${sign}${digits.slice(0, -decimalPlaces)}.${digits.slice(-decimalPlaces)}`
}
