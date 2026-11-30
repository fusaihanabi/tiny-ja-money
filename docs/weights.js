export function parseWeights(value, maxCount) {
  const entries = value.split(/[,，]/u, maxCount + 1)
  if (entries.length > maxCount) throw new RangeError("Too many allocation weights")

  return entries.map((entry) =>
    entry.trim().replace(/[０-９．＋－]/gu, (character) => String.fromCharCode(character.charCodeAt(0) - 0xfee0)))
}
