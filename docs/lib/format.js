import { abs, toBigInt } from "./amount.js";
import { JAPANESE_AMOUNT_LIMIT, KANJI_DIGITS, LARGE_UNITS, SMALL_UNITS } from "./numerals.js";
function decorate(text, amount, options) {
    const currency = options.currency ?? "円";
    if (currency === "円")
        text += currency;
    if (currency === "¥" || currency === "￥")
        text = currency + text;
    if (amount >= 0n)
        return text;
    return options.negative === "parentheses" ? `(${text})` : `-${text}`;
}
function groupDigits(digits) {
    const first = digits.length % 3 || 3;
    const groups = [digits.slice(0, first)];
    for (let index = first; index < digits.length; index += 3) {
        groups.push(digits.slice(index, index + 3));
    }
    return groups.join(",");
}
export function formatYen(value, options = {}) {
    const amount = toBigInt(value);
    const digits = abs(amount).toString();
    const text = amount === 0n ? (options.zero ?? "0") : options.grouping === false ? digits : groupDigits(digits);
    return decorate(text, amount, options);
}
function formatKanjiGroup(value) {
    let text = "";
    for (const [marker, unit] of SMALL_UNITS) {
        const digit = Math.floor(value / unit);
        if (digit > 0)
            text += (digit === 1 ? "" : KANJI_DIGITS[digit]) + marker;
        value %= unit;
    }
    if (value > 0)
        text += KANJI_DIGITS[value];
    return text;
}
export function formatJapaneseAmount(value, options = {}) {
    const amount = toBigInt(value);
    let remaining = abs(amount);
    if (remaining >= JAPANESE_AMOUNT_LIMIT)
        throw new RangeError("Japanese unit notation supports magnitudes below 10^16 yen");
    const kanji = options.digits === "kanji";
    if (remaining === 0n)
        return decorate(options.zero ?? (kanji ? "〇" : "0"), amount, options);
    let text = "";
    for (const [marker, unit] of LARGE_UNITS) {
        const group = remaining / unit;
        if (group !== 0n)
            text += (kanji ? formatKanjiGroup(Number(group)) : group.toString()) + marker;
        remaining %= unit;
    }
    if (remaining !== 0n)
        text += kanji ? formatKanjiGroup(Number(remaining)) : remaining.toString();
    return decorate(text, amount, options);
}
