/**
 * Simplified geometry of Egypt for the hero map (landing, dark theme).
 * Hand-traced from approximate coast/border coordinates (lon, lat) and
 * projected equirectangularly (x scaled by cos 27°). Decorative only: it is
 * not a survey map, so borders are deliberately smoothed.
 */
type LonLat = readonly [number, number]

export const MAP_W = 450
export const MAP_H = 400
const K = 40
const COS = 0.89

export function project([lon, lat]: LonLat): [number, number] {
  return [Math.round((lon - 24.4) * K * COS * 10) / 10, Math.round((31.9 - lat) * K * 10) / 10]
}

/** Outline, clockwise from Sallum (north-west corner). */
const OUTLINE: LonLat[] = [
  [25.15, 31.57], [25.0, 31.45], [24.85, 30.2], [25.0, 29.2], [25.0, 22.0], // Libyan border
  [31.3, 22.0], [36.9, 22.0], // Sudan border (incl. the Halaib triangle)
  [36.6, 22.3], [35.8, 23.4], [35.48, 23.95], [34.9, 25.07], [34.28, 26.1], [33.94, 26.75], [33.81, 27.25], [33.1, 28.36], [32.65, 29.12], [32.55, 29.97], // Red Sea coast up to Suez
  [32.7, 29.6], [33.15, 28.9], [33.6, 28.24], [34.25, 27.73], [34.33, 27.9], [34.52, 28.5], [34.66, 29.0], [34.9, 29.49], // Sinai: Gulf of Suez, Ras Muhammad, Gulf of Aqaba
  [34.22, 31.32], // Rafah
  [33.8, 31.13], [32.3, 31.27], [31.82, 31.52], [31.1, 31.57], [30.42, 31.46], [30.07, 31.32], [29.9, 31.2], [28.95, 30.83], [27.24, 31.35], [25.92, 31.61], // Mediterranean coast
]

/** The Nile from Lake Nasser to the two delta mouths. */
const NILE: LonLat[] = [
  [31.4, 22.0], [31.9, 22.6], [32.4, 23.2], [32.9, 24.09], [32.95, 24.47], [32.87, 24.98], [32.55, 25.29], [32.64, 25.69], [32.73, 26.16], [32.24, 26.05], [31.69, 26.56], [31.18, 27.18], [30.75, 28.1], [31.1, 29.07], [31.24, 30.05],
]
const ROSETTA: LonLat[] = [[31.24, 30.05], [31.0, 30.5], [30.6, 31.0], [30.42, 31.46]]
const DAMIETTA: LonLat[] = [[31.24, 30.05], [31.3, 30.5], [31.55, 31.0], [31.82, 31.52]]

function smoothPath(pts: LonLat[], close = false): string {
  const p = pts.map(project)
  if (!close) {
    // Catmull-Rom → cubic Bézier for a soft river line.
    let d = `M${p[0][0]} ${p[0][1]}`
    for (let i = 0; i < p.length - 1; i++) {
      const p0 = p[i - 1] ?? p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] ?? p2
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
      d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0]} ${p2[1]}`
    }
    return d
  }
  return `M${p.map((q) => q.join(" ")).join(" L")} Z`
}

export const EGYPT_PATH = smoothPath(OUTLINE, true)
export const NILE_PATHS = [smoothPath(NILE), smoothPath(ROSETTA), smoothPath(DAMIETTA)]

/** Main cities (one dot each, «27 محافظة» in spirit). The target area is Cairo. */
export const CITIES: LonLat[] = [
  [29.92, 31.2], [32.3, 31.26], [32.55, 29.97], [32.27, 30.6], [31.0, 30.79], [31.38, 31.04], [31.5, 30.58], [30.84, 29.31], [30.75, 28.1], [31.18, 27.18],
  [31.69, 26.56], [32.64, 25.69], [32.9, 24.09], [33.81, 27.25], [34.33, 27.9], [27.24, 31.35], [33.8, 31.13], [30.55, 25.45], [25.52, 29.2], [32.73, 26.16],
]
export const CAIRO = project([31.24, 30.05])

/** Clients appearing around the target area (pixel offsets from Cairo, illustrative). */
export const PINS: [number, number][] = [
  [-9, -7], [7, -11], [12, 4], [-4, 10], [-15, 3], [3, -2], [16, -6], [-10, 16],
]
