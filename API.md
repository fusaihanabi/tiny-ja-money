# API reference

All functions and types are named exports from `tiny-ja-money`. Amounts are expressed in whole yen.

## Amount types

```ts
type YenAmount = bigint | number
type YenInput = YenAmount | string
```

A `number` must be a finite safe integer within `±9,007,199,254,740,991`. It is converted exactly to `bigint` before arithmetic. A fractional or non-finite `number` raises `TypeError`. An integer `number` beyond that range raises `RangeError`. Pass a `bigint` or use `parseYen` with a string for larger amounts. Parsing, arithmetic, and decimal formatting support the magnitude range of the runtime's `BigInt` implementation.

`toSafeYenNumber(value: YenAmount): number` converts an amount to a safe integer. It raises `RangeError` if the output would be outside the safe range. Native BigInt values can be serialized as decimal strings with `.toString()`.

## Parsing

```ts
interface ParseYenOptions {
  trim?: boolean
}

type ParseYenFailureReason = "empty" | "invalid_type" | "invalid_number" | "unsafe_integer" | "invalid_format"
type ParseYenResult = { ok: true; value: bigint } | { ok: false; reason: ParseYenFailureReason }

function parseYen(value: YenInput, options?: ParseYenOptions): bigint
function tryParseYen(value: unknown, options?: ParseYenOptions): ParseYenResult
```

The grammar below applies after converting supported fullwidth characters and U+2212 (`−`) to their ordinary equivalents. `trim` defaults to `false`. Set it to `true` to apply `String.prototype.trim()` before parsing.

| Component | Accepted forms |
| --- | --- |
| Sign | Optional `+`, `-`, `−`, `＋`, `－`, or `マイナス` before the whole amount. One enclosing pair of `()` or `（）` denotes a negative amount and replaces the sign. Zero always parses to `0n`. |
| Currency | Optional `¥` or `￥` prefix, or `円` suffix. Each amount may carry one currency marker. |
| Positional digits | `0`–`9` and their fullwidth equivalents can mix in a digit run. A separate kanji digit run uses `〇零一二三四五六七八九`, with either zero glyph accepted. Unseparated Arabic and kanji digits form separate grammars, so `1二` is invalid. Ungrouped whole numerals permit leading zeros. |
| Commas | An Arabic integer can use comma groups of exactly three digits after the first one-to-three-digit group. The first group starts with a nonzero digit. Fullwidth `，` is accepted. Commas are valid only in a positional Arabic amount. |
| Large units | `兆`, `億`, `万` appear at most once each in descending order. Each unit has an explicit coefficient from 1 to 9,999. The optional trailing group is also from 1 to 9,999. Standalone `万` and `1億10000万` fail. |
| Small units | Inside a group, `千`, `百`, `十` appear at most once each in descending order. Each coefficient is one nonzero digit, or omitted for one. The optional positional tail must fit below the last unit. Positional segments inside groups with units start with a nonzero digit. `3千430`, `一万2千三百45`, and `三万五千` are valid. |

Interior whitespace, fractions of a yen, scientific notation, daiji (`壱`, `萬`), and units `京` and above are outside the grammar.

| `tryParseYen` failure | Meaning | `parseYen` error |
| --- | --- | --- |
| `empty` | The string is empty after optional trimming. | `TypeError` |
| `invalid_type` | The input is outside `YenInput`. | `TypeError` |
| `invalid_number` | The input is a fractional or non-finite `number`. | `TypeError` |
| `unsafe_integer` | The input is an integer `number` outside the safe range. | `RangeError` |
| `invalid_format` | The string violates the grammar. | `TypeError` |

## Formatting

```ts
interface YenDisplayOptions {
  currency?: "円" | "¥" | "￥" | "none"
  negative?: "minus" | "parentheses"
  zero?: "0" | "〇" | "零"
}
interface FormatYenOptions extends YenDisplayOptions {
  grouping?: boolean
}
interface FormatJapaneseAmountOptions extends YenDisplayOptions {
  digits?: "arabic" | "kanji"
}

function formatYen(value: YenAmount, options?: FormatYenOptions): string
function formatJapaneseAmount(value: YenAmount, options?: FormatJapaneseAmountOptions): string
```

`formatYen` uses halfwidth digits, groups thousands with `,` by default, and appends `円`. `grouping: false` removes commas. Use `currency` to choose the suffix, either prefix symbol, or no marker. The default negative form starts with `-`. `negative: "parentheses"` wraps the complete label. `zero` defaults to `"0"` for Arabic output and `"〇"` for kanji output.

`formatJapaneseAmount` produces exact groups in descending order through `兆` and omits zero groups. It defaults to Arabic digits, for example `1億2500万円`. Kanji uses `千`, `百`, `十` within each group, for example `一億二千五百万円`. Magnitudes of `10^16` yen or more raise `RangeError`. Use `formatYen` for exact decimal formatting at those magnitudes. Both functions round-trip through strict `parseYen` over their documented ranges.

`Intl.NumberFormat` is suitable for locale-aware presentation. This API fixes the exact grouping positions, signs, and currency glyphs as part of the parseable format. ECMAScript leaves some of those presentation choices to the `Intl` implementation, so the formatters use fixed string rules. [ECMA-402 NumberFormat](https://tc39.es/ecma402/#sec-intl-numberformat-internal-slots)

## Arithmetic, tax, and discounts

```ts
type Rate = string | { numerator: YenAmount; denominator: YenAmount }
type RoundingMode = "floor" | "ceil" | "trunc" | "half-up" | "half-even"
interface RoundingOptions {
  rounding: RoundingMode
}
```

A rate string uses an optional ASCII sign, one or more ASCII digits, and an optional decimal point followed by one or more digits. `"0.10"` and `{ numerator: 1, denominator: 10n }` are exact equivalents. Fraction denominators must be strictly positive. Rates, products, division, and rounding comparisons use BigInt arithmetic. Wrong types, malformed rate strings, and absent or invalid rounding modes raise `TypeError`. Out-of-range rates and nonpositive denominators raise `RangeError`.

| Function | Formula and behavior |
| --- | --- |
| `addYen(left, right)` | `left + right`. |
| `subtractYen(left, right)` | `left - right`. Use for a fixed yen discount. |
| `multiplyYen(value, rate, options)` | `round(value × rate)`. Signed rates are allowed. |
| `calculateTax(net, rate, options)` | `round(net × rate)`. |
| `calculateTaxInclusive(net, rate, options)` | `net + round(net × rate)`. |
| `calculateIncludedTax(gross, rate, options)` | `round(gross × rate / (1 + rate))`. |
| `calculateTaxExclusive(gross, rate, options)` | `gross - calculateIncludedTax(gross, rate, options)`. |
| `applyDiscount(value, rate, options)` | `value - round(value × rate)`. The rate must be between `0` and `1` inclusive. |

All listed functions return `bigint`. Amount arguments are `YenAmount`. Tax rates must be nonnegative. A tax conversion rounds the tax component once so tax plus net always equals gross. For example, with `"0.1"` and `floor`, the tax included in `1101n` is `100n` and the derived net is `1001n`. Applying the same policy to that net yields a gross of `1101n`. Other inputs and modes can lose information in the first rounding step, so reversing a conversion can give a different value. Applications choose rates and rounding for each transaction and decide when to aggregate amounts.

| Mode | Rule | `2.5` | `-2.5` | `-1.5` |
| --- | --- | ---: | ---: | ---: |
| `floor` | Toward negative infinity | `2` | `-3` | `-2` |
| `ceil` | Toward positive infinity | `3` | `-2` | `-1` |
| `trunc` | Toward zero | `2` | `-2` | `-1` |
| `half-up` | Nearest integer, ties away from zero | `3` | `-3` | `-2` |
| `half-even` | Nearest integer, ties to the even one | `2` | `-2` | `-2` |

### Tax breakdown

```ts
interface TaxBreakdownOptions extends RoundingOptions {
  basis: "net" | "gross"
}
interface TaxBreakdown {
  net: bigint
  tax: bigint
  gross: bigint
}
function calculateTaxBreakdown(value: YenAmount, rate: Rate, options: TaxBreakdownOptions): TaxBreakdown
```

`calculateTaxBreakdown` requires both `basis` and `rounding`. A missing or invalid `basis` raises `TypeError`. For `"net"`, the function keeps the input as `net` and adds the rounded tax to get `gross`. For `"gross"`, it keeps the input as `gross` and subtracts the rounded included tax to get `net`. It rounds tax once using the formulas above, so `net + tax === gross`, including for negative amounts.

```ts
calculateTaxBreakdown(10, "0.1", { basis: "gross", rounding: "floor" })
// { net: 10n, tax: 0n, gross: 10n }
calculateTaxBreakdown(10, "0.1", { basis: "net", rounding: "floor" })
// { net: 10n, tax: 1n, gross: 11n }
```

When the gross is the input, use the returned `gross` alongside `net` and `tax` so the breakdown adds up to the original total.

### Discount breakdown

```ts
interface DiscountBreakdown {
  original: bigint
  discount: bigint
  discounted: bigint
}
function calculateDiscountBreakdown(value: YenAmount, rate: Rate, options: RoundingOptions): DiscountBreakdown
```

`calculateDiscountBreakdown` accepts rates from `0` to `1` inclusive and requires a rounding mode. It rounds the discount amount once and subtracts it from the original. The result satisfies `original - discount === discounted` for positive and negative amounts. `applyDiscount` returns the same `discounted` amount.

```ts
calculateDiscountBreakdown(999, "0.1", { rounding: "floor" })
// { original: 999n, discount: 99n, discounted: 900n }
calculateDiscountBreakdown(-999, "0.1", { rounding: "floor" })
// { original: -999n, discount: -100n, discounted: -899n }
```

## Splitting and allocation

```ts
interface SplitAmountOptions {
  maxCount?: number
}
function splitAmount(value: YenAmount, count: number, options?: SplitAmountOptions): bigint[]
type AllocationWeight = YenAmount | string
function allocateAmount(value: YenAmount, ratios: readonly AllocationWeight[]): bigint[]
```

- `splitAmount` requires `count` to be an integer from 1 to 4,294,967,295 and returns that many entries. Set `maxCount` to an integer in the same range to cap the number of entries. An invalid count, an invalid limit, or a count above the limit raises `RangeError` before allocating the array. Omitting `maxCount` uses the full array-length range. Each share differs from the others by at most one yen. Extra yen go to the earliest entries.
- `allocateAmount` requires a nonempty array of nonnegative weights with a positive total. An array can mix safe integer `number` values, `bigint` values, and strings that follow the ASCII decimal syntax for rates above. The function scales the weights to a common decimal precision using BigInt. It assigns the whole-yen portion of each exact quota, distributes leftover yen to the largest fractional remainders, and resolves ties in input order. A zero weight always gets `0n`. Invalid array or weight types, fractional `number` weights, and malformed strings raise `TypeError`. Negative weights, unsafe integer weights, and a zero total raise `RangeError`.
- Both algorithms distribute the magnitude, then restore the original sign. The result sums exactly to the original amount and preserves the input order of recipients.

```ts
splitAmount(-1000, 3) // [-334n, -333n, -333n]
splitAmount(1000, 3, { maxCount: 3 }) // [334n, 333n, 333n]
splitAmount(1000, 4, { maxCount: 3 }) // throws RangeError
allocateAmount(2, [2, 3, 4]) // [0n, 1n, 1n]
allocateAmount(-2, [2, 3, 4]) // [0n, -1n, -1n]
allocateAmount(1000, ["12.5", "37.5", "50"]) // [125n, 375n, 500n]
allocateAmount(1000, [1, "0.5", "2.50"]) // [250n, 125n, 625n]
```
