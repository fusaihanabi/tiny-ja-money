import {
  allocateAmount,
  calculateDiscountBreakdown,
  calculateTaxBreakdown,
  formatJapaneseAmount,
  formatYen,
  splitAmount,
  tryParseYen,
} from "./lib/index.js"
import { parseRateInput } from "./rate.js"
import { parseWeights } from "./weights.js"

const byId = (id) => document.getElementById(id)
const amountInput = byId("amount")
const basisInput = byId("tax-basis")
const rateInput = byId("rate")
const roundingInput = byId("rounding")
const discountRateInput = byId("discount-rate")
const discountRoundingInput = byId("discount-rounding")
const splitMode = byId("split-mode")
const countInput = byId("count")
const weightsInput = byId("weights")
const shares = byId("shares")

function showError(id, message, input) {
  const error = byId(id)
  error.textContent = message
  error.hidden = !message
  if (message) input.setAttribute("aria-invalid", "true")
  else input.removeAttribute("aria-invalid")
}

function renderNotation(amount) {
  let units = "—"
  let kanji = "—"
  byId("notation-note").hidden = true
  if (amount !== undefined) {
    try {
      units = formatJapaneseAmount(amount)
      kanji = formatJapaneseAmount(amount, { digits: "kanji" })
    } catch (error) {
      if (!(error instanceof RangeError)) throw error
      byId("notation-note").hidden = false
    }
  }
  byId("units").textContent = units
  byId("kanji").textContent = kanji
}

function renderTax(amount, discountedAmount) {
  const inclusive = basisInput.value === "gross"
  byId("tax-result-label").textContent = inclusive ? "税抜金額" : "税込金額"
  byId("discount-tax-hint").hidden = !inclusive
  let tax = "—"
  let total = "—"
  let discountedTax = "—"
  let discountedGross = "—"
  let message = ""
  if (amount !== undefined) {
    const options = { basis: inclusive ? "gross" : "net", rounding: roundingInput.value }
    try {
      const rate = parseRateInput(rateInput.value)
      const breakdown = calculateTaxBreakdown(amount, rate, options)
      tax = formatYen(breakdown.tax)
      total = formatYen(inclusive ? breakdown.net : breakdown.gross)
      if (!inclusive && discountedAmount !== undefined) {
        const discountedBreakdown = calculateTaxBreakdown(discountedAmount, rate, options)
        discountedTax = formatYen(discountedBreakdown.tax)
        discountedGross = formatYen(discountedBreakdown.gross)
      }
    } catch (error) {
      if (!(error instanceof TypeError || error instanceof RangeError)) throw error
      message = "税率は 10% や 0.1 のように、0 以上の値を入力してください。"
    }
  }
  byId("tax").textContent = tax
  byId("tax-total").textContent = total
  byId("discount-tax").textContent = discountedTax
  byId("discount-gross").textContent = discountedGross
  showError("tax-error", message, rateInput)
}

function renderDiscount(amount) {
  let original = "—"
  let discount = "—"
  let discounted = "—"
  let discountedAmount
  let message = ""
  if (amount !== undefined) {
    const options = { rounding: discountRoundingInput.value }
    try {
      const rate = parseRateInput(discountRateInput.value)
      const breakdown = calculateDiscountBreakdown(amount, rate, options)
      discountedAmount = breakdown.discounted
      original = formatYen(breakdown.original)
      discount = formatYen(breakdown.discount)
      discounted = formatYen(discountedAmount)
    } catch (error) {
      if (!(error instanceof TypeError || error instanceof RangeError)) throw error
      message = "割引率は 10% や 0.1 のように、0% から 100% までの値を入力してください。"
    }
  }
  byId("discount-original").textContent = original
  byId("discount-amount").textContent = discount
  byId("discount-total").textContent = discounted
  showError("discount-error", message, discountRateInput)
  return discountedAmount
}

function renderSplit(amount) {
  const weighted = splitMode.value === "weighted"
  byId("count-field").hidden = weighted
  byId("weights-field").hidden = !weighted
  const activeInput = weighted ? weightsInput : countInput
  const inactiveInput = weighted ? countInput : weightsInput

  const total = byId("split-total")
  shares.replaceChildren()
  total.textContent = "—"
  inactiveInput.removeAttribute("aria-invalid")
  showError("split-error", "", activeInput)
  if (amount === undefined) return

  const maxCount = Number(countInput.max)
  let parts
  if (weighted) {
    try {
      const weights = parseWeights(weightsInput.value, maxCount)
      parts = allocateAmount(amount, weights)
    } catch (error) {
      if (!(error instanceof TypeError || error instanceof RangeError)) throw error
      const message = `重みは0以上の数を ${maxCount} 個までカンマで区切ってください。例は 12.5,37.5,50 です。少なくとも1つは0より大きい数にしてください。`
      showError("split-error", message, weightsInput)
      return
    }
  } else {
    const count = countInput.valueAsNumber
    if (!countInput.validity.valid || !Number.isInteger(count)) {
      showError("split-error", `分割数は ${countInput.min} から ${maxCount} までの整数で入力してください。`, countInput)
      return
    }
    parts = splitAmount(amount, count, { maxCount })
  }
  const items = parts.map((part, index) => {
    const item = document.createElement("li")
    const label = document.createElement("span")
    const value = document.createElement("strong")
    label.className = "share-label"
    value.className = "share-amount"
    label.textContent = `${index + 1} 件目`
    value.textContent = formatYen(part)
    item.append(label, value)
    return item
  })
  shares.append(...items)
  total.textContent = formatYen(parts.reduce((sum, part) => sum + part, 0n))
}

function render() {
  const result = tryParseYen(amountInput.value)
  const amount = result.ok ? result.value : undefined
  byId("parsed").textContent = result.ok ? formatYen(result.value) : "—"
  byId("bigint").textContent = result.ok ? `${result.value}n` : ""
  const message = result.ok ? "" : result.reason === "empty" ? "金額を入力してください。" : "12,800円 や 1万2800円 のように入力してください。"
  showError("amount-error", message, amountInput)
  renderNotation(amount)
  const discountedAmount = renderDiscount(amount)
  renderTax(amount, discountedAmount)
  renderSplit(amount)
}

for (const input of [amountInput, rateInput, discountRateInput, countInput, weightsInput]) {
  input.addEventListener("input", render)
}
for (const input of [basisInput, roundingInput, discountRoundingInput, splitMode]) {
  input.addEventListener("change", render)
}
for (const button of document.querySelectorAll("[data-amount]")) {
  button.addEventListener("click", () => {
    amountInput.value = button.dataset.amount
    render()
  })
}
render()
