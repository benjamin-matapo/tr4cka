export const SCORE_COLORS = {
  red: "#D9483B",
  amber: "#E9A23B",
  green: "#2F9E62",
  neutral: "#E5E7E5",
} as const

function hexToRgb(hex: string) {
  const value = hex.replace("#", "")
  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16),
  }
}

function rgbToHex(r: number, g: number, b: number) {
  return `#${[r, g, b]
    .map((channel) => Math.round(channel).toString(16).padStart(2, "0"))
    .join("")}`
}

export function scoreColour(rate: number | null): string {
  if (rate === null) return SCORE_COLORS.neutral
  const clamped = Math.max(0, Math.min(100, rate))
  if (clamped <= 50) {
    const from = hexToRgb(SCORE_COLORS.red)
    const to = hexToRgb(SCORE_COLORS.amber)
    const amount = clamped / 50
    return rgbToHex(
      from.r + (to.r - from.r) * amount,
      from.g + (to.g - from.g) * amount,
      from.b + (to.b - from.b) * amount,
    )
  }
  const from = hexToRgb(SCORE_COLORS.amber)
  const to = hexToRgb(SCORE_COLORS.green)
  const amount = (clamped - 50) / 50
  return rgbToHex(
    from.r + (to.r - from.r) * amount,
    from.g + (to.g - from.g) * amount,
    from.b + (to.b - from.b) * amount,
  )
}

export function scoreTextColour(rate: number | null): "#FFFFFF" | "#171917" {
  if (rate === null) return "#171917"
  const clamped = Math.max(0, Math.min(100, rate))
  return clamped >= 25 && clamped <= 75 ? "#171917" : "#FFFFFF"
}
