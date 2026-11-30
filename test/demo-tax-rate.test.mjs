import assert from "node:assert/strict"
import { test } from "node:test"
import { calculateTaxBreakdown } from "../docs/lib/index.js"
import { parseTaxRateInput } from "../docs/tax-rate.js"

const options = { basis: "net", rounding: "floor" }

test("normalizes tax rates and shifts the decimal point of percentages exactly", () => {
  for (const [input, expected] of [
    ["0.1", "0.1"], ["　＋０．１　", "+0.1"], ["10", "10"], ["10%", "0.10"],
    ["１０％", "0.10"], ["　８．２５％　", "0.0825"], ["0.125%", "0.00125"],
    ["100%", "1.00"], ["0%", "0.00"], ["0.1234567890123456789%", "0.001234567890123456789"],
  ]) {
    assert.equal(parseTaxRateInput(input), expected, JSON.stringify(input))
  }
})

test("calculates the same tax from percentage and decimal tax input", () => {
  for (const input of ["10%", "１０％", "0.1", "０．１"]) {
    const rate = parseTaxRateInput(input)
    assert.deepEqual(calculateTaxBreakdown(1000, rate, options), { net: 1000n, tax: 100n, gross: 1100n })
  }
  const rate = parseTaxRateInput("8.25%")
  assert.deepEqual(calculateTaxBreakdown(10000, rate, options), { net: 10000n, tax: 825n, gross: 10825n })
})

test("rejects invalid demo tax rates", () => {
  for (const input of ["", "%", "10%%", "10 %", ".5%", "1.%", "1e-1%", "10%abc", "1,0", "1 0"]) {
    assert.throws(() => calculateTaxBreakdown(1000, parseTaxRateInput(input), options), TypeError, JSON.stringify(input))
  }
  for (const input of ["-1%", "－１％", "-0.1"]) {
    assert.throws(() => calculateTaxBreakdown(1000, parseTaxRateInput(input), options), RangeError, JSON.stringify(input))
  }
})
