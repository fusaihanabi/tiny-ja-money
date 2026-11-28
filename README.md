# tiny-ja-money

[日本語](README.ja.md) · [Live demo](#live-demo) · [API reference](API.md) · [Related libraries](#related-libraries) · [Changelog](CHANGELOG.md)

Tiny TypeScript utilities for parsing, formatting, and calculating whole Japanese yen. Part of the Fusai Hanabi OSS series alongside [tiny-ja-date](https://github.com/fusaihanabi/tiny-ja-date).

## Install

Install from npm once the package is published.

```sh
npm install tiny-ja-money
```

The package supplies named ESM exports and TypeScript declarations for BigInt-capable browser and Node.js runtimes. It targets ES2020 and has zero runtime dependencies.

To try the package before release, run `npm ci`, `npm run build`, and `npm pack` in this checkout. Install the resulting `tiny-ja-money-0.1.0.tgz` in the consuming project.

### Browser ESM via CDN

Once the package is on npm, import the ESM entry point from a `<script type="module">`. Use the exact version you want to load.

```html
<script type="module">
  import { parseYen, formatYen } from "https://unpkg.com/tiny-ja-money@0.1.0/dist/index.js"

  console.log(formatYen(parseYen("三万五千円"))) // "35,000円"
</script>
```

The equivalent jsDelivr URL is `https://cdn.jsdelivr.net/npm/tiny-ja-money@0.1.0/dist/index.js`.

## Usage

```ts
import {
  allocateAmount,
  calculateTax,
  calculateTaxInclusive,
  formatJapaneseAmount,
  formatYen,
  parseYen,
  splitAmount,
  tryParseYen,
} from "tiny-ja-money"

parseYen("１億2500万円") // 125000000n
tryParseYen("12,80円") // { ok: false, reason: "invalid_format" }
formatYen(12800) // "12,800円"
formatJapaneseAmount(125000000) // "1億2500万円"
formatJapaneseAmount(125000000n, { digits: "kanji" }) // "一億二千五百万円"
calculateTax(1005, "0.1", { rounding: "floor" }) // 100n
calculateTaxInclusive(1005, "0.1", { rounding: "floor" }) // 1105n
splitAmount(1000, 3) // [334n, 333n, 333n]
allocateAmount(1000, [1, 2, 3]) // [167n, 333n, 500n]
```

## Precision and validation

- Amounts are whole yen. Money functions accept `bigint` and safe integer `number` inputs, and calculations return `bigint`. Parse large values from text or supply a `bigint` directly. Use `toSafeYenNumber` for checked conversion to `number` and `.toString()` to store an amount as a JSON string.
- Parsing is strict by default. It accepts `¥` or `￥` before the numeral or `円` after it, fullwidth digits, kanji numerals, and strictly ordered units through `兆`. Set `{ trim: true }` to allow whitespace around the input. See the [grammar and error table](API.md#parsing).
- `formatYen` always emits exact digits. `formatJapaneseAmount` supports magnitudes below `10^16` yen. Formatting uses fixed separators and symbols so the result is independent of runtime locale data.
- Rates are exact decimal strings such as `"0.1"` or fractions such as `{ numerator: 1n, denominator: 10n }`. Callers explicitly supply the rate and rounding policy. Tax functions perform arithmetic for the given amount and policy. The [tax formulas](API.md#arithmetic-tax-and-discounts) describe which component is rounded.
- Equal splits and weighted allocations preserve the original amount, including negative amounts. Weighted allocation uses largest remainders with ties resolved in input order.

## Live demo

The [demo source](docs/index.html) includes interactive parsing, Japanese notation, tax calculations, and equal splitting. It imports local ESM modules built from the library source. The GitHub Pages source is `/docs`, with `https://fusaihanabi.github.io/tiny-ja-money/` as the URL once Pages is enabled.

To serve the demo from your checkout:

```sh
npm ci
npm run build:demo
python -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Open [the local demo](http://127.0.0.1:8000). Rebuild `docs/lib` after changing `src`.

## Related libraries

Use `tiny-ja-date` for invoice dates and business days, and pair `tiny-ja-money` with the form tools when an invoice or checkout also collects contact details.

| Library | Use it for | Links |
| --- | --- | --- |
| `tiny-ja-date` | Japanese date labels, relative dates, and business-day calculations | [GitHub](https://github.com/fusaihanabi/tiny-ja-date) · [Live demo](https://fusaihanabi.github.io/tiny-ja-date/) |
| `normalize-ja-input` | Normalizing fullwidth and halfwidth characters, spaces, and hyphens in form fields | [GitHub](https://github.com/fusaihanabi/normalize-ja-input) · [Live demo](https://fusaihanabi.github.io/normalize-ja-input/) |
| `ja-form-validators` | Validating postal codes, phone numbers, and furigana | [GitHub](https://github.com/fusaihanabi/ja-form-validators) · [Live demo](https://fusaihanabi.github.io/ja-form-validators/) |

### Related projects in development

- `ja-char-check` checks character-set and encoding compatibility and counts bytes for CSV exports and integrations.
- `ja-ime-utils` distinguishes IME composition confirmation from form submission and lets you process committed input.
- `ja-input-mask` formats postal codes, phone numbers, dates, and other input while handling Japanese IME.
- `ja-zengin-utils` handles Zengin kana and creates or parses 120-byte fixed-width bulk transfer records.

[Fusai Hanabi OSS](https://dl.fusai-hanabi.com/)

## Development

```sh
npm ci
npm run typecheck
npm test
npm run build
npm run check:package
```

Released under the [MIT license](LICENSE).
