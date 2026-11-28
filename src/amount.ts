/** A whole-yen amount. A number must be a safe integer. */
export type YenAmount = bigint | number

export function toBigInt(value: YenAmount): bigint {
  if (typeof value === "bigint") return value
  if (typeof value !== "number" || !Number.isInteger(value)) {
    throw new TypeError("Expected a whole-yen bigint or integer number")
  }
  if (!Number.isSafeInteger(value)) throw new RangeError("Use bigint for amounts outside the safe integer range")
  return BigInt(value)
}

export function toSafeYenNumber(value: YenAmount): number {
  const amount = toBigInt(value)
  const result = Number(amount)
  if (!Number.isSafeInteger(result)) throw new RangeError("Amount is outside the safe integer range")
  return result
}

export function abs(value: bigint): bigint {
  return value < 0n ? -value : value
}
