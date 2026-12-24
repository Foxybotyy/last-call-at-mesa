import * as T from 'three'
import { box, soft, cyl, rod, curve, panel, mesh, group, rng, std } from '../engine/model.js'
import { sheet, plate, lathe, letters, strut, bolt, solid } from '../engine/shape.js'
import { print, centred } from './print.js'

const PI = Math.PI,
  TAU = PI * 2,
  { sin, cos, abs, exp, max, min, sqrt, hypot, round, sign } = Math

const ss = (a, b, x) => {
    const t = min(1, max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)
  },
  hill = (x, w) => exp(-((x / w) ** 2)),
  mix = (a, b, t) => a + (b - a) * t

const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)
const P3 = p => new T.Vector3(...p)

function section(pts) {
  const c = new T.CatmullRomCurve3(
    pts.map(p => new T.Vector3(p[0], p[1], 0)),
    false,
    'centripetal'
  )
  c.arcLengthDivisions = 500
  const L = c.getLength(),
    memo = new Map()
  return {
    L,
    at(s) {
      s = min(1, max(0, s))
      let q = memo.get(s)
      if (!q) {
        const p = c.getPointAt(s),
          t = c.getTangentAt(s)
        memo.set(s, (q = [p.x, p.y, t.y, -t.x]))
      }
      return q
    }
  }
}

function squab(
  g,
  M,
  sec,
  { s0, s1, half = 0.752, R = 0.036, sag, puff = 0.0105, centre, rows = [14, 54, 26] }
) {
  const zones = [
      [-half, -0.592, 0],
      [-0.592, -0.078, 1],
      [-0.078, 0.078, 0],
      [0.078, 0.592, 1],
      [0.592, half, 0]
    ],
    K = 8
  const at = (z, s, d = 0) => {
    const [x, y, nx, ny] = sec.at(s),
      e = max(0, (abs(z) - (half - R)) / R),
      q = d - R * (1 - sqrt(max(0, 1 - min(1, e) ** 2))) - sag(z, s, x, y)
    return [x + nx * q, y + ny * q, z]
  }
  const edge = (d, w) => sqrt(1 - (1 - min(1, max(0, d) / w)) ** 2)
  for (const [a, b, cloth] of zones) {
    const zs = []
    const n = cloth ? K * 10 : 22
    for (let i = 0; i <= n; i++) zs.push(a + ((b - a) * i) / n)
    if (!cloth)
      for (const e of [a, b])
        for (const k of [0.002, 0.005, 0.009, 0.014, 0.02, 0.027]) zs.push(e === a ? a + k : b - k)
    zs.sort((p, q) => p - q)
    const ys = [
      ...new Set([
        ...steps(s0, s0 + 0.03, 5),
        ...steps(s0 + 0.03, s1 - 0.03, rows[1]),
        ...steps(s1 - 0.03, s1, 5)
      ])
    ]
    const lift = (z, s) => {
      const w =
        edge(min(z - a + (a < -0.7 ? 1 : 0), b - z + (b > 0.7 ? 1 : 0)), cloth ? 0.012 : 0.022)
        * edge(min(s - s0, s1 - s) * sec.L, 0.016)
      if (!cloth)
        return -0.005 + w * (0.013 + 0.0016 * sin(s * 34 + z * 19) * sin(z * 41) * ss(0.02, 0.06, b - z))
      const f = (((z - a) / (b - a)) * K) % 1,
        c = max(0, 1 - abs(2 * f - 1) ** 2.4) ** 0.6
      return -0.005 + w * (0.004 + puff * c + 0.0011 * sin(s * 120 + z * 60 + 3 * sin(z * 31)) * (1 - c))
    }
    sheet(g, cloth ? M.weave : M.saddle, zs, ys, (z, s) => at(z, s, lift(z, s)), {
      uv: (z, s) => [z / 0.16, (s * sec.L) / 0.16]
    })
  }
  const wide = [
    ...steps(-half, -half + R, 9),
    ...steps(-half + R, half - R, 56).slice(1),
    ...steps(half - R, half, 9).slice(1)
  ]
  for (const [a, b, n] of [
    [0, s0, rows[0]],
    [s1, 1, rows[2]]
  ])
    if (b - a > 0.004)
      sheet(g, M.saddle, wide, steps(a, b, n), (z, s) =>
        at(
          z,
          s,
          -0.005
            + 0.007 * edge((a ? s - a : b - s) * sec.L, 0.02)
            + 0.0012 * sin(z * 47 + s * 30) * sin(z * 13) * ss(0, 0.03, abs(a ? s - a : b - s))
        )
      )
  for (const s of [-1, 1])
    sheet(g, M.saddle, steps(0, 1, 70), steps(0, 1, 6), (u, v) => {
      const p = at(s * half, u, -0.005)
      return [mix(p[0], centre[0], v), mix(p[1], centre[1], v), s * (half + 0.006 * sin(v * PI))]
    })
  const cord = (f, n) => {
    curve(
      g,
      M.trimDark,
      Array.from({ length: n + 1 }, (_, i) => f(i / n, 0.0022)),
      0.0036,
      n * 4,
      7
    )
  }
  for (const z of [-0.592, -0.078, 0.078, 0.592]) {
    cord((t, d) => at(z, mix(s0, s1, t), d - 0.001), 34)
    const e = abs(z) > 0.3 ? sign(z) * 0.01 : -sign(z) * 0.01,
      N = round(((s1 - s0) * sec.L) / 0.0085)
    for (let i = 1; i < N; i++) {
      const t = s0 + ((s1 - s0) * i) / N,
        p = at(z + e, t - 0.0022 / sec.L, 0.0052),
        q = at(z + e, t + 0.0022 / sec.L, 0.0052)
      strut(g, M.thread, p, q, 0.0012, 0.001)
    }
  }
  for (const s of [s0, s1])
    if (s > 0.01 && s < 0.99) cord((t, d) => at(mix(-half + 0.004, half - 0.004, t), s, d), 70)
  return at
}

function strap(g, m, pts, w, { fold = 0 } = {}) {
  const c = new T.CatmullRomCurve3(
      pts.map(p => P3(p.p)),
      false,
      'centripetal'
    ),
    n = pts.length * 7,
    L = c.getLength(),
    B = []
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      q = t * (pts.length - 1),
      k = min(pts.length - 2, Math.floor(q)),
      up = P3(pts[k].n)
        .lerp(P3(pts[k + 1].n), q - k)
        .normalize(),
      tan = c.getTangent(t),
      b = tan.clone().cross(up).normalize(),
      p = c.getPoint(t)
    B.push([p, b, b.clone().cross(tan).normalize()])
  }
  for (const d of [0, 0.0014])
    sheet(
      g,
      m,
      steps(0, n, n),
      steps(0, 1, 4),
      (i, v) => {
        const [p, b, u] = B[i],
          e = (v - 0.5) * w,
          h = d + 0.001 * (1 - (2 * v - 1) ** 2) + fold * sin(i * 0.7) * (v - 0.5)
        return [p.x + b.x * e + u.x * h, p.y + b.y * e + u.y * h, p.z + b.z * e + u.z * h]
      },
      { uv: (i, v) => [(v * w) / 0.05, ((i / n) * L) / 0.05] }
    )
}

function dial(g, M, x, y, r, draw, { angle, seed = 1, hand = 0.8, size = 512 } = {}) {
  const face = print(size, size, draw, { seed, age: 0.12, rough: 0.72 })
  const f = mesh(g, new T.CircleGeometry(r, 56), face, x, y, 0.001)
  f.castShadow = false
  if (angle !== undefined) {
    const n = group(g, '', x, y, 0.0042)
    n.rotation.z = -angle
    const s = new T.Shape()
    s.moveTo(-r * 0.16, -r * 0.026)
    s.lineTo(r * hand, -r * 0.008)
    s.lineTo(r * hand, r * 0.008)
    s.lineTo(-r * 0.16, r * 0.026)
    solid(n, M.orange, s, 0, 0, 0, 0.0012, { edge: 0.0002 })
    lathe(
      n,
      M.black,
      [
        [0, 0.004],
        [r * 0.09, 0.0036],
        [r * 0.115, 0.0016],
        [r * 0.12, -0.002]
      ],
      0,
      0,
      0,
      26,
      'z'
    )
  }
  lathe(
    g,
    M.chrome,
    [
      [r - 0.001, 0.0005],
      [r + 0.0002, 0.0085],
      [r + 0.0024, 0.0108],
      [r + 0.0046, 0.0096],
      [r + 0.0052, 0.007]
    ],
    x,
    y,
    0,
    56,
    'z'
  )
  const d = sheet(
    g,
    M.lampGlass,
    steps(0, 1, 48),
    steps(0, 1, 8),
    (u, v) => [x + r * v * cos(u * TAU), y + r * v * sin(u * TAU), 0.0098 - 0.003 * v * v],
    { closed: true }
  )
  d.renderOrder = 2
  d.castShadow = false
}

const gauge =
  (W, { from, to, n, minor = 1, text, label, red, sub }) =>
  c => {
    c.fillStyle = '#0b0c0d'
    c.fillRect(0, 0, W, W)
    const g = c.createRadialGradient(W / 2, W * 0.42, 0, W / 2, W / 2, W * 0.55)
    g.addColorStop(0, 'rgba(60,62,60,.40)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    c.fillStyle = g
    c.fillRect(0, 0, W, W)
    const ink = '#dcdccb'
    c.translate(W / 2, W / 2)
    c.strokeStyle = ink
    c.lineCap = 'butt'
    for (let i = 0; i <= n * minor; i++) {
      const a = from + ((to - from) * i) / (n * minor),
        big = i % minor === 0,
        q = W * (big ? 0.355 : 0.392)
      c.lineWidth = big ? W * 0.011 : W * 0.0055
      c.beginPath()
      c.moveTo(cos(a) * q, sin(a) * q)
      c.lineTo(cos(a) * W * 0.435, sin(a) * W * 0.435)
      c.stroke()
    }
    if (red) {
      c.strokeStyle = '#c6381e'
      c.lineWidth = W * 0.022
      c.beginPath()
      c.arc(0, 0, W * 0.448, red[0], red[1])
      c.stroke()
    }
    text.forEach((t, i) => {
      if (t === '') return
      const a = from + ((to - from) * i) / (text.length - 1)
      centred(
        c,
        t,
        cos(a) * W * 0.285,
        sin(a) * W * 0.285,
        `bold ${(W * (text.length > 5 ? 0.066 : 0.1)) | 0}px Arial`,
        ink
      )
    })
    centred(c, label, 0, W * 0.15, `bold ${(W * 0.062) | 0}px Arial`, ink, '1px')
    sub?.(c, W, ink)
    c.setTransform(1, 0, 0, 1, 0, 0)
  }

export function cabin(A, g, { P, on, seed, wx, W }) {
  const M = A.mat,
    r = rng(seed * 131 + 5)
  M.thread ??= std(0xc09a68, 0.8)
  seats(A, g, M, r)
  dashboard(A, g, M, P, r, wx)
  wheel(A, g, M)
  for (const s of [-1, 1]) door(on(s), M, P, s)
  floor(A, g, M, P, r)
  roof(A, g, M, P, W)
  leavings(A, g, M, r)
}

let cushion, backrest

function seats(A, g, M, r) {
  const C = section([
      [0.07, 0.585],
      [0.118, 0.606],
      [0.146, 0.67],
      [0.151, 0.75],
      [0.137, 0.818],
      [0.09, 0.853],
      [0.01, 0.861],
      [-0.1, 0.853],
      [-0.22, 0.843],
      [-0.33, 0.838],
      [-0.425, 0.83]
    ]),
    find = (q, f) => {
      for (let s = 0; s <= 1; s += 0.004) if (f(...q.at(s))) return s
    }
  const c0 = find(C, (x, y) => y > 0.826),
    B = section([
      [-0.292, 0.8],
      [-0.316, 0.862],
      [-0.35, 1.0],
      [-0.386, 1.14],
      [-0.418, 1.262],
      [-0.446, 1.312],
      [-0.488, 1.33],
      [-0.53, 1.31],
      [-0.55, 1.245],
      [-0.548, 1.05],
      [-0.54, 0.82]
    ]),
    b0 = find(B, (x, y) => y > 0.9),
    b1 = find(B, (x, y) => y > 1.262)
  cushion = squab(g, M, C, {
    s0: c0,
    s1: 0.985,
    centre: [-0.12, 0.72],
    rows: [16, 56, 2],
    sag: (z, s, x) =>
      0.024 * hill(z + 0.38, 0.19) * hill(x + 0.17, 0.18)
      + 0.007 * hill(z - 0.36, 0.2) * hill(x + 0.17, 0.17)
      + 0.006 * hill(z + 0.7, 0.07) * hill(x - 0.02, 0.2)
  })
  backrest = squab(g, M, B, {
    s0: b0,
    s1: b1,
    centre: [-0.45, 1.05],
    rows: [6, 48, 40],
    puff: 0.0095,
    sag: (z, s, x, y) =>
      (0.013 * hill(z + 0.38, 0.17) * hill(y - 1.02, 0.15)
        + 0.004 * hill(z - 0.36, 0.2) * hill(y - 1.02, 0.15))
      * (s < 0.55 ? 1 : 0)
  })
  const up = (at, z, s, d = 0.0095) => {
    const p = at(z, s, d),
      q = at(z, s, d + 0.01)
    return { p, n: [q[0] - p[0], q[1] - p[1], 0] }
  }
  {
    const z0 = -0.668,
      sm = 0.565,
      hl = 0.105,
      hw = 0.0125,
      lens = (t, k) => [
        z0 + 0.007 * sin(t * 5) + k * hw * sin(PI * t) ** 0.8 * (1 + 0.25 * sin(t * 23)),
        sm + (t - 0.5) * hl * 2
      ]
    sheet(g, M.foam, steps(0, 1, 60), steps(-1, 1, 8), (t, k) => {
      const [z, s] = lens(t, k)
      return cushion(
        z,
        s,
        0.0092 + 0.0016 * sin(t * 190 + k * 9) * sin(k * 31 + t * 67) - 0.0012 * (1 - k * k)
      )
    })
    for (const k of [-1, 1])
      curve(
        g,
        M.saddle,
        steps(0, 1, 44).map(t => {
          const [z, s] = lens(t, k * 1.02)
          return cushion(z, s, 0.0098 + 0.0022 * sin(PI * t) * (1 + 0.4 * sin(t * 17 + k)))
        }),
        0.0021,
        120,
        7
      )
    const tp = (z1, s1, w, l, a, q) => {
      sheet(g, M.tape, steps(-0.5, 0.5, 26), steps(-0.5, 0.5, 14), (u, v) => {
        const z = u * l,
          m = v * w,
          e = abs(u) > 0.44 ? 0.0015 * sin(v * 31 + q) : 0,
          lift = q === 2 && u > 0.33 ? (u - 0.33) ** 2 * 0.62 : 0
        return cushion(
          z1 + z * cos(a) - m * sin(a) + e,
          s1 + (z * sin(a) + m * cos(a)) / 0.8,
          0.0104 + 0.0007 * sin(u * 70 + v * 13 + q) * sin(v * 9) + lift
        )
      })
    }
    tp(-0.665, 0.69, 0.047, 0.125, 0.1, 1)
    tp(-0.672, 0.742, 0.047, 0.118, -0.07, 2)
  }
  const buckle = (z, s, a) => {
    const { p, n } = up(cushion, z, s, 0.011),
      k = group(g, '', ...p)
    k.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), P3(n).normalize())
    k.rotateY(a)
    soft(k, M.chrome, 0, 0.012, 0, 0.066, 0.021, 0.05, 0.005)
    soft(k, M.brushedUp, -0.004, 0.0232, 0, 0.046, 0.0025, 0.04, 0.001)
    soft(k, M.black, 0.018, 0.0238, 0, 0.018, 0.0035, 0.03, 0.0012)
    soft(k, M.gripRed, 0.018, 0.0252, 0, 0.013, 0.0035, 0.022, 0.0012)
    box(k, M.black, -0.033, 0.012, 0, 0.002, 0.006, 0.04)
    return k
  }
  const lay = (pts, w = 0.047) =>
    strap(
      g,
      M.web,
      pts.map(([z, s, d, n]) => (n ? { p: d, n } : up(cushion, z, s, d ?? 0.0098))),
      w
    )
  lay([
    [-0.66, 0.985, 0.016],
    [-0.64, 0.93],
    [-0.6, 0.86],
    [-0.548, 0.8],
    [-0.5, 0.745],
    [-0.462, 0.7]
  ])
  buckle(-0.452, 0.672, 0.62)
  lay([
    [-0.15, 0.99, 0.016],
    [-0.158, 0.94],
    [-0.176, 0.88],
    [-0.205, 0.83],
    [-0.236, 0.79]
  ])
  {
    const { p, n } = up(cushion, -0.252, 0.765, 0.0115),
      k = group(g, '', ...p)
    k.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), P3(n).normalize())
    k.rotateY(0.45)
    plate(k, M.chrome, 0.012, 0.004, 0, 0.044, 0.04, 0.0026, {
      rx: -PI / 2,
      r: 0.007,
      edge: 0.0006,
      holes: [[-0.006, 0, 0.01, 0.026, 0.003]]
    })
    plate(k, M.chrome, 0.048, 0.004, 0, 0.036, 0.022, 0.0022, {
      rx: -PI / 2,
      r: 0.003,
      edge: 0.0006,
      holes: [[0.004, 0, 0.012, 0.012, 0.002]]
    })
  }
  lay([
    [0.15, 0.99, 0.016],
    [0.156, 0.94],
    [0.17, 0.88],
    [0.196, 0.835]
  ])
  buckle(0.208, 0.805, 1.1)
  lay([
    [0.66, 0.985, 0.016],
    [0.655, 0.93],
    [0.64, 0.88],
    [0.634, 0.85]
  ])
  buckle(0.632, 0.822, 1.52)
  box(g, M.under, -0.13, 0.566, 0, 0.42, 0.022, 1.44)
  for (const z of [-0.56, -0.18, 0.18, 0.56]) {
    strut(g, M.trimDark, [0.1, 0.545, z], [-0.34, 0.545, z], 0.018, 0.03)
    for (const x of [0.09, -0.33]) bolt(g, M.zinc, x, 0.558, z + 0.022, 0.008)
  }
  soft(g, M.dull, 0.128, 0.585, -0.62, 0.05, 0.012, 0.022, 0.004)
}

function dashboard(A, g, M, P, r, wx) {
  const S = section([
      [0.938, 1.12],
      [0.9, 1.138],
      [0.83, 1.15],
      [0.75, 1.156],
      [0.69, 1.156],
      [0.655, 1.149],
      [0.638, 1.132],
      [0.64, 1.114],
      [0.66, 1.104],
      [0.69, 1.102]
    ]),
    H = 0.826,
    lim = z => wx(min(0.84, abs(z)), 1.15) - 0.03
  const zs = [
    ...steps(-H, -H + 0.03, 6),
    ...steps(-H + 0.03, H - 0.03, 110).slice(1),
    ...steps(H - 0.03, H, 6).slice(1)
  ]
  sheet(g, M.sunned, zs, steps(0, 1, 46), (z, s) => {
    const [x, y, nx, ny] = S.at(s),
      hood = ss(-0.75, -0.66, z) * ss(-0.05, -0.14, z),
      e = max(0, (abs(z) - (H - 0.03)) / 0.03),
      q = -0.02 * (1 - sqrt(max(0, 1 - e * e))) + 0.001 * sin(z * 23 + x * 40) * sin(x * 31),
      k = (x - 0.638) / 0.3,
      X = 0.638 + k * (lim(z) - 0.638) - hood * 0.02 * ss(0.35, 0, k),
      front = ss(0.45, 0.08, k)
    return [X + nx * q, y + ny * q + hood * 0.017 * front - 0.006 * (1 - hood) * front, z]
  })
  for (const s of [-1, 1])
    sheet(g, M.sunned, steps(0, 1, 30), [0, 1], (u, v) => {
      const [x, y] = S.at(u)
      return [mix(x, 0.75, v) - 0.012 * (1 - v), mix(y, 1.11, v) - 0.018 * (1 - v), s * (H - 0.001)]
    })
  for (let i = 0; i < 13; i++)
    soft(g, M.black, 0.77 + 0.0085 * (i % 2), 1.1562, -0.066 + 0.011 * i + 0.0, 0.07, 0.0016, 0.004, 0.0006)
  for (const z of [-0.4, 0.4])
    for (let i = 0; i < 9; i++)
      soft(g, M.black, 0.868, 1.1455, z - 0.13 + 0.0325 * i, 0.016, 0.004, 0.026, 0.0015)
  const f = group(g, '', 0.676, 1.01, 0, -PI / 2)
  f.rotation.order = 'YXZ'
  f.rotation.x = -0.13
  plate(f, P, 0, 0, -0.004, 1.64, 0.196, 0.012, { r: 0.012, edge: 0.004 })
  const cx = -0.395,
    big = [
      [-0.165, 0.0],
      [-0.036, 0.0]
    ],
    small = [
      [0.075, 0.034],
      [0.075, -0.034],
      [0.147, 0.034],
      [0.147, -0.034]
    ]
  plate(f, M.black, cx, 0.002, 0.0035, 0.52, 0.164, 0.006, { r: 0.014, edge: 0.001 })
  plate(f, M.brushedUp, cx, 0.002, 0.0125, 0.548, 0.178, 0.009, {
    r: 0.02,
    edge: 0.0028,
    steps: 12,
    holes: [
      ...big.map(([x, y]) => [x, y, 0.118, 0.118, 0.059]),
      ...small.map(([x, y]) => [x, y, 0.06, 0.06, 0.03]),
      [-0.243, 0.045, 0.02, 0.02, 0.01],
      [-0.243, -0.045, 0.02, 0.02, 0.01]
    ]
  })
  plate(f, M.chrome, cx, 0.002, 0.0085, 0.562, 0.192, 0.006, {
    r: 0.026,
    edge: 0.002,
    holes: [[0, 0, 0.546, 0.176, 0.019]]
  })
  const d = group(f, '', cx, 0.002, 0.0075),
    A0 = (150 / 180) * PI,
    A1 = (390 / 180) * PI
  dial(
    d,
    M,
    -0.165,
    0,
    0.0555,
    gauge(1024, {
      from: A0,
      to: A1,
      n: 10,
      minor: 4,
      text: ['0', '10', '20', '30', '40', '50', '60', '70', '80', '90', '100'],
      label: 'MPH',
      sub: (c, w, ink) => {
        c.fillStyle = '#050505'
        c.fillRect(-w * 0.155, w * 0.215, w * 0.31, w * 0.078)
        const n = '084173'
        for (let i = 0; i < 6; i++) {
          c.fillStyle = i === 5 ? '#d9d6c8' : '#17181a'
          c.fillRect(-w * 0.15 + i * w * 0.0505, w * 0.22, w * 0.046, w * 0.068)
          centred(
            c,
            n[i],
            -w * 0.127 + i * w * 0.0505,
            w * 0.256 + (i === 5 ? w * 0.008 : 0),
            `bold ${(w * 0.056) | 0}px Arial`,
            i === 5 ? '#141414' : ink
          )
        }
        centred(c, 'UNLEADED  OR  REGULAR', 0, -w * 0.12, `${(w * 0.026) | 0}px Arial`, '#8f9084')
      }
    }),
    { angle: A0 - 0.02, seed: 41, size: 1024 }
  )
  dial(
    d,
    M,
    -0.036,
    0,
    0.0555,
    gauge(1024, {
      from: -PI / 2,
      to: 1.5 * PI,
      n: 12,
      minor: 5,
      text: [],
      label: '',
      sub: (c, w, ink) => {
        for (let i = 1; i <= 12; i++) {
          const a = (i / 12) * TAU - PI / 2
          centred(c, '' + i, cos(a) * w * 0.292, sin(a) * w * 0.292, `bold ${(w * 0.078) | 0}px Arial`, ink)
        }
        centred(c, 'QUARTZ', 0, w * 0.13, `${(w * 0.036) | 0}px Arial`, '#8f9084')
      }
    }),
    { seed: 42, size: 1024 }
  )
  {
    const h = group(d, '', -0.036, 0, 0.0052)
    for (const [t, l, w] of [
      [(6 + 52 / 60) / 12, 0.028, 0.0042],
      [52 / 60, 0.043, 0.003]
    ]) {
      const q = group(h, '', 0, 0, l > 0.04 ? 0.0012 : 0)
      q.rotation.z = -t * TAU + PI / 2
      soft(q, M.paper, l / 2 - 0.004, 0, 0, l, w, 0.0009, 0.0003)
    }
    cyl(h, M.black, 0, 0, 0.0015, 0.004, 0.004, 0.004, 18).rotation.x = PI / 2
  }
  for (const [[x, y], o, a, k] of [
    [small[0], { text: ['E', '', 'F'], label: 'FUEL' }, 0.18, 43],
    [small[1], { text: ['C', '', 'H'], label: 'TEMP', red: [-0.42, -0.08] }, 0.34, 44],
    [small[2], { text: ['0', '', '60'], label: 'OIL' }, 0.02, 45],
    [small[3], { text: ['-', '', '+'], label: 'AMP' }, 0.5, 46]
  ])
    dial(d, M, x, y, 0.027, gauge(512, { from: -PI * 0.84, to: -PI * 0.16, n: 4, minor: 2, ...o }), {
      angle: mix(-PI * 0.84, -PI * 0.16, a),
      seed: k,
      hand: 0.72
    })
  const knob = (x, y, q, l = 0.018, m = M.black) => {
    lathe(
      f,
      m,
      [
        [0, l + 0.013],
        [q * 0.86, l + 0.012],
        [q, l + 0.008],
        [q * 0.95, 0.018],
        [q * 0.6, 0.014],
        [q * 0.6, 0.006]
      ],
      x,
      y,
      0,
      28,
      'z'
    )
    lathe(
      f,
      M.chrome,
      [
        [0, l + 0.0142],
        [q * 0.52, l + 0.0138],
        [q * 0.6, l + 0.0125]
      ],
      x,
      y,
      0,
      28,
      'z'
    )
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU
      box(f, m, x + q * 0.97 * cos(a), y + q * 0.97 * sin(a), l + 0.002, 0.0016, 0.0016, 0.013, 0)
    }
  }
  knob(cx - 0.243, 0.047, 0.0098)
  lathe(
    f,
    M.chrome,
    [
      [0.0, 0.03],
      [0.0135, 0.03],
      [0.016, 0.027],
      [0.0165, 0.014],
      [0.0205, 0.012],
      [0.021, 0.006]
    ],
    cx - 0.243,
    -0.043,
    0,
    32,
    'z'
  )
  const X = 0.075
  plate(f, M.chrome, X, 0.047, 0.0065, 0.214, 0.074, 0.01, {
    r: 0.007,
    edge: 0.002,
    holes: [[0, 0.01, 0.122, 0.03, 0.003]]
  })
  panel(
    f,
    print(
      1024,
      256,
      (c, w, h) => {
        const q = c.createLinearGradient(0, 0, 0, h)
        q.addColorStop(0, '#15130e')
        q.addColorStop(1, '#2a2418')
        c.fillStyle = q
        c.fillRect(0, 0, w, h)
        ;['54', '60', '70', '80', '100', '120', '140', '160'].forEach((t, i) => {
          const x = 70 + (i * (w - 140)) / 7
          centred(c, t, x, h * 0.34, 'bold 66px Arial', '#d8c78e')
          c.fillStyle = '#d8c78e'
          c.fillRect(x - 3, h * 0.58, 6, 40)
        })
        for (let i = 0; i < 36; i++) {
          c.fillStyle = '#8d8159'
          c.fillRect(70 + (i * (w - 140)) / 35 - 1, h * 0.66, 3, 20)
        }
        centred(c, 'A M   K C', w * 0.5, h * 0.9, 'bold 34px Arial', '#a4966a', '6px')
      },
      { seed: 47, age: 0.06 }
    ),
    X,
    0.057,
    0.0045,
    0.124,
    0.032
  )
  box(f, M.orange, X + 0.021, 0.057, 0.0052, 0.0016, 0.03, 0.001)
  for (const e of [-1, 1]) {
    lathe(
      f,
      M.chrome,
      [
        [0.0165, 0.011],
        [0.0175, 0.013],
        [0.0165, 0.0155],
        [0.0125, 0.016]
      ],
      X + e * 0.084,
      0.053,
      0,
      36,
      'z'
    )
    knob(X + e * 0.084, 0.053, 0.0125, 0.024, M.trimDark)
  }
  for (let i = 0; i < 5; i++)
    soft(
      f,
      i === 1 ? M.dull : M.chrome,
      X - 0.048 + 0.024 * i,
      0.0245,
      i === 1 ? 0.0125 : 0.0165,
      0.0205,
      0.0125,
      0.016,
      0.0025
    )
  plate(f, M.black, X, -0.022, 0.0045, 0.214, 0.052, 0.008, { r: 0.005, edge: 0.0015 })
  panel(
    f,
    print(
      1024,
      256,
      (c, w, h) => {
        c.fillStyle = '#101112'
        c.fillRect(0, 0, w, h)
        ;['OFF', 'VENT', 'HEAT', 'DEF'].forEach((t, i) =>
          centred(c, t, 130 + i * 255, 44, 'bold 40px Arial', '#cfcfbd')
        )
        centred(c, 'COLD', 110, h - 34, 'bold 34px Arial', '#7fa6c4')
        centred(c, 'HOT', w - 100, h - 34, 'bold 34px Arial', '#c86a48')
        c.fillStyle = '#000'
        c.fillRect(70, 84, w - 140, 22)
        c.fillRect(70, 150, w - 140, 22)
        c.strokeStyle = '#5c5d58'
        c.lineWidth = 3
        c.strokeRect(70, 84, w - 140, 22)
        c.strokeRect(70, 150, w - 140, 22)
      },
      { seed: 48, age: 0.12 }
    ),
    X,
    -0.022,
    0.0089,
    0.206,
    0.046
  )
  soft(f, M.chrome, X - 0.028, -0.0165, 0.015, 0.008, 0.0125, 0.014, 0.002)
  soft(f, M.chrome, X + 0.052, -0.029, 0.015, 0.008, 0.0125, 0.014, 0.002)
  {
    lathe(
      f,
      M.chrome,
      [
        [0.0135, 0.004],
        [0.0145, 0.008],
        [0.012, 0.0095],
        [0.0105, 0.006]
      ],
      X + 0.128,
      -0.022,
      0,
      28,
      'z'
    )
    knob(X + 0.128, -0.022, 0.0095, 0.006)
  }
  {
    const t = group(f, '', X, -0.073, 0.02)
    t.rotation.x = 0.1
    plate(t, M.chrome, 0, 0, 0.028, 0.112, 0.034, 0.006, { r: 0.005, edge: 0.0018 })
    soft(t, M.trimDark, 0, 0.004, 0.0325, 0.04, 0.008, 0.006, 0.002)
    for (const [x, z, w, q] of [
      [-0.052, 0, 0.002, 0.056],
      [0.052, 0, 0.002, 0.056]
    ])
      box(t, M.dull, x, -0.002, z, w, 0.024, q)
    box(t, M.dull, 0, -0.013, 0, 0.104, 0.002, 0.056)
    sheet(t, std(0x6d6862, 0.98), 12, 8, (u, v) => [
      (0.5 - u) * 0.1,
      -0.004 + 0.005 * sin(u * 17) * sin(v * 11 + 2) + 0.002 * sin(u * 51 + v * 37),
      (v - 0.5) * 0.05
    ])
    for (const [x, z, a, l] of [
      [-0.028, 0.004, 0.6, 0.03],
      [-0.006, -0.008, -0.5, 0.026],
      [0.012, 0.008, 1.3, 0.034],
      [0.034, -0.002, 0.2, 0.028],
      [0.002, 0.014, -1.2, 0.024]
    ]) {
      const b = group(t, '', x, 0.0055, z, a)
      b.rotation.z = 0.25 * sin(x * 300)
      rod(b, M.paper, [-l / 2, 0, 0], [l * 0.12, 0, 0], 0.0036, 10)
      rod(b, (M.orange2 ??= std(0xb0793a, 0.85)), [l * 0.12, 0, 0], [l / 2, 0, 0], 0.0037, 10)
    }
  }
  const G = 0.505
  plate(f, M.chrome, G, 0.004, 0.005, 0.492, 0.166, 0.007, {
    r: 0.016,
    edge: 0.002,
    holes: [[0, 0, 0.478, 0.152, 0.011]]
  })
  plate(f, M.trimDark, G, 0.004, 0.0055, 0.474, 0.148, 0.01, { r: 0.01, edge: 0.0035 })
  lathe(
    f,
    M.chrome,
    [
      [0, 0.0215],
      [0.0095, 0.0212],
      [0.011, 0.019],
      [0.0115, 0.014],
      [0.0165, 0.0128],
      [0.017, 0.01]
    ],
    G,
    0.05,
    0,
    32,
    'z'
  )
  box(f, M.black, G, 0.05, 0.0218, 0.0016, 0.0085, 0.0008)
  plate(f, M.brushedUp, G + 0.075, -0.044, 0.012, 0.25, 0.022, 0.004, { r: 0.003, edge: 0.001 })
  panel(
    f,
    print(
      1024,
      96,
      (c, w, h) => {
        c.clearRect(0, 0, w, h)
        centred(c, 'RANCH  HAND   CUSTOM', w / 2, h * 0.54, 'italic bold 58px Arial', '#1a1512', '12px')
      },
      { clear: true, age: 0.4, seed: 49 }
    ),
    G + 0.075,
    -0.044,
    0.0142,
    0.24,
    0.02
  )
  {
    const m = mesh(
      f,
      new T.CircleGeometry(0.03, 40),
      print(
        256,
        256,
        (c, w) => {
          c.fillStyle = '#e4d7b0'
          c.fillRect(0, 0, w, w)
          c.strokeStyle = '#9c3a20'
          c.lineWidth = 14
          c.beginPath()
          c.arc(w / 2, w / 2, 108, 0, 7)
          c.stroke()
          centred(c, 'MESA', w / 2, 86, 'bold 48px Arial', '#9c3a20')
          centred(c, 'ROPING CLUB', w / 2, 132, 'bold 26px Arial', '#23201b')
          centred(c, '1971', w / 2, 176, 'bold 38px Arial', '#9c3a20')
        },
        { seed: 50, age: 1 }
      ),
      G - 0.155,
      -0.018,
      0.0108
    )
    m.rotation.z = 0.12
    m.castShadow = false
  }
  {
    const q = section([
      [0.684, 0.921],
      [0.681, 0.908],
      [0.688, 0.896],
      [0.706, 0.89],
      [0.76, 0.892]
    ])
    sheet(g, P, steps(-0.815, 0.815, 40), steps(0, 1, 14), (z, s) => {
      const p = q.at(s)
      return [p[0], p[1], z]
    })
  }
  for (const z of [-0.74, -0.06, 0.2, 0.76])
    lathe(
      f,
      M.chrome,
      [
        [0, 0.0062],
        [0.0045, 0.0056],
        [0.006, 0.003]
      ],
      z,
      -0.086,
      0,
      16,
      'z'
    )
  {
    const c = group(g, '', 0.745, 0.845, 0.275, -PI / 2)
    c.rotation.order = 'YXZ'
    c.rotation.x = -0.16
    soft(c, M.trimDark, 0, 0, -0.08, 0.178, 0.054, 0.19, 0.006)
    plate(c, M.brushedUp, 0, 0, 0.0175, 0.176, 0.052, 0.005, { r: 0.004, edge: 0.0014 })
    const lab = print(
      1024,
      300,
      (k, w, h) => {
        k.clearRect(0, 0, w, h)
        centred(k, 'COYOTE 23', 250, 54, 'bold 52px Arial', '#15120f', '4px')
        centred(k, 'CITIZENS BAND', 250, 100, 'bold 26px Arial', '#15120f', '3px')
        centred(k, 'VOL', 560, 268, 'bold 28px Arial', '#15120f')
        centred(k, 'SQUELCH', 705, 268, 'bold 28px Arial', '#15120f')
        centred(k, 'CHANNEL', 895, 268, 'bold 28px Arial', '#15120f')
      },
      { clear: true, age: 0.2, seed: 51 }
    )
    panel(c, lab, 0, 0, 0.0203, 0.172, 0.05)
    panel(
      c,
      print(
        256,
        160,
        (k, w, h) => {
          k.fillStyle = '#e8dfc0'
          k.fillRect(0, 0, w, h)
          k.strokeStyle = '#1d1a16'
          k.lineWidth = 4
          k.beginPath()
          k.arc(w / 2, h * 1.25, h * 0.88, PI * 1.22, PI * 1.78)
          k.stroke()
          ;['1', '3', '5', '7', '9'].forEach((t, i) => {
            const a = PI * (1.25 + 0.125 * i)
            centred(
              k,
              t,
              w / 2 + cos(a) * h * 1.02,
              h * 1.25 + sin(a) * h * 1.02,
              'bold 24px Arial',
              '#1d1a16'
            )
          })
          k.strokeStyle = '#b02a16'
          k.lineWidth = 5
          k.beginPath()
          k.moveTo(w / 2, h * 1.2)
          k.lineTo(w * 0.24, h * 0.42)
          k.stroke()
        },
        { seed: 52 }
      ),
      -0.052,
      -0.008,
      0.0208,
      0.05,
      0.026
    )
    for (const [x, q] of [
      [0.008, 0.0075],
      [0.033, 0.0075],
      [0.064, 0.0115]
    ]) {
      lathe(
        c,
        M.black,
        [
          [0, 0.036],
          [q * 0.9, 0.035],
          [q, 0.031],
          [q * 1.02, 0.021]
        ],
        x,
        0.004,
        0,
        26,
        'z'
      )
      box(c, M.paper, x, 0.004 + q * 0.55, 0.0355, 0.0012, q * 0.7, 0.0008)
    }
    for (const e of [-1, 1]) {
      strut(c, M.dull, [e * 0.094, 0.045, -0.09], [e * 0.094, -0.002, -0.09], 0.0025, 0.03)
      lathe(
        c,
        M.black,
        [
          [0.01, 0.008],
          [0.012, 0.004],
          [0.012, -0.004],
          [0, -0.005]
        ],
        e * 0.098,
        0,
        -0.09,
        18,
        'x'
      )
    }
    const m = group(g, '', 0.735, 0.842, 0.418, -PI / 2)
    m.rotation.order = 'YXZ'
    m.rotation.set(-0.1, -PI / 2, 0.1)
    sheet(
      m,
      M.black,
      steps(0, 1, 28),
      steps(0, 1, 18),
      (u, v) => {
        const a = u * TAU,
          k = max(0, 1 - abs(2 * v - 1) ** 5) ** 0.4,
          c1 = cos(a),
          s1 = sin(a)
        return [
          sign(c1) * abs(c1) ** 0.6 * (0.029 - 0.006 * (1 - v)) * k,
          (v - 0.5) * 0.082,
          sign(s1) * abs(s1) ** 0.6 * 0.016 * k
        ]
      },
      { closed: true }
    )
    for (let i = 0; i < 6; i++)
      soft(m, M.dull, 0, 0.008 + i * 0.0048, 0.0165, 0.034 - 0.001 * i, 0.0016, 0.0014, 0.0004)
    soft(m, M.black, -0.03, 0.004, 0, 0.01, 0.04, 0.014, 0.003)
    const pts = [],
      end = [0.728, 0.8, 0.418],
      go = [0.722, 0.835, 0.205]
    for (let i = 0; i <= 720; i++) {
      const t = i / 720,
        a = t * TAU * 30,
        q = ss(0, 0.06, t) * ss(1, 0.94, t) * 0.0058
      pts.push([
        mix(end[0], go[0], t) - 0.012 * sin(PI * t) + q * cos(a),
        mix(end[1], go[1], t) - 0.118 * sin(PI * t) + q * sin(a),
        mix(end[2], go[2], t) + 0.004 * sin(a * 1.0)
      ])
    }
    curve(g, M.black, pts, 0.0017, 1500, 5)
  }
  soft(g, M.trimDark, 0.862, 0.735, 0.46, 0.155, 0.235, 0.3, 0.014)
  for (const y of [0.68, 0.72, 0.76, 0.8]) soft(g, M.trimDark, 0.782, y, 0.46, 0.006, 0.008, 0.27, 0.002)
  {
    const q = []
    for (let i = 0; i <= 40; i++) {
      const t = i / 40
      q.push([0.85 - 0.05 * sin(PI * t), 0.835 + 0.045 * sin(PI * t * 0.5), mix(0.33, -0.18, t)])
    }
    const c = new T.CatmullRomCurve3(q.map(P3)),
      N = 300,
      F = c.computeFrenetFrames(N, false)
    sheet(
      g,
      M.black,
      steps(0, N, N),
      steps(0, 1, 12),
      (i, v) => {
        const p = c.getPointAt(i / N),
          a = v * TAU,
          R = 0.026 + 0.0028 * sin(i * 1.05)
        return [0, 1, 2].map(
          k =>
            p.getComponent(k)
            + R * (F.normals[i].getComponent(k) * cos(a) + F.binormals[i].getComponent(k) * sin(a))
        )
      },
      { closed: false }
    )
  }
  const wires = [0x9c2418, 0x1d5a86, 0xc0a02c, 0x1a1a1a, 0x2f6a3a].map(c => std(c, 0.55))
  for (let i = 0; i < 9; i++) {
    const z = -0.62 + 0.055 * i + 0.03 * r(),
      q = 0.05 + 0.06 * r(),
      e = 0.1 + 0.13 * r()
    curve(
      g,
      wires[i % 5],
      [
        [0.76 + 0.03 * r(), 0.892, z],
        [0.77, 0.888 - q * 0.8, z + e * 0.25],
        [0.79, 0.88 - q, z + e * 0.55],
        [0.8, 0.89, z + e]
      ],
      0.0017,
      36,
      5
    )
  }
  soft(g, M.black, 0.8, 0.862, -0.655, 0.06, 0.05, 0.085, 0.005)
  for (let i = 0; i < 6; i++)
    soft(
      g,
      i % 3 ? M.gripRed : M.amber,
      0.7685,
      0.85 + 0.022 * (i % 2),
      -0.683 + 0.027 * (i >> 1),
      0.006,
      0.012,
      0.008,
      0.0015
    )
}

function wheel(A, g, M) {
  const c = group(g, '', 0.5, 1.075, -0.4)
  c.rotation.z = -0.52
  lathe(
    c,
    M.steer,
    [
      [0.018, 0.01],
      [0.032, 0.016],
      [0.041, 0.03],
      [0.044, 0.052],
      [0.044, 0.088],
      [0.0425, 0.092],
      [0.0425, 0.097],
      [0.0445, 0.101],
      [0.0445, 0.19],
      [0.04, 0.205],
      [0.034, 0.212],
      [0.034, 0.48]
    ],
    0,
    0,
    0,
    44,
    'x'
  )
  const w = group(c, '', 0, 0, 0)
  w.rotation.x = 0.16
  const R = 0.2005,
    X = -0.046
  sheet(
    w,
    M.steer,
    steps(0, 1, 340),
    steps(0, 1, 20),
    (u, v) => {
      const a = u * TAU,
        b = v * TAU,
        grip = max(0, -cos(b - 0.75)),
        q = 0.0122 + 0.0011 * cos(2 * b) - 0.0028 * grip * abs(sin(a * 21)) ** 1.6
      return [X + q * sin(b) * 1.05, (R + q * cos(b)) * cos(a), (R + q * cos(b)) * sin(a)]
    },
    { closed: true }
  )
  for (const [a, l] of [
    [0.42, 0.9],
    [2.35, 0.7],
    [3.66, 1],
    [5.2, 0.8],
    [5.9, 0.6]
  ])
    curve(
      w,
      M.black,
      steps(-1, 1, 8).map(t => {
        const b = t * l + PI,
          q = 0.0124,
          h = a + 0.01 * sin(t * 5 + a)
        return [X + q * sin(b) * 1.04, (R + q * cos(b)) * cos(h), (R + q * cos(b)) * sin(h)]
      }),
      0.0007,
      20,
      4
    )
  for (const e of [-1, 1]) {
    const a0 = e * (PI / 2 + 0.2)
    sheet(
      w,
      M.steer,
      steps(0, 1, 26),
      steps(0, 1, 24),
      (t, v) => {
        const b = v * TAU,
          q = 0.04 + t * (R - 0.044),
          h = mix(0.036, 0.0155, ss(0, 0.8, t)) + 0.01 * ss(0.86, 1, t),
          th = mix(0.0125, 0.008, t),
          n = 0.62,
          cb = cos(b),
          sb = sin(b),
          y = sign(cb) * abs(cb) ** n * h,
          x = sign(sb) * abs(sb) ** n * th,
          a = a0 - e * 0.05 * sin(PI * t)
        return [mix(-0.022, X, ss(0, 1, t)) + x, q * cos(a) - y * sin(a), q * sin(a) + y * cos(a)]
      },
      { closed: true }
    )
    sheet(w, M.brushedUp, steps(0.16, 0.8, 12), steps(-1, 1, 2), (t, v) => {
      const q = 0.04 + t * (R - 0.044),
        h = mix(0.036, 0.0155, ss(0, 0.8, t)) * 0.4,
        a = a0 - e * 0.05 * sin(PI * t)
      return [
        mix(-0.022, X, ss(0, 1, t)) - mix(0.0128, 0.0083, t),
        q * cos(a) - v * h * sin(a),
        q * sin(a) + v * h * cos(a)
      ]
    })
  }
  soft(w, M.steer, -0.028, -0.004, 0, 0.036, 0.092, 0.15, 0.014)
  soft(w, M.trimDark, -0.0455, -0.004, 0, 0.004, 0.074, 0.13, 0.0018)
  {
    const b = group(w, '', -0.0478, -0.004, 0, -PI / 2)
    plate(b, M.chrome, 0, 0, 0.001, 0.062, 0.034, 0.003, { r: 0.012, edge: 0.001 })
    panel(
      b,
      print(
        512,
        256,
        (k, W, H) => {
          k.fillStyle = '#8c1f14'
          k.fillRect(0, 0, W, H)
          centred(k, 'RH', W / 2, H * 0.54, 'italic bold 170px Georgia', '#e9dcb8')
        },
        { seed: 53, age: 0.7 }
      ),
      0,
      0,
      0.0029,
      0.048,
      0.022
    )
  }
  curve(
    c,
    M.chrome,
    [
      [0.15, 0.015, 0.036],
      [0.14, 0.04, 0.085],
      [0.118, 0.078, 0.15],
      [0.096, 0.104, 0.205]
    ],
    0.0046,
    40,
    12
  )
  const k = mesh(c, new T.SphereGeometry(0.0165, 24, 16), M.black, 0.092, 0.108, 0.216)
  k.scale.set(0.92, 0.92, 1.25)
  curve(
    c,
    M.chrome,
    [
      [0.07, 0.0, -0.038],
      [0.066, 0.004, -0.09],
      [0.052, 0.01, -0.15]
    ],
    0.0042,
    24,
    10
  )
  rod(c, M.black, [0.055, 0.009, -0.14], [0.047, 0.012, -0.176], 0.0075, 16, 0.0058)
  soft(c, M.gripRed, 0.15, 0.046, 0.0, 0.01, 0.012, 0.012, 0.003)
  {
    const q = group(c, '', 0.118, 0.0462, 0.004, -PI / 2)
    q.rotation.order = 'YXZ'
    q.rotation.x = -PI / 2 + 0.35
    plate(q, M.black, 0, 0, 0, 0.074, 0.017, 0.004, { r: 0.004, edge: 0.001 })
    panel(
      q,
      print(
        512,
        96,
        (d, W, H) => {
          d.fillStyle = '#0c0d0e'
          d.fillRect(0, 0, W, H)
          ;['P', 'R', 'N', 'D', '2', '1'].forEach((t, i) =>
            centred(d, t, 48 + i * 83, H * 0.54, 'bold 58px Arial', i ? '#d6d3c2' : '#e2521a')
          )
        },
        { seed: 54, age: 0.05 }
      ),
      0,
      0,
      0.0022,
      0.07,
      0.013
    )
  }
  const pedal = (x, y, z, w, h, tilt, to, ribs) => {
    const p = group(g, '', x, y, z, -PI / 2)
    p.rotation.order = 'YXZ'
    p.rotation.x = tilt
    soft(p, M.rubber, 0, 0, 0, w, h, 0.016, 0.006)
    for (let i = 0; i < ribs; i++)
      soft(p, M.black, 0, -h * 0.38 + (h * 0.76 * i) / (ribs - 1), 0.009, w * 0.84, 0.0052, 0.005, 0.0016)
    plate(p, M.chrome, 0, 0, 0.0035, w + 0.006, h + 0.006, 0.005, {
      r: 0.008,
      edge: 0.0015,
      holes: [[0, 0, w - 0.004, h - 0.004, 0.006]]
    })
    strut(g, M.dark, [x + 0.012, y + 0.01, z], to, 0.01, 0.026)
  }
  pedal(0.77, 0.7, -0.385, 0.112, 0.06, -0.55, [0.905, 0.905, -0.385], 4)
  pedal(0.8, 0.655, -0.225, 0.056, 0.15, -0.72, [0.9, 0.86, -0.215], 9)
  pedal(0.8, 0.775, -0.72, 0.07, 0.046, -0.45, [0.89, 0.9, -0.715], 4)
  soft(g, M.black, 0.862, 0.7, -0.56, 0.02, 0.036, 0.036, 0.008)
}

function door(D, M, P, s) {
  const g = group(D, '', 0.375, 0.862, s * 0.848, s > 0 ? PI : 0),
    f = -s,
    Q = x => x * f,
    flip = s > 0
  if (s > 0) soft(D, M.trimDark, -0.278, 0.862, s * 0.85, 0.15, 0.575, 0.02, 0.006)
  if (s > 0) plate(D, P, 0.306, 0.85, s * 0.885, 1.3, 0.575, 0.05, { r: 0.03, edge: 0.006 })
  const hx = 0.566,
    lo = -0.272,
    hi = 0.268,
    XS = [
      ...steps(-hx, -hx + 0.02, 6),
      ...steps(-hx + 0.02, hx - 0.02, 150).slice(1),
      ...steps(hx - 0.02, hx, 6).slice(1)
    ],
    YS = [
      ...steps(lo, lo + 0.02, 6),
      ...steps(lo + 0.02, hi - 0.02, 70).slice(1),
      ...steps(hi - 0.02, hi, 6).slice(1)
    ]
  const edge = (d, w) => sqrt(max(0, 1 - (1 - min(1, max(0, d) / w)) ** 2))
  const Y0 = 0.092,
    Y1 = 0.232,
    X0 = -0.5,
    X1 = 0.5,
    inset = (x, y) => min(x - X0, X1 - x, y - Y0, Y1 - y),
    rel = (x, y) => {
      const d = inset(x, y),
        o = 0.016 * edge(min(x + hx, hx - x, y - lo, hi - y), 0.018)
      return (
        o
        - 0.006 * hill(d, 0.006)
        + 0.0025 * edge(-d, 0.03)
        - 0.0035
          * hill(
            min(
              abs(y + 0.176) + (abs(x) > 0.5 ? 9 : 0),
              abs(y + 0.066) + (abs(x) > 0.5 ? 9 : 0),
              abs(abs(x) - 0.5) + (y > -0.066 || y < -0.176 ? 9 : 0)
            ),
            0.0042
          )
        + 0.0012 * sin(x * 21) * sin(y * 17 + x * 4)
      )
    }
  sheet(
    g,
    M.saddle,
    XS.map(x => x),
    YS,
    (x, y) => [x, y, rel(x, y)]
  )
  const N = 17
  sheet(
    g,
    M.weave,
    steps(X0 + 0.006, X1 - 0.006, N * 9),
    steps(Y0 + 0.006, Y1 - 0.006, 16),
    (x, y) => {
      const t = (((x - X0) / (X1 - X0)) * N) % 1,
        e = edge(min(x - X0 - 0.006, X1 - 0.006 - x, y - Y0 - 0.006, Y1 - 0.006 - y), 0.014)
      return [x, y, 0.0105 + e * (0.004 + 0.0085 * max(0, 1 - abs(2 * t - 1) ** 2.4) ** 0.6)]
    },
    { uv: (x, y) => [x / 0.16, y / 0.16] }
  )
  soft(g, M.chrome, 0, 0.074, 0.0195, 1.1, 0.0135, 0.005, 0.0022)
  soft(g, M.brushedUp, 0, 0.074, 0.0222, 1.09, 0.007, 0.0016, 0.0006)
  curve(
    g,
    M.trimDark,
    [
      [X0, Y0, 0.0155],
      [X1, Y0, 0.0155]
    ],
    0.003,
    4,
    6
  )
  curve(
    g,
    M.trimDark,
    [
      [X0, Y1, 0.0155],
      [X1, Y1, 0.0155]
    ],
    0.003,
    4,
    6
  )
  {
    const cx = Q(-0.12),
      L = 0.4
    plate(g, M.chrome, cx, -0.012, 0.0195, L * 0.96, 0.046, 0.006, { r: 0.02, edge: 0.002 })
    sheet(
      g,
      M.saddle,
      steps(0, 1, 70),
      steps(0, 1, 26),
      (u, v) => {
        const k = max(0.001, 1 - abs(2 * u - 1) ** 5) ** 0.45,
          b = v * TAU,
          c1 = cos(b),
          s1 = sin(b),
          y = sign(s1) * abs(s1) ** 0.72 * 0.0265 * k,
          z = sign(c1) * abs(c1) ** 0.72 * 0.034 * k
        return [
          cx + (u - 0.5) * L,
          -0.01 + y + 0.006 * (2 * u - 1) * f - (s1 > 0 ? 0.0055 * hill(u - 0.45, 0.2) * k : 0),
          0.044 + z
        ]
      },
      { closed: true }
    )
    curve(
      g,
      M.trimDark,
      steps(0, 1, 40).map(u => {
        const k = max(0.001, 1 - abs(2 * u - 1) ** 5) ** 0.45
        return [cx + (u - 0.5) * L * 0.998, -0.013 + 0.006 * (2 * u - 1) * f, 0.044 + 0.0345 * k]
      }),
      0.0022,
      100,
      6
    )
  }
  {
    const x = Q(0.115),
      y = -0.052
    lathe(
      g,
      M.trimDark,
      [
        [0, 0.024],
        [0.028, 0.023],
        [0.031, 0.018],
        [0.032, 0.014]
      ],
      x,
      y,
      0,
      36,
      'z'
    )
    lathe(
      g,
      M.chrome,
      [
        [0, 0.046],
        [0.0105, 0.045],
        [0.0125, 0.04],
        [0.0125, 0.022]
      ],
      x,
      y,
      0,
      28,
      'z'
    )
    const a = 2.25 * f + (f < 0 ? PI : 0),
      ex = x + 0.108 * cos(a),
      ey = y + 0.108 * sin(a)
    curve(
      g,
      M.chrome,
      [
        [x, y, 0.04],
        [x + 0.03 * cos(a), y + 0.03 * sin(a), 0.044],
        [x + 0.07 * cos(a), y + 0.07 * sin(a), 0.054],
        [ex, ey, 0.058]
      ],
      0.0052,
      30,
      10
    )
    lathe(
      g,
      M.black,
      [
        [0, 0.09],
        [0.0105, 0.089],
        [0.013, 0.083],
        [0.0118, 0.07],
        [0.0125, 0.06],
        [0.0095, 0.057]
      ],
      ex,
      ey,
      0,
      28,
      'z'
    )
  }
  {
    const x = Q(0.33),
      y = 0.034
    plate(g, M.chrome, x, y - 0.004, 0.0195, 0.108, 0.05, 0.007, { r: 0.012, edge: 0.0022 })
    soft(g, M.black, x, y - 0.004, 0.0232, 0.088, 0.032, 0.002, 0.0008)
    curve(
      g,
      M.chrome,
      [
        [x + Q(0.036), y - 0.002, 0.026],
        [x + Q(0.02), y, 0.042],
        [x - Q(0.012), y + 0.002, 0.047],
        [x - Q(0.05), y + 0.001, 0.043]
      ],
      0.0062,
      30,
      10
    )
  }
  {
    const x = Q(0.385),
      y = -0.118
    lathe(
      g,
      M.trimDark,
      [
        [0.0, 0.0205],
        [0.068, 0.0195],
        [0.074, 0.0225],
        [0.08, 0.0215],
        [0.083, 0.0165]
      ],
      x,
      y,
      0,
      48,
      'z'
    )
    for (let i = -6; i <= 6; i++) {
      const l = sqrt(max(0, 0.063 ** 2 - (i * 0.0098) ** 2)) * 2
      soft(g, M.black, x, y + i * 0.0098, 0.0207, l, 0.0042, 0.0018, 0.0008)
    }
    for (let i = 0; i < 4; i++) {
      const a = PI / 4 + (i * PI) / 2
      lathe(
        g,
        M.chrome,
        [
          [0, 0.0245],
          [0.0036, 0.024],
          [0.0046, 0.0225]
        ],
        x + 0.074 * cos(a),
        y + 0.074 * sin(a),
        0,
        12,
        'z'
      )
    }
  }
  lathe(
    g,
    M.chrome,
    [
      [0, 0.335],
      [0.0052, 0.333],
      [0.0056, 0.325],
      [0.0036, 0.318],
      [0.0036, 0.285]
    ],
    Q(-0.44),
    0,
    -0.012,
    16
  )
  lathe(
    g,
    M.trimDark,
    [
      [0.0085, 0.292],
      [0.0085, 0.287]
    ],
    Q(-0.44),
    0,
    -0.012,
    16
  )
  for (const [x, y] of [
    [-0.545, -0.25],
    [-0.27, -0.255],
    [0, -0.255],
    [0.27, -0.255],
    [0.545, -0.25],
    [-0.548, -0.02],
    [0.548, -0.02],
    [-0.548, 0.13],
    [0.548, 0.13]
  ]) {
    lathe(
      g,
      M.chrome,
      [
        [0.0088, 0.0165],
        [0.0078, 0.0195],
        [0.0045, 0.0185],
        [0, 0.0195]
      ],
      x,
      y,
      0,
      18,
      'z'
    )
    box(g, M.black, x, y, 0.0197, 0.0058, 0.001, 0.0006, 0)
    box(g, M.black, x, y, 0.0197, 0.001, 0.0058, 0.0006, 0)
  }
  sheet(D, P, steps(-0.2, 0.94, 12), steps(0, 1, 5), (x, v) => [
    x,
    1.128 + 0.026 * sin((v * PI) / 2),
    s * mix(0.842, 0.885, v)
  ])
}

function floor(A, g, M, P, r) {
  const pr = section([
      [-0.6, 0.549],
      [-0.1, 0.549],
      [0.56, 0.55],
      [0.7, 0.56],
      [0.79, 0.602],
      [0.87, 0.69],
      [0.925, 0.8],
      [0.95, 0.88]
    ]),
    hump = (z, x) => (0.085 + 0.07 * ss(0.25, 0.85, x)) * exp(-((abs(z) / 0.155) ** 2.6))
  sheet(
    g,
    M.mat,
    [...steps(-0.815, -0.25, 14), ...steps(-0.25, 0.25, 40).slice(1), ...steps(0.25, 0.815, 14).slice(1)],
    steps(0, 1, 70),
    (z, s) => {
      const [x, y, nx, ny] = pr.at(s)
      const h = -hump(z, x) * ss(1.02, 0.8, s) + 0.0016 * sin(z * 37 + x * 21) * sin(x * 29)
      return [x + nx * h, y + ny * h + 0.03 * ss(0.775, 0.815, abs(z)), z]
    }
  )
  for (const e of [-1, 1]) {
    const cz = e * 0.475,
      cx = 0.365,
      a = 0.23,
      b = 0.215
    sheet(g, M.rubber, steps(-1, 1, 76), steps(-1, 1, 70), (u, v) => {
      const x = cx + u * a,
        z = cz + v * b,
        rim = max(abs(u) * a - (a - 0.022), abs(v) * b - (b - 0.022)),
        h =
          rim > 0
            ? 0.0105
            : 0.006
              + 0.0042
                * (ss(0.4, 0.7, abs((((((x * sin(0.78) + z * cos(0.78)) / 0.03) % 1) + 1) % 1) * 2 - 1))
                  * ss(0.4, 0.7, abs((((((x * sin(-0.78) + z * cos(-0.78)) / 0.03) % 1) + 1) % 1) * 2 - 1))),
        out = max(abs(u), abs(v)) > 0.999 ? 0 : h,
        c = max(0, abs(u) + abs(v) - 1.72) / 0.28
      return [x, 0.5515 + out + 0.03 * c * c * (e < 0 && u < 0 ? 1 : 0.35), z]
    })
  }
  for (const s of [-1, 1]) {
    sheet(
      g,
      M.brushed,
      steps(-0.3, 0.905, 30).sort((a, b) => s * (b - a)),
      steps(0, 1, 60),
      (x, v) => [
        x,
        0.5572 + 0.0022 * (v > 0.06 && v < 0.94 ? 0.5 + 0.5 * cos(v * TAU * 11) : 0) - 0.01 * ss(0.94, 1, v),
        s * mix(0.8, 0.958, v)
      ]
    )
    for (const x of [-0.27, 0.02, 0.31, 0.6, 0.88])
      for (const z of [0.812, 0.942])
        lathe(
          g,
          M.zinc,
          [
            [0, 0.004],
            [0.005, 0.0034],
            [0.007, 0.001]
          ],
          x,
          0.5575,
          s * z,
          14
        )
    soft(g, M.trimDark, 0.872, 0.735, s * 0.808, 0.15, 0.33, 0.012, 0.004)
    box(g, M.under, 0.895, 0.835, s * 0.834, 0.175, 0.6, 0.012)
  }
  for (let i = 0; i < 150; i++) {
    const e = r() > 0.5 ? 1 : -1,
      x = -0.05 + 0.8 * r(),
      z = e * (0.24 + 0.55 * r()),
      q = 0.0016 + 0.0042 * r() ** 3
    const m = mesh(
      g,
      new T.IcosahedronGeometry(q, 0),
      (M.grit ??= std(0x6b5139, 0.95)),
      x,
      0.5585 + q * 0.4,
      z,
      r() * 6
    )
    m.rotation.x = r() * 6
    m.castShadow = false
  }
  for (let i = 0; i < 46; i++) {
    const x = -0.02 + 0.72 * r(),
      z = (r() > 0.4 ? -1 : 1) * (0.26 + 0.5 * r()),
      a = r() * TAU,
      l = 0.012 + 0.03 * r()
    strut(g, M.straw, [x, 0.5625, z], [x + l * cos(a), 0.564 + 0.003 * r(), z + l * sin(a)], 0.0011, 0.0016)
  }
  {
    const m = print(
      256,
      512,
      (c, w, h) => {
        c.fillStyle = '#ddd8c8'
        c.fillRect(0, 0, w, h)
        centred(c, 'MESA GASOLINE', w / 2, 46, 'bold 27px Courier New', '#2c2a26')
        ;[
          'REG  11.2 GAL',
          '       $ 4.47',
          'COFFEE   .20',
          'ICE      .40',
          '------------',
          'TOTAL   5.07'
        ].forEach((t, i) => centred(c, t, w / 2, 108 + i * 44, '25px Courier New', '#3a3832'))
      },
      { seed: 55, age: 0.7, both: true }
    )
    sheet(g, m, 14, 20, (u, v) => {
      const x = (u - 0.5) * 0.056,
        y = (v - 0.5) * 0.125,
        a = 0.7
      return [
        0.3 + x * cos(a) - y * sin(a),
        0.5665 + 0.01 * (2 * v - 1) ** 2 * (v > 0.5 ? 1 : 0.4) + 0.002 * sin(v * 17 + u * 4),
        0.4 + x * sin(a) + y * cos(a)
      ]
    })
  }
}

function roof(A, g, M, P, W) {
  sheet(g, M.perf, steps(-1, 1, 24), steps(-1, 1, 30), (a, b) => [
    -0.045 + 0.5 * a + 0.05 * max(0, a) * (1 - b * b),
    1.67 + 0.03 * (1 - a ** 4) * (1 - b ** 6),
    b * 0.715
  ])
  for (const a of [-0.45, 0.1])
    curve(
      g,
      M.trimDark,
      steps(-1, 1, 18).map(b => [-0.045 + 0.5 * a, 1.668 + 0.03 * (1 - a ** 4) * (1 - b ** 6), b * 0.71]),
      0.0032,
      60,
      6
    )
  for (const s of [-1, 1]) {
    const v = group(g, '', 0.415, 1.642, s * 0.36)
    v.rotation.z = s < 0 ? -0.1 : 0.05
    sheet(
      v,
      M.saddle,
      steps(0, 1, 60),
      steps(0, 1, 22),
      (u, b) => {
        const a = b * TAU,
          k = max(0.001, 1 - abs(2 * u - 1) ** 9) ** 0.4,
          c = cos(a),
          q = sin(a)
        return [
          -sign(c) * abs(c) ** 0.55 * 0.082 * (1 - 0.04 * (1 - k)),
          sign(q) * abs(q) ** 0.8 * 0.0095 * k - 0.002 * hill(c, 0.3),
          (u - 0.5) * 0.435
        ]
      },
      { closed: true }
    )
    curve(
      v,
      M.trimDark,
      [
        [-0.0815, 0, -0.2],
        [-0.0825, 0, 0],
        [-0.0815, 0, 0.2]
      ],
      0.0028,
      30,
      6
    )
    rod(v, M.chrome, [0.078, 0.002, -0.24], [0.078, 0.002, 0.24], 0.0046, 10)
    rod(g, M.chrome, [0.495, 1.642, s * 0.12], [0.515, 1.668, s * 0.12], 0.0046, 10)
  }
  {
    const m = print(
      512,
      256,
      (c, w, h) => {
        c.fillStyle = '#d9cfae'
        c.fillRect(0, 0, w, h)
        c.strokeStyle = '#5d7f6a'
        c.lineWidth = 5
        for (let i = 0; i < 5; i++) {
          c.beginPath()
          c.moveTo(0, 40 + i * 50)
          c.bezierCurveTo(w * 0.3, 10 + i * 60, w * 0.6, 90 + i * 40, w, 30 + i * 50)
          c.stroke()
        }
        centred(c, 'DESERT STATE HIGHWAYS', w / 2, 34, 'bold 32px Arial', '#7a2a1a')
      },
      { seed: 56, age: 0.8, both: true }
    )
    const q = group(g, '', 0.385, 1.6295, -0.42, -PI / 2)
    q.rotation.order = 'YXZ'
    q.rotation.x = -PI / 2 + 0.1
    soft(q, m, 0, 0, 0, 0.115, 0.2, 0.0035, 0.001)
    const e = group(g, '', 0.372, 1.6275, -0.31, -PI / 2 + 0.12)
    e.rotation.order = 'YXZ'
    e.rotation.x = -PI / 2 + 0.1
    soft(e, M.paper, 0, 0, 0, 0.07, 0.15, 0.0018, 0.0006)
  }
  {
    const m = group(g, '', 0.5, 1.592, 0)
    m.rotation.set(0, 0.16, 0.1)
    sheet(
      m,
      M.chrome,
      steps(0, 1, 40),
      steps(0, 1, 16),
      (u, v) => {
        const a = u * TAU,
          q = (v * PI) / 2,
          c = cos(a),
          e = sin(a)
        return [
          0.02 * sin(q) + 0.0,
          sign(e) * abs(e) ** 0.5 * 0.027 * cos(q) ** 0.45,
          sign(c) * abs(c) ** 0.35 * 0.118 * cos(q) ** 0.35
        ]
      },
      { closed: true }
    )
    plate(m, M.trimDark, -0.0015, 0, 0, 0.238, 0.056, 0.005, { ry: -PI / 2, r: 0.018, edge: 0.0015 })
    panel(m, M.mirror, -0.0045, 0, 0, 0.224, 0.044, -PI / 2)
    rod(g, M.chrome, [0.518, 1.596, 0], [0.56, 1.66, 0], 0.0058, 12)
    lathe(
      g,
      M.chrome,
      [
        [0, 0.004],
        [0.016, 0.003],
        [0.018, -0.004]
      ],
      0.562,
      1.66,
      0,
      24
    )
  }
  {
    const k = new T.Shape()
    k.moveTo(-0.007, -0.04)
    k.lineTo(0.007, -0.04)
    k.lineTo(0.008, -0.006)
    k.quadraticCurveTo(0.024, -0.008, 0.024, 0.006)
    k.lineTo(0.024, 0.018)
    k.quadraticCurveTo(0.02, 0.024, 0.016, 0.018)
    k.lineTo(0.016, 0.006)
    k.lineTo(0.008, 0.005)
    k.lineTo(0.008, 0.03)
    k.quadraticCurveTo(0, 0.044, -0.008, 0.03)
    k.lineTo(-0.008, -0.006)
    k.lineTo(-0.016, -0.005)
    k.lineTo(-0.016, 0.008)
    k.quadraticCurveTo(-0.02, 0.014, -0.024, 0.008)
    k.lineTo(-0.024, -0.004)
    k.quadraticCurveTo(-0.024, -0.018, -0.008, -0.018)
    solid(group(g, '', 0.492, 1.478, 0.006, -1.15), std(0x1d3a1e, 0.95), k, 0, 0, 0, 0.0022, { edge: 0.0003 })
    curve(
      g,
      M.paper,
      [
        [0.498, 1.59, 0.004],
        [0.493, 1.555, 0.016],
        [0.492, 1.518, 0.007],
        [0.493, 1.555, -0.006],
        [0.499, 1.59, -0.004]
      ],
      0.0007,
      40,
      4
    )
  }
  for (const s of [-1, 1]) {
    const y = 1.15,
      q = [
        [-0.345, 0.575, s * 0.868],
        [-0.345, 0.8, s * 0.88],
        [-0.345, 1.06, s * 0.88],
        [-0.343, y, s * (W(y) - 0.03)],
        [-0.33, 1.4, s * (W(1.4) - 0.03)],
        [-0.316, 1.6, s * (W(1.6) - 0.03)],
        [-0.27, 1.645, s * (W(1.645) - 0.03)],
        [0.1, 1.65, s * (W(1.65) - 0.03)],
        [0.5, 1.645, s * (W(1.645) - 0.03)],
        [0.57, 1.61, s * (W(1.61) - 0.03)],
        [0.74, 1.4, s * (W(1.4) - 0.03)],
        [0.915, 1.175, s * (W(1.17) - 0.03)],
        [0.95, 1.1, s * 0.88],
        [0.955, 0.8, s * 0.88],
        [0.955, 0.585, s * 0.868]
      ]
    curve(g, M.black, q, 0.008, 220, 8)
    curve(
      g,
      M.rubber,
      q.map(p => [p[0] + (p[0] < 0 ? -0.007 : 0.004), p[1] + (p[1] > 1.6 ? 0.007 : 0), p[2] + s * 0.006]),
      0.0062,
      220,
      7
    )
  }
  soft(g, M.zinc, -0.352, 0.93, -0.878, 0.016, 0.075, 0.034, 0.004)
  rod(g, M.chrome, [-0.34, 0.93, -0.885], [-0.315, 0.93, -0.885], 0.0062, 14)
  lathe(
    g,
    M.chrome,
    [
      [0, 0.012],
      [0.011, 0.011],
      [0.012, 0.006],
      [0.006, 0.003]
    ],
    -0.325,
    0.93,
    -0.885,
    20,
    'x'
  )
  for (const y of [0.905, 0.955]) bolt(g, M.zinc, -0.341, y, -0.87, 0.0055, 'x', 0.004)
  panel(
    g,
    print(
      512,
      320,
      (c, w, h) => {
        c.fillStyle = '#d8d4c4'
        c.fillRect(0, 0, w, h)
        c.strokeStyle = '#26231f'
        c.lineWidth = 5
        c.strokeRect(10, 10, w - 20, h - 20)
        centred(c, 'TIRE PRESSURE  COLD', w / 2, 48, 'bold 32px Arial', '#26231f')
        ;['FRONT   32 PSI', 'REAR    36 PSI', 'GVWR  6050 LBS'].forEach((t, i) =>
          centred(c, t, w / 2, 116 + i * 56, '30px Arial', '#26231f')
        )
      },
      { seed: 57, age: 1 }
    ),
    -0.3385,
    0.765,
    -0.862,
    0.05,
    0.034,
    PI / 2
  )
}

function leavings(A, g, M, r) {
  {
    const [x, y, z] = cushion(0.37, 0.6, 0.004),
      c = group(g, '', x - 0.01, y + 0.011, z, 1.05)
    c.rotation.z = 0.03
    const red = (M.capRed ??= std(0x7d2417, 0.92, 0, { side: T.DoubleSide })),
      mesh2 = (M.capMesh ??= std(0x8d8168, 0.95, 0, { side: T.DoubleSide }))
    const dome = (u0, u1, m) =>
      sheet(c, m, steps(u0, u1, 30), steps(0, 1, 20), (u, v) => {
        const a = u * TAU,
          e = (v * PI) / 2,
          q = cos(e) ** 0.62,
          dent = 0.012 * hill(sin(e) - 0.55, 0.25) * hill(Math.atan2(sin(a + 2.4), cos(a + 2.4)), 0.7)
        return [
          cos(a) * (0.098 * q - dent),
          0.012 + 0.112 * sin(e) ** 0.95 - 0.5 * dent,
          sin(a) * (0.08 * q - dent)
        ]
      })
    dome(-0.19, 0.19, red)
    dome(0.19, 0.81, mesh2)
    sheet(c, red, steps(-1, 1, 30), steps(0, 1, 8), (u, v) => {
      const a = u * 1.12,
        q = v * 0.068 * sqrt(max(0, 1 - u ** 4))
      return [
        cos(a) * 0.098 + q * (1 - 0.1 * abs(u)),
        0.013 - 0.006 * v * v + 0.004 * v - 0.022 * sin(a) ** 2 * v,
        sin(a) * (0.08 + q * 0.22)
      ]
    })
    lathe(
      c,
      red,
      [
        [0, 0.128],
        [0.006, 0.1275],
        [0.007, 0.124]
      ],
      0,
      0,
      0,
      16
    )
    sheet(
      c,
      print(
        512,
        320,
        (k, w, h) => {
          k.fillStyle = '#e2d8bc'
          k.fillRect(0, 0, w, h)
          k.strokeStyle = '#7d2417'
          k.lineWidth = 14
          k.strokeRect(16, 16, w - 32, h - 32)
          centred(k, 'MESA', w / 2, 110, 'bold 110px Arial', '#7d2417')
          centred(k, 'FEED & SEED', w / 2, 220, 'bold 58px Arial', '#23301f')
        },
        { seed: 58, age: 0.5 }
      ),
      steps(-0.42, 0.42, 16),
      steps(0.3, 0.86, 10),
      (u, v) => {
        const q = cos(v) ** 0.62
        return [
          cos(u) * (0.098 * q + 0.0016),
          0.012 + 0.112 * sin(v) ** 0.95 + 0.0006,
          sin(u) * (0.08 * q + 0.0012)
        ]
      },
      { uv: (u, v) => [0.5 - u / 0.84, (v - 0.3) / 0.56] }
    )
    for (let i = 0; i < 6; i++) {
      const a = 0.19 * TAU + i * ((0.62 * TAU) / 5)
      curve(
        c,
        M.trimDark,
        steps(0, 1, 12).map(t => {
          const e = (t * PI) / 2,
            q = cos(e) ** 0.62
          return [cos(a) * 0.0985 * q, 0.0125 + 0.112 * sin(e) ** 0.95, sin(a) * 0.0805 * q]
        }),
        0.001,
        24,
        4
      )
    }
  }
  {
    const p = print(
      768,
      512,
      (c, w, h) => {
        c.fillStyle = '#cdc7b4'
        c.fillRect(0, 0, w, h)
        centred(c, 'The Mesa Courier', w / 2, 54, 'bold 64px Georgia', '#1f1d1a')
        c.fillStyle = '#1f1d1a'
        c.fillRect(24, 96, w - 48, 3)
        centred(c, 'NO RAIN IN SIGHT', w / 2, 142, 'bold 52px Georgia', '#1f1d1a')
        for (let k = 0; k < 4; k++)
          for (let i = 0; i < 20; i++)
            if (!(k < 2 && i < 11)) {
              c.fillStyle = 'rgba(40,38,34,.62)'
              c.fillRect(30 + k * 182, 188 + i * 15, 150 + 18 * sin(i * 7 + k), 5)
            }
        c.fillStyle = '#77725f'
        c.fillRect(30, 186, 332, 162)
        c.fillStyle = '#4b4739'
        c.beginPath()
        c.moveTo(30, 348)
        c.lineTo(120, 250)
        c.lineTo(180, 290)
        c.lineTo(270, 230)
        c.lineTo(362, 310)
        c.lineTo(362, 348)
        c.fill()
      },
      { seed: 59, age: 0.5 }
    )
    for (let k = 0; k < 4; k++)
      sheet(
        g,
        k === 3 ? p : M.paper,
        steps(0, 1, 30),
        steps(0, 1, 22),
        (u, v) => {
          const a = 0.32,
            x = (0.5 - u) * 0.3,
            y = (v - 0.5) * 0.205,
            z = 0.285 + x * cos(a) - y * sin(a),
            q = 0.775 + (x * sin(a) + y * cos(a)) / 0.8,
            [X, Y, Z] = cushion(z, min(0.97, q), 0.004 + k * 0.0032)
          return [X, Y + 0.004 + 0.002 * sin(u * 9 + k), Z]
        },
        { uv: (u, v) => [1 - u, v] }
      )
  }
  {
    const p = cushion(0.5, 0.93, 0.05),
      t = group(g, '', p[0] + 0.03, p[1] - 0.004, 0.4)
    t.rotation.set(PI / 2, 0, 0.06)
    lathe(
      t,
      M.canGreen,
      [
        [0, -0.15],
        [0.04, -0.15],
        [0.043, -0.146],
        [0.043, 0.07],
        [0.04, 0.082],
        [0.03, 0.096]
      ],
      0,
      0,
      0,
      40
    )
    lathe(
      t,
      M.dull,
      [
        [0.0435, -0.138],
        [0.044, -0.134],
        [0.0435, -0.13]
      ],
      0,
      0,
      0,
      40
    )
    lathe(
      t,
      M.steer,
      [
        [0.034, 0.09],
        [0.0345, 0.15],
        [0.031, 0.156],
        [0, 0.157]
      ],
      0,
      0,
      0,
      36
    )
    curve(
      t,
      M.steer,
      [
        [0.041, -0.02, 0],
        [0.068, -0.03, 0],
        [0.072, -0.075, 0],
        [0.043, -0.1, 0]
      ],
      0.0052,
      30,
      10
    )
  }
  {
    const y = 1.1575
    const k = group(g, '', 0.735, y + 0.012, 0.235, 0.5)
    const pack = print(
      256,
      400,
      (c, w, h) => {
        c.fillStyle = '#e6e0cc'
        c.fillRect(0, 0, w, h)
        c.fillStyle = '#8f2417'
        c.beginPath()
        c.moveTo(0, 0)
        c.lineTo(w, 0)
        c.lineTo(w, h * 0.34)
        c.lineTo(w / 2, h * 0.5)
        c.lineTo(0, h * 0.34)
        c.fill()
        centred(c, 'Drifter', w / 2, h * 0.66, 'bold 58px Georgia', '#1d1a17')
        centred(c, 'FILTER 20', w / 2, h * 0.8, 'bold 24px Arial', '#1d1a17')
      },
      { seed: 60, age: 0.5 }
    )
    soft(k, M.paper, 0, 0, 0, 0.085, 0.021, 0.055, 0.0025)
    panel(k, pack, 0, 0.0108, 0, 0.054, 0.084, PI / 2, -PI / 2)
    rod(
      g,
      (M.orange2 ??= std(0xb0793a, 0.85)),
      [0.7, y + 0.0035, 0.36],
      [0.752, y + 0.0035, 0.495],
      0.0035,
      6
    )
    rod(g, M.wood, [0.752, y + 0.0035, 0.495], [0.756, y + 0.0035, 0.506], 0.0035, 6, 0.0008)
    for (const [z, a, q] of [
      [-0.06, 0.25, 1],
      [0.115, -0.3, 0.6]
    ])
      sheet(g, M.paper, 12, 16, (u, v) => {
        const x = (0.5 - u) * 0.052,
          w = (v - 0.5) * 0.098
        return [
          0.8 + x * cos(a) - w * sin(a),
          y + 0.003 + 0.012 * q * (2 * v - 1) ** 2 + 0.003 * q * sin(u * 4),
          z + x * sin(a) + w * cos(a)
        ]
      })
    const cup = print(
      512,
      256,
      (c, w, h) => {
        c.fillStyle = '#d9ccaa'
        c.fillRect(0, 0, w, h)
        c.fillStyle = '#8f2f1d'
        c.fillRect(0, h * 0.7, w, 18)
        c.fillRect(0, h * 0.8, w, 8)
        for (const x of [0.25, 0.75])
          centred(c, 'MESA', w * x, h * 0.42, 'italic bold 76px Georgia', '#8f2f1d')
      },
      { seed: 61, age: 0.5 }
    )
    const u = group(g, '', 0.742, y - 0.001, 0.625)
    u.rotation.z = 0.02
    lathe(
      u,
      cup,
      [
        [0.0265, 0.001],
        [0.0375, 0.088]
      ],
      0,
      0,
      0,
      44
    )
    lathe(
      u,
      M.paper,
      [
        [0.0375, 0.0875],
        [0.0392, 0.0895],
        [0.0385, 0.0915],
        [0.0368, 0.09],
        [0.0262, 0.006],
        [0, 0.006]
      ],
      0,
      0,
      0,
      44
    )
    const mm = mesh(u, new T.CircleGeometry(0.03, 30).rotateX(-PI / 2), std(0x1c0f08, 0.12), 0, 0.036, 0)
    mm.castShadow = false
  }
}
