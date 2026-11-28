import assert from "node:assert/strict"
import { test } from "node:test"
import { formatJapaneseAmount, formatYen, parseYen, toSafeYenNumber, tryParseYen } from "../dist/index.js"

test("parses plain, grouped, prefixed, and suffixed yen", () => {
  for (const input of [12800, 12800n, "12800", "12,800円", "￥12,800", "¥12,800", "１２，８００円", "１2，８0０円"]) {
    assert.equal(parseYen(input), 12800n, String(input))
  }
  assert.equal(parseYen("00012円"), 12n)
})

test("parses ordinary, positional, and mixed Japanese numerals", () => {
  const examples = [
    ["1万2800円", 12800n], ["3億5000万円", 350000000n], ["三万五千円", 35000n],
    ["1兆2000億円", 1200000000000n], ["一億2千3百４５万六千七百89円", 123456789n],
    ["二〇二零円", 2020n], ["2億3千430万", 234300000n], ["千百十一円", 1111n],
    ["一千一百一十一円", 1111n], ["一万二三円", 10023n],
    ["九千九百九十九兆九千九百九十九億九千九百九十九万九千九百九十九円", 9999999999999999n],
  ]
  for (const [input, expected] of examples) assert.equal(parseYen(input), expected, input)
})

test("parses all documented signs and normalizes negative zero", () => {
  for (const input of ["-12,800円", "－１２８００円", "−¥12,800", "（￥１２，８００）", "マイナス一万二千八百円"]) {
    assert.equal(parseYen(input), -12800n, input)
  }
  assert.equal(parseYen("＋１２８００"), 12800n)
  for (const input of ["〇", "零円", "-0円", "(¥0)", -0, 0n]) assert.equal(parseYen(input), 0n)
})

test("trims only surrounding whitespace when requested", () => {
  for (const input of [" 12円", "12円\n", "１２\n", "　12円　", "12 円", "¥ 12", "1\t2", "12\r\n", "三\n"]) {
    assert.deepEqual(tryParseYen(input), { ok: false, reason: "invalid_format" }, JSON.stringify(input))
  }
  assert.equal(parseYen("\t　12円\n", { trim: true }), 12n)
  assert.deepEqual(tryParseYen(" ", { trim: true }), { ok: false, reason: "empty" })
  assert.throws(() => parseYen("1 2", { trim: true }), TypeError)
})

test("rejects malformed grouping and currency syntax", () => {
  for (const input of ["12,80", "12,8000", "1,00,000", "1,,000", ",100", "100,", "000,123", "0,000", "1万2,000円",
    "二,〇〇〇円", "¥100円", "￥¥100", "100円円", "100¥", "¥-100", "(-100)", "-(100)", "(-)",
    "1.2円", "1e3円", "1.0円", "1０.０円", "1_000円", "①円", "$100", "1円余り", "¥", "円", "--1円"]) {
    assert.deepEqual(tryParseYen(input), { ok: false, reason: "invalid_format" }, input)
  }
})

test("rejects malformed, unsupported, and ambiguous Japanese units", () => {
  for (const input of ["万", "万円", "0万", "零千", "1万0", "1万億", "1万1万", "1万1億", "1兆1億2兆",
    "10000万", "1億10000万", "1万10000", "10千", "十一百", "二千千", "二十百", "3百400", "一千二三百",
    "1万02", "1二円", "壱萬円", "一京円", "三円五十銭"]) {
    assert.throws(() => parseYen(input), TypeError, input)
  }
})

test("keeps unsafe number rejection separate from exact larger inputs", () => {
  const max = Number.MAX_SAFE_INTEGER
  for (const amount of [max, -max]) {
    assert.equal(parseYen(amount), BigInt(amount))
    assert.equal(toSafeYenNumber(BigInt(amount)), amount)
  }
  for (const amount of [max + 1, -max - 1]) {
    assert.deepEqual(tryParseYen(amount), { ok: false, reason: "unsafe_integer" })
    assert.throws(() => parseYen(amount), RangeError)
    assert.throws(() => formatYen(amount), RangeError)
    assert.throws(() => toSafeYenNumber(BigInt(amount)), RangeError)
  }
  for (const amount of [NaN, Infinity, -Infinity, 0.25]) {
    assert.deepEqual(tryParseYen(amount), { ok: false, reason: "invalid_number" })
    assert.throws(() => formatJapaneseAmount(amount), TypeError)
  }
  assert.deepEqual(tryParseYen(null), { ok: false, reason: "invalid_type" })
  assert.deepEqual(tryParseYen(""), { ok: false, reason: "empty" })
  assert.equal(parseYen("9,007,199,254,740,993円"), 9007199254740993n)
  assert.equal(parseYen("-100000000000000000000000000000001"), -100000000000000000000000000000001n)
})

test("formats grouping, currency marks, negatives, and zero deterministically", () => {
  assert.equal(formatYen(12800), "12,800円")
  assert.equal(formatYen(12800, { currency: "none", grouping: false }), "12800")
  assert.equal(formatYen(-1200, { currency: "¥", negative: "parentheses" }), "(¥1,200)")
  assert.equal(formatYen(-1200, { currency: "￥" }), "-￥1,200")
  assert.equal(formatYen(-0, { zero: "零" }), "零円")
  assert.equal(formatYen(9007199254740993n), "9,007,199,254,740,993円")
})

test("formats exact Japanese unit boundaries and rejects unsupported magnitudes", () => {
  const cases = [
    [9999n, "9999円", "九千九百九十九円"], [10000n, "1万円", "一万円"],
    [99999999n, "9999万9999円", "九千九百九十九万九千九百九十九円"],
    [100000000n, "1億円", "一億円"], [999999999999n, "9999億9999万9999円", "九千九百九十九億九千九百九十九万九千九百九十九円"],
    [1000000000000n, "1兆円", "一兆円"], [1000000000001n, "1兆1円", "一兆一円"],
    [125000000n, "1億2500万円", "一億二千五百万円"], [0n, "0円", "〇円"],
  ]
  for (const [value, arabic, kanji] of cases) {
    assert.equal(formatJapaneseAmount(value), arabic)
    assert.equal(formatJapaneseAmount(value, { digits: "kanji" }), kanji)
  }
  assert.equal(formatJapaneseAmount(-10100, { digits: "kanji", currency: "¥", negative: "parentheses" }), "(¥一万百)")
  assert.equal(formatJapaneseAmount(0, { zero: "零", currency: "none" }), "零")
  assert.throws(() => formatJapaneseAmount(10000000000000000n), RangeError)
  assert.throws(() => formatJapaneseAmount(-10000000000000000n), RangeError)
})

test("round-trips boundary values and 1,000 seeded bigints through every formatting family", () => {
  const values = [0n, -1n, 1n, 9999n, 10000n, 99999999n, 100000000n, 999999999999n, 1000000000000n,
    BigInt(Number.MAX_SAFE_INTEGER), 9007199254740992n, 9999999999999999n, -9999999999999999n]
  let state = 20261128n
  for (let index = 0; index < 1000; index++) {
    state = BigInt.asUintN(64, state * 6364136223846793005n + 1442695040888963407n)
    const value = state % 10000000000000000n
    values.push(index % 2 === 0 ? value : -value)
  }
  for (const value of values) {
    for (const currency of ["円", "¥", "￥", "none"]) {
      const options = { currency, negative: "parentheses", zero: "零" }
      assert.equal(parseYen(formatYen(value, options)), value)
      assert.equal(parseYen(formatYen(value, { ...options, grouping: false })), value)
      assert.equal(parseYen(formatJapaneseAmount(value, options)), value)
      assert.equal(parseYen(formatJapaneseAmount(value, { ...options, digits: "kanji" })), value)
    }
  }
  for (const value of [10n ** 100n + 123n, -(10n ** 100n + 123n)]) {
    assert.equal(parseYen(formatYen(value)), value)
  }
})
