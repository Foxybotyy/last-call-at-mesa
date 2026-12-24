import * as T from 'three'

export const TIME = {
  run: 65.0,
  dark: 68.3,
  power: 70.35,
  spark: 70.55,
  ignite: 71.35,
  reach: 72.85,
  boom: 74.0,
  lost: 82.2,
  last: 83.5,
  out: 96.4,
  end: 97.8
}

const { smoothstep: ss, lerp, clamp } = T.MathUtils,
  EYE = 1.66

const K = [
  [0.0, 2.2, 19.4, -4.2, 2.9, 0],
  [2.2, 1.9, 17.2, -5.0, 2.8, 0],
  [4.4, 1.3, 13.6, 8.5, 1.2, -1],
  [6.0, 0.95, 11.1, 2.5, 2.4, -3],
  [7.8, 0.55, 8.1, -2.0, 3.8, 0],
  [9.6, 0.05, 5.2, -1.3, 4.35, 0],
  [11.2, -0.1, 3.35, -0.95, 4.42, 0],
  [13.2, -0.12, 3.02, -0.9, 4.4, 0],
  [14.2, 0.1, 2.7, 1.2, 1.7, -3.0],
  [15.4, 1.35, 1.0, 5.2, 1.2, -6.2],
  [17.6, 3.75, -2.7, 6.8, 1.15, -6.8],
  [19.4, 5.15, -5.0, 7.0, 1.12, -6.75],
  [20.6, 5.72, -6.0, 7.25, 1.08, -6.72],
  [21.3, 6.4, -6.62, 7.2, 1.02, -6.96],
  [22.0, 6.47, -6.64, 6.95, 0.96, -7.0],
  [22.7, 6.48, -6.65, 6.95, 0.95, -7.01],
  [23.6, 5.62, -5.75, 7.9, 1.1, -5.9],
  [24.6, 5.55, -4.35, 9.5, 1.3, -2.5],
  [25.8, 6.6, -2.85, 11.3, 1.6, -2.0],
  [27.6, 8.75, -1.75, 11.0, 0.75, -1.55],
  [28.8, 9.35, -1.42, 10.95, 0.62, -1.55],
  [30.0, 9.4, -1.34, 10.45, 0.05, -1.45],
  [30.8, 9.36, -1.18, 9.0, 0.02, -0.72],
  [31.5, 9.28, -1.0, 6.4, 0.05, -0.55],
  [32.3, 9.18, -0.88, 1.5, 0.6, -0.35],
  [33.5, 8.98, -0.84, -0.6, 1.5, -0.15],
  [34.2, 8.5, -1.35, -0.4, 1.7, -3.0],
  [34.6, 7.65, -2.35, 1.0, 1.4, -5.5],
  [36.4, 4.2, -3.95, -2.6, 1.7, -10.5],
  [38.4, 0.55, -6.35, -4.2, 1.6, -11.6],
  [40.2, -2.7, -8.6, -4.8, 1.5, -12.6],
  [41.4, -4.05, -9.6, -5.2, 1.45, -13.4],
  [42.8, -4.3, -9.8, -3.2, 1.5, -14.8],
  [43.8, -4.38, -10.45, -5.6, 1.4, -13.6],
  [45.2, -4.62, -11.85, -6.9, 1.25, -13.0],
  [46.8, -6.22, -12.16, -7.06, 1.18, -12.8],
  [48.6, -6.4, -12.28, -7.06, 1.18, -12.81],
  [49.8, -6.5, -11.93, -8.15, 1.42, -11.92],
  [51.2, -7.3, -11.8, -8.16, 1.04, -11.94],
  [54.4, -7.42, -11.8, -8.16, 0.98, -11.94],
  [55.4, -6.7, -11.95, -5.2, 1.5, -11.6],
  [56.6, -4.9, -12.05, -1.2, 1.9, -8.0],
  [58.4, -1.75, -12.25, -1.0, 3.2, 0],
  [59.4, -0.92, -11.94, -0.95, 4.25, 0],
  [60.9, -0.6, -11.82, -0.95, 4.15, 0],
  [61.7, -0.58, -11.79, -1.05, 0.55, -0.2],
  [62.6, -0.58, -11.78, 3.6, 0.05, -0.3],
  [63.5, -0.6, -11.78, 1.0, 0.1, -0.25],
  [64.3, -0.66, -11.8, -1.0, 1.7, -0.1],
  [65.1, -1.45, -12.02, -4.6, 1.5, -11.2],
  [66.3, -4.2, -11.85, -4.5, 1.4, -9.5],
  [66.8, -4.42, -10.75, -4.6, 1.3, -7.0],
  [67.5, -4.75, -8.7, -4.0, 1.8, -3.0],
  [68.2, -5.25, -7.45, -2.4, 3.0, -1.0],
  [68.9, -5.42, -7.15, -1.0, 3.2, 0],
  [70.3, -5.46, -7.12, -0.9, 3.9, 0],
  [71.2, -5.55, -7.18, -1.0, 2.6, -0.1],
  [71.7, -5.7, -7.3, 1.6, 0.4, -0.4],
  [72.35, -5.95, -7.45, 6.0, 0.9, -1.0],
  [72.62, -6.2, -7.6, 9.0, 1.2, -1.4],
  [73.05, -7.2, -8.0, -10.0, 1.4, -8.2],
  [73.42, -8.7, -8.25, -13.0, 1.4, -8.4],
  [73.75, -9.95, -8.35, -6.0, 1.6, -4.6],
  [74.02, -10.55, -8.38, 9.8, 3.2, -1.6]
]

const at = (t, i) => {
  if (t <= K[0][0]) return K[0][i]
  const n = K.length - 1
  if (t >= K[n][0]) return K[n][i]
  let k = 0
  while (K[k + 1][0] < t) k++
  const d = j => (j < 0 || j >= n ? 0 : (K[j + 1][i] - K[j][i]) / (K[j + 1][0] - K[j][0])),
    m = j => {
      const a = d(j - 1),
        b = d(j)
      if (j === 0) return b
      if (j === n) return a
      return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
    }
  const h = K[k + 1][0] - K[k][0],
    u = (t - K[k][0]) / h,
    u2 = u * u,
    u3 = u2 * u
  return (
    (2 * u3 - 3 * u2 + 1) * K[k][i]
    + (u3 - 2 * u2 + u) * h * m(k)
    + (-2 * u3 + 3 * u2) * K[k + 1][i]
    + (u3 - u2) * h * m(k + 1)
  )
}

const DIPS = [
  [20.7, 21.6, 22.6, 23.5, 0.38],
  [31.1, 32.3, 33.5, 34.5, 1.16],
  [46.2, 47.1, 48.5, 49.4, 0.36],
  [50.2, 51.3, 54.3, 55.3, 0.42],
  [69.1, 69.5, 70.35, 70.6, 0.05]
]

export const dip = t => DIPS.reduce((s, [a, b, c, d, h]) => s + h * ss(t, a, b) * (1 - ss(t, c, d)), 0)
export const floorAt = (x, z) => (z < -9.02 && x > -8.8 && x < 6.4 && z > -18.2 ? 0.155 : 0)

const height = t => {
  let s = 0
  for (let i = -4; i <= 4; i++) {
    const q = t + i * 0.045
    s += floorAt(at(q, 1), at(q, 2))
  }
  return s / 9 + EYE - dip(t)
}

const yawTo = (x, z) => Math.atan2(-x, -z)

{
  let last = 0
  for (const k of K) {
    let y = yawTo(k[3] - k[1], k[5] - k[2])
    while (y - last > Math.PI) y -= 2 * Math.PI
    while (y - last < -Math.PI) y += 2 * Math.PI
    k[6] = last = y
    k[7] = Math.atan2(k[4] - floorAt(k[1], k[2]) - EYE + dip(k[0]), Math.hypot(k[3] - k[1], k[5] - k[2]))
  }
}

export const REST = {
  at: new T.Vector3(-11.3, 0.15, -8.75),
  look: new T.Vector3(3.0, 2.55, -5.2),
  roll: 0.21
}

const noise = (t, s) =>
  Math.sin(t * 1.13 + s) * 0.5 + Math.sin(t * 2.37 + s * 2.1) * 0.3 + Math.sin(t * 4.9 + s * 3.7) * 0.2
const RATE = 240,
  steps = []

{
  let ph = 0,
    p = null,
    v = 0
  for (let i = 0; i <= TIME.end * RATE; i++) {
    const t = i / RATE,
      x = at(t, 1),
      z = at(t, 2)
    let w = 0
    if (p) w = Math.hypot(x - p[0], z - p[1]) * RATE
    p = [x, z]
    v += (w - v) * (1 - Math.exp(-14 / RATE))
    const run = ss(v, 2.2, 4),
      len = lerp(0.73, 1.18, run)
    ph += v / len / RATE
    steps.push([ph, v])
  }
}

const stepAt = t => steps[clamp(Math.round(t * RATE), 0, steps.length - 1)]

export const beat = t => {
  const h = stepAt(t)[0] / 2
  return h - Math.floor(h)
}

export const footfalls = () => {
  const out = []
  for (let i = 1; i < steps.length; i++)
    if (Math.floor(steps[i][0]) > Math.floor(steps[i - 1][0]) && i / RATE < TIME.boom)
      out.push([i / RATE, steps[i][1]])
  return out
}

export const place = t => [at(t, 1), at(t, 2)]
export const zoom = t => 68 - 22 * ss(t, 59.2, 61.0) + 22 * ss(t, 64.2, 64.95)

export function pose(t) {
  const o = { at: new T.Vector3(), yaw: 0, pitch: 0, roll: 0 },
    s = stepAt(t),
    B = TIME.boom + 0.035
  if (t < B) {
    o.at.set(at(t, 1), height(t), at(t, 2))
    o.yaw = at(t, 6)
    o.pitch = at(t, 7)
    const v = s[1],
      go = ss(v, 0.15, 1.1),
      run = ss(v, 2.4, 4.4),
      ph = s[0] * Math.PI,
      hit = Math.abs(Math.sin(ph)),
      jolt = Math.exp(-7 * (s[0] % 1)),
      still = 1 - 0.72 * ss(t, 59.4, 60.2) * (1 - ss(t, 64.2, 64.6))
    o.at.y += go * (lerp(0.02, 0.062, run) * (hit - 0.6) - lerp(0.005, 0.026, run) * jolt)
    const side = Math.sin(ph) * go * lerp(0.014, 0.042, run)
    o.at.x += Math.cos(o.yaw) * side
    o.at.z -= Math.sin(o.yaw) * side
    o.pitch +=
      go * (lerp(0.007, 0.042, run) * Math.sin(ph * 2 + 0.6) - lerp(0.006, 0.036, run) * jolt)
      + still * (0.0075 * noise(t * 1.3, 1) + 0.0035 * Math.sin(t * 2.0))
      + run * 0.04 * noise(t * 5, 4)
    o.yaw +=
      go * lerp(0.01, 0.058, run) * Math.sin(ph + 0.4)
      + still * 0.01 * noise(t * 1.2, 2)
      + run * 0.04 * noise(t * 4, 7)
    o.roll +=
      go * lerp(0.011, 0.066, run) * Math.sin(ph + 1.1)
      + still * 0.008 * noise(t, 3)
      + run * 0.032 * noise(t * 5, 9)
    for (const [a, k] of [
      [11.62, 0.02],
      [TIME.dark, 0.034],
      [TIME.power, 0.018],
      [TIME.spark + 0.02, 0.04],
      [TIME.ignite, 0.045]
    ]) {
      const u = t - a
      if (u > 0 && u < 0.8) {
        o.pitch += k * Math.exp(-7 * u) * Math.sin(u * 26)
        o.roll += k * 0.7 * Math.exp(-6 * u) * Math.sin(u * 21)
      }
    }
    const puff = ss(t, 67.8, 68.6) * (1 - ss(t, 71.6, 72.2))
    o.pitch += puff * 0.011 * Math.sin(t * 7.4)
    o.at.y += puff * 0.006 * Math.sin(t * 7.4 + 0.6)
    return o
  }
  const u = t - B,
    L = 0.78,
    k = clamp(u / L, 0, 1),
    A0 = new T.Vector3(at(B, 1), height(B), at(B, 2)),
    R = REST
  const slide = u < L ? 0 : 1 - Math.exp(-5.5 * (u - L)),
    land = R.at.clone()
  land.x += 0.62
  land.z += 0.3
  o.at.lerpVectors(A0, land, u < L ? 1 - (1 - k) ** 1.25 : 1)
  if (u < L) o.at.y = A0.y + (land.y - A0.y) * k * k + 1.15 * k * (1 - k) * 1.7
  else {
    o.at.lerpVectors(land, R.at, slide)
    const w = u - L
    o.at.y =
      R.at.y
      + (w < 0.26
        ? 0.17 * Math.sin((w / 0.26) * Math.PI)
        : w < 0.4
          ? 0.045 * Math.sin(((w - 0.26) / 0.14) * Math.PI)
          : 0)
  }
  const y1 = yawTo(R.look.x - R.at.x, R.look.z - R.at.z),
    p1 = Math.atan2(R.look.y - R.at.y, Math.hypot(R.look.x - R.at.x, R.look.z - R.at.z))
  let y0 = at(B, 6)
  while (y0 - y1 > Math.PI) y0 -= 2 * Math.PI
  while (y0 - y1 < -Math.PI) y0 += 2 * Math.PI
  const q = ss(u, 0.1, L + 0.34),
    spin = 1 - (1 - clamp((u - 0.1) / (L + 0.42), 0, 1)) ** 2.1
  o.yaw = lerp(y0 + 1.0 * Math.sin(ss(u, 0.12, L) * Math.PI), y1, q)
  o.pitch = lerp(at(B, 7) + 0.5 * Math.sin(ss(u, 0.1, L) * Math.PI), p1, q)
  o.roll = lerp(0, R.roll - 2 * Math.PI, spin) + 2 * Math.PI * (u > L + 0.52 ? 1 : 0)
  if (u > L) {
    const w = u - L
    o.roll += 0.1 * Math.exp(-7 * w) * Math.sin(w * 34)
    o.pitch += 0.07 * Math.exp(-6 * w) * Math.sin(w * 29)
  }
  for (const [a, g] of [
    [75.7, 0.02],
    [76.6, 0.013],
    [79.1, 0.016],
    [81.7, 0.03]
  ]) {
    const w = t - a
    if (w > 0 && w < 0.6) {
      o.pitch += g * Math.exp(-7 * w) * Math.sin(w * 30)
      o.roll += g * 0.8 * Math.exp(-7 * w) * Math.sin(w * 24 + 1)
    }
  }
  return o
}

export const track = K
