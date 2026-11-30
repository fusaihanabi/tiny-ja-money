import { abs, toBigInt } from "./amount.js"
import type { YenAmount } from "./amount.js"
import { parseAsciiDecimal } from "./decimal.js"

const MAX_ARRAY_LENGTH = 0xffff_ffff

export interface SplitAmountOptions {
  /** Limit the number of entries before allocating the result array. */
  maxCount?: number
}

export function splitAmount(value: YenAmount, count: number, options: SplitAmountOptions = {}): bigint[] {
  if (!Number.isInteger(count) || count < 1 || count > MAX_ARRAY_LENGTH) {
    throw new RangeError("Split count must be a positive array length")
  }
  const { maxCount } = options
  if (maxCount !== undefined) {
    if (!Number.isInteger(maxCount) || maxCount < 1 || maxCount > MAX_ARRAY_LENGTH) {
      throw new RangeError("Split maxCount must be a positive array length")
    }
    if (count > maxCount) throw new RangeError("Split count exceeds maxCount")
  }
  const amount = toBigInt(value)
  const divisor = BigInt(count)
  const share = amount / divisor
  const remainder = amount % divisor
  const extraShares = Number(abs(remainder))
  const step = remainder < 0n ? -1n : 1n
  return Array.from({ length: count }, (_, index) => index < extraShares ? share + step : share)
}

/** A nonnegative safe integer, bigint, or ASCII decimal string. */
export type AllocationWeight = YenAmount | string

export function allocateAmount(value: YenAmount, ratios: readonly AllocationWeight[]): bigint[] {
  const amount = toBigInt(value)
  if (!Array.isArray(ratios)) throw new TypeError("Expected an array of allocation weights")
  const weights: bigint[] = []
  const scales: number[] = []
  let maxScale = 0
  for (const ratio of ratios) {
    const parts = typeof ratio === "string" ? parseAsciiDecimal(ratio) : [toBigInt(ratio), 0] as const
    if (parts === undefined) throw new TypeError("Expected an ASCII decimal weight")
    const [weight, scale] = parts
    if (weight < 0n) throw new RangeError("Allocation weights must be nonnegative")
    weights.push(weight)
    scales.push(scale)
    maxScale = Math.max(maxScale, scale)
  }

  // Put all weights on the same decimal scale before allocating whole yen.
  let totalWeight = 0n
  for (const [index, weight] of weights.entries()) {
    const scaleDifference = maxScale - scales[index]
    const scaledWeight = scaleDifference > 0 && weight !== 0n ? weight * 10n ** BigInt(scaleDifference) : weight
    weights[index] = scaledWeight
    totalWeight += scaledWeight
  }
  if (totalWeight === 0n) throw new RangeError("Allocation requires a positive total weight")

  const magnitude = abs(amount)
  let remaining = magnitude
  const remainders: { index: number; value: bigint }[] = []
  const shares = weights.map((weight, index) => {
    const weighted = magnitude * weight
    const share = weighted / totalWeight
    const remainder = weighted % totalWeight
    remaining -= share
    if (remainder !== 0n) remainders.push({ index, value: remainder })
    return share
  })
  if (remaining > 0n) {
    remainders.sort((left, right) => {
      if (left.value === right.value) return left.index - right.index
      return left.value > right.value ? -1 : 1
    })
    // Each remainder is less than one yen; their sum is the unassigned yen.
    for (let index = 0; index < Number(remaining); index++) shares[remainders[index].index]++
  }
  return amount < 0n ? shares.map((share) => -share) : shares
}
