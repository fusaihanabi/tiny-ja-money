export function parseAsciiDecimal(value: string): [coefficient: bigint, scale: number] | undefined {
  if (!/^[+-]?[0-9]+(?:\.[0-9]+)?$/u.test(value)) return undefined
  const [integer, fraction = ""] = value.split(".")
  return [BigInt(integer + fraction), fraction.length]
}
