# Changelog

## 0.4.1 (unreleased)

- Added the tax and tax-inclusive total after a discount to the demo when the input amount is tax-exclusive.
- Added a README example that combines the discount and tax breakdown APIs.

## 0.4.0 (unreleased)

- Added `calculateDiscountBreakdown` and `DiscountBreakdown` for the original amount, rounded discount, and final amount.
- Added a discount calculator to the live demo with percentage input and all five rounding modes.

## 0.3.1 (unreleased)

- Added percentage and fullwidth tax rate input to the live demo.

## 0.3.0 (unreleased)

- Added exact decimal string weights to `allocateAmount` and exported `AllocationWeight`.
- Added decimal weight input to the live demo and updated the README examples.

## 0.2.1 (unreleased)

- Added weighted allocation to the live demo with comma-separated integer weights.
- Added README examples for converting fractional ratios to integer weights.

## 0.2.0 (unreleased)

- Added `calculateTaxBreakdown` to return the net amount, tax, and gross amount together from a net or gross input.
- Updated the demo to show tax results from the new API.

## 0.1.2 (unreleased)

- Added an optional `maxCount` to `splitAmount` to limit the number of entries before allocating the result.
- Added a tax rounding example that shows how to preserve the original gross amount alongside its net and tax components.
- Fixed package verification when npm's dry-run setting is inherited and added CI coverage for both settings.

## 0.1.1 (unreleased)

- Added GitHub and live demo links for `ja-char-check`, `ja-ime-utils`, `ja-input-mask`, and `ja-zengin-utils` to both READMEs and the demo.
- Linked the public tiny-ja-money demo and API reference and updated the version in the CDN examples.

## 0.1.0

- Added strict whole-yen parsing with fullwidth characters, Japanese numerals through 兆, and typed failure reasons.
- Added locale-independent yen, Japanese-unit, and kanji formatting.
- Added exact BigInt arithmetic, decimal and fraction rates, five rounding modes, tax and discount calculations, and sum-preserving allocations.
- Added ESM packaging, TypeScript declarations, bilingual READMEs, an API reference, release checks, and a static GitHub Pages demo.
