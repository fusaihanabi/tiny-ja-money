export function parseWeights(value, maxCount) {
  const entries = value.split(/[,，]/u, maxCount + 1)
  if (entries.length > maxCount) return undefined

  const weights = []
  for (const entry of entries) {
    const digits = entry.trim().replace(/[０-９]/gu, (digit) => String.fromCharCode(digit.charCodeAt(0) - 0xfee0))
    if (!/^[0-9]+$/u.test(digits)) return undefined
    weights.push(BigInt(digits))
  }
  return weights.some((weight) => weight > 0n) ? weights : undefined
}
