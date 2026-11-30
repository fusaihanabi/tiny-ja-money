import assert from "node:assert/strict"
import { test } from "node:test"
import { allocateAmount, splitAmount } from "../dist/index.js"

const sum = (values) => values.reduce((total, value) => total + value, 0n)
const abs = (value) => value < 0n ? -value : value

test("splits amounts equally with the signed extra yen first", () => {
  assert.deepEqual(splitAmount(1000, 3), [334n, 333n, 333n])
  assert.deepEqual(splitAmount(-1001, 3), [-334n, -334n, -333n])
  assert.deepEqual(splitAmount(-1n, 3), [-1n, 0n, 0n])
  assert.deepEqual(splitAmount(0n, 3), [0n, 0n, 0n])
  assert.deepEqual(splitAmount(9907199254740993n, 1), [9907199254740993n])
  for (const count of [0, -1, 0.25, NaN, Infinity, 2 ** 32, 3n, "3"]) {
    assert.throws(() => splitAmount(10, count), RangeError)
  }
  assert.throws(() => splitAmount(Infinity, 3), TypeError)
})

test("enforces an optional split limit without changing shares", () => {
  assert.deepEqual(splitAmount(1000, 3, { maxCount: 3 }), [334n, 333n, 333n])
  assert.deepEqual(splitAmount(-1001, 3, { maxCount: 4 }), [-334n, -334n, -333n])
  assert.deepEqual(splitAmount(10, 1, { maxCount: 1 }), [10n])
  assert.deepEqual(splitAmount(10, 1, { maxCount: 0xffff_ffff }), [10n])
  assert.throws(() => splitAmount(1000, 4, { maxCount: 3 }), RangeError)
  for (const maxCount of [0, -1, 1.5, NaN, Infinity, 2 ** 32, 3n, "3", null]) {
    assert.throws(() => splitAmount(10, 1, { maxCount }), RangeError)
  }
})

test("allocates by largest remainder, uses input order for ties, and preserves zero weights", () => {
  assert.deepEqual(allocateAmount(1000, [1, 2, 3]), [167n, 333n, 500n])
  assert.deepEqual(allocateAmount(2, [0, 2n, 2n, 2n]), [0n, 1n, 1n, 0n])
  assert.deepEqual(allocateAmount(2, [2, 3, 4]), [0n, 1n, 1n])
  assert.deepEqual(allocateAmount(-2, [2, 3, 4]), [0n, -1n, -1n])
  assert.deepEqual(allocateAmount(0, [0, 1]), [0n, 0n])
  assert.deepEqual(allocateAmount(1, [10n ** 30n, 10n ** 30n + 1n]), [0n, 1n])
})

test("allocates using exact decimal, number, and bigint weights", () => {
  assert.deepEqual(allocateAmount(1000, ["12.5", "37.5", "50"]), [125n, 375n, 500n])
  assert.deepEqual(allocateAmount(1000, [1, "0.5", "2.50"]), [250n, 125n, 625n])
  assert.deepEqual(allocateAmount(1000, [1n, "+0.50", "2.5"]), [250n, 125n, 625n])
  assert.deepEqual(allocateAmount(-2, ["0", "0.1", "0.10", "0.100"]), [0n, -1n, -1n, 0n])
  assert.deepEqual(allocateAmount(1, ["0.10000000000000000001", "0.10000000000000000002"]), [0n, 1n])
})

test("validates allocation weights without mutating the input", () => {
  const ratios = Object.freeze(["1.0", 2, 3n])
  assert.deepEqual(allocateAmount(11, ratios), [2n, 4n, 5n])
  assert.deepEqual(ratios, ["1.0", 2, 3n])
  for (const values of [[], [0n, "-0.00"], [1, -1], [1, "-0.5"], [2 ** 53]]) {
    assert.throws(() => allocateAmount(0n, values), RangeError)
  }
  for (const values of [null, [NaN], [1.5], new Array(2)]) {
    assert.throws(() => allocateAmount(0n, values), TypeError)
  }
  for (const weight of ["", " 1 ", "1\n", ".5", "1.", "1e-1", "12.5%", "１２．５"]) {
    assert.throws(() => allocateAmount(100, [weight]), TypeError, JSON.stringify(weight))
  }
})

test("conserves 1,000 seeded signed amounts and returns only nearest integer quotas", () => {
  let state = 20261128n
  const next = () => {
    state = BigInt.asUintN(64, state * 2862933555777941757n + 3037000493n)
    return state >> 16n
  }
  for (let trial = 0; trial < 1000; trial++) {
    const sample = next() * next()
    const amount = trial % 2 === 0 ? sample : -sample
    const count = Number(next() % 20n) + 1
    const ratios = Array.from({ length: count }, () => next() % 30n)
    ratios[0] += 1n
    const parts = splitAmount(amount, count)
    const shares = allocateAmount(amount, ratios)
    assert.equal(sum(parts), amount)
    assert.equal(sum(shares), amount)
    assert.equal(parts.length, count)
    assert.equal(shares.length, count)
    assert.ok(abs(parts[0] - parts.at(-1)) <= 1n)
    const denominator = sum(ratios)
    for (const [index, share] of shares.entries()) {
      assert.ok(abs(share * denominator - amount * ratios[index]) < denominator)
      assert.ok(amount >= 0n ? share >= 0n : share <= 0n)
    }
    assert.deepEqual(allocateAmount(amount, Array(count).fill(1n)), parts)
    assert.deepEqual(allocateAmount(-amount, ratios), shares.map((share) => -share))
  }
})
