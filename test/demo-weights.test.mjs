import assert from "node:assert/strict"
import { test } from "node:test"
import { allocateAmount } from "../docs/lib/index.js"
import { parseWeights } from "../docs/weights.js"

const maxCount = 24

test("parses comma-separated weights with either character width and surrounding space", () => {
  assert.deepEqual(parseWeights(" １， 2 ,　３　", maxCount), [1n, 2n, 3n])
  assert.deepEqual(parseWeights("０,９００７１９９２５４７４０９９３", maxCount), [0n, 9007199254740993n])
})

test("rejects invalid weights and enforces the demo's count limit", () => {
  for (const value of ["", "　", "1,,3", "1, ,3", "1,2,", "1,-2", "１，－２", "0,０", "1.5,2", "1 2", "1円"]) {
    assert.equal(parseWeights(value, maxCount), undefined, JSON.stringify(value))
  }
  const atLimit = Array(maxCount).fill(1n)
  assert.deepEqual(parseWeights(atLimit.join(","), maxCount), atLimit)
  assert.equal(parseWeights([...atLimit, 1n].join(","), maxCount), undefined)
})

test("passes the parsed weights to the allocation used by the demo", () => {
  assert.deepEqual(allocateAmount(1000n, parseWeights("１，２，３", maxCount)), [167n, 333n, 500n])
  assert.deepEqual(allocateAmount(2n, parseWeights("0,1,1,1", maxCount)), [0n, 1n, 1n, 0n])
  assert.deepEqual(allocateAmount(-1000n, parseWeights("1,2,3", maxCount)), [-167n, -333n, -500n])
  assert.deepEqual(allocateAmount(1000n, parseWeights("1,3,4", maxCount)), [125n, 375n, 500n])
})
