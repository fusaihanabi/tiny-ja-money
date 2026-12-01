# tiny-ja-money

[English](README.md) · [ライブデモ](https://fusaihanabi.github.io/tiny-ja-money/) · [API リファレンス](API.md) · [関連ライブラリ](#関連ライブラリ) · [変更履歴](CHANGELOG.md)

日本円の解析・整形・計算を行う小さな TypeScript ライブラリです。Fusai Hanabi OSS シリーズの [tiny-ja-date](https://github.com/fusaihanabi/tiny-ja-date) の姉妹ライブラリです。

## インストール

npm 公開後は次のコマンドでインストールできます。

```sh
npm install tiny-ja-money
```

名前付き ESM エクスポートと TypeScript 型定義を提供します。BigInt をサポートする ES2020 対応ブラウザと Node.js で利用でき、ランタイム依存はありません。

ソースから使う場合は、このディレクトリで `npm ci`、`npm run build`、`npm pack` を実行し、生成された `tiny-ja-money-0.4.1.tgz` を利用側のプロジェクトにインストールします。

### CDN からブラウザで使う

`0.4.1` の npm 公開後は、`<script type="module">` から ESM を直接読み込めます。URL には利用する公開版のバージョンを指定します。

```html
<script type="module">
  import { parseYen, formatYen } from "https://unpkg.com/tiny-ja-money@0.4.1/dist/index.js"

  console.log(formatYen(parseYen("三万五千円"))) // "35,000円"
</script>
```

jsDelivr から読み込む場合は `https://cdn.jsdelivr.net/npm/tiny-ja-money@0.4.1/dist/index.js` を指定します。

## 使用例

```ts
import {
  allocateAmount,
  calculateDiscountBreakdown,
  calculateTaxBreakdown,
  calculateTaxExclusive,
  calculateTaxInclusive,
  formatJapaneseAmount,
  formatYen,
  parseYen,
  splitAmount,
  tryParseYen,
} from "tiny-ja-money"

parseYen("￥１２，８００") // 12800n
parseYen("三万五千円") // 35000n
tryParseYen("12,80円") // { ok: false, reason: "invalid_format" }
formatYen(12800) // "12,800円"
formatJapaneseAmount(125000000) // "1億2500万円"
formatJapaneseAmount(125000000n, { digits: "kanji" }) // "一億二千五百万円"
calculateTaxInclusive(1005, "0.1", { rounding: "floor" }) // 1105n
calculateTaxExclusive(1101, "0.1", { rounding: "floor" }) // 1001n
calculateTaxBreakdown(10, "0.1", { basis: "gross", rounding: "floor" })
// { net: 10n, tax: 0n, gross: 10n }
calculateDiscountBreakdown(999, "0.1", { rounding: "floor" })
// { original: 999n, discount: 99n, discounted: 900n }
splitAmount(1000, 3, { maxCount: 1000 }) // [334n, 333n, 333n]
allocateAmount(1000, [1, 2, 3]) // [167n, 333n, 500n]

allocateAmount(1000, ["12.5", "37.5", "50"]) // [125n, 375n, 500n]
allocateAmount(1000, [1, "0.5", "2.50"]) // [250n, 125n, 625n]
```

### 割引後の税込額を求める

税抜金額に割引を適用し、割引後の金額を `basis: "net"` で `calculateTaxBreakdown` に渡します。

```ts
import { calculateDiscountBreakdown, calculateTaxBreakdown } from "tiny-ja-money"

const discount = calculateDiscountBreakdown(999, "0.1", { rounding: "floor" })
const total = calculateTaxBreakdown(discount.discounted, "0.1", {
  basis: "net",
  rounding: "floor",
})

discount.discount // 99n
total.net         // 900n
total.tax         // 90n
total.gross       // 990n
```

## 精度と入力規則

- 金額の単位は整数の円です。`bigint` と安全な整数の `number` を受け付け、計算結果は常に `bigint` を返します。安全な整数範囲を超える金額には、文字列を `parseYen` で解析するか `bigint` を直接渡します。`number` に戻す場合は `toSafeYenNumber`、JSON に保存する場合は `.toString()` を使えます。
- 既定で厳密に解析します。全角数字、円記号、漢数字、単位による表記、負数を扱います。`{ trim: true }` で文字列の前後の空白を許容できます。文法と失敗理由は [解析 API](API.md#parsing) に記載しています。
- `formatYen` はすべての桁を保持します。`formatJapaneseAmount` は絶対値が `10^16` 円未満の金額を万・億・兆で表します。区切りと記号を固定し、実行環境のロケールによる表記の変化を避けています。
- 税率・割引率は `"0.1"` のような十進文字列か `{ numerator: 1n, denominator: 10n }` のような整数の分数で指定します。丸め方式の指定は必須です。税額は、渡された率・金額・丸め方式に従って計算します。[端数処理と算式](API.md#arithmetic-tax-and-discounts)
- 均等分割では先頭から余りを配り、比率按分では余りの大きい順に配ります。同順位は入力順です。負の金額でも配分後の合計は元の金額に一致します。比率按分の小数の重みは文字列で渡します。分割数をユーザーから受け取る場合は、`splitAmount` の `maxCount` で上限を指定できます。

## ライブデモ

[ライブデモ](https://fusaihanabi.github.io/tiny-ja-money/)では、解析、単位表記、税額・割引計算、均等分割、比率按分を試せます。「比率按分」を選び、`12.5,37.5,50` のように重みを入力してください。GitHub Pages の公開元は `/docs` です。ライブラリと同じソースから生成した ESM を読み込みます。

税率欄と割引率欄では、`10%`、`１０％`、`0.1` のいずれでも同じ率を試せます。コードで `calculateTaxBreakdown` や `calculateDiscountBreakdown` を呼ぶ場合は、十進文字列の `"0.1"` を渡します。

税額計算欄で入力金額の区分を「税抜」にすると、割引計算欄に割引後の税額と税込額が表示されます。税率と税額の丸めは、税額計算欄の設定を使います。

手元でデモを起動する場合は、次のコマンドを実行します。

```sh
npm ci
npm run build:demo
python -m http.server 8000 --bind 127.0.0.1 --directory docs
```

[ローカルデモ](http://127.0.0.1:8000)を開いてください。`src` を変更したら `docs/lib` を再生成します。

## 関連ライブラリ

請求書の発行日や支払期限には `tiny-ja-date` を使えます。注文フォームで住所や連絡先も受け付ける場合は、入力の正規化・検証ライブラリと組み合わせられます。

| ライブラリ | 用途 | リンク |
| --- | --- | --- |
| `tiny-ja-date` | 日本語の日付表示、相対日付、営業日計算 | [GitHub](https://github.com/fusaihanabi/tiny-ja-date) · [ライブデモ](https://fusaihanabi.github.io/tiny-ja-date/) |
| `normalize-ja-input` | フォーム入力の全角・半角、スペース、ハイフンなどの表記ゆれを正規化 | [GitHub](https://github.com/fusaihanabi/normalize-ja-input) · [ライブデモ](https://fusaihanabi.github.io/normalize-ja-input/) |
| `ja-form-validators` | 郵便番号・電話番号・フリガナなどの入力を検証 | [GitHub](https://github.com/fusaihanabi/ja-form-validators) · [ライブデモ](https://fusaihanabi.github.io/ja-form-validators/) |
| `ja-char-check` | CSV や外部システムとの連携時に文字コードの互換性とバイト数を検査 | [GitHub](https://github.com/fusaihanabi/ja-char-check) · [ライブデモ](https://fusaihanabi.github.io/ja-char-check/) |
| `ja-ime-utils` | IME の変換確定とフォーム送信を区別し、確定後の入力を処理 | [GitHub](https://github.com/fusaihanabi/ja-ime-utils) · [ライブデモ](https://fusaihanabi.github.io/ja-ime-utils/) |
| `ja-input-mask` | 日本語 IME を考慮して郵便番号・電話番号・日付などを入力欄で整形 | [GitHub](https://github.com/fusaihanabi/ja-input-mask) · [ライブデモ](https://fusaihanabi.github.io/ja-input-mask/) |
| `ja-zengin-utils` | 全銀カナを扱い、総合振込の120バイト固定長レコードを生成・解析 | [GitHub](https://github.com/fusaihanabi/ja-zengin-utils) · [ライブデモ](https://fusaihanabi.github.io/ja-zengin-utils/) |

[Fusai Hanabi OSS 公式サイト](https://dl.fusai-hanabi.com/)

## 開発

```sh
npm ci
npm run typecheck
npm test
npm run build
npm run check:package
```

[MIT ライセンス](LICENSE)で提供します。
