import { abs, toBigInt } from "./amount.js"
import type { YenAmount } from "./amount.js"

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

export function allocateAmount(value: YenAmount, ratios: readonly YenAmount[]): bigint[] {
  const amount = toBigInt(value)
  if (!Array.isArray(ratios)) throw new TypeError("Expected an array of integer weights")
  const weights: bigint[] = []
  let totalWeight = 0n
  for (const ratio of ratios) {
    const weight = toBigInt(ratio)
    if (weight < 0n) throw new RangeError("Allocation weights must be nonnegative")
    totalWeight += weight
    weights.push(weight)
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
