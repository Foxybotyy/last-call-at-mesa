import * as T from 'three'
import { B } from './pose.js'

const { clamp, lerp, smoothstep: ss } = T.MathUtils,
  { hypot, abs, max, min, exp, sqrt, atan2, sign } = Math

const smin = (a, b, k) => {
  const h = max(k - abs(a - b), 0) / k
  return min(a, b) - h * h * k * 0.25
}

const norm = v => {
    const l = hypot(...v)
    return v.map(x => x / l)
  },
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

const table = rows => {
  const n = rows.length,
    m = rows.map((r, i) => {
      const a = rows[max(0, i - 1)],
        b = rows[min(n - 1, i + 1)]
      return (b[1] - a[1]) / (b[0] - a[0])
    })
  return x => {
    if (x <= rows[0][0]) return rows[0][1]
    if (x >= rows[n - 1][0]) return rows[n - 1][1]
    let i = 0
    while (x > rows[i + 1][0]) i++
    const h = rows[i + 1][0] - rows[i][0],
      u = (x - rows[i][0]) / h,
      u2 = u * u,
      u3 = u2 * u
    return (
      (2 * u3 - 3 * u2 + 1) * rows[i][1]
      + (u3 - 2 * u2 + u) * h * m[i]
      + (3 * u2 - 2 * u3) * rows[i + 1][1]
      + (u3 - u2) * h * m[i + 1]
    )
  }
}

const quick = (rows, k) => {
  const f = table(rows),
    o = rows[0][0],
    n = Math.ceil((rows.at(-1)[0] - o) * 2) + 2,
    a = Float32Array.from({ length: n }, (_, i) => f(o + i * 0.5) * k)
  return x => {
    const u = clamp((x - o) * 2, 0, n - 1.001),
      i = u | 0
    return a[i] + (a[i + 1] - a[i]) * (u - i)
  }
}

function chain(at, dir, back, l, bend) {
  let y = norm(dir),
    z = norm(back)
  const d = y[0] * z[0] + y[1] * z[1] + y[2] * z[2]
  z = norm(z.map((v, i) => v - y[i] * d))
  const x = cross(y, z),
    out = []
  let p = at
  for (let i = 0; i < 3; i++) {
    const c = Math.cos(bend[i]),
      s = Math.sin(bend[i]),
      ny = y.map((v, k) => v * c - z[k] * s),
      nz = y.map((v, k) => v * s + z[k] * c)
    y = ny
    z = nz
    const q = p.map((v, k) => v + y[k] * l[i])
    out.push({ p, q, x, y, z, l: l[i] })
    p = q
  }
  return out
}

function finger(n, at, splay, l, P, bend) {
  const [a, b, c] = l,
    D = a + b,
    L = D + c,
    k = P / 10.4,
    T = 10.4 * k
  return {
    n,
    L,
    A: a,
    D,
    P,
    T,
    s0: L - T,
    r: P * 0.93,
    b: chain(at, [-Math.sin(splay), Math.cos(splay), 0], [0, 0, 1], l, bend),
    W: quick(
      [
        [-14, 1.0],
        [0, 1.03],
        [0.45 * a, 0.965],
        [0.78 * a, 0.955],
        [a, 1.0],
        [a + 0.28 * b, 0.945],
        [a + 0.62 * b, 0.895],
        [D, 0.89],
        [D + 0.3 * c, 0.845],
        [L - T, 0.815],
        [L, 0.8]
      ],
      P
    ),
    U: quick(
      [
        [-14, 0.66],
        [-6, 0.74],
        [2, 0.83],
        [0.28 * a, 0.82],
        [0.62 * a, 0.79],
        [0.86 * a, 0.83],
        [a, 0.905],
        [a + 0.22 * b, 0.8],
        [a + 0.5 * b, 0.71],
        [a + 0.85 * b, 0.685],
        [D, 0.7],
        [D + 0.2 * c, 0.655],
        [D + 0.42 * c, 0.6],
        [L - T, 0.565],
        [L, 0.53]
      ],
      P
    ),
    O: quick(
      [
        [-14, 1.05],
        [0, 1.12],
        [0.3 * a, 1.08],
        [0.48 * a, 1.0],
        [0.7 * a, 1.03],
        [0.9 * a, 0.985],
        [a, 0.945],
        [a + 0.14 * b, 0.95],
        [a + 0.48 * b, 0.975],
        [a + 0.88 * b, 0.865],
        [D, 0.825],
        [D + 0.22 * c, 0.875],
        [D + 0.48 * c, 0.915],
        [L - T, 0.865],
        [L, 0.76]
      ],
      P
    ),
    creases: [
      [0.475 * a, 0.42, 2.2],
      [a - 1.6, 0.27, 1.7],
      [a + 2.0, 0.24, 1.6],
      [D, 0.31, 1.7]
    ],
    nail: { w: P * 0.6, root: L - 14.8 * k, tip: L - 0.35 }
  }
}

function thumbs() {
  const l = [45, 33, 29.5],
    [a, b, c] = l,
    D = a + b,
    L = D + c,
    P = 11.3,
    T = 12.6
  return {
    n: 'thumb',
    L,
    A: a,
    D,
    P,
    T,
    s0: L - T,
    r: P * 0.9,
    b: chain([19, 15, -8.5], [0.545, 0.785, -0.295], [0.7, -0.2, 0.64], l, [0, 0.08, 0.14]),
    W: quick(
      [
        [-14, 1.0],
        [0, 1.06],
        [0.5 * a, 1.1],
        [a, 1.13],
        [a + 0.28 * b, 0.98],
        [a + 0.58 * b, 0.925],
        [D, 1.0],
        [D + 0.3 * c, 0.975],
        [L - T, 0.935],
        [L, 0.9]
      ],
      P
    ),
    U: quick(
      [
        [-14, 0.9],
        [0, 0.95],
        [0.5 * a, 0.96],
        [a, 1.0],
        [a + 0.3 * b, 0.83],
        [a + 0.6 * b, 0.76],
        [D, 0.8],
        [D + 0.24 * c, 0.66],
        [D + 0.45 * c, 0.565],
        [L - T, 0.525],
        [L, 0.48]
      ],
      P
    ),
    O: quick(
      [
        [-14, 1.05],
        [0, 1.15],
        [0.5 * a, 1.25],
        [a, 1.1],
        [a + 0.25 * b, 0.98],
        [a + 0.55 * b, 0.94],
        [D, 0.8],
        [D + 0.24 * c, 0.86],
        [D + 0.5 * c, 0.88],
        [L - T, 0.8],
        [L, 0.7]
      ],
      P
    ),
    creases: [
      [a - 1, 0.5, 2.0],
      [a + 4.5, 0.4, 1.6],
      [D - 0.8, 0.55, 1.6]
    ],
    nail: { w: P * 0.675, root: L - 17.2, tip: L - 0.35 }
  }
}

export const DIGITS = [
  thumbs(),
  finger('index', [28.5, 86, 1.5], -0.058, [45, 27.3, 23.6], 10.7, [0.1, 0.17, 0.09]),
  finger('middle', [8, 89, 4.2], -0.004, [49.5, 31.5, 24.8], 10.8, [0.12, 0.19, 0.1]),
  finger('ring', [-12.6, 84.5, 2.6], 0.048, [46, 30, 24.4], 10.25, [0.14, 0.2, 0.1]),
  finger('pinky', [-31, 75.5, -2.6], 0.135, [37, 22.5, 21.6], 9.05, [0.15, 0.2, 0.1])
]

const FINGERS = DIGITS.slice(1).map(d => ({ at: d.b[0].p }))

const cone = (p, a, b, ra, rb) => {
  const x = b[0] - a[0],
    y = b[1] - a[1],
    z = b[2] - a[2],
    u = p[0] - a[0],
    v = p[1] - a[1],
    w = p[2] - a[2],
    h = clamp((u * x + v * y + w * z) / (x * x + y * y + z * z), 0, 1)
  return hypot(u - x * h, v - y * h, w - z * h) - ra - (rb - ra) * h
}

const blob = (p, c, rx, ry, rz) => {
  const x = (p[0] - c[0]) / rx,
    y = (p[1] - c[1]) / ry,
    z = (p[2] - c[2]) / rz,
    k = hypot(x, y, z),
    g = hypot(x / rx, y / ry, z / rz)
  return k < 1e-6 ? -min(rx, ry, rz) : (k * (k - 1)) / g
}

const into = (p, b) => {
  const u = p[0] - b.p[0],
    v = p[1] - b.p[1],
    w = p[2] - b.p[2]
  return [
    u * b.x[0] + v * b.x[1] + w * b.x[2],
    u * b.y[0] + v * b.y[1] + w * b.y[2],
    u * b.z[0] + v * b.z[1] + w * b.z[2]
  ]
}

export function straight(p, d) {
  const a = into(p, d.b[0]),
    b = into(p, d.b[1]),
    c = into(p, d.b[2]),
    t = ss(b[1], -8, 8),
    u = ss(c[1], -6.5, 6.5),
    x = a[0] + (b[0] - a[0]) * t,
    s = a[1] + (b[1] + d.A - a[1]) * t,
    z = a[2] + (b[2] - a[2]) * t
  return [x + (c[0] - x) * u, s + (c[1] + d.D - s) * u, z + (c[2] - z) * u]
}

export const nailIn = (x, s, n) => {
  const c = (n.root + n.tip) / 2,
    h = (n.tip - n.root) / 2,
    e = s < c ? 2.5 : 3.2
  return (1 - (abs(x / n.w) ** e + abs((s - c) / h) ** e) ** (1 / e)) * n.w
}

function section(q, d) {
  const [x, s, z] = q,
    w = d.W(s),
    h = z > 0 ? d.U(s) : d.O(s),
    n = z > 0 ? 2.45 : 2.2,
    ax = abs(x) / w,
    az = abs(z) / h,
    k = (ax ** n + az ** n) ** (1 / n)
  const e = s > d.s0 ? (s - d.s0) / d.T : s < -3 ? (-3 - s) / 11 : 0,
    K = e ? (k ** 2.5 + e ** 2.5) ** 0.4 : k
  if (K < 0.3) return (K - 1) * min(w, h)
  const f = (k / K) ** 1.5,
    g =
      k > 1e-4
        ? hypot(((ax / k) ** (n - 1) / w) * f, ((az / k) ** (n - 1) / h) * f, (e / K) ** 1.5 / d.T)
        : 1 / d.T
  let r = (K - 1) / g
  if (r > 5 || r < -6) return r
  if (z < 0) for (const [c, o, v] of d.creases) r += o * exp(-(((s - c) / v) ** 2)) * ss(-z / h, 0.05, 0.6)
  else if (s > d.nail.root - 5) {
    const i = nailIn(x, s, d.nail),
      m = ss(z / h, 0.12, 0.45)
    r +=
      m
      * ((d.n === 'thumb' ? 1.45 : 1.15) * ss(i, -0.42, 0.62)
        - 0.44 * exp(-(((i + 1.0) / 1.05) ** 2)) * (1 - ss(s, d.nail.tip - 5, d.nail.tip - 1)))
  }
  return r
}

export const digit = (p, d) => section(straight(p, d), d)

const line = (x, y, pts) => {
  let d = 1e9
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = pts[i],
      [c, e] = pts[i + 1],
      u = c - a,
      v = e - b,
      h = clamp(((x - a) * u + (y - b) * v) / (u * u + v * v), 0, 1)
    d = min(d, hypot(x - a - u * h, y - b - v * h))
  }
  return d
}

const smooth = l =>
  new T.CatmullRomCurve3(l.map(p => new T.Vector3(p[0], p[1], 0)))
    .getPoints(l.length * 3)
    .map(p => [p.x, p.y])

const TENDONS = [
  [
    [7, 4],
    [18, 46],
    [28.5, 86]
  ],
  [
    [3, 4],
    [6, 48],
    [8, 89]
  ],
  [
    [-1, 4],
    [-7, 46],
    [-12.6, 85]
  ],
  [
    [-5, 4],
    [-19, 44],
    [-31, 75]
  ],
  [
    [21, 2],
    [31, 22],
    [44, 50]
  ]
].map(smooth)

export const VEINS = [
  [
    [-22, 62],
    [-18, 42],
    [-7, 31],
    [4, 11],
    [14, -22],
    [23, -64],
    [20, -118],
    [28, -170],
    [24, -230]
  ],
  [
    [18, 68],
    [13, 49],
    [4, 38],
    [-7, 31]
  ],
  [
    [-22, 62],
    [-21.5, 76]
  ],
  [
    [-18, 42],
    [-26, 15],
    [-22, -26],
    [-12, -70],
    [-20, -130],
    [-16, -190]
  ],
  [
    [18, 68],
    [18, 80]
  ],
  [
    [4, 11],
    [-9, -14],
    [-22, -26]
  ],
  [
    [-3, 68],
    [-10, 52],
    [-18, 42]
  ],
  [
    [23, -64],
    [6, -92],
    [-12, -100]
  ],
  [
    [20, -118],
    [4, -150],
    [-18, -170]
  ]
].map(smooth)

export const veinAt = (x, y) => {
  let d = 1e9
  for (const v of VEINS) d = min(d, line(x, y, v))
  return d
}

const tendonAt = (x, y) => {
  let d = 1e9
  for (const v of TENDONS) d = min(d, line(x, y, v))
  return d
}

const bow = (a, b, c) =>
  Array.from({ length: 13 }, (_, i) => {
    const t = i / 12,
      u = 1 - t
    return [0, 1].map(k => u * u * a[k] + 2 * u * t * b[k] + t * t * c[k])
  })

export const PALM = [
  bow([33, 66], [4, 63], [8, 7]),
  bow([33, 64], [12, 60], [-27, 37]),
  bow([-40, 61], [-6, 58], [17, 84])
]

const palmAt = (x, y) => min(...PALM.map(l => line(x, y, l)))

const ARM = [
  [66, 9, 3],
  [50, 20, 8],
  [32, 27, 13],
  [14, 28.2, 16.8],
  [0, 27.6, 18.4],
  [-20, 27.4, 18.6],
  [-60, 28.0, 20.5],
  [-110, 31, 25],
  [-165, 36, 31],
  [-215, 40, 36],
  [-258, 42, 42],
  [-300, 43, 45],
  [-360, 46, 50],
  [-400, 45.5, 48.5],
  [-440, 46, 48.5],
  [-490, 47, 49],
  [-530, 45, 47],
  [-570, 40, 42]
]

const armAt = y => {
  let i = 0
  while (i < ARM.length - 2 && y < ARM[i + 1][0]) i++
  const [a, b, c] = ARM[i],
    [d, e, f] = ARM[i + 1],
    t = clamp((y - a) / (d - a), 0, 1),
    u = t * t * (3 - 2 * t) * 0.5 + t * 0.5
  return [b + (e - b) * u, c + (f - c) * u]
}

function trunk(p) {
  const [x, y, z] = p,
    [a, b] = armAt(y),
    k = hypot(x / a, z / b),
    g = hypot(x / a / a, z / b / b)
  let s = k < 1e-4 ? -b : ((k * (k - 1)) / g) * 0.92
  const cut = y - 56,
    h = max(16 - abs(s - cut), 0) / 16
  s = max(s, cut) + h * h * 4
  if (y > 40) return s
  if (y < -500) {
    const top = hypot(max(0, hypot(x / 1.0, z / 1.05) - 14), -y - 528) - 32
    if (y < -528) s = max(s, top)
  }
  if (y < -30) {
    s = smin(s, cone(p, [19, -88, 3], [27, -196, 9], 9, 20), 13)
    s = smin(s, cone(p, [27, -196, 9], [20, -310, 14], 20, 19), 13)
    s = smin(s, cone(p, [-6, -64, -8], [-13, -186, -14], 9.5, 25.5), 14)
    s = smin(s, cone(p, [-13, -186, -14], [-18, -300, -4], 25.5, 22), 14)
    s = smin(s, cone(p, [-2, -62, 9], [2, -180, 17], 9, 20.5), 13)
    s = smin(s, cone(p, [2, -180, 17], [4, -285, 14], 20.5, 20), 13)
    s = smin(s, cone(p, [-24, -70, 6], [-25, -205, 8], 8, 16), 13)
    s = smin(s, cone(p, [-25, -205, 8], [-14, -290, 12], 16, 18), 13)
  }
  s = smin(s, blob(p, [-20.5, -15, 9.5], 8.6, 11, 8.6), 7)
  s = smin(s, blob(p, [23.5, -9, 2.5], 8, 13, 11), 9)
  return s
}

const WEB = [
  [1, 2],
  [2, 3],
  [3, 4]
].map(([i, j]) => {
  const a = DIGITS[i].b[0],
    b = DIGITS[j].b[0],
    s = j === 4 ? 9 : 11
  return [0, 1, 2].map(k => (a.p[k] + a.y[k] * s + b.p[k] + b.y[k] * s) / 2)
})

function palm(p) {
  let s = 1e9
  const base = [
    [13, 10, -1],
    [4, 9, 1],
    [-6, 9, 0],
    [-15, 11, -3]
  ]
  for (let i = 0; i < 4; i++) {
    const a = FINGERS[i].at
    s = smin(s, cone(p, base[i], [a[0], a[1] - 4, a[2] - 1.2], 12.6, [9.9, 10.2, 9.6, 8.7][i]), 13)
  }
  s = smin(s, cone(p, [17, 18, -13.5], [33, 50, -16.5], 15.6, 13.0), 11)
  s = smin(s, cone(p, [-21, 14, -11], [-30.5, 54, -10.5], 14.2, 11.6), 11)
  s = smin(s, cone(p, [28, 77, -6.5], [-29, 68, -10], 11.2, 10.4), 9)
  s = smin(s, blob(p, [33, 54, -3], 8.5, 25, 9.5), 9)
  s = smin(s, cone(p, [40, 50, -14], [30, 73, -5], 6.5, 7), 11)
  for (const [i, w] of WEB.entries()) {
    s = smin(s, blob(p, [w[0], w[1] - 10, w[2] - 7.5], 7.6, 9.5, 8.2), 6)
    s = smin(s, blob(p, [w[0], w[1] - 5, w[2] - 1], 6, 8.6, 6.4), 7)
  }
  s += 2.6 * exp(-((p[0] - 1) ** 2 / 200 + (p[1] - 47) ** 2 / 480)) * ss(-p[2], 2, 12)
  for (const f of FINGERS) s = smin(s, blob(p, [f.at[0], f.at[1] - 1, f.at[2] + 1.9], 6.6, 9.5, 7.2), 13)
  return s
}

const near = (p, d) => {
  const b = d.b[1].p
  return (p[0] - b[0]) ** 2 + (p[1] - b[1]) ** 2 + (p[2] - b[2]) ** 2 < 85 * 85
}

export function flesh(p) {
  const [x, y, z] = p
  let t = trunk(p)
  if (y < -34) return relief(p, t)
  const hand = smin(t, palm(p), 18)
  let s = hand,
    D = 1e9
  for (let i = 1; i < 5; i++)
    if (y > 22 && near(p, DIGITS[i])) {
      const d = digit(p, DIGITS[i])
      D = D > 1e8 ? d : smin(D, d, 2.0)
    }
  if (D < 1e8) s = smin(hand, D, 10)
  if (x > -4 && y < 150 && near(p, DIGITS[0])) s = smin(s, digit(p, DIGITS[0]), 13)
  return relief(p, s)
}

function relief(p, s) {
  if (s > 5 || s < -6 || p[1] > 97) return s
  const [x, y, z] = p
  if (z < 0) {
    if (y > 4 && y < 92)
      s += 0.95 * exp(-((palmAt(x, y) / 2.0) ** 2)) * ss(-z, 8, 14) * (1 - ss(x, 30, 40)) * ss(x, -39, -30)
    if (y < 4 && y > -120)
      s -=
        0.85
        * (exp(-(((x - 3 - y * 0.03) / 1.9) ** 2)) + 0.8 * exp(-(((x - 11 - y * 0.06) / 2.1) ** 2)))
        * ss(-z, 8, 15)
        * ss(-y, -2, 16)
        * (1 - ss(-y, 50, 115))
    return s
  }
  const k = ss(z, 3, 13)
  return (
    s
    - k
      * (0.8 * exp(-((tendonAt(x, y) / 3.0) ** 2)) * ss(y, 0, 30) * (1 - 0.55 * ss(y, 62, 86))
        + 0.62
          * exp(-((veinAt(x, y) / 2.7) ** 2))
          * (1 - ss(y, 58, 80))
          * (1 - 0.75 * ss(-y, 60, 230))
          * (0.55 + 0.45 * Math.sin(x * 0.21 + y * 0.13)))
  )
}

export function nets(f, X, Y, Z, skip = 4) {
  const nx = X.length,
    ny = Y.length,
    nz = Z.length,
    id = (i, j, k) => i + nx * (j + ny * k),
    F = new Float32Array(nx * ny * nz),
    p = [0, 0, 0]
  const ev = (i, j, k) => {
    p[0] = X[i]
    p[1] = Y[j]
    p[2] = Z[k]
    return f(p)
  }
  for (let k = 0; k < nz; k += skip)
    for (let j = 0; j < ny; j += skip)
      for (let i = 0; i < nx; i += skip) {
        const a = min(i + skip, nx) - 1,
          b = min(j + skip, ny) - 1,
          c = min(k + skip, nz) - 1,
          mi = (i + a) >> 1,
          mj = (j + b) >> 1,
          mk = (k + c) >> 1,
          v = ev(mi, mj, mk),
          R = 1.35 * hypot(X[a] - X[i], Y[b] - Y[j], Z[c] - Z[k]) * 0.5 + 3
        for (let w = k; w <= c; w++)
          for (let v2 = j; v2 <= b; v2++)
            for (let u = i; u <= a; u++) F[id(u, v2, w)] = abs(v) > R ? v : ev(u, v2, w)
      }
  const at = new Int32Array(nx * ny * nz).fill(-1),
    pos = [],
    idx = []
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let n = 0,
          x = 0,
          y = 0,
          z = 0,
          neg = 0
        for (let c = 0; c < 8; c++) if (F[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))] < 0) neg++
        if (!neg || neg === 8) continue
        for (let a = 0; a < 8; a++)
          for (const e of [1, 2, 4]) {
            if (a & e) continue
            const b = a | e,
              u = F[id(i + (a & 1), j + ((a >> 1) & 1), k + (a >> 2))],
              v = F[id(i + (b & 1), j + ((b >> 1) & 1), k + (b >> 2))]
            if (u < 0 === v < 0) continue
            const t = u / (u - v),
              g = (A, o, s) => A[o + (a & s ? 1 : 0)] + (e === s ? t * (A[o + 1] - A[o]) : 0)
            x += g(X, i, 1)
            y += g(Y, j, 2)
            z += g(Z, k, 4)
            n++
          }
        at[id(i, j, k)] = pos.length / 3
        pos.push(x / n, y / n, z / n)
      }
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const a = F[id(i, j, k)] < 0
        const quad = (q, r, s, t, flip) => {
          q = at[q]
          r = at[r]
          s = at[s]
          t = at[t]
          if (min(q, r, s, t) < 0) return
          flip ? idx.push(q, s, r, q, t, s) : idx.push(q, r, s, q, s, t)
        }
        if (a !== F[id(i + 1, j, k)] < 0)
          quad(id(i, j - 1, k - 1), id(i, j, k - 1), id(i, j, k), id(i, j - 1, k), !a)
        if (a !== F[id(i, j + 1, k)] < 0)
          quad(id(i - 1, j, k - 1), id(i - 1, j, k), id(i, j, k), id(i, j, k - 1), !a)
        if (a !== F[id(i, j, k + 1)] < 0)
          quad(id(i - 1, j - 1, k), id(i, j - 1, k), id(i, j, k), id(i - 1, j, k), !a)
      }
  return { pos: new Float32Array(pos), idx: new Uint32Array(idx) }
}

const steps = (a, b, h) => {
  const o = []
  let x = a
  while (x < b) {
    o.push(x)
    x += typeof h === 'function' ? h(x) : h
  }
  o.push(x)
  return o
}

function split(g, here) {
  const pos = [...g.pos],
    mid = new Map(),
    idx = [],
    I = g.idx
  const half = (a, b) => {
    const k = min(a, b) * 2e6 + max(a, b)
    if (mid.has(k)) return mid.get(k)
    const p = [0, 1, 2].map(i => (pos[a * 3 + i] + pos[b * 3 + i]) / 2)
    let v = -1
    if (here(p)) {
      v = pos.length / 3
      pos.push(...p)
    }
    mid.set(k, v)
    return v
  }
  for (let t = 0; t < I.length; t += 3) {
    let a = I[t],
      b = I[t + 1],
      c = I[t + 2],
      x = half(a, b),
      y = half(b, c),
      z = half(c, a)
    const n = (x >= 0) + (y >= 0) + (z >= 0)
    if (!n) {
      idx.push(a, b, c)
      continue
    }
    if (n === 3) {
      idx.push(a, x, z, x, b, y, z, y, c, x, y, z)
      continue
    }
    while (n === 1 ? x < 0 : z >= 0) {
      ;[a, b, c] = [b, c, a]
      ;[x, y, z] = [y, z, x]
    }
    if (n === 1) idx.push(a, x, c, x, b, c)
    else idx.push(x, b, y, a, x, y, a, y, c)
  }
  g.pos = new Float32Array(pos)
  g.idx = new Uint32Array(idx)
}

export function arm(fine = 1) {
  const s = 1.45 / fine,
    g = nets(
      flesh,
      steps(-66, 92, s),
      steps(-584, 200, y => (y > -26 ? s * 0.97 : min(6 / fine, s + (-26 - y) * 0.045))),
      steps(-64, 66, s)
    )
  for (let k = 0; k < 2; k++)
    split(
      g,
      p =>
        p[1] > 70
        && DIGITS.some(d => {
          if (!near(p, d)) return false
          const q = straight(p, d),
            i = nailIn(q[0], q[1], d.nail)
          return q[2] > 0.8 && i > (k ? -1.7 : -3.2) && i < (k ? 1.7 : 3.4) && q[1] > d.nail.root - 3.5
        })
    )
  const n = g.pos.length / 3
  const nor = new Float32Array(n * 3),
    si = new Uint16Array(n * 4),
    sw = new Float32Array(n * 4),
    on = new Uint8Array(n),
    own = new Uint8Array(n)
  for (let v = 0; v < n; v++) {
    const p = [g.pos[v * 3], g.pos[v * 3 + 1], g.pos[v * 3 + 2]],
      e = 0.7
    let d = flesh(p),
      N
    for (let k = 0; k < 2; k++) {
      N = norm(
        [0, 1, 2].map(i => {
          const a = [...p],
            b = [...p]
          a[i] += e
          b[i] -= e
          return flesh(a) - flesh(b)
        })
      )
      for (let i = 0; i < 3; i++) p[i] -= N[i] * clamp(d, -1.5, 1.5) * 0.8
      d = flesh(p)
    }
    g.pos.set(p, v * 3)
    nor.set(N, v * 3)
    let best = 1e9,
      next = 1e9,
      D = DIGITS[0],
      di = 0
    if (p[1] > 10)
      DIGITS.forEach((c, i) => {
        if (!near(p, c)) return
        const s = digit(p, c)
        if (s < best) {
          next = best
          best = s
          D = c
          di = i
        } else if (s < next) next = s
      })
    const w = [],
      f = ss(p[1], -190, -8),
      el = ss(p[1], -300, -222),
      al = straight(p, D)[1]
    on[v] = di
    own[v] =
      best < 9
        ? 255
          * max(ss(next - best, 0.3, di ? 4 : 7), di ? ss(al, 24, 36) : ss(al, 52, 62))
          * (1 - ss(best, di ? 1.2 : 1.6, di ? 4.5 : 6))
          * ss(al, di ? 5 : 33, di ? 17 : 47)
        : 0
    if (p[1] < -20) w.push([0, 1 - el], [1, el * (1 - f)], [2, el * f])
    else if (best < (di ? 5 : 6)) {
      const reach = di ? [9, 5.2, 4.2] : [17, 7.5, 5.6],
        b = D.b.map(b => into(p, b)),
        t = [0, 1, 2].map(i => ss(b[i][1], -reach[i] * (di ? 0.9 : 0.6), reach[i] * 1.1)),
        soft = 1 - ss(best, 2, di ? 5 : 6)
      const a = t[0] * soft,
        c = a * t[1],
        h = c * t[2]
      w.push([2, 1 - a], [3 + di * 3, a - c], [4 + di * 3, c - h], [5 + di * 3, h])
    } else w.push([2, 1])
    w.sort((a, b) => b[1] - a[1])
    const sum = w.reduce((a, b) => a + b[1], 0)
    w.forEach(([b, k], i) => {
      si[v * 4 + i] = b
      sw[v * 4 + i] = k / sum
    })
  }
  return { pos: g.pos, nor, idx: g.idx, si, sw, on, own }
}

export function unroll(pos, nor, on, own) {
  const n = on.length,
    a = new Float32Array(n * 2),
    b = new Float32Array(n * 3),
    mix = new Float32Array(n * 2),
    q = new Float32Array(n * 3)
  for (let v = 0; v < n; v++) {
    const x = pos[v * 3],
      y = pos[v * 3 + 1],
      z = pos[v * 3 + 2],
      D = DIGITS[on[v]],
      nz = nor[v * 3 + 2],
      nx = nor[v * 3],
      side = sign(nx) * abs(nx) ** 1.6
    a[v * 2] = x + side * max(0, 8 - z) * 0.7
    a[v * 2 + 1] = x + side * max(0, z + 14) * 0.7
    const arm = y < 10,
      wa = ss(-y, 8, 26)
    let wb = own[v] / 255,
      back,
      front,
      long,
      turn
    if (arm) {
      const [w, h] = armAt(y),
        R0 = (w + h) * 0.5 + 6 * ss(-y, 60, 200),
        R = R0 < 29 ? R0 : 29 + 8 * Math.tanh((R0 - 29) / 8)
      back = atan2(x, z) * R
      front = atan2(x, -z) * R
      long = y
      wb = wa
      turn = lerp(-nz, -z / hypot(x, z), wa)
    } else {
      const s = straight([x, y, z], D),
        al = s[1],
        cap = clamp((al - D.s0) / D.T, 0, 0.995),
        r = max(0.8, (D.W(al) + (D.U(al) + D.O(al)) / 2) * 0.5 * (1 - cap ** 2.5) ** 0.4)
      q.set(s, v * 3)
      back = atan2(s[0], s[2]) * r
      front = atan2(s[0], -s[2]) * r
      long = al > D.s0 ? D.s0 + D.T * Math.asin(cap) * 0.93 : al
      turn = lerp(-nz, atan2(-s[2], abs(s[0])), wb)
    }
    b.set([back, front, long], v * 3)
    mix.set([wb, ss(turn, -0.06, 0.32)], v * 2)
  }
  return { a, b, mix, q }
}

export function nail(i) {
  const D = DIGITS[i],
    b = D.b[2],
    n = D.nail,
    W = n.w,
    sag = W * (i ? 0.36 : 0.31),
    R = (W * W + sag * sag) / (2 * sag),
    pos = [],
    idx = [],
    uv = [],
    a = 34,
    c = 36,
    rows = c + 4,
    h0 = D.U(D.s0),
    slope = (D.U(D.s0 - 6) - h0) / 6
  for (let v = 0; v < rows; v++)
    for (let u = 0; u <= a; u++) {
      const s = (u / a) * 2 - 1,
        t = min(1, v / c),
        lip = max(0, v - c),
        e = abs(s)
      const x = s * W * (1.045 + 0.015 * t - 0.1 * (1 - t) ** 6),
        y = lerp(n.root + 3.6 * e ** 2.3, n.tip - 3.1 * e ** 2.2, t),
        o = y - D.s0,
        line = y < D.s0 ? D.U(y) : h0 - slope * o - (o * o) / 85
      let z =
          line
          + (i ? 0.34 : 0.46)
          - (R - sqrt(R * R - min(R * R, x * x)))
          - 1.05 * (1 - ss(t, 0, 0.11))
          - 1.0 * ss(e, 0.86, 1) * (1 - ss(t, 0.72, 0.95)),
        q = y
      if (lip) {
        z -= [0, 0.3, 0.62, 0.66][lip]
        q -= [0, -0.06, 0.05, 1.6][lip]
      }
      const l = [x, q - D.D, z]
      pos.push(...[0, 1, 2].map(k => b.p[k] + l[0] * b.x[k] + l[1] * b.y[k] + l[2] * b.z[k]))
      uv.push(s, t + lip * 0.05)
    }
  for (let v = 0; v < rows - 1; v++)
    for (let u = 0; u < a; u++) {
      const p = v * (a + 1) + u,
        q = p + a + 1
      idx.push(p, p + 1, q, q, p + 1, q + 1)
    }
  return { pos, idx, uv }
}
