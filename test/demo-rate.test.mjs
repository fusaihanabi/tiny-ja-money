import assert from "node:assert/strict"
import { test } from "node:test"
import { calculateDiscountBreakdown, calculateTaxBreakdown } from "../docs/lib/index.js"
import { parseRateInput } from "../docs/rate.js"

const options = { basis: "net", rounding: "floor" }

test("normalizes tax rates and shifts the decimal point of percentages exactly", () => {
  for (const [input, expected] of [
    ["0.1", "0.1"], ["　＋０．１　", "+0.1"], ["10", "10"], ["10%", "0.10"],
    ["１０％", "0.10"], ["　８．２５％　", "0.0825"], ["0.125%", "0.00125"],
    ["100%", "1.00"], ["0%", "0.00"], ["0.1234567890123456789%", "0.001234567890123456789"],
  ]) {
    assert.equal(parseRateInput(input), expected, JSON.stringify(input))
  }
})

test("calculates the same tax from percentage and decimal tax input", () => {
  for (const input of ["10%", "１０％", "0.1", "０．１"]) {
    const rate = parseRateInput(input)
    assert.deepEqual(calculateTaxBreakdown(1000, rate, options), { net: 1000n, tax: 100n, gross: 1100n })
  }
  const rate = parseRateInput("8.25%")
  assert.deepEqual(calculateTaxBreakdown(10000, rate, options), { net: 10000n, tax: 825n, gross: 10825n })
})

test("rejects invalid demo tax rates", () => {
  for (const input of ["", "%", "10%%", "10 %", ".5%", "1.%", "1e-1%", "10%abc", "1,0", "1 0"]) {
    assert.throws(() => calculateTaxBreakdown(1000, parseRateInput(input), options), TypeError, JSON.stringify(input))
  }
  for (const input of ["-1%", "－１％", "-0.1"]) {
    assert.throws(() => calculateTaxBreakdown(1000, parseRateInput(input), options), RangeError, JSON.stringify(input))
  }
})

test("passes alternate rate inputs to the discount breakdown used by the demo", () => {
  const options = { rounding: "floor" }
  for (const input of ["10%", "１０％", "0.1"]) {
    const rate = parseRateInput(input)
    assert.deepEqual(calculateDiscountBreakdown(999, rate, options), { original: 999n, discount: 99n, discounted: 900n })
  }
  for (const input of ["-1%", "１００．１％", "1.1"]) {
    assert.throws(() => calculateDiscountBreakdown(999, parseRateInput(input), options), RangeError, JSON.stringify(input))
  }
})

test("uses the discounted amount as the tax base and rounds discount and tax separately", () => {
  const discountRate = parseRateInput("１０％")
  const taxRate = parseRateInput("10%")
  for (const [rounding, discountAmount, discounted, tax, gross] of [
    ["floor", 99n, 900n, 90n, 990n],
    ["ceil", 100n, 899n, 89n, 988n],
  ]) {
    const discount = calculateDiscountBreakdown(999, discountRate, { rounding })
    assert.equal(discount.discount, discountAmount)
    assert.deepEqual(calculateTaxBreakdown(discount.discounted, taxRate, options), { net: discounted, tax, gross })
  }
  const discount = calculateDiscountBreakdown(999, discountRate, { rounding: "floor" })
  assert.deepEqual(calculateTaxBreakdown(discount.discounted, parseRateInput("8.25%"), { ...options, rounding: "ceil" }),
    { net: 900n, tax: 75n, gross: 975n })
})
