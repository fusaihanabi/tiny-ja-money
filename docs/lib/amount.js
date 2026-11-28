export function toBigInt(value) {
    if (typeof value === "bigint")
        return value;
    if (typeof value !== "number" || !Number.isInteger(value)) {
        throw new TypeError("Expected a whole-yen bigint or integer number");
    }
    if (!Number.isSafeInteger(value))
        throw new RangeError("Use bigint for amounts outside the safe integer range");
    return BigInt(value);
}
export function toSafeYenNumber(value) {
    const amount = toBigInt(value);
    const result = Number(amount);
    if (!Number.isSafeInteger(result))
        throw new RangeError("Amount is outside the safe integer range");
    return result;
}
export function abs(value) {
    return value < 0n ? -value : value;
}
