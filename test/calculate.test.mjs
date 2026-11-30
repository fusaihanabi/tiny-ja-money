import assert from "node:assert/strict"
import { test } from "node:test"
import {
  addYen, applyDiscount, calculateDiscountBreakdown, calculateIncludedTax, calculateTax,
  calculateTaxBreakdown, calculateTaxExclusive, calculateTaxInclusive, multiplyYen, subtractYen,
} from "../dist/index.js"

test("adds and subtracts mixed integer types without losing precision", () => {
  assert.equal(addYen(Number.MAX_SAFE_INTEGER, 2n), 9007199254740993n)
  assert.equal(subtractYen(-9007199254740993n, 3), -9007199254740996n)
  assert.throws(() => addYen(Number.MAX_SAFE_INTEGER + 1, 0n), RangeError)
  assert.throws(() => subtractYen(1n, NaN), TypeError)
  assert.throws(() => addYen("1", 1n), TypeError)
})

test("rounds both signs and exact ties for all supported modes", () => {
  const cases = [
    // -2.5, -1.5, -0.5, 0, 0.5, 1.5, 2.5
    ["floor", [-3n, -2n, -1n, 0n, 0n, 1n, 2n]],
    ["ceil", [-2n, -1n, 0n, 0n, 1n, 2n, 3n]],
    ["trunc", [-2n, -1n, 0n, 0n, 0n, 1n, 2n]],
    ["half-up", [-3n, -2n, -1n, 0n, 1n, 2n, 3n]],
    ["half-even", [-2n, -2n, 0n, 0n, 0n, 2n, 2n]],
  ]
  for (const [rounding, expected] of cases) {
    assert.deepEqual([-5, -3, -1, 0, 1, 3, 5].map((value) => multiplyYen(value, "0.5", { rounding })), expected)
    assert.equal(multiplyYen(-10n, "0.5", { rounding }), -5n)
  }
})

test("keeps arbitrary-size rate products and comparisons with half exact", () => {
  for (const rounding of ["half-up", "half-even"]) {
    const options = { rounding }
    assert.equal(multiplyYen(1, "0.499999999999999999999999999999999", options), 0n)
    assert.equal(multiplyYen(-1, "0.500000000000000000000000000000001", options), -1n)
    assert.equal(multiplyYen(1, "0.500000000000000000000000000000001", options), 1n)
    assert.equal(multiplyYen(99999999999999999999999999999999999999n, "0.1", options), 10000000000000000000000000000000000000n)
    assert.equal(multiplyYen(9, { numerator: -1, denominator: 3n }, options), -3n)
    assert.equal(multiplyYen(5000, "+0.0100", options), 50n)
  }
})

test("rejects malformed rates, fractions, and missing or invalid rounding", () => {
  const options = { rounding: "floor" }
  for (const rate of [0.1, 1n, null, "1e-1", ".1", "1.", "1,0", " 0.1", "0.1\n", "０.１", "10%", "", {}, { numerator: NaN, denominator: 1 }]) {
    assert.throws(() => multiplyYen(100, rate, options), TypeError, String(rate))
  }
  for (const rate of [{ numerator: 1, denominator: 0 }, { numerator: 1n, denominator: -2n }, { numerator: 2 ** 53, denominator: 2 ** 53 }]) {
    assert.throws(() => multiplyYen(100, rate, options), RangeError)
  }
  assert.throws(() => calculateTax(0, "0"), TypeError)
  assert.throws(() => calculateTax(0, "0", { rounding: "round" }), TypeError)
})

test("rounds tax on the net or gross amount and computes the complementary amount", () => {
  const floor = { rounding: "floor" }
  const ceil = { rounding: "ceil" }
  assert.equal(calculateTax(1005, "0.1", floor), 100n)
  assert.equal(calculateTax(1005, { numerator: 1, denominator: 10 }, ceil), 101n)
  assert.equal(calculateTaxInclusive(1005, "0.1", floor), 1105n)
  assert.equal(calculateTaxExclusive(1101, "0.1", floor), 1001n)
  assert.equal(calculateTaxExclusive(1101, "0.1", ceil), 1000n)
  assert.equal(calculateIncludedTax(-1101, "0.1", floor), -101n)
  assert.equal(calculateTax(-1005, "0.1", floor), -101n)
  assert.equal(calculateTaxExclusive(-1101, "0.1", floor), -1000n)
  assert.equal(calculateTaxInclusive(1005, "0", floor), 1005n)
  assert.throws(() => calculateTax(100, "-0.1", floor), RangeError)
  assert.throws(() => calculateTaxExclusive(100, "-1", floor), RangeError)
})

test("preserves the supplied gross even when recomputing it from net gives a different amount", () => {
  const gross = 10n
  const rate = "0.1"
  const options = { rounding: "floor" }
  const includedTax = calculateIncludedTax(gross, rate, options)
  const net = calculateTaxExclusive(gross, rate, options)
  assert.equal(includedTax, 0n)
  assert.equal(net, 10n)
  assert.equal(net + includedTax, gross)
  assert.equal(calculateTaxInclusive(net, rate, options), 11n)
})

test("returns all three tax amounts from the supplied net or gross", () => {
  assert.deepEqual(calculateTaxBreakdown(10, "0.1", { basis: "gross", rounding: "floor" }),
    { net: 10n, tax: 0n, gross: 10n })
  assert.deepEqual(calculateTaxBreakdown(10, "0.1", { basis: "net", rounding: "floor" }),
    { net: 10n, tax: 1n, gross: 11n })
  assert.deepEqual(calculateTaxBreakdown(-1101n, { numerator: 1, denominator: 10n }, { basis: "gross", rounding: "floor" }),
    { net: -1000n, tax: -101n, gross: -1101n })
  assert.deepEqual(calculateTaxBreakdown(0n, "0.1", { basis: "net", rounding: "ceil" }),
    { net: 0n, tax: 0n, gross: 0n })
})

test("requires a valid tax basis and applies the existing tax input rules", () => {
  for (const options of [undefined, null, { rounding: "floor" }, { basis: "other", rounding: "floor" }]) {
    assert.throws(() => calculateTaxBreakdown(10, "0.1", options), { name: "TypeError", message: /tax basis/u })
  }
  assert.throws(() => calculateTaxBreakdown(10, "0.1", { basis: "net" }), TypeError)
  assert.throws(() => calculateTaxBreakdown(10, "0.1", { basis: "gross", rounding: "round" }), TypeError)
  const options = { basis: "net", rounding: "floor" }
  assert.throws(() => calculateTaxBreakdown(10, "-0.1", options), RangeError)
  assert.throws(() => calculateTaxBreakdown(10, "10%", options), TypeError)
  assert.throws(() => calculateTaxBreakdown(2 ** 53, "0.1", options), RangeError)
})

test("tax breakdowns preserve their input and match the tax functions across rounding rules", () => {
  for (const rounding of ["floor", "ceil", "trunc", "half-up", "half-even"]) {
    for (let amount = -200n; amount <= 200n; amount++) {
      const rate = { numerator: 2n, denominator: 17n }
      const options = { rounding }
      const fromNet = calculateTaxBreakdown(amount, rate, { ...options, basis: "net" })
      const fromGross = calculateTaxBreakdown(amount, rate, { ...options, basis: "gross" })
      assert.deepEqual(fromNet, {
        net: amount,
        tax: calculateTax(amount, rate, options),
        gross: calculateTaxInclusive(amount, rate, options),
      })
      assert.deepEqual(fromGross, {
        net: calculateTaxExclusive(amount, rate, options),
        tax: calculateIncludedTax(amount, rate, options),
        gross: amount,
      })
      assert.equal(fromNet.net + fromNet.tax, fromNet.gross)
      assert.equal(fromGross.net + fromGross.tax, fromGross.gross)
    }
  }
})

test("supports fixed and proportional discounts, with explicit rounding of the discount", () => {
  const floor = { rounding: "floor" }
  assert.equal(subtractYen(1000, 200), 800n)
  assert.equal(applyDiscount(999, "0.1", floor), 900n)
  assert.equal(applyDiscount(999, "0.1", { rounding: "ceil" }), 899n)
  assert.equal(applyDiscount(-999, "0.1", floor), -899n)
  assert.equal(applyDiscount(999, "0", floor), 999n)
  assert.equal(applyDiscount(999, "1", floor), 0n)
  assert.throws(() => applyDiscount(999, "1.001", floor), RangeError)
  assert.throws(() => applyDiscount(999, "-0.001", floor), RangeError)
})

test("returns the original, rounded discount, and final amount at the discount boundaries", () => {
  const options = { rounding: "floor" }
  assert.deepEqual(calculateDiscountBreakdown(999, "0", options), { original: 999n, discount: 0n, discounted: 999n })
  assert.deepEqual(calculateDiscountBreakdown(999, "1", options), { original: 999n, discount: 999n, discounted: 0n })
  assert.deepEqual(calculateDiscountBreakdown(999, "0.1", options), { original: 999n, discount: 99n, discounted: 900n })
  assert.deepEqual(calculateDiscountBreakdown(-999n, "0.1", options), { original: -999n, discount: -100n, discounted: -899n })
})

test("matches applyDiscount and preserves the difference for every rounding mode", () => {
  const rate = { numerator: 1n, denominator: 10n }
  for (const [rounding, positive, negative] of [
    ["floor", 4n, -5n], ["ceil", 5n, -4n], ["trunc", 4n, -4n],
    ["half-up", 5n, -5n], ["half-even", 4n, -4n],
  ]) {
    const options = { rounding }
    for (const [original, discount] of [[45n, positive], [-45n, negative]]) {
      const breakdown = calculateDiscountBreakdown(original, rate, options)
      assert.deepEqual(breakdown, { original, discount, discounted: original - discount })
      assert.equal(breakdown.discounted, applyDiscount(original, rate, options))
    }
  }
})

test("rejects malformed and out-of-range discount rates and requires rounding", () => {
  const options = { rounding: "floor" }
  for (const rate of ["-0.001", "1.001", { numerator: 2n, denominator: 1n }]) {
    assert.throws(() => calculateDiscountBreakdown(999, rate, options), RangeError)
  }
  assert.throws(() => calculateDiscountBreakdown(999, "10%", options), TypeError)
  assert.throws(() => calculateDiscountBreakdown(999, "0.1"), TypeError)
})
