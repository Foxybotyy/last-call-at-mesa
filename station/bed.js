import * as T from 'three'
import { box, soft, cyl, rod, curve, panel, mesh, group, rng, std } from '../engine/model.js'
import { sheet, plate, lathe, strut, bolt } from '../engine/shape.js'
import { print, centred } from './print.js'
import { rally } from './wheels.js'

const PI = Math.PI,
  TAU = PI * 2,
  { sin, cos, abs, exp, max, min, sqrt, sign } = Math

const ss = (a, b, x) => {
    const t = min(1, max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)
  },
  mix = (a, b, t) => a + (b - a) * t

const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)

const F0 = 0.65,
  HALF = 0.842,
  X0 = -2.378,
  X1 = -0.684,
  PITCH = 0.14

const rib = z => {
  const d = abs(((((z / PITCH + 0.5) % 1) + 1) % 1) - 0.5) * PITCH
  return 0.0135 * ss(0.044, 0.03, d) * ss(HALF - 0.02, HALF - 0.05, abs(z))
}

function lay(g, m, pts, n, R, k = 14) {
  const c = new T.CatmullRomCurve3(
      pts.map(p => new T.Vector3(...p)),
      false,
      'centripetal'
    ),
    F = c.computeFrenetFrames(n, false),
    P = steps(0, n, n).map(i => c.getPointAt(i / n)),
    L = c.getLength()
  return sheet(g, m, steps(0, n, n), steps(0, 1, k), (i, v) => {
    const a = v * TAU,
      q = R(a, (i / n) * L)
    return [0, 1, 2].map(
      j =>
        P[i].getComponent(j)
        + q * (F.normals[i].getComponent(j) * cos(a) + F.binormals[i].getComponent(j) * sin(a))
    )
  })
}

export function bed(A, g, { paint, seed, RX }) {
  const M = A.mat,
    r = rng(seed * 53 + 9),
    floor = M.bedFloor(paint),
    wall = M.bedWall(paint)
  const knocks = Array.from({ length: 26 }, () => [
      mix(X0, X1, r()),
      (r() - 0.5) * 1.5,
      0.03 + 0.08 * r(),
      0.002 + 0.006 * r()
    ]),
    dent = (x, z) =>
      knocks.reduce((a, [p, q, w, d]) => {
        const e = ((x - p) / w) ** 2 + ((z - q) / w) ** 2
        return e < 6 ? a - d * exp(-e) : a
      }, 0)
  const zs = []
  for (let i = 0; i <= (HALF * 2) / 0.007; i++) zs.push(-HALF + i * 0.007)
  zs[zs.length - 1] = HALF
  sheet(g, floor, zs, steps(X0, X1, 110), (z, x) => [
    x,
    F0
      + rib(z) * ss(X1, X1 - 0.05, x) * ss(X0, X0 + 0.04, x)
      + dent(x, z)
      + 0.03 * ss(HALF - 0.022, HALF, abs(z)) ** 2,
    z
  ])
  for (const x of [-2.3, -1.86, -1.1, -0.8])
    for (let i = -5; i <= 5; i++) {
      const z = (i + 0.5) * PITCH
      if (abs(z) < 0.58 || x < -2 || x > -0.9)
        lathe(
          g,
          r() > 0.3 ? M.rust : M.zinc,
          [
            [0, 0.0062],
            [0.0065, 0.0054],
            [0.0105, 0.0028],
            [0.012, 0]
          ],
          x,
          F0 + dent(x, z),
          z,
          16
        )
    }
  const pr = y => 0.012 * (ss(0.045, 0.028, abs(y - 0.8)) + ss(0.045, 0.028, abs(y - 0.98)))
  sheet(g, wall, steps(-HALF, HALF, 60), steps(0.64, 1.128, 60), (z, y) => [
    X1 - pr(y) * ss(0.76, 0.72, abs(z)) + 0.0025 * sin(z * 7 + y * 9) + 0.016 * ss(1.112, 1.128, y),
    y,
    z
  ])
  for (const s of [-1, 1]) {
    sheet(g, wall, steps(X0, X1, 90), steps(0.64, 1.122, 50), (x, y) => [
      x,
      y,
      s
        * (HALF
          + 0.0005
          - 0.01 * ss(0.05, 0.03, abs(y - 1.03)) * ss(X0 + 0.05, X0 + 0.1, x) * ss(X1 - 0.05, X1 - 0.1, x)
          - 0.0035 * exp(-(((x + 1.2 + s * 0.4) / 0.12) ** 2) - ((y - 0.92) / 0.08) ** 2)
          - 0.004 * sin(x * 5 + s) * sin(y * 8))
    ])
    for (const x of [-2.18, -1.47, -0.86]) {
      soft(g, wall, x, 0.885, s * (HALF - 0.016), 0.066, 0.475, 0.03, 0.005)
      for (const y of [0.7, 0.9, 1.08])
        lathe(
          g,
          M.rust,
          [
            [0, 0.0045],
            [0.006, 0.004],
            [0.009, 0]
          ],
          x,
          y,
          s * (HALF - 0.031),
          12,
          'z'
        )
      box(g, M.black, x, 1.1585, s * 0.9, 0.052, 0.002, 0.036)
    }
    const a = 0.445,
      h = 0.232,
      zi = 0.592,
      R = 0.045,
      arc = u => {
        const t = PI * u,
          c = cos(t),
          q = sin(t),
          k = (abs(c) ** 3.4 + abs(q) ** 3.4) ** (-1 / 3.4)
        return [c * k, q * k]
      }
    sheet(g, wall, 72, [...steps(0, 1, 12), 1.25, 1.6, 2], (u, v) => {
      const [c, q] = arc(u)
      if (v > 1) return [RX + a * c, F0 - 0.004 + h * q, s * mix(zi + R, HALF, v - 1)]
      const t = (v * PI) / 2,
        e = R * (1 - sin(t)),
        z = zi + R * (1 - cos(t))
      return [RX + (a - e) * c, F0 - 0.004 + (h - e) * q, s * z]
    })
    sheet(g, wall, 72, 10, (u, v) => {
      const [c, q] = arc(u)
      return [
        RX + (a - R) * c * (1 - v),
        F0 - 0.004 + (h - R) * q * (1 - v) + 0.02 * v * 0,
        s * (zi + 0.0045 * sin(v * PI * 2.2))
      ]
    })
    sheet(g, wall, 72, 3, (u, v) => {
      const [c, q] = arc(u)
      return [
        RX + (a + 0.022 * v) * c,
        F0 + 0.0165 + (h + 0.022 * v) * q * 1 - 0.012 * (1 - q),
        s * (zi + 0.012 - 0.012 * 0 - 0.002 * v)
      ]
    })
    for (let i = 1; i < 16; i++) {
      const [c, q] = arc(i / 16)
      if (q > 0.25) {
        const m = lathe(
          g,
          M.dull,
          [
            [0, 0.0006],
            [0.0045, 0.0004],
            [0.006, -0.0006]
          ],
          RX + (a + 0.011) * c,
          F0 + 0.0165 + (h + 0.011) * q - 0.012 * (1 - q),
          s * (zi + 0.0095),
          12,
          'z'
        )
        if (s > 0) m.rotation.y = PI
      }
    }
    const n = 17,
      p = [-2.352, 0.885, s * 0.832],
      q = [-2.378, 1.075, s * 0.79]
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n,
        m = mesh(
          g,
          new T.TorusGeometry(0.0085, 0.0026, 8, 18),
          M.zinc,
          mix(p[0], q[0], t) + 0.055 * sin(PI * t),
          mix(p[1], q[1], t) - 0.075 * sin(PI * t),
          mix(p[2], q[2], t)
        )
      m.scale.set(1.45, 1, 1)
      m.rotation.set(((i % 2) * PI) / 2, 0.2, PI / 2 - (t - 0.35) * 2.3)
    }
    soft(g, M.zinc, -2.366, 1.082, s * 0.782, 0.018, 0.06, 0.034, 0.004)
    rod(g, M.zinc, [-2.36, 1.095, s * 0.8], [-2.36, 1.095, s * 0.848], 0.0065, 12)
    lathe(
      g,
      M.rust,
      [
        [0, 0.01],
        [0.01, 0.009],
        [0.012, 0]
      ],
      -2.352,
      0.885,
      s * 0.838,
      14,
      'z'
    )
  }
  {
    const t = group(g, '', -2.381, 0, 0, PI / 2)
    plate(t, wall, 0, 0.872, 0, 1.54, 0.49, 0.01, { r: 0.02, edge: 0.004 })
    for (const y of [0.745, 0.99]) plate(t, wall, 0, y, 0.006, 1.38, 0.09, 0.012, { r: 0.03, edge: 0.0055 })
    plate(t, wall, 0, 0.868, 0.006, 0.3, 0.1, 0.012, { r: 0.02, edge: 0.005 })
    soft(t, M.dull, 0, 1.055, 0.01, 0.15, 0.03, 0.012, 0.004)
    for (const x of [-0.6, -0.2, 0.2, 0.6]) bolt(t, M.rust, x, 0.868, 0.009, 0.008, 'z', 0.006)
  }
  const silt = (x0, x1, z0, z1, top, q) =>
    sheet(g, M.silt, steps(0, 1, 60), steps(0, 1, 60), (u, v) => {
      const x = mix(x0, x1, u),
        z = mix(z0, z1, v),
        e = min(u, 1 - u, v, 1 - v) * 2,
        k = max(0, 1 - u * 1.05) * max(0.15, 1 - abs(v - 0.5) * 0.9),
        n = 0.5 + 0.25 * sin(x * 23 + q + 3 * sin(z * 11)) + 0.25 * sin(z * 29 + x * 13 + q * 2)
      return [
        x,
        F0
          - 0.006
          + rib(z) * 0.35
          + top * k * (0.55 + 0.6 * n) * ss(0, 0.25, e)
          + 0.0045 * n
          - 0.008 * ss(0.18, 0, e),
        z
      ]
    })
  silt(X1 + 0.002, -1.22, -0.56, 0.8, 0.03, 1)
  silt(X0, -1.98, -0.8, 0.46, 0.02, 4)
  for (const s of [-1, 1]) silt(RX - 0.4, RX - 0.86, s * 0.835, s * 0.5, 0.024, 2 + s)
  for (let i = 0; i < 190; i++) {
    const x = mix(X0 + 0.03, X1 - 0.03, r() ** (r() > 0.5 ? 0.6 : 1.5)),
      z = (r() - 0.5) * 1.62,
      q = 0.0025 + 0.009 * r() ** 4
    if (abs(z) > 0.56 && abs(x - RX) < 0.47) continue
    const m = mesh(
      g,
      new T.IcosahedronGeometry(q, q > 0.006 ? 1 : 0),
      i % 3 ? (M.grit ??= std(0x6b5139, 0.95)) : (M.stone ??= std(0x8a7a68, 0.9)),
      x,
      F0 + rib(z) + q * 0.35,
      z,
      r() * 6
    )
    m.rotation.x = r() * 6
    m.scale.y = 0.7
  }
  for (let i = 0; i < 260; i++) {
    const x = mix(X0 + 0.03, X1 - 0.03, r()),
      z = (r() - 0.5) * 1.62,
      a = r() * TAU,
      l = 0.03 + 0.09 * r()
    if (abs(z) > 0.55 && abs(x - RX) < 0.48) continue
    const y = F0 + 0.0155
    strut(
      g,
      M.straw,
      [x, y + 0.004 * r(), z],
      [x + l * cos(a), y + 0.012 * r(), z + l * sin(a)],
      0.0015,
      0.0022
    )
  }
  if (seed !== 3) return
  {
    const w = group(g, '', -1.115, F0 + 0.127, -0.215)
    w.rotation.order = 'YXZ'
    w.rotation.set(-PI / 2 + 0.012, 0.6, 0)
    rally(w, M, 0, 0, 0, 1)
  }
  {
    const t = group(g, '', -0.835, F0 + 0.012, 0.455, PI / 2 - 0.05),
      L = 0.56,
      D = 0.235,
      H = 0.205,
      red = M.toolRed
    soft(t, red, 0, H / 2, 0, L, H, D, 0.006)
    for (const y of [0.055, 0.13])
      for (const s of [-1, 1]) soft(t, red, 0, y, (s * D) / 2, L - 0.08, 0.012, 0.006, 0.003)
    const lid = group(t, '', 0, H + 0.002, -D / 2)
    sheet(lid, red, steps(-L / 2 - 0.004, L / 2 + 0.004, 24), steps(0, 1, 26), (x, v) => {
      const a = v * PI,
        y = 0.052 * sin(a) ** 0.55
      return [x, y + 0.0025 * sin(x * 9) * sin(a), D / 2 - (D / 2 + 0.004) * cos(a)]
    })
    for (const s of [-1, 1])
      sheet(lid, red, steps(0, 1, 26), 2, (v, q) => {
        const a = v * PI
        return [s * (L / 2 + 0.004), 0.052 * sin(a) ** 0.55 * q, D / 2 - (D / 2 + 0.004) * cos(a)]
      })
    for (const x of [-L / 2 + 0.02, 0, L / 2 - 0.02])
      sheet(lid, red, steps(x - 0.014, x + 0.014, 8), steps(0, 1, 24), (X, v) => {
        const a = v * PI
        return [
          X,
          0.052 * sin(a) ** 0.55 + 0.0035 * sqrt(max(0, 1 - ((X - x) / 0.0145) ** 2)),
          D / 2 - (D / 2 + 0.0065) * cos(a)
        ]
      })
    for (const e of [-0.17, 0.17]) {
      soft(t, M.zinc, e, H + 0.004, D / 2 + 0.006, 0.036, 0.058, 0.005, 0.002)
      soft(t, M.zinc, e, H - 0.026, D / 2 + 0.009, 0.026, 0.022, 0.01, 0.003)
      rod(t, M.zinc, [e - 0.018, H + 0.012, D / 2 + 0.009], [e + 0.018, H + 0.012, D / 2 + 0.009], 0.004, 10)
    }
    lay(
      t,
      M.zinc,
      [
        [-0.085, H + 0.055, D / 2 - D / 2],
        [-0.085, H + 0.09, 0],
        [-0.07, H + 0.1, 0],
        [0.07, H + 0.1, 0],
        [0.085, H + 0.09, 0],
        [0.085, H + 0.055, 0]
      ],
      60,
      () => 0.0052,
      10
    )
    lathe(
      t,
      M.gripBlack,
      [
        [0.0095, -0.055],
        [0.0115, -0.05],
        [0.0115, 0.05],
        [0.0095, 0.055]
      ],
      0,
      H + 0.1,
      0,
      20,
      'x'
    )
    for (const e of [-1, 1])
      for (const f of [-1, 1])
        for (const y of [0.012, H - 0.012])
          soft(t, M.zinc, e * (L / 2 - 0.01), y, f * (D / 2 - 0.01), 0.026, 0.026, 0.026, 0.004)
    const st = print(
      512,
      220,
      (c, w, h) => {
        c.fillStyle = '#e2d6b4'
        c.fillRect(0, 0, w, h)
        c.fillStyle = '#1f2a24'
        c.fillRect(0, h * 0.7, w, h * 0.3)
        centred(c, 'MESA HARDWARE', w / 2, h * 0.36, 'bold 52px Arial', '#9a2817')
        centred(c, 'TOOLS THAT STAY', w / 2, h * 0.85, 'bold 30px Arial', '#e2d6b4')
      },
      { seed: 71, age: 1.3 }
    )
    panel(t, st, 0, 0.092, D / 2 + 0.0009, 0.12, 0.05)
  }
  {
    const c = group(g, '', -1.66, F0 + 0.014, 0.395, 0.38),
      W = 0.345,
      H = 0.455,
      D = 0.16,
      G = M.canGreen,
      wv = (u, p) => {
        const a = u * TAU,
          x = cos(a),
          y = sin(a),
          k = (abs(x) ** p + abs(y) ** p) ** (-1 / p)
        return [x * k, y * k]
      }
    for (const s of [-1, 1]) {
      sheet(c, G, 60, [0, 0.12, 0.25, 0.38, 0.5, 0.62, 0.72, 0.8, 0.86, 0.91, 0.95, 0.98, 1], (u, v) => {
        const [p, q] = wv(u, 7),
          x = (p * v * W) / 2,
          y = (q * v * H) / 2,
          X = ss(0.022, 0.01, abs(abs(x) - abs(y) * 0.72)) * ss(0.9, 0.78, v),
          b = ss(0.8, 0.72, max(abs(p * v), abs(q * v))) * 0.006
        return [
          x,
          H / 2 + y,
          s * (D / 2 - 0.028 * (1 - sqrt(max(0, 1 - max(0, (v - 0.74) / 0.26) ** 2))) - b + X * 0.0075)
        ]
      })
      sheet(c, G, 60, 3, (u, v) => {
        const [p, q] = wv(u, 7)
        return [(p * W) / 2, H / 2 + (q * H) / 2, s * (D / 2 - 0.028) * (1 - v)]
      })
    }
    lay(
      c,
      G,
      steps(0, 1, 60).map(u => {
        const [p, q] = wv(u, 7)
        return [p * (W / 2 + 0.002), H / 2 + q * (H / 2 + 0.002), 0]
      }),
      240,
      a => 0.0042,
      8
    )
    for (const z of [-0.045, 0, 0.045]) {
      lay(
        c,
        G,
        [
          [-0.065, H - 0.006, z],
          [-0.062, H + 0.034, z],
          [-0.045, H + 0.044, z],
          [0.05, H + 0.044, z],
          [0.068, H + 0.034, z],
          [0.072, H - 0.006, z]
        ],
        60,
        () => 0.0068,
        10
      )
    }
    lathe(
      c,
      G,
      [
        [0.026, -0.01],
        [0.026, 0.03],
        [0.03, 0.034],
        [0.03, 0.046],
        [0, 0.05]
      ],
      0.12,
      H,
      0,
      30
    )
    soft(c, M.zinc, 0.12, H + 0.052, 0, 0.018, 0.006, 0.074, 0.002)
    curve(
      c,
      M.zinc,
      [
        [0.12, H + 0.05, 0.036],
        [0.12, H + 0.02, 0.04],
        [0.12, H + 0.008, 0.03]
      ],
      0.003,
      16,
      8
    )
    lay(
      c,
      M.dull,
      steps(0, 1, 9).map(t => [0.1 - 0.05 * t, H + 0.03 - 0.05 * sin(PI * t), 0.036 + 0.004 * t]),
      30,
      () => 0.0016,
      6
    )
    panel(
      c,
      print(
        256,
        256,
        (k, w, h) => {
          k.clearRect(0, 0, w, h)
          centred(k, 'GASOLINE', w / 2, h * 0.36, 'bold 46px Arial', '#d9c98f')
          centred(k, '20 L', w / 2, h * 0.62, 'bold 60px Arial', '#d9c98f')
        },
        { clear: true, seed: 72, age: 1.2 }
      ),
      0,
      H * 0.52,
      D / 2 + 0.0022,
      0.15,
      0.15
    )
  }
  {
    const c = [-2.08, 0.34],
      q = 0.3
    const fold = (u, v) => {
      const x = u * 1.0,
        z = v * 1.25,
        d = (abs(x) ** 2.6 + abs(z / 1.25) ** 2.6) ** (1 / 2.6),
        f = 0.5 + 0.5 * sin(x * 11 + 4 * sin(z * 3.1 + 1) + 2 * sin(x * 3)),
        g2 = 0.5 + 0.5 * sin(z * 13 - 3 * sin(x * 4.2) + 0.8),
        e = ss(1, 0.55, d)
      return (
        e * (0.055 + 0.075 * f ** 2.2 * (0.4 + 0.6 * g2) + 0.05 * g2 ** 3)
        + 0.012 * ss(1, 0.9, d)
        + 0.01 * sin(x * 29 + z * 17) * e
      )
    }
    sheet(
      g,
      M.duck,
      steps(-1, 1, 120),
      steps(-1, 1, 130),
      (u, v) => {
        const a = 0.35,
          s = 1 + 0.1 * sin(v * 4 + 1) * (1 - abs(u)),
          x = u * q * 0.86 * s + 0.03 * sin(v * 5),
          z = v * q * 1.18 + 0.025 * sin(u * 6),
          X = c[0] + x * cos(a) - z * sin(a),
          Z = c[1] + x * sin(a) + z * cos(a)
        return [max(X0 + 0.012, X), F0 + 0.012 + fold(u, v), min(0.818, Z)]
      },
      { uv: (u, v) => [u * 4, v * 5] }
    )
    lay(
      g,
      M.duck,
      steps(0, 1, 60).map(t => {
        const u = mix(-1, 1, t),
          v = 1,
          x = u * q * 0.86 + 0.03 * sin(5),
          z = q * 1.18 + 0.025 * sin(u * 6),
          X = c[0] + x * cos(0.35) - z * sin(0.35),
          Z = c[1] + x * sin(0.35) + z * cos(0.35)
        return [max(X0 + 0.012, X), F0 + 0.02 + fold(u, v), min(0.818, Z)]
      }),
      160,
      () => 0.0052,
      8
    )
  }
  {
    const pts = [],
      o = [-2.02, -0.33]
    for (let i = 0; i <= 260; i++) {
      const t = i / 260,
        a = t * TAU * 5.6 + 0.4,
        R = 0.158 + 0.034 * sin(a * 0.37 + 1) + 0.016 * sin(a * 2.1)
      pts.push([
        o[0] + R * cos(a) + 0.01 * sin(a * 0.8),
        F0 + 0.026 + 0.013 * (a / TAU) * 0.95 + 0.006 * sin(a * 3 + 1),
        o[1] + R * sin(a) * 0.94 + 0.012 * cos(a * 0.6)
      ])
    }
    const e = pts[260]
    pts.push(
      [e[0] + 0.05, F0 + 0.06, e[2] + 0.1],
      [e[0] + 0.02, F0 + 0.03, e[2] + 0.21],
      [e[0] - 0.09, F0 + 0.027, e[2] + 0.28],
      [e[0] - 0.17, F0 + 0.028, e[2] + 0.25]
    )
    lay(g, M.rope, pts, 2600, (a, l) => 0.0082 + 0.0022 * abs(cos((a * 3 + l * 330) / 2)), 12)
    const m = pts[264]
    soft(g, M.tape, m[0] + 0.01, m[1], m[2], 0.034, 0.021, 0.021, 0.005, 0.5)
  }
  {
    const h = group(g, '', -1.39, F0 + 0.034, 0.105)
    h.rotation.set(0, 0.055, 0.012)
    lathe(
      h,
      M.wood,
      [
        [0, -0.52],
        [0.015, -0.516],
        [0.0175, -0.5],
        [0.0172, -0.2],
        [0.0185, 0.2],
        [0.019, 0.52]
      ],
      0,
      0,
      0,
      20,
      'x'
    )
    lathe(
      h,
      M.dull,
      [
        [0.0205, -0.64],
        [0.0215, -0.5],
        [0.0205, -0.4]
      ],
      0,
      0,
      0,
      22,
      'x'
    ).rotation.y = 0
    sheet(h, M.steel, steps(-1, 1, 30), steps(0, 1, 34), (u, v) => {
      const w = 0.112 * (v < 0.62 ? 1 - 0.05 * v : sqrt(max(0, 1 - ((v - 0.62) / 0.385) ** 2.2)) * 0.969),
        z = u * w
      return [
        -0.61 - 0.285 * v,
        -0.004
          + 0.03 * u * u * (1 - 0.4 * v)
          - 0.016 * ss(0.3, 0, v) * (1 - abs(u))
          + 0.01 * exp(-((u / 0.16) ** 2)) * ss(0.5, 0, v),
        z
      ]
    })
    for (const s of [-1, 1])
      strut(h, M.steel, [-0.615, 0.028, s * 0.03], [-0.612, 0.03, s * 0.108], 0.004, 0.014)
    for (const x of [-0.455, -0.425])
      lathe(
        h,
        M.rust,
        [
          [0, 0.0235],
          [0.005, 0.0225],
          [0.006, 0.019]
        ],
        x,
        0,
        0,
        10
      )
  }
  lathe(
    g,
    M.zinc,
    [
      [0.0165, -0.62],
      [0.0165, 0.62],
      [0.013, 0.62],
      [0.013, 0.56]
    ],
    -1.48,
    F0 + 0.03,
    0.215,
    22,
    'x'
  )
  lay(
    g,
    M.gripRed,
    [
      [-0.8, F0 + 0.03, -0.62],
      [-0.93, F0 + 0.025, -0.7],
      [-0.95, F0 + 0.024, -0.6],
      [-0.86, F0 + 0.026, -0.52],
      [-0.76, F0 + 0.026, -0.6],
      [-0.74, F0 + 0.03, -0.74]
    ],
    240,
    (a, l) => 0.0058 + 0.0009 * sin(a * 4 + l * 700),
    10
  )
}
