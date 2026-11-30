import {
  allocateAmount, calculateDiscountBreakdown, calculateTaxBreakdown, calculateTaxInclusive,
  formatJapaneseAmount, formatYen, parseYen, splitAmount, toSafeYenNumber, tryParseYen,
  type AllocationWeight, type DiscountBreakdown, type ParseYenResult, type Rate, type RoundingOptions, type SplitAmountOptions,
  type TaxBreakdown, type TaxBreakdownOptions,
} from "tiny-ja-money"

const parsed: ParseYenResult = tryParseYen("１億2500万円")
if (!parsed.ok || parsed.value !== 125000000n) throw new Error("Unexpected parse result")
const amount: bigint = parseYen("-￥１２，８００")
const rate: Rate = { numerator: 1, denominator: 10n }
const options: RoundingOptions = { rounding: "floor" }
const gross: bigint = calculateTaxInclusive(amount, rate, options)
if (formatYen(gross) !== "-14,080円") throw new Error("Unexpected tax calculation")
const breakdownOptions: TaxBreakdownOptions = { ...options, basis: "gross" }
const breakdown: TaxBreakdown = calculateTaxBreakdown(gross, rate, breakdownOptions)
if (breakdown.gross !== gross || breakdown.net !== amount || breakdown.tax !== -1280n) {
  throw new Error("Unexpected tax breakdown")
}
const discount: DiscountBreakdown = calculateDiscountBreakdown(999, rate, options)
if (discount.original !== 999n || discount.discount !== 99n || discount.discounted !== 900n) {
  throw new Error("Unexpected discount breakdown")
}
if (formatJapaneseAmount(125000000, { digits: "kanji" }) !== "一億二千五百万円") throw new Error("Unexpected kanji format")
const splitOptions: SplitAmountOptions = { maxCount: 3 }
const equal: bigint[] = splitAmount(1000, 3, splitOptions)
const weighted: bigint[] = allocateAmount(1000, [1, 2n, 3])
if (equal.join() !== "334,333,333" || weighted.join() !== "167,333,500") throw new Error("Unexpected allocation")
const decimalWeights: readonly AllocationWeight[] = [1, "0.5", "2.50"]
const decimalShares = allocateAmount(1000, decimalWeights)
if (decimalShares.join() !== "250,125,625") throw new Error("Unexpected decimal allocation")
const converted: number = toSafeYenNumber(9007199254740991n)
if (converted !== Number.MAX_SAFE_INTEGER) throw new Error("Unexpected safe-number conversion")
