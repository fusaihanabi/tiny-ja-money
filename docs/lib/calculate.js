import { abs, toBigInt } from "./amount.js";
import { parseAsciiDecimal } from "./decimal.js";
export function addYen(left, right) {
    return toBigInt(left) + toBigInt(right);
}
export function subtractYen(left, right) {
    return toBigInt(left) - toBigInt(right);
}
function readRate(rate) {
    if (typeof rate === "string") {
        const parts = parseAsciiDecimal(rate);
        if (parts === undefined)
            throw new TypeError("Expected an ASCII decimal rate");
        const [numerator, scale] = parts;
        return [numerator, 10n ** BigInt(scale)];
    }
    if (rate === null || typeof rate !== "object")
        throw new TypeError("Expected a decimal string or fraction rate");
    const numerator = toBigInt(rate.numerator);
    const denominator = toBigInt(rate.denominator);
    if (denominator <= 0n)
        throw new RangeError("Rate denominator must be positive");
    return [numerator, denominator];
}
function roundDivision(numerator, denominator, options) {
    const quotient = numerator / denominator;
    const remainder = numerator % denominator;
    const step = numerator < 0n ? -1n : 1n;
    switch (options?.rounding) {
        case "floor":
            return remainder < 0n ? quotient - 1n : quotient;
        case "ceil":
            return remainder > 0n ? quotient + 1n : quotient;
        case "trunc":
            return quotient;
        case "half-up":
            return 2n * abs(remainder) >= denominator ? quotient + step : quotient;
        case "half-even": {
            const doubled = 2n * abs(remainder);
            return doubled > denominator || (doubled === denominator && quotient % 2n !== 0n)
                ? quotient + step
                : quotient;
        }
        default:
            throw new TypeError("Specify a valid rounding mode");
    }
}
export function multiplyYen(value, rate, options) {
    const [numerator, denominator] = readRate(rate);
    return roundDivision(toBigInt(value) * numerator, denominator, options);
}
function taxAmount(amount, rate, options, included) {
    const [numerator, denominator] = readRate(rate);
    if (numerator < 0n)
        throw new RangeError("Tax rate must be nonnegative");
    return roundDivision(amount * numerator, included ? denominator + numerator : denominator, options);
}
export function calculateTax(value, rate, options) {
    return taxAmount(toBigInt(value), rate, options, false);
}
export function calculateTaxInclusive(value, rate, options) {
    const net = toBigInt(value);
    return net + taxAmount(net, rate, options, false);
}
export function calculateIncludedTax(value, rate, options) {
    return taxAmount(toBigInt(value), rate, options, true);
}
export function calculateTaxExclusive(value, rate, options) {
    const gross = toBigInt(value);
    return gross - taxAmount(gross, rate, options, true);
}
export function calculateTaxBreakdown(value, rate, options) {
    const basis = options?.basis;
    if (basis !== "net" && basis !== "gross")
        throw new TypeError("Specify a valid tax basis");
    const amount = toBigInt(value);
    const included = basis === "gross";
    const tax = taxAmount(amount, rate, options, included);
    return included
        ? { net: amount - tax, tax, gross: amount }
        : { net: amount, tax, gross: amount + tax };
}
export function calculateDiscountBreakdown(value, rate, options) {
    const [numerator, denominator] = readRate(rate);
    if (numerator < 0n || numerator > denominator)
        throw new RangeError("Discount rate must be between 0 and 1");
    const original = toBigInt(value);
    const discount = roundDivision(original * numerator, denominator, options);
    return { original, discount, discounted: original - discount };
}
export function applyDiscount(value, rate, options) {
    return calculateDiscountBreakdown(value, rate, options).discounted;
}
