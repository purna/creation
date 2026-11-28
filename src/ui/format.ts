/** Compact numeric formatting for readouts and cards. */
export function format(n: number) {
  return Math.abs(n) > 1e5
    ? n.toExponential(3)
    : n.toLocaleString(undefined, { maximumFractionDigits: 3 })
}

/** Unit labels for each day's live result, shown next to the formatted number. */
export function unit(d: number, v: number | undefined) {
  return (
    [
      'THz · visible light approximately 400–700 nm',
      v === 0 ? 'Ice' : v === 1 ? 'Liquid water' : 'Steam',
      'm/s²',
      'km/s · circular two-body approximation',
      'W/m²',
      'organisms after 80 time steps',
    ][d] || ''
  )
}
