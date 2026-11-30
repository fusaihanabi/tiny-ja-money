import assert from "node:assert/strict"
import { test } from "node:test"
import { allocateAmount } from "../docs/lib/index.js"
import { parseWeights } from "../docs/weights.js"

const maxCount = 24

test("normalizes comma-separated decimal weights with either character width and surrounding space", () => {
  assert.deepEqual(parseWeights(" １２．５， 37.5 ,　５０　", maxCount), ["12.5", "37.5", "50"])
  assert.deepEqual(parseWeights("０,９００７１９９２５４７４０９９３", maxCount), ["0", "9007199254740993"])
})

test("rejects invalid weights and enforces the demo's count limit", () => {
  for (const value of ["", "　", "1,,3", "1, ,3", "1,2,", "1 2", "1円", ".5,2", "1．,2", "12.5%,50"]) {
    assert.throws(() => allocateAmount(1000, parseWeights(value, maxCount)), TypeError, JSON.stringify(value))
  }
  for (const value of ["1,-2", "１，－２．５", "0,０．０"]) {
    assert.throws(() => allocateAmount(1000, parseWeights(value, maxCount)), RangeError, JSON.stringify(value))
  }
  const atLimit = Array(maxCount).fill("0.5")
  assert.deepEqual(parseWeights(atLimit.join(","), maxCount), atLimit)
  assert.throws(() => parseWeights([...atLimit, "1"].join(","), maxCount), RangeError)
})

test("passes the parsed weights to the allocation used by the demo", () => {
  assert.deepEqual(allocateAmount(1000n, parseWeights("１，２，３", maxCount)), [167n, 333n, 500n])
  assert.deepEqual(allocateAmount(2n, parseWeights("0,1,1,1", maxCount)), [0n, 1n, 1n, 0n])
  assert.deepEqual(allocateAmount(-1000n, parseWeights("1,2,3", maxCount)), [-167n, -333n, -500n])
  assert.deepEqual(allocateAmount(1000n, parseWeights("１２．５，３７．５，５０", maxCount)), [125n, 375n, 500n])
})
