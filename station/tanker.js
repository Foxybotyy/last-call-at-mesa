import * as T from 'three'
import { box, soft, cyl, rod, curve, panel, mesh, batch, group, std } from '../engine/model.js'
import { sheet, plate, rolled, bolt, strut, lathe, letters } from '../engine/shape.js'
import { print, centred } from './print.js'
import { truckWheel } from './wheels.js'
import { outline, pressed, glazed, ringOf, bent } from './pickup.js'

const PI = Math.PI,
  TAU = PI * 2,
  abs = Math.abs,
  cos = Math.cos,
  sin = Math.sin,
  max = Math.max,
  min = Math.min,
  exp = Math.exp

const sp = (v, p) => Math.sign(v) * abs(v) ** p,
  ss = (a, b, x) => {
    const t = min(1, max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)
  }

const FX = 3.72,
  R1 = -2.35,
  R2 = -3.72,
  WR = 0.505,
  F = 0.9

const X0 = 0.68,
  X1 = 2.03,
  sill = 1.0,
  belt = 1.86,
  top = 2.62,
  tt = y => max(0, (y - belt) / (top - belt))

const W = y =>
    0.955 - 0.048 * tt(y) - 0.014 * tt(y) ** 2 + 0.006 * sin(PI * min(1, max(0, (y - sill) / (belt - sill)))),
  xA = y => X1 - 0.19 * tt(y),
  xC = y => X0 + 0.02 * tt(y),
  zE = y => W(y) - 0.055

const wx = (z, y) => xA(y) + 0.04 + 0.062 * (1 - abs(z) / zE(y))

const TA = 1.17,
  TB = 0.8,
  TY = 1.98,
  L0 = -4.72,
  L1 = 0.26,
  JOINTS = [L0 + 0.012, L0 + 1.25, L0 + 2.5, L0 + 3.75, L1 - 0.012]

const wave = (x, a) => {
  const n = min(...JOINTS.map(j => abs(x - j)))
  return (
    ss(0.02, 0.3, n)
    * (0.0022 * sin(a * 5 + x * 3.1) * sin(x * 7.3 + 1.3 * sin(a * 3))
      + 0.0016 * sin(a * 11 - x * 5.7)
      + 0.0012 * sin(x * 13 + a * 4))
  )
}

const oval = (a, k = 1, o = 0) => [TY + (TB * k + o) * sp(sin(a), 0.9), (TA * k + o) * sp(cos(a), 0.86)]

export function tanker(A, name, x, z, ry) {
  const { mat: M } = A,
    g = A.object(name, 'Vehicles', x, 0, z, ry).body,
    P = M.gloss(0x9c2117, { dust: 0.75, mud: 0.72 }),
    B = M.gloss(0xe4dccb, { dust: 0.75, mud: 0.72 })
  const front = group(g, 'Front'),
    tank = group(g, 'Tank'),
    low = group(g, 'Running gear')
  hood(front, M, P, B)
  nose(front, M, P)
  cab(A, front, M, P, B)
  vessel(tank, M, P, B)
  chassis(low, M, P, B)
  for (const q of [front, tank, low]) batch(q)
  A.tankerParts = { front, tank, low }
}

function rivets(g, m, a, b, n, r = 0.0065) {
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0,
      p = a.map((v, k) => v + (b[k] - v) * t),
      o = mesh(g, new T.SphereGeometry(r, 8, 5), m, ...p)
    o.scale.z = 0.5
    o.castShadow = false
  }
}

function hood(g, M, P, B) {
  const HB = 2.105,
    HF = 4.455,
    ht = x => 1.905 - (0.055 * (x - HB)) / (HF - HB),
    hw = x => 0.612 - (0.062 * (x - HB)) / (HF - HB),
    R = 0.105,
    yl = 1.045
  const fold = x => {
      const d = min(x - HB, HF - x)
      return d < 0.008 ? 0.005 * (1 - d / 0.008) ** 2 : 0
    },
    xs = [0, 0.0012, 0.003, ...Array.from({ length: 23 }, (_, i) => (i + 1) / 24), 0.997, 0.9988, 1]
  for (const s of [-1, 1]) {
    const vs = []
    for (let i = 0; i <= 10; i++) vs.push((i / 10) * 0.5)
    for (let i = 1; i <= 12; i++) vs.push(0.5 + (i / 12) * 0.2)
    for (let i = 1; i <= 10; i++) vs.push(0.7 + (i / 10) * 0.3)
    sheet(g, P, xs, vs, (u, v) => {
      const x = HB + (HF - HB) * u,
        w = hw(x),
        t = ht(x),
        f = fold(x)
      if (v <= 0.5) {
        const y = yl + (t - R - yl) * v * 2
        return [x, y, s * (w - f + 0.004 * sin(PI * v * 2))]
      }
      if (v <= 0.7) {
        const a = (((v - 0.5) / 0.2) * PI) / 2
        return [x, t - R + (R - f) * sin(a), s * (w - R + (R - f) * cos(a))]
      }
      const q = (v - 0.7) / 0.3
      return [x, t + 0.02 * sin((q * PI) / 2) - f, s * ((w - R) * (1 - q) + 0.0045 * q)]
    })
    sheet(g, M.black, 1, 8, (u, v) => [
      HB - 0.03 + 0.034 * u,
      yl + (1.86 - yl) * v,
      s * (hw(HB) - 0.012)
    ]).castShadow = false
    for (let r = 0; r < 3; r++)
      for (let i = 0; i < 10; i++) {
        const lx = 2.44 + i * 0.082,
          ly = 1.265 + r * 0.15,
          z0 = hw(lx) + 0.004 * sin((PI * (ly - yl)) / (ht(lx) - R - yl))
        sheet(
          g,
          P,
          [0, 0.06, 0.15, 0.3, 0.5, 0.7, 0.85, 0.94, 1],
          [0, 0.2, 0.4, 0.6, 0.8, 0.92, 1],
          (u, v) => [
            lx + 0.05 * (1 - v),
            ly + (u - 0.5) * 0.115,
            s * (z0 + 0.001 + 0.0145 * max(0, 1 - abs(2 * u - 1) ** 5) ** 0.5 * v ** 1.3)
          ]
        )
        sheet(g, M.black, 6, 1, (u, v) => [
          lx - 0.0004,
          ly + (u - 0.5) * 0.106,
          s * (z0 - 0.001 + 0.014 * v * max(0, 1 - abs(2 * u - 1) ** 5) ** 0.5)
        ]).castShadow = false
      }
    sheet(g, B, 40, 4, (u, v) => {
      const x = HB + 0.004 + (HF - 0.1 - HB) * (1 - u),
        k = ss(0, 0.75, u),
        y = 1.735 - 0.01 * k + (v - 0.5) * 0.085 * k
      return [x, min(y, ht(x) - R), s * (hw(x) + 0.0062)]
    }).castShadow = false
    for (const d of [-1, 1])
      sheet(g, M.black, 40, 1, (u, v) => {
        const x = HB + 0.004 + (HF - 0.1 - HB) * (1 - u),
          k = ss(0, 0.75, u),
          y = 1.735 - 0.01 * k + d * 0.058 * k + (v - 0.5) * 0.007 * k
        return [x, min(y, ht(x) - R + 0.01), s * (hw(x) + 0.006)]
      }).castShadow = false
    soft(g, M.chrome, (HB + HF) / 2, yl + 0.022, s * 0.5905, HF - HB - 0.03, 0.02, 0.016, 0.006).rotation.y =
      s * 0.0263
    for (const q of [2.36, 4.05]) {
      const z0 = hw(q)
      plate(g, M.chrome, q, 1.15, s * (z0 + 0.006), 0.04, 0.095, 0.007, { r: 0.012, edge: 0.002 })
      rod(g, M.chrome, [q, 1.15, s * z0], [q, 1.15, s * (z0 + 0.03)], 0.007, 10)
      strut(g, M.chrome, [q, 1.105, s * (z0 + 0.03)], [q, 1.195, s * (z0 + 0.03)], 0.013, 0.01)
      strut(g, M.under, [q, yl - 0.05, s * (z0 - 0.02)], [q, 1.1, s * (z0 + 0.01)], 0.02, 0.006)
    }
    letters(g, M.chrome, 'MESA 90', 3.86, 1.56, s * (hw(3.86) + 0.004), 0.06, 0.005, {
      ry: s > 0 ? 0 : PI,
      edge: 0.0012,
      space: 0.007
    })
    const ax = 2.415,
      az = s * 0.835
    lathe(
      g,
      M.chrome,
      [
        [0, 1.3],
        [0.09, 1.302],
        [0.132, 1.312],
        [0.152, 1.332],
        [0.158, 1.36],
        [0.158, 1.875],
        [0.152, 1.892]
      ],
      ax,
      0,
      az,
      56
    )
    lathe(
      g,
      M.black,
      [
        [0.146, 1.885],
        [0.146, 1.935]
      ],
      ax,
      0,
      az,
      48
    )
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TAU
      box(g, M.dull, ax + 0.15 * cos(a), 1.91, az + 0.15 * sin(a), 0.004, 0.046, 0.004).castShadow = false
    }
    lathe(
      g,
      M.chrome,
      [
        [0.15, 1.93],
        [0.17, 1.931],
        [0.176, 1.94],
        [0.174, 1.956],
        [0.15, 1.982],
        [0.105, 2.0],
        [0.05, 2.009],
        [0, 2.011]
      ],
      ax,
      0,
      az,
      56
    )
    lathe(
      g,
      M.chrome,
      [
        [0.016, 2.008],
        [0.018, 2.022],
        [0.01, 2.03],
        [0, 2.031]
      ],
      ax,
      0,
      az,
      18
    )
    for (const y of [1.46, 1.76]) {
      lathe(
        g,
        M.dull,
        [
          [0.1585, y - 0.017],
          [0.1625, y - 0.014],
          [0.1625, y + 0.014],
          [0.1585, y + 0.017]
        ],
        ax,
        0,
        az,
        56
      )
      soft(g, M.dull, ax - 0.166, y, az - 0.004 * s, 0.016, 0.03, 0.05, 0.004)
      rod(g, M.chrome, [ax - 0.172, y, az - 0.045], [ax - 0.172, y, az + 0.045], 0.0045, 8)
      strut(g, M.dull, [ax - 0.05, y, az - s * 0.15], [2.085, y, az - s * 0.1], 0.034, 0.007)
    }
    curve(
      g,
      M.rubber,
      [
        [ax, 1.36, az - s * 0.05],
        [ax, 1.29, az - s * 0.05],
        [ax + 0.01, 1.225, az - s * 0.1],
        [ax + 0.03, 1.2, s * (hw(ax) + 0.02)],
        [ax + 0.03, 1.2, s * (hw(ax) - 0.05)]
      ],
      0.052,
      34,
      18
    )
    for (const q of [0.04])
      lathe(
        g,
        M.dull,
        [
          [0.0535, -0.008],
          [0.0555, -0.006],
          [0.0555, 0.006],
          [0.0535, 0.008]
        ],
        ax + 0.03,
        1.2,
        s * (hw(ax) + q - 0.01),
        28,
        'z'
      )
  }
  rod(g, M.chrome, [HB + 0.01, 1.926, 0], [HF - 0.01, 1.871, 0], 0.0072, 10)
  for (let i = 0; i < 24; i++) {
    const x = HB + 0.06 + i * 0.097
    cyl(g, M.dull, x, 1.926 - (0.055 * (x - HB)) / (HF - HB), 0, 0.0084, 0.006, 0.0084, 10).rotation.z =
      PI / 2 - 0.0234
  }
  soft(g, M.under, 3.0, 1.06, 0, 1.6, 0.62, 0.64, 0.06)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) soft(g, M.under, 2.45 + i * 0.2, 1.2, s * 0.36, 0.13, 0.2, 0.1, 0.02)
    curve(
      g,
      M.rubber,
      [
        [3.9, 1.0, s * 0.3],
        [3.5, 0.92, s * 0.42],
        [2.9, 0.95, s * 0.4],
        [2.3, 0.98, s * 0.36]
      ],
      0.022,
      24,
      10
    )
  }
}

function nose(g, M, P) {
  const n = group(g, '', 4.565, 0, 0, PI / 2),
    C = (w, h, r, y) =>
      outline(
        [
          [-w / 2, y - h / 2, r],
          [-w / 2, y + h / 2, r],
          [w / 2, y + h / 2, r],
          [w / 2, y - h / 2, r]
        ],
        12,
        12
      ),
    O = C(1.15, 1.04, 0.135, 1.43),
    I = C(0.955, 0.85, 0.06, 1.42),
    N = O.length - 1
  const prof = [
    [0, -0.255],
    [0, -0.115],
    [0, -0.048],
    [0.035, -0.026],
    [0.095, -0.011],
    [0.18, -0.003],
    [0.3, 0],
    [0.55, 0.001],
    [0.78, -0.002],
    [0.9, -0.009],
    [0.965, -0.022],
    [1, -0.042],
    [1, -0.11]
  ]
  sheet(
    n,
    M.bright,
    N,
    prof.length - 1,
    (u, v) => {
      const i = Math.round(u * N),
        [t, d] = prof[Math.round(v * (prof.length - 1))],
        p = O[i],
        q = I[i]
      return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, d]
    },
    { closed: true }
  )
  box(n, M.black, 0, 1.42, -0.108, 0.98, 0.88, 0.012)
  for (let i = 0; i < 46; i++)
    box(n, M.under, 0, 1.005 + i * 0.0185, -0.098, 0.95, 0.004, 0.01).castShadow = false
  for (let i = 0; i < 35; i++) {
    const b = lathe(
      n,
      M.chrome,
      [
        [0.0062, -0.422],
        [0.0062, 0.422]
      ],
      -0.459 + i * 0.027,
      1.42,
      -0.036,
      10
    )
    b.scale.z = 1.9
  }
  for (const y of [1.13, 1.42, 1.71]) soft(n, M.dull, 0, y, -0.056, 0.95, 0.014, 0.01, 0.003)
  soft(n, M.chrome, 0, 1.42, -0.022, 0.034, 0.85, 0.026, 0.01)
  for (const s of [-1, 1])
    for (const y of [1.0, 1.42, 1.84]) bolt(n, M.dull, s * 0.527, y, 0.004, 0.0085, 'z', 0.005)
  plate(n, M.red, 0, 1.893, 0.007, 0.25, 0.066, 0.012, { r: 0.024, edge: 0.004 })
  letters(n, M.chrome, 'MESA', 0, 1.893, 0.013, 0.038, 0.003, { space: 0.01, edge: 0.0006 })
  lathe(
    g,
    M.chrome,
    [
      [0.034, 0],
      [0.034, 0.008],
      [0.022, 0.014],
      [0.012, 0.03],
      [0.01, 0.048]
    ],
    4.43,
    1.945,
    0,
    24
  )
  const o = mesh(g, new T.SphereGeometry(1, 24, 12), M.chrome, 4.455, 1.996, 0)
  o.scale.set(0.095, 0.016, 0.013)
  o.rotation.z = 0.1
  for (const s of [-1, 1]) {
    const w = sheet(g, M.chrome, 8, 3, (u, v) => [
      4.47 - 0.1 * u - 0.02 * v,
      1.998 + 0.03 * u * u + 0.006 * v,
      s * (0.008 + 0.048 * sin(u * PI * 0.5) * v)
    ])
    w.castShadow = false
  }
  for (const s of [-1, 1]) {
    const r0 = 0.665,
      path = []
    for (let i = 0; i <= 40; i++) {
      const a = PI * (-0.075 + (0.93 * i) / 40)
      path.push([FX + r0 * cos(a) * 1.02, WR + 0.02 + r0 * sin(a) * 0.98])
    }
    const e = path.at(-1)
    for (const [a, b] of [
      [0.075, 0.108],
      [0.15, 0.185],
      [0.235, 0.235],
      [0.33, 0.26],
      [0.43, 0.268]
    ])
      path.push([e[0] - a, e[1] - b])
    const sec = [
        [-0.03, 0.004],
        [0.06, 0.014],
        [0.15, 0.02],
        [0.24, 0.02],
        [0.32, 0.012],
        [0.385, -0.003],
        [0.432, -0.022],
        [0.462, -0.046],
        [0.478, -0.074],
        [0.48, -0.098],
        [0.474, -0.11],
        [0.462, -0.112]
      ],
      K = path.length - 1
    sheet(g, P, K, sec.length - 1, (u, v) => {
      const i = Math.round(u * K),
        p = path[i],
        q = sec[Math.round(v * (sec.length - 1))],
        a = path[max(0, i - 1)],
        b = path[min(K, i + 1)],
        d = Math.hypot(b[0] - a[0], b[1] - a[1]),
        nx = (b[1] - a[1]) / d,
        ny = -(b[0] - a[0]) / d,
        tip = 0.86 + 0.14 * ss(0, 4, min(i, K - i))
      return [p[0] + nx * q[1], p[1] + ny * q[1], s * (0.635 + q[0] * 1.07 * tip)]
    })
    curve(
      g,
      P,
      path.map((p, i) => {
        const a = path[max(0, i - 1)],
          b = path[min(K, i + 1)],
          d = Math.hypot(b[0] - a[0], b[1] - a[1]),
          tip = 0.86 + 0.14 * ss(0, 4, min(i, K - i))
        return [
          p[0] - ((b[1] - a[1]) / d) * 0.106,
          p[1] + ((b[0] - a[0]) / d) * 0.106,
          s * (0.635 + 0.476 * 1.07 * tip)
        ]
      }),
      0.0085,
      120,
      8
    )
    sheet(g, M.under, 30, 2, (u, v) => {
      const p = path[Math.round(u * 40)]
      return [FX + (p[0] - FX) * 0.962, p[1] - 0.03, s * (0.5 + 0.6 * v)]
    })
    sheet(g, M.under, 20, 3, (u, v) => {
      const a = PI * (0.02 + 0.9 * u)
      return [FX + 0.65 * cos(a) * (1 - 0.15 * v), WR + 0.62 * sin(a) * (1 - 0.15 * v), s * (0.62 - 0.12 * v)]
    })
    strut(g, M.under, [FX - 0.05, 1.1, s * 0.4], [FX - 0.05, 1.13, s * 0.72], 0.05, 0.03)
    const l = group(g, '', 4.42, 1.375, s * 0.835, PI / 2)
    lathe(
      l,
      M.chrome,
      [
        [0, -0.215],
        [0.045, -0.208],
        [0.085, -0.18],
        [0.112, -0.125],
        [0.124, -0.06],
        [0.128, 0],
        [0.133, 0.01],
        [0.133, 0.026],
        [0.122, 0.036],
        [0.11, 0.03],
        [0.107, 0.016]
      ],
      0,
      0,
      0,
      56,
      'z'
    )
    lathe(
      l,
      M.reflector,
      [
        [0.107, 0.01],
        [0.085, -0.045],
        [0.045, -0.082],
        [0, -0.092]
      ],
      0,
      0,
      0,
      48,
      'z'
    )
    mesh(l, new T.SphereGeometry(0.014, 12, 8), M.lens, 0, 0, -0.055)
    const d = sheet(
      l,
      M.lampGlass,
      96,
      18,
      (u, v) => {
        const a = u * TAU,
          q = 0.1085 * v,
          X = q * cos(a),
          Y = q * sin(a)
        return [
          X,
          Y,
          0.044 - 0.03 * v * v + 0.0013 * sin(X * 400) * ss(1, 0.9, v) * (abs(Y) < 0.062 ? 1 : 0.35)
        ]
      },
      { closed: true }
    )
    d.renderOrder = 2
    d.castShadow = false
    soft(l, M.chrome, 0, 0.146, -0.05, 0.055, 0.03, 0.1, 0.012)
    const sg = lathe(
      l,
      M.amber,
      [
        [0, 0.026],
        [0.02, 0.024],
        [0.03, 0.012],
        [0.032, -0.02]
      ],
      0,
      0.178,
      -0.02,
      24,
      'z'
    )
    sg.scale.y = 0.8
    lathe(
      l,
      M.chrome,
      [
        [0.033, -0.004],
        [0.035, -0.03],
        [0.026, -0.075],
        [0, -0.092]
      ],
      0,
      0.178,
      -0.02,
      24,
      'z'
    ).scale.y = 0.8
    rod(g, M.chrome, [4.37, 1.27, s * 0.835], [4.34, 1.13, s * 0.84], 0.024, 16)
    lathe(
      g,
      M.chrome,
      [
        [0.05, 0],
        [0.046, 0.012],
        [0.028, 0.02]
      ],
      4.337,
      1.145,
      s * 0.84,
      24
    )
    rod(g, M.chrome, [4.34, 1.355, s * 0.72], [4.37, 1.38, s * 0.56], 0.018, 14)
    lathe(
      g,
      M.dull,
      [
        [0.034, -0.006],
        [0.034, 0.006]
      ],
      4.37,
      1.38,
      s * 0.575,
      18,
      'z'
    )
  }
  const sec = [
      [-0.05, -0.176],
      [-0.02, -0.186],
      [0.004, -0.185],
      [0.02, -0.176],
      [0.028, -0.16],
      [0.031, -0.14],
      [0.0315, -0.05],
      [0.0315, 0.05],
      [0.031, 0.14],
      [0.028, 0.16],
      [0.02, 0.176],
      [0.004, 0.185],
      [-0.02, 0.186],
      [-0.05, 0.176]
    ],
    pts = [],
    H = 22
  for (let i = 0; i <= H; i++) {
    const z = (1.17 * i) / H
    pts.push([-0.02 * (z / 1.17) ** 2 - 0.26 * max(0, (z - 0.7) / 0.47) ** 2.0, z])
  }
  const Np = pts.length,
    rowN = 2 * Np - 2
  const at = (i, k) => {
    const h = i - (Np - 1),
      s = h < 0 ? -1 : 1,
      p = pts[abs(h)],
      a = pts[max(0, abs(h) - 1)],
      b = pts[min(Np - 1, abs(h) + 1)],
      d = Math.hypot(b[0] - a[0], b[1] - a[1]),
      nx = h ? (b[1] - a[1]) / d : 1,
      nz = h ? -(b[0] - a[0]) / d : 0,
      c = sec[k],
      end = ss(Np - 1.2, Np - 4, abs(h))
    return [4.86 + p[0] + nx * c[0], 0.655 + c[1] * (0.8 + 0.2 * end), s * (p[1] + nz * c[0])]
  }
  sheet(g, M.bright, rowN, sec.length - 1, (u, v) =>
    at(Math.round(u * rowN), Math.round(v * (sec.length - 1)))
  )
  for (const i of [0, rowN])
    sheet(g, M.bright, sec.length - 1, 1, (u, v) => {
      const p = at(i, Math.round(u * (sec.length - 1)))
      return [p[0], 0.655 + (p[1] - 0.655) * v, p[2]]
    })
  for (const s of [-1, 1]) {
    const x = 4.889
    for (const y of [-0.095, 0.095])
      lathe(
        g,
        M.chrome,
        [
          [0.024, 0],
          [0.024, 0.004],
          [0.018, 0.011],
          [0, 0.014]
        ],
        x,
        0.655 + y,
        s * 0.43,
        20,
        'x'
      )
    strut(g, M.under, [4.45, 0.86, s * 0.43], [4.83, 0.7, s * 0.43], 0.15, 0.05)
    lathe(
      g,
      M.dull,
      [
        [0.05, -0.012],
        [0.05, 0.002],
        [0.041, 0.004],
        [0.038, -0.03],
        [0, -0.032]
      ],
      x + 0.002,
      0.6,
      s * 0.66,
      28,
      'x'
    )
    rod(g, M.steel, [x - 0.02, 0.632, s * 0.66], [x - 0.02, 0.568, s * 0.66], 0.013, 12)
    const f = group(g, '', 4.7, 0.955, s * 0.44, PI / 2)
    lathe(
      f,
      M.chrome,
      [
        [0, -0.1],
        [0.045, -0.085],
        [0.072, -0.045],
        [0.08, 0],
        [0.084, 0.008],
        [0.076, 0.018],
        [0.07, 0.01]
      ],
      0,
      0,
      0,
      40,
      'z'
    )
    lathe(
      f,
      M.reflector,
      [
        [0.07, 0.004],
        [0.045, -0.04],
        [0, -0.055]
      ],
      0,
      0,
      0,
      32,
      'z'
    )
    const q = sheet(
      f,
      M.amber,
      48,
      8,
      (u, v) => {
        const a = u * TAU,
          r = 0.071 * v
        return [r * cos(a), r * sin(a), 0.022 - 0.014 * v * v + 0.001 * sin(r * cos(a) * 500)]
      },
      { closed: true }
    )
    q.castShadow = false
    rod(g, M.chrome, [4.68, 0.9, s * 0.44], [4.68, 0.83, s * 0.44], 0.012, 12)
  }
  const pl = licence(M)
  panel(g, pl, 4.8925, 0.655, 0, 0.305, 0.152, PI / 2)
  for (const s of [-1, 1]) bolt(g, M.dull, 4.895, 0.708, s * 0.105, 0.006, 'x', 0.004)
}

let plateArt

const licence = () =>
  (plateArt ??= print(
    512,
    256,
    (k, w, h) => {
      k.fillStyle = '#c9a13f'
      k.fillRect(0, 0, w, h)
      k.strokeStyle = '#5a1a10'
      k.lineWidth = 8
      k.strokeRect(12, 12, w - 24, h - 24)
      centred(k, 'T 20 583', w / 2, h * 0.58, 'bold 112px Arial Narrow, Arial', '#5a1a10', '6px')
      centred(k, 'DESERT STATE  COMMERCIAL', w / 2, h * 0.17, 'bold 24px Arial', '#5a1a10')
    },
    { seed: 14, age: 0.8 }
  ))

function cab(A, g, M, P, B) {
  const ys = u => belt + (top - belt) * u,
    yl = u => sill + (belt - sill) * u
  for (const s of [-1, 1]) {
    const vs = [
      0, 0.02, 0.05, 0.12, 0.25, 0.4, 0.55, 0.7, 0.8, 0.835, 0.85, 0.862, 0.874, 0.886, 0.9, 0.93, 0.965, 1
    ]
    sheet(
      g,
      P,
      [0, 0.02, 0.1, 0.25, 0.265, 0.272, 0.28, 0.4, 0.55, 0.7, 0.85, 0.925, 0.932, 0.94, 0.97, 1],
      vs,
      (u, v) => {
        const y = yl(v)
        return [
          xC(y) + 0.07 + (X1 - 0.045 - xC(y) - 0.07) * u,
          y,
          s * (W(y) + 0.0085 * exp(-(((v - 0.868) / 0.016) ** 2)) - 0.028 * (1 - ss(0, 0.05, v)) ** 2)
        ]
      }
    )
    const at = (x, y, d) => [x, y, s * (W(y) + d)]
    const o = outline([
        [xA(belt) - 0.045, belt, 0.01],
        [xA(top) - 0.045, top, 0.02],
        [xC(top) + 0.07, top, 0.02],
        [xC(belt) + 0.07, belt, 0.01]
      ]),
      w = outline([
        [1.845, 1.905, 0.03],
        [xA(2.535) - 0.1, 2.535, 0.06],
        [1.135, 2.535, 0.065],
        [1.125, 1.905, 0.035]
      ])
    pressed(g, P, o, w, at, { lip: 0.036, rows: 9 })
    glazed(g, M.carGlass, w, at, -0.024)
    ringOf(g, M.rubber, w, at, -0.018, 0.0075)
    ringOf(g, M.dull, w, at, -0.003, 0.004)
    const dr = outline(
      [
        [1.93, 1.05, 0.035],
        [1.93, belt, 0.01],
        [xA(2.578) - 0.068, 2.578, 0.08],
        [1.06, 2.578, 0.085],
        [1.05, 1.05, 0.035]
      ],
      14,
      8
    )
    curve(
      g,
      M.black,
      dr.slice(0, -1).map(p => at(p[0], p[1], -0.001)),
      0.0042,
      280,
      6
    )
    for (const y of [1.2, 1.72]) {
      soft(g, P, 1.93, y, s * (W(y) + 0.008), 0.115, 0.06, 0.016, 0.005)
      rod(
        g,
        M.dull,
        [1.932, y - 0.036, s * (W(y) + 0.017)],
        [1.932, y + 0.036, s * (W(y) + 0.017)],
        0.0095,
        12
      )
      for (const q of [-0.036, 0.036])
        for (const k of [-0.015, 0.015])
          bolt(g, M.dull, 1.93 + q, y + k, s * (W(y) + 0.017), 0.0048, 'z', 0.004)
    }
    for (const [a, b, n] of [
      [[1.02, 1.06], [1.02, 2.52], 25],
      [[1.965, 1.06], [1.965, 1.82], 14],
      [[0.785, 1.06], [0.785, 2.52], 25]
    ]) {
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1),
          y = a[1] + (b[1] - a[1]) * t
        rivets(g, P, at(a[0], y, 0.0015), at(a[0], y, 0.0015), 1)
      }
    }
    rivets(g, P, at(0.8, 1.03, 0.0005), at(1.96, 1.03, 0.0005), 24)
    sheet(g, B, 12, 4, (u, v) => {
      const y = 1.725 + (v - 0.5) * 0.085
      return [0.752 + 1.232 * u, y, s * (W(y) + 0.0022)]
    }).castShadow = false
    for (const d of [-1, 1])
      sheet(g, M.black, 12, 1, (u, v) => {
        const y = 1.725 + d * 0.058 + (v - 0.5) * 0.007
        return [0.752 + 1.232 * u, y, s * (W(y) + 0.002)]
      }).castShadow = false
    const sign = (A.tankerSign ??= print(
      1024,
      560,
      (c, w, h) => {
        centred(c, 'Mesa', w / 2, 140, 'italic bold 220px Georgia', '#f0e6cf')
        c.fillStyle = '#f0e6cf'
        c.fillRect(170, 246, w - 340, 8)
        centred(c, 'PETROLEUM  CO.', w / 2, 304, 'bold 72px Arial Narrow, Arial', '#f0e6cf', '8px')
        centred(c, 'DRY WELLS, DESERT STATE', w / 2, 376, 'bold 42px Arial Narrow, Arial', '#f0e6cf', '5px')
        centred(c, 'UNIT 14      G.V.W. 46,000', w / 2, 452, 'bold 36px Arial', '#f0e6cf', '4px')
        centred(c, 'D.S.C.C.  T-20583', w / 2, 504, 'bold 30px Arial', '#f0e6cf', '4px')
      },
      { clear: true, age: 1.1, seed: 33, rough: 0.4 }
    ))
    panel(g, sign, 1.49, 1.39, s * (W(1.39) + 0.0035), 0.66, 0.361, s > 0 ? 0 : PI)
    bent(
      g,
      P,
      16,
      9,
      u => [xA(ys(u)) - 0.045, ys(u), s * W(ys(u))],
      u => [xA(ys(u)) + 0.04, ys(u), s * W(ys(u))],
      u => [wx(zE(ys(u)), ys(u)), ys(u), s * zE(ys(u))]
    )
    bent(
      g,
      P,
      10,
      9,
      u => [X1 - 0.045, yl(u), s * W(yl(u))],
      u => [X1 + 0.04, yl(u), s * W(yl(u))],
      u => [wx(zE(belt), belt), yl(u), s * zE(belt)]
    )
    bent(
      g,
      P,
      24,
      9,
      u => {
        const y = sill + (top - sill) * u
        return [xC(y) + 0.07, y, s * W(y)]
      },
      u => {
        const y = sill + (top - sill) * u
        return [xC(y), y, s * W(y)]
      },
      u => {
        const y = sill + (top - sill) * u
        return [xC(y), y, s * (W(y) - 0.07)]
      }
    )
    const fr = (q, y, d) => [wx(q, y) + d, y, s * q],
      fo = outline([
        [0, belt, 0.004],
        [0, top, 0.004],
        [zE(top), top, 0.02],
        [zE(belt), belt, 0.01]
      ]),
      fw = outline([
        [0.034, 1.968, 0.02],
        [0.034, 2.54, 0.028],
        [zE(2.54) - 0.044, 2.54, 0.075],
        [zE(1.968) - 0.044, 1.968, 0.06]
      ])
    pressed(g, P, fo, fw, fr, { lip: 0.026, rows: 6 })
    glazed(g, M.carGlass, fw, fr, -0.014)
    ringOf(g, M.rubber, fw, fr, -0.006, 0.01)
    ringOf(g, M.dull, fw, fr, 0.0035, 0.004)
    cyl(g, M.black, wx(0.4, 2.565) + 0.018, 2.565, s * 0.4, 0.016, 0.034, 0.016, 16).rotation.z = PI / 2
    strut(
      g,
      M.black,
      [wx(0.4, 2.555) + 0.034, 2.56, s * 0.4],
      [wx(0.3, 2.2) + 0.026, 2.2, s * 0.3],
      0.01,
      0.006
    )
    strut(
      g,
      M.rubber,
      [wx(0.36, 2.44) + 0.016, 2.44, s * 0.355],
      [wx(0.22, 2.02) + 0.014, 2.02, s * 0.235],
      0.01,
      0.012
    )
    strut(
      g,
      M.dull,
      [1.635, 1.905, s * (W(1.905) - 0.012)],
      [1.56, 2.535, s * (W(2.535) - 0.012)],
      0.018,
      0.02
    )
    strut(
      g,
      M.black,
      [1.621, 1.905, s * (W(1.905) - 0.014)],
      [1.546, 2.535, s * (W(2.535) - 0.014)],
      0.009,
      0.018
    )
    soft(g, M.chrome, 1.645, 1.95, s * (W(1.95) - 0.038), 0.055, 0.016, 0.02, 0.005)
    plate(g, M.chrome, 1.19, 1.64, s * (W(1.64) + 0.006), 0.205, 0.062, 0.008, { r: 0.02, edge: 0.003 })
    soft(g, M.chrome, 1.178, 1.64, s * (W(1.64) + 0.036), 0.15, 0.026, 0.018, 0.008)
    for (const q of [-0.058, 0.058])
      soft(g, M.chrome, 1.178 + q, 1.64, s * (W(1.64) + 0.02), 0.02, 0.022, 0.03, 0.005)
    cyl(g, M.dull, 1.272, 1.64, s * (W(1.64) + 0.012), 0.011, 0.008, 0.011, 16).rotation.x = PI / 2
    curve(
      g,
      M.chrome,
      [
        [0.895, 1.13, s * (W(1.13) - 0.01)],
        [0.895, 1.14, s * (W(1.2) + 0.045)],
        [0.895, 1.2, s * (W(1.2) + 0.062)],
        [0.895, 1.75, s * (W(1.7) + 0.062)],
        [0.895, 2.26, s * (W(2.3) + 0.062)],
        [0.895, 2.33, s * (W(2.3) + 0.045)],
        [0.895, 2.34, s * (W(2.34) - 0.01)]
      ],
      0.0145,
      60,
      14
    )
    for (const y of [1.135, 2.337])
      lathe(
        g,
        M.chrome,
        [
          [0.034, 0],
          [0.034, 0.005],
          [0.02, 0.01]
        ],
        0.895,
        y,
        s * (W(y) - 0.001),
        24,
        'z'
      ).rotation.y = s > 0 ? 0 : PI
    soft(g, M.dull, 1.49, sill - 0.012, s * (W(sill) - 0.05), 0.86, 0.024, 0.14, 0.006)
    const mz = s * (W(2.2) + 0.3)
    curve(
      g,
      M.chrome,
      [
        [1.94, 2.555, s * (W(2.55) - 0.01)],
        [1.99, 2.575, s * (W(2.55) + 0.14)],
        [2.03, 2.57, mz - s * 0.02],
        [2.035, 2.545, mz],
        [2.035, 2.2, mz],
        [2.035, 1.8, mz],
        [2.03, 1.775, mz - s * 0.02],
        [1.99, 1.765, s * (W(1.8) + 0.14)],
        [1.965, 1.745, s * (W(1.8) - 0.01)]
      ],
      0.0095,
      90,
      10
    )
    rod(g, M.chrome, [1.95, 2.12, s * (W(2.12) - 0.005)], [2.035, 2.18, mz], 0.0065, 8)
    soft(g, M.bright, 2.03, 2.245, mz + s * 0.012, 0.04, 0.43, 0.185, 0.016)
    panel(g, M.mirror, 2.0094, 2.245, mz + s * 0.012, 0.165, 0.405, -PI / 2)
    const cv = lathe(
      g,
      M.chrome,
      [
        [0, 0.02],
        [0.045, 0.014],
        [0.066, 0],
        [0.066, -0.006]
      ],
      2.03,
      1.905,
      mz,
      32,
      'x'
    )
    const cm = mesh(
      g,
      new T.SphereGeometry(0.13, 28, 10, 0, TAU, 0, 0.5).rotateZ(PI / 2),
      M.mirror,
      2.142,
      1.905,
      mz
    )
    curve(
      g,
      P,
      [
        [xA(2.05) - 0.03, 2.05, s * (W(2.05) + 0.006)],
        [xA(2.4) - 0.036, 2.4, s * (W(2.4) + 0.008)],
        [xA(2.57) - 0.05, 2.575, s * (W(2.57) + 0.011)],
        [1.62, 2.606, s * (W(2.6) + 0.014)],
        [1.2, 2.608, s * (W(2.6) + 0.014)],
        [0.86, 2.604, s * (W(2.6) + 0.012)],
        [0.745, 2.575, s * (W(2.57) + 0.004)]
      ],
      0.0085,
      90,
      8
    )
    const L = s > 0 ? 0.62 : 0.5,
      hy = 2.862
    lathe(
      g,
      M.chrome,
      [
        [0, -L * 0.72],
        [0.032, -L * 0.72],
        [0.036, -L * 0.7],
        [0.036, -L * 0.62],
        [0.022, -L * 0.6],
        [0.0165, -L * 0.5],
        [0.018, -L * 0.2],
        [0.024, 0],
        [0.036, L * 0.12],
        [0.058, L * 0.2],
        [0.088, L * 0.255],
        [0.096, L * 0.265],
        [0.098, L * 0.272],
        [0.093, L * 0.275],
        [0.07, L * 0.215],
        [0.03, L * 0.1],
        [0, L * 0.02]
      ],
      1.3,
      hy,
      s * 0.42,
      44,
      'x'
    )
    for (const q of [1.3 - L * 0.5, 1.33]) {
      strut(g, M.chrome, [q, hy - 0.015, s * 0.42], [q, 2.745, s * 0.42], 0.022, 0.012)
      soft(g, M.chrome, q, 2.75, s * 0.42, 0.055, 0.01, 0.045, 0.003)
    }
  }
  sheet(g, P, 20, 6, (u, v) => {
    const z = (u - 0.5) * 2 * zE(belt)
    return [wx(z, belt), yl(v), z]
  })
  strut(g, M.dull, [wx(0, 1.9) + 0.004, 1.9, 0], [wx(0, 2.6) + 0.004, 2.6, 0], 0.03, 0.012)
  {
    const e = y => W(y) - 0.07,
      q = (z, y, d) => [xC(y) - d, y, z],
      o = outline(
        [
          [-e(belt), belt, 0.01],
          [-e(top), top, 0.02],
          [e(top), top, 0.02],
          [e(belt), belt, 0.01]
        ],
        14
      ),
      w = outline(
        [
          [-0.56, 1.99, 0.06],
          [-0.545, 2.44, 0.06],
          [0.545, 2.44, 0.06],
          [0.56, 1.99, 0.06]
        ],
        14
      )
    pressed(g, P, o, w, q, { lip: 0.03, rows: 6 })
    glazed(g, M.carGlass, w, q, -0.016)
    ringOf(g, M.rubber, w, q, -0.004, 0.01)
    sheet(g, P, 40, 16, (u, v) => {
      const z = (u - 0.5) * 2 * e(belt),
        y = yl(v)
      return [X0 - 0.005 * (0.5 + 0.5 * cos(z * 34)) * ss(0.06, 0.12, v) * ss(0.96, 0.9, v), y, z]
    })
  }
  {
    const cx = (xA(top) + xC(top)) / 2,
      hz = W(top) + 0.003,
      o = outline(
        [
          [1, -1, 0.12],
          [1, 1, 0.12],
          [-1, 1, 0.12],
          [-1, -1, 0.12]
        ],
        18,
        8
      ),
      n = o.length - 1
    sheet(
      g,
      P,
      n,
      [0, 0.12, 0.25, 0.4, 0.55, 0.68, 0.78, 0.86, 0.91, 0.945, 0.97, 0.985, 0.995, 1],
      (u, v) => {
        const [p, q] = o[Math.round(u * n)],
          X = v * p,
          Q = v * q,
          r = 0.006 * exp(-(((abs(Q) - 0.4) / 0.03) ** 2)) * ss(0.92, 0.8, abs(X))
        return [
          X > 0 ? cx + X * (wx(hz * Q, top) + 0.01 - cx) : cx + X * (cx - xC(top) + 0.006),
          top - 0.012 + 0.045 * (1 - v * v) + 0.1 * Math.sqrt(max(0, 1 - v ** 7)) + r,
          hz * Q
        ]
      },
      { closed: true }
    )
    sheet(g, M.vinyl, 24, 30, (u, v) => {
      const a = 2 * u - 1,
        b = 2 * v - 1
      return [
        cx - 0.02 + 0.6 * a,
        top
          - 0.012
          + 0.04 * (1 - a ** 4) * (1 - b ** 6)
          - 0.006 * abs(sin(u * PI * 7)) * abs(sin(v * PI * 10)),
        b * 0.8
      ]
    })
  }
  const vz = 0.905
  sheet(g, P, 40, 10, (u, v) => {
    const z = (u - 0.5) * 2 * vz
    return [
      wx(z, top) + 0.004 + 0.275 * v,
      top + 0.04 - 0.02 * v - 0.085 * v * v - 0.006 * (z / vz) ** 2,
      z * (1 - 0.02 * v)
    ]
  })
  curve(
    g,
    M.chrome,
    Array.from({ length: 21 }, (_, i) => {
      const z = (i / 20 - 0.5) * 2 * vz
      return [wx(z, top) + 0.281, top - 0.066 - 0.006 * (z / vz) ** 2, z * 0.98]
    }),
    0.0085,
    80,
    8
  )
  for (const z of [-0.62, 0, 0.62])
    strut(g, M.dull, [wx(z, 2.57) + 0.01, 2.565, z], [wx(z, top) + 0.2, top - 0.018, z], 0.02, 0.005)
  for (const z of [-0.64, -0.2, 0, 0.2, 0.64]) {
    const x = 1.735 - 0.03 * abs(z),
      y = 2.733 - 0.075 * z * z
    soft(g, M.chrome, x - 0.02, y - 0.012, z, 0.125, 0.022, 0.062, 0.008)
    const o = lathe(
      g,
      M.marker,
      [
        [0, 0.055],
        [0.014, 0.05],
        [0.024, 0.034],
        [0.029, 0.01],
        [0.03, -0.01]
      ],
      x,
      y + 0.016,
      z,
      20,
      'x'
    )
    lathe(
      g,
      M.chrome,
      [
        [0.031, -0.006],
        [0.033, -0.022],
        [0.024, -0.06],
        [0.01, -0.082],
        [0, -0.086]
      ],
      x,
      y + 0.016,
      z,
      20,
      'x'
    )
  }
  rod(g, M.black, [0.8, 2.7, -0.72], [0.78, 3.4, -0.74], 0.004, 8, 0.0018)
  lathe(
    g,
    M.chrome,
    [
      [0.016, 0],
      [0.014, 0.02],
      [0.007, 0.05]
    ],
    0.8,
    2.675,
    -0.72,
    14
  )
  box(g, M.under, 1.36, sill + 0.02, 0, 1.3, 0.04, 1.8)
  sheet(g, M.rubber, 20, 24, (u, v) => [
    0.76 + 1.18 * u,
    sill + 0.045 + 0.14 * exp(-(((v - 0.5) / 0.16) ** 2)) + 0.003 * sin(u * 150),
    (v - 0.5) * 1.74
  ])
  for (const s of [-1, 1]) {
    const st = (w, h, t, m) => (u, v) => {
      const a = (u - 0.5) * 2,
        b = (v - 0.5) * 2,
        k = (1 - abs(a) ** 7) * (1 - abs(b) ** 6)
      return [(b * h) / 2, (t + 0.008 * abs(sin(u * PI * 6))) * k ** 0.35, (a * w) / 2]
    }
    const c = sheet(g, M.hide, 30, 12, st(0.6, 0.54, 0.085))
    c.position.set(1.06, 1.545, s * 0.46)
    soft(g, M.hideDark, 1.06, 1.48, s * 0.46, 0.52, 0.16, 0.58, 0.04)
    const b = sheet(g, M.hide, 30, 12, st(0.58, 0.68, 0.075))
    b.position.set(0.885, 1.9, s * 0.46)
    b.rotation.z = -PI / 2 + 0.1
    soft(g, M.hideDark, 0.835, 1.87, s * 0.46, 0.09, 0.68, 0.57, 0.035).rotation.z = 0.1
    soft(g, M.under, 1.06, 1.24, s * 0.46, 0.42, 0.36, 0.4, 0.02)
    soft(g, M.vinyl, 1.5, 1.44, s * (W(1.4) - 0.03), 0.8, 0.72, 0.045, 0.015)
    soft(g, M.vinyl, 1.34, 1.66, s * (W(1.6) - 0.075), 0.34, 0.05, 0.07, 0.02)
    cyl(g, M.chrome, 1.62, 1.5, s * (W(1.5) - 0.06), 0.02, 0.022, 0.02, 16).rotation.x = PI / 2
    strut(g, M.chrome, [1.62, 1.5, s * (W(1.5) - 0.072)], [1.55, 1.57, s * (W(1.5) - 0.072)], 0.012, 0.007)
    soft(g, M.vinyl, wx(0.42, 2.5) - 0.07, 2.525, s * 0.42, 0.15, 0.018, 0.52, 0.007).rotation.z = 0.5
  }
  soft(g, M.dashpad, 1.915, 1.85, 0, 0.27, 0.1, 1.74, 0.045)
  soft(g, M.dark, 1.93, 1.66, 0, 0.24, 0.34, 1.7, 0.03)
  const da = group(g, '', 1.8, 1.735, -0.42, -PI / 2)
  plate(da, M.oak, 0, 0, 0, 0.8, 0.185, 0.02, { r: 0.025 })
  const face = (r, t, n, s) =>
    print(
      192,
      192,
      (c, w) => {
        c.fillStyle = '#0c0d0e'
        c.fillRect(0, 0, w, w)
        c.translate(96, 96)
        for (let i = 0; i <= n; i++) {
          const a = 2.35 + (i / n) * 4.7
          c.strokeStyle = '#d9d8c8'
          c.lineWidth = i % 2 ? 2 : 5
          c.beginPath()
          c.moveTo(84 * cos(a), 84 * sin(a))
          c.lineTo((i % 2 ? 74 : 66) * cos(a), (i % 2 ? 74 : 66) * sin(a))
          c.stroke()
        }
        centred(c, t, 0, 44, 'bold 22px Arial', '#d9d8c8')
        const a = 2.35 + s * 4.7
        c.strokeStyle = '#e2582a'
        c.lineWidth = 6
        c.beginPath()
        c.moveTo(-14 * cos(a), -14 * sin(a))
        c.lineTo(66 * cos(a), 66 * sin(a))
        c.stroke()
      },
      { seed: n, age: 0.2 }
    )
  for (const [i, [q, w, r, t]] of [
    [-0.27, 0, 0.062, 'MPH'],
    [-0.12, 0, 0.062, 'RPM'],
    [0.005, 0.042, 0.033, 'OIL'],
    [0.085, 0.042, 0.033, 'AIR'],
    [0.165, 0.042, 0.033, 'TEMP'],
    [0.245, 0.042, 0.033, 'AMP'],
    [0.005, -0.042, 0.033, 'FUEL'],
    [0.085, -0.042, 0.033, 'PYRO'],
    [0.165, -0.042, 0.033, 'AXLE'],
    [0.245, -0.042, 0.033, 'VAC']
  ].entries()) {
    lathe(
      da,
      M.chrome,
      [
        [r - 0.004, 0.01],
        [r + 0.002, 0.019],
        [r + 0.007, 0.016],
        [r + 0.008, 0.01]
      ],
      q,
      w,
      0,
      28,
      'z'
    )
    mesh(
      da,
      new T.CircleGeometry(r, 28),
      face(r, t, r > 0.05 ? 16 : 8, [0, 0, 0.55, 0.7, 0.45, 0.5, 0.62, 0.1, 0.4, 0.3][i]),
      q,
      w,
      0.0125
    )
  }
  for (let i = 0; i < 7; i++) {
    lathe(
      da,
      M.chrome,
      [
        [0.009, 0.01],
        [0.009, 0.014],
        [0.003, 0.016],
        [0.004, 0.034],
        [0, 0.036]
      ],
      -0.33 + i * 0.032 + (i > 3 ? 0.53 : 0),
      -0.07,
      0,
      12,
      'z'
    )
  }
  const sw = group(g, '', 1.565, 1.8, -0.42)
  sw.rotation.z = 0.95
  rod(sw, M.dark, [0, 0, 0], [0.36, -0.02, 0], 0.028, 14)
  mesh(sw, new T.TorusGeometry(0.262, 0.0145, 14, 72).rotateY(PI / 2), M.black)
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + PI / 2
    for (const q of [-0.013, 0.013])
      rod(
        sw,
        M.chrome,
        [0, q * sin(a), q * cos(a)],
        [0, 0.252 * cos(a) + q * sin(a), 0.252 * sin(a) - q * cos(a)],
        0.0055,
        8
      )
  }
  lathe(
    sw,
    M.black,
    [
      [0.06, 0.02],
      [0.06, -0.012],
      [0.05, -0.026],
      [0, -0.03]
    ],
    0,
    0,
    0,
    32,
    'x'
  )
  for (const [q, h, o] of [
    [-0.02, 1.8, -0.05],
    [0.09, 1.68, 0.0]
  ]) {
    curve(
      g,
      M.dull,
      [
        [1.5, 1.1, q],
        [1.46, 1.45, q],
        [1.38, h - 0.05, q + o * 0.3],
        [1.35, h, q + o * 0.4]
      ],
      0.0115,
      18,
      10
    )
    mesh(g, new T.SphereGeometry(0.031, 20, 14), M.black, 1.348, h + 0.022, q + o * 0.4)
  }
  soft(g, M.dark, 1.7, 2.545, 0.22, 0.2, 0.055, 0.17, 0.01)
  panel(
    g,
    print(
      256,
      72,
      (c, w, h) => {
        c.fillStyle = '#191a1b'
        c.fillRect(0, 0, w, h)
        c.fillStyle = '#c9c6ba'
        c.fillRect(150, 12, 86, 34)
        centred(c, '19', 50, 38, 'bold 40px Arial', '#d8552a')
      },
      { seed: 3 }
    ),
    1.5995,
    2.545,
    0.22,
    0.155,
    0.044,
    -PI / 2
  )
}

function vessel(g, M, P, B) {
  const us = []
  for (let i = 0; i <= 72; i++) us.push(i / 72)
  sheet(g, M.mill, us, 112, (u, v) => {
    const x = L0 + (L1 - L0) * u,
      a = v * TAU,
      p = oval(a, 1, wave(x, a))
    return [x, p[0], p[1]]
  })
  for (const [q, d] of [
    [L0, -1],
    [L1, 1]
  ]) {
    sheet(g, M.mill, 112, [0, 0.04, 0.08, 0.14, 0.22, 0.32, 0.44, 0.58, 0.74, 0.88, 1], (u, v) => {
      const k = cos((v * PI) / 2),
        p = oval(u * TAU, k)
      return [
        q + d * (0.165 * sin((v * PI) / 2) ** 0.62 - 0.004 * (abs(v - 0.44) < 0.09 ? 1 : 0)),
        p[0],
        p[1]
      ]
    })
    sheet(g, M.bright, 112, 10, (u, v) => {
      const a = v * PI,
        p = oval(u * TAU, 1, 0.02 * sin(a))
      return [q + d * (0.01 - 0.02 * cos(a)), p[0], p[1]]
    })
  }
  for (const q of JOINTS.slice(1, -1)) {
    sheet(g, M.bright, 112, [0, 0.12, 0.25, 0.5, 0.75, 0.88, 1], (u, v) => {
      const p = oval(u * TAU, 1, 0.0125 * min(1, 2.4 * sin(v * PI) ** 0.8) + 0.0005)
      return [q + (v - 0.5) * 0.086, p[0], p[1]]
    })
    for (let i = 0; i < 64; i++) {
      const a = ((i + 0.5) / 64) * TAU,
        p = oval(a, 1, 0.0135)
      mesh(
        g,
        new T.SphereGeometry(0.0058, 7, 5),
        M.bright,
        q + (i % 2 ? 0.026 : -0.026),
        p[0],
        p[1]
      ).castShadow = false
    }
  }
  const sign = print(
    2048,
    256,
    (c, w, h) => {
      c.fillStyle = '#a5261a'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#e8dec7'
      c.fillRect(0, 14, w, 7)
      c.fillRect(0, h - 21, w, 7)
      centred(c, 'Mesa', w * 0.155, h * 0.53, 'italic bold 176px Georgia', '#f0e6cf')
      centred(
        c,
        'PETROLEUM  PRODUCTS',
        w * 0.645,
        h * 0.545,
        'bold 98px Arial Narrow, Arial',
        '#f0e6cf',
        '9px'
      )
    },
    { seed: 21, age: 1.2, rough: 0.36 }
  )
  const flam = print(
    1024,
    128,
    (c, w, h) => {
      c.fillStyle = '#e8dec7'
      c.fillRect(0, 0, w, h)
      centred(c, 'FLAMMABLE', w / 2, h * 0.55, 'bold 104px Arial', '#a5261a', '18px')
    },
    { seed: 22, age: 1.0, rough: 0.4 }
  )
  for (const s of [-1, 1]) {
    const band = (m, a0, a1, xa, xb) =>
      (sheet(g, m, 48, 10, (u, v) => {
        const x = s > 0 ? xa + (xb - xa) * u : xb - (xb - xa) * u,
          a = a0 + (a1 - a0) * v,
          n = min(...JOINTS.map(j => abs(x - j))),
          p = oval(a, 1, wave(x, s > 0 ? a : PI - a) + 0.0026 + 0.0125 * ss(0.052, 0.036, n))
        return [x, p[0], s * p[1]]
      }).castShadow = false)
    band(sign, -0.02, 0.4, L0 + 0.06, L1 - 0.06)
    band(flam, -0.52, -0.33, -3.15, -1.35)
    curve(
      g,
      M.bright,
      Array.from({ length: 25 }, (_, i) => {
        const x = L0 + 0.05 + ((L1 - L0 - 0.1) * i) / 24,
          p = oval(0.52, 1, 0.01)
        return [x, p[0], s * p[1]]
      }),
      0.01,
      80,
      8
    )
    for (const [q, m] of [
      [L0 + 0.22, M.tail],
      [-2.3, M.amber],
      [L1 - 0.22, M.amber]
    ]) {
      const p = oval(-0.6, 1, 0.004)
      soft(g, M.chrome, q, p[0], s * p[1], 0.12, 0.055, 0.018, 0.007)
      const o = soft(g, m, q, p[0], s * (p[1] + 0.012), 0.092, 0.036, 0.02, 0.009)
    }
  }
  const Y = TY + TB
  for (const s of [-1, 1]) {
    sheet(g, M.bright, 40, 5, (u, v) => [
      L0 + 0.12 + (L1 - L0 - 0.24) * u,
      Y - 0.045 + [0, 0.1, 0.165, 0.172, 0.166, 0.15][Math.round(v * 5)],
      s * (0.395 + [0, 0, 0, 0.006, 0.014, 0.014][Math.round(v * 5)])
    ])
    strut(g, M.dull, [L0 + 0.14, Y + 0.045, s * 0.3], [L1 - 0.14, Y + 0.045, s * 0.3], 0.028, 0.04)
  }
  for (const q of [L0 + 0.12, L1 - 0.12]) box(g, M.bright, q, Y + 0.045, 0, 0.008, 0.155, 0.79)
  for (let i = 0; i < 94; i++) {
    const x = L0 + 0.17 + i * 0.0492
    box(g, M.dull, x, Y + 0.062, 0, 0.0045, 0.026, 0.6).castShadow = i % 3 === 0
  }
  for (const z of [-0.2, -0.1, 0, 0.1, 0.2])
    box(g, M.dull, (L0 + L1) / 2, Y + 0.06, z, L1 - L0 - 0.3, 0.014, 0.005).castShadow = false
  for (const q of [L0 + 0.68, L0 + 1.9, L0 + 3.1, L0 + 4.32]) {
    lathe(
      g,
      M.bright,
      [
        [0.27, -0.1],
        [0.27, 0.035],
        [0.3, 0.037],
        [0.302, 0.052],
        [0.262, 0.055]
      ],
      q,
      Y + 0.075,
      0,
      56
    )
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU
      bolt(g, M.zinc, q + 0.286 * cos(a), Y + 0.133, 0.286 * sin(a), 0.0095, 'y', 0.012)
    }
    lathe(
      g,
      M.bright,
      [
        [0.262, 0.058],
        [0.264, 0.074],
        [0.25, 0.086],
        [0.2, 0.104],
        [0.12, 0.118],
        [0, 0.122]
      ],
      q,
      Y + 0.075,
      0,
      56
    )
    strut(g, M.zinc, [q - 0.3, Y + 0.198, 0], [q + 0.3, Y + 0.198, 0], 0.046, 0.018)
    for (const e of [-1, 1]) {
      rod(g, M.zinc, [q + e * 0.3, Y + 0.1, 0], [q + e * 0.3, Y + 0.225, 0], 0.01, 10)
      lathe(
        g,
        M.zinc,
        [
          [0.018, 0],
          [0.018, 0.018],
          [0.01, 0.02]
        ],
        q + e * 0.3,
        Y + 0.206,
        0,
        6
      )
    }
    lathe(
      g,
      M.brass,
      [
        [0.036, 0],
        [0.036, 0.016],
        [0.026, 0.022],
        [0.026, 0.048],
        [0.04, 0.052],
        [0.04, 0.064],
        [0.014, 0.072],
        [0, 0.073]
      ],
      q - 0.1,
      Y + 0.17,
      0.135,
      24
    )
    lathe(
      g,
      M.dull,
      [
        [0.028, 0],
        [0.028, 0.04],
        [0.046, 0.044],
        [0.048, 0.052],
        [0.02, 0.066],
        [0, 0.068]
      ],
      q + 0.13,
      Y + 0.165,
      -0.12,
      24
    )
    curve(
      g,
      M.dull,
      [
        [q + 0.13, Y + 0.1, -0.2],
        [q + 0.13, Y + 0.12, -0.29],
        [q + 0.1, Y + 0.1, -0.345]
      ],
      0.018,
      14,
      10
    )
  }
  rod(g, M.dull, [L0 + 0.2, Y + 0.1, -0.345], [L1 - 0.2, Y + 0.1, -0.345], 0.026, 16)
  curve(
    g,
    M.dull,
    [
      [L0 + 0.2, Y + 0.1, -0.345],
      [L0 + 0.02, Y + 0.09, -0.36],
      [L0 - 0.13, Y - 0.06, -0.4],
      [L0 - 0.215, TY + 0.3, -0.46],
      [L0 - 0.225, TY - 0.2, -0.48],
      [L0 - 0.215, 1.15, -0.48],
      [L0 - 0.16, 0.98, -0.48]
    ],
    0.026,
    60,
    14
  )
  for (const s of [-1, 1])
    curve(
      g,
      M.bright,
      [
        [L0 + 0.14, Y + 0.06, s * 0.4],
        [L0 + 0.14, Y + 0.33, s * 0.405],
        [L0 + 0.24, Y + 0.4, s * 0.405],
        [L0 + 1.6, Y + 0.405, s * 0.405],
        [L1 - 1.6, Y + 0.405, s * 0.405],
        [L1 - 0.24, Y + 0.4, s * 0.405],
        [L1 - 0.14, Y + 0.33, s * 0.405],
        [L1 - 0.14, Y + 0.06, s * 0.4]
      ],
      0.0165,
      140,
      12
    )
  for (const q of [-3.3, -2.25, -1.2])
    for (const s of [-1, 1]) rod(g, M.bright, [q, Y + 0.1, s * 0.405], [q, Y + 0.4, s * 0.405], 0.013, 10)
  for (const z of [0.4, 0.76]) {
    curve(
      g,
      M.bright,
      [
        [L0 - 0.26, 0.9, z],
        [L0 - 0.26, 1.5, z],
        [L0 - 0.26, 2.35, z],
        [L0 - 0.23, 2.7, z - 0.02],
        [L0 - 0.08, 2.98, z - 0.05],
        [L0 + 0.14, 3.12, z - 0.1]
      ],
      0.0165,
      60,
      12
    )
    for (const y of [1.32, 2.3]) rod(g, M.bright, [L0 - 0.26, y, z], [L0 - 0.05, y, z], 0.011, 10)
    lathe(
      g,
      M.dull,
      [
        [0.03, 0],
        [0.026, 0.02],
        [0.0165, 0.03]
      ],
      L0 - 0.26,
      0.885,
      z,
      18
    )
  }
  for (let i = 0; i < 8; i++) {
    const y = 1.02 + i * 0.235
    rod(g, M.bright, [L0 - 0.26, y, 0.4], [L0 - 0.26, y, 0.76], 0.0135, 12)
    for (let k = 0; k < 11; k++)
      lathe(
        g,
        M.dull,
        [
          [0.0135, -0.004],
          [0.0155, -0.002],
          [0.0155, 0.002],
          [0.0135, 0.004]
        ],
        L0 - 0.26,
        y,
        0.43 + k * 0.03,
        10,
        'z'
      )
  }
  const X = L0 - 0.172,
    pc = group(g, '', X - 0.012, 2.02, -0.05, -PI / 2)
  const pf = plate(pc, M.dull, 0, 0, 0, 0.345, 0.345, 0.012, {
    r: 0.014,
    edge: 0.003,
    holes: [[0, 0, 0.25, 0.25, 0.006]]
  })
  pf.rotation.z = PI / 4
  const ph = mesh(
    pc,
    new T.PlaneGeometry(0.278, 0.278).rotateZ(PI / 4),
    print(
      384,
      384,
      (c, w, h) => {
        c.translate(w / 2, h / 2)
        c.fillStyle = '#b8261b'
        c.fillRect(-w, -h, 2 * w, 2 * h)
        c.rotate(PI / 4)
        c.strokeStyle = '#f3ead6'
        c.lineWidth = 6
        c.strokeRect(-172, -172, 344, 344)
        c.rotate(-PI / 4)
      },
      { seed: 24, age: 0.4 }
    ),
    0,
    0,
    0.0045
  )
  ph.castShadow = false
  panel(
    pc,
    print(
      384,
      384,
      (c, w, h) => {
        c.fillStyle = '#f3ead6'
        c.fillRect(66, 150, 252, 84)
        centred(c, '1203', w / 2, 194, 'bold 84px Arial', '#1b1816')
        c.beginPath()
        c.moveTo(192, 56)
        c.bezierCurveTo(250, 104, 224, 140, 192, 140)
        c.bezierCurveTo(158, 140, 152, 106, 192, 56)
        c.fill()
        centred(c, '3', w / 2, 286, 'bold 58px Arial', '#f3ead6')
      },
      { clear: true, seed: 23, age: 0.3 }
    ),
    0,
    0,
    0.0062,
    0.3,
    0.3
  )
  const no = print(
    1024,
    300,
    (c, w, h) => {
      c.fillStyle = '#e8dec7'
      c.fillRect(0, 0, w, h)
      c.strokeStyle = '#a5261a'
      c.lineWidth = 12
      c.strokeRect(16, 16, w - 32, h - 32)
      centred(c, 'THIS VEHICLE STOPS AT', w / 2, 106, 'bold 66px Arial Narrow, Arial', '#a5261a', '4px')
      centred(c, 'ALL RAILROAD CROSSINGS', w / 2, 200, 'bold 66px Arial Narrow, Arial', '#a5261a', '4px')
    },
    { seed: 25, age: 1.1 }
  )
  plate(g, M.dull, X - 0.004, 1.64, -0.05, 0.66, 0.2, 0.008, { ry: -PI / 2, r: 0.008, edge: 0.001 })
  panel(g, no, X - 0.0088, 1.64, -0.05, 0.645, 0.187, -PI / 2)
  for (const z of [-0.2, 0, 0.2]) {
    soft(g, M.chrome, L0 - 0.085, 2.66, z, 0.05, 0.04, 0.09, 0.01)
    const o = soft(g, M.tail, L0 - 0.108, 2.66, z, 0.03, 0.03, 0.072, 0.01)
  }
}

function chassis(g, M, P, B) {
  for (const s of [-1, 1])
    rolled(
      g,
      M.under,
      [
        [-0.04, -0.13],
        [0.04, -0.13],
        [0.04, -0.118],
        [-0.028, -0.118],
        [-0.028, 0.118],
        [0.04, 0.118],
        [0.04, 0.13],
        [-0.04, 0.13]
      ].map(p => [p[0] * s, p[1]]),
      9.2,
      0.05,
      F,
      s * 0.43,
      'x'
    )
  for (const q of [-4.2, -3.0, -1.5, -0.3, 1.1, 2.6, 4.4]) box(g, M.under, q, F, 0, 0.09, 0.2, 0.84)
  for (const s of [-1, 1])
    for (let i = 0; i < 26; i++)
      bolt(g, M.under, -4.4 + i * 0.335, F + (i % 2 ? 0.07 : -0.07), s * 0.474, 0.011, 'z', 0.01)
  const spring = (x, z, len, n, y) => {
    for (let i = 0; i < n; i++) {
      const L = len * (1 - (i / n) * 0.78),
        t = 0.0125,
        c = q => -0.085 * (1 - (q / (len / 2)) ** 2),
        top = [],
        bot = []
      for (let k = 0; k <= 14; k++) {
        const q = (k / 14 - 0.5) * L
        top.push([q, c(q) - i * t])
        bot.unshift([q, c(q) - i * t - t * 0.86])
      }
      rolled(
        g,
        M.steel,
        [...bot, ...top.reverse()].map(p => [p[0], p[1]]),
        0.078,
        x,
        y,
        z,
        'z'
      )
    }
    for (const q of [-0.07, 0.07])
      curve(
        g,
        M.steel,
        [
          [x + q, y - 0.27, z - 0.055],
          [x + q, y - 0.07, z - 0.055],
          [x + q, y - 0.045, z],
          [x + q, y - 0.07, z + 0.055],
          [x + q, y - 0.27, z + 0.055]
        ],
        0.0095,
        24,
        8
      )
    soft(g, M.under, x, y - 0.085 - n * 0.0125 - 0.015, z, 0.2, 0.03, 0.13, 0.006)
  }
  for (const s of [-1, 1]) {
    spring(FX, s * 0.43, 1.25, 7, 0.82)
    spring((R1 + R2) / 2, s * 0.5, 1.42, 9, 0.86)
    for (const e of [-0.62, 0.62]) {
      strut(g, M.under, [FX + e, 0.98, s * 0.43], [FX + e, 0.8, s * 0.43], 0.05, 0.09)
    }
    for (const r of [R1, R2]) {
      lathe(
        g,
        M.under,
        [
          [0, -0.1],
          [0.075, -0.095],
          [0.082, -0.07],
          [0.082, -0.012],
          [0.092, 0],
          [0.082, 0.012],
          [0.08, 0.07],
          [0.055, 0.095],
          [0, 0.1]
        ],
        r - 0.3,
        0.66,
        s * 0.6,
        28,
        'x'
      )
      rod(g, M.steel, [r - 0.22, 0.66, s * 0.6], [r - 0.06, 0.62, s * 0.6], 0.012, 8)
      curve(
        g,
        M.rubber,
        [
          [r - 0.36, 0.72, s * 0.6],
          [r - 0.42, 0.84, s * 0.52],
          [r - 0.3, 0.92, s * 0.44]
        ],
        0.012,
        16,
        8
      )
    }
  }
  for (const q of [FX, R1, R2]) {
    cyl(g, M.under, q, WR, 0, 0.075, 1.6, 0.075, 16).rotation.x = PI / 2
    if (q !== FX) {
      lathe(
        g,
        M.under,
        [
          [0, -0.22],
          [0.1, -0.21],
          [0.17, -0.16],
          [0.215, -0.07],
          [0.225, 0],
          [0.215, 0.07],
          [0.17, 0.16],
          [0.1, 0.21],
          [0, 0.22]
        ],
        q,
        WR,
        0,
        28,
        'z'
      )
      lathe(
        g,
        M.under,
        [
          [0.11, 0.1],
          [0.1, 0.24],
          [0.06, 0.3],
          [0, 0.31]
        ],
        q,
        WR + 0.02,
        0,
        20,
        'x'
      )
    }
  }
  rod(g, M.under, [R1 + 0.3, WR + 0.05, 0], [-0.2, 0.8, 0], 0.052, 16)
  rod(g, M.under, [-0.2, 0.8, 0], [1.9, 0.92, 0], 0.052, 16)
  rod(g, M.under, [R2 + 0.3, WR + 0.02, 0], [R1 - 0.22, WR + 0.02, 0], 0.048, 16)
  soft(g, M.under, 1.55, 0.96, 0, 0.8, 0.4, 0.42, 0.08)
  for (const s of [-1, 1]) rod(g, M.steel, [FX - 0.16, 0.44, -0.7], [FX - 0.16, 0.44, 0.7], 0.018, 10)
  for (const s of [-1, 1]) {
    const q = truckWheel(g, M, FX, WR, s * 0.94, s, { front: true })
    q.rotation.y += 0.12
    for (const r of [R1, R2]) truckWheel(g, M, r, WR, s * 0.985, s, { dual: true })
    const sz = s * 0.955
    soft(g, M.bright, 2.36, 0.7, sz, 0.6, 0.33, 0.4, 0.03)
    for (const q of [-0.2, 0.2]) soft(g, M.bright, 2.36 + q, 0.7, sz + s * 0.202, 0.03, 0.3, 0.01, 0.004)
    for (const y of [0.54, 0.875]) {
      plate(g, M.dull, 2.36, y, sz + s * 0.012, 0.625, 0.415, 0.022, { rx: -PI / 2, r: 0.02, edge: 0.004 })
      for (let i = 0; i < 13; i++)
        for (let k = 0; k < 8; k++)
          if ((i + k) % 2 === 0) {
            const o = box(
              g,
              M.dull,
              2.1 + i * 0.0435,
              y + 0.013,
              sz + s * 0.012 - 0.168 + k * 0.048,
              0.026,
              0.004,
              0.007,
              (i % 4 < 2 ? 1 : -1) * 0.7
            )
            o.castShadow = false
          }
    }
    soft(g, M.black, 2.36, 0.7, sz + s * 0.203, 0.1, 0.03, 0.006, 0.003)
    const tk = group(g, '', 1.12, 0.7, s * 0.885)
    lathe(
      tk,
      M.bright,
      [
        [0, -0.7],
        [0.06, -0.702],
        [0.17, -0.7],
        [0.215, -0.692],
        [0.232, -0.7],
        [0.262, -0.698],
        [0.279, -0.682],
        [0.285, -0.655],
        [0.285, 0.655],
        [0.279, 0.682],
        [0.262, 0.698],
        [0.232, 0.7],
        [0.215, 0.692],
        [0.17, 0.7],
        [0.06, 0.702],
        [0, 0.7]
      ],
      0,
      0,
      0,
      72,
      'x'
    )
    for (const q of [-0.42, 0.42]) {
      lathe(
        tk,
        M.black,
        [
          [0.2852, q - 0.042],
          [0.2885, q - 0.041],
          [0.2885, q + 0.041],
          [0.2852, q + 0.042]
        ],
        0,
        0,
        0,
        72,
        'x'
      )
      lathe(
        tk,
        M.bright,
        [
          [0.2885, q - 0.03],
          [0.2935, q - 0.027],
          [0.2935, q + 0.027],
          [0.2885, q + 0.03]
        ],
        0,
        0,
        0,
        72,
        'x'
      )
      rod(tk, M.zinc, [q, 0.2, s * 0.235], [q, 0.325, s * 0.195], 0.0085, 10)
      bolt(tk, M.zinc, q, 0.33, s * 0.192, 0.017, 'y', 0.018)
      strut(g, M.under, [1.12 + q, 0.94, s * 0.46], [1.12 + q, 0.42, s * 0.6], 0.075, 0.035)
      strut(g, M.under, [1.12 + q, 0.42, s * 0.58], [1.12 + q, 0.405, s * 0.86], 0.075, 0.03)
    }
    const fz = s * 0.115
    lathe(
      tk,
      M.bright,
      [
        [0.062, 0.25],
        [0.062, 0.3],
        [0.072, 0.302]
      ],
      -0.56,
      0,
      fz,
      32
    )
    lathe(
      tk,
      M.chrome,
      [
        [0.074, 0.3],
        [0.078, 0.306],
        [0.078, 0.334],
        [0.07, 0.342],
        [0.024, 0.346],
        [0.022, 0.356],
        [0, 0.358]
      ],
      -0.56,
      0,
      fz,
      32
    )
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU
      soft(tk, M.chrome, -0.56 + 0.077 * cos(a), 0.32, fz + 0.077 * sin(a), 0.012, 0.026, 0.012, 0.004)
    }
    curve(
      tk,
      M.dull,
      [
        [-0.5, 0.33, fz],
        [-0.44, 0.3, fz + s * 0.02],
        [-0.42, 0.285, fz]
      ],
      0.0035,
      14,
      6
    )
    plate(g, M.dull, 1.17, 1.003, s * 0.87, 0.98, 0.29, 0.018, { rx: -PI / 2, r: 0.012, edge: 0.003 })
    for (let i = 0; i < 22; i++)
      for (let k = 0; k < 5; k++)
        if ((i + k) % 2 === 0)
          box(
            g,
            M.dull,
            0.72 + i * 0.0425,
            1.014,
            s * 0.87 - 0.105 + k * 0.052,
            0.026,
            0.004,
            0.007,
            (i % 4 < 2 ? 1 : -1) * 0.7
          ).castShadow = false
    const ex = 0.455,
      ez = s * 1.02
    lathe(
      g,
      M.chrome,
      [
        [0.062, 1.02],
        [0.062, 3.16]
      ],
      ex,
      0,
      ez,
      36
    )
    curve(
      g,
      M.chrome,
      [
        [ex, 3.15, ez],
        [ex, 3.27, ez],
        [ex - 0.04, 3.37, ez],
        [ex - 0.14, 3.45, ez],
        [ex - 0.2, 3.475, ez]
      ],
      0.062,
      30,
      30
    )
    curve(
      g,
      M.black,
      [
        [ex - 0.17, 3.462, ez],
        [ex - 0.196, 3.474, ez]
      ],
      0.056,
      4,
      24
    )
    curve(
      g,
      M.rust,
      [
        [1.6, 0.74, s * 0.4],
        [0.85, 0.76, s * 0.62],
        [ex + 0.02, 0.82, ez - 0.05 * s],
        [ex, 0.93, ez],
        [ex, 1.05, ez]
      ],
      0.06,
      40,
      20
    )
    lathe(
      g,
      M.steel,
      [
        [0.063, 1.03],
        [0.069, 1.035],
        [0.069, 1.085],
        [0.063, 1.09]
      ],
      ex,
      0,
      ez,
      36
    )
    const N = 17,
      rowsY = [],
      rN = 16
    const hole = (i, j) => [(i + (j % 2) * 0.5 + 0.25) / N, 1.345 + j * 0.075]
    sheet(g, M.bright, 30, [0, 0.012, 0.024, 0.976, 0.988, 1], (u, v) => {
      const a = -PI * 0.62 + PI * 1.24 * u,
        e = v < 0.02 || v > 0.98 ? 0 : 0.0
      return [
        ex + (0.112 + (v === 0 || v === 1 ? 0.004 : 0)) * cos(a + (s * PI) / 2),
        1.26 + 1.29 * v,
        ez + (0.112 + (v === 0 || v === 1 ? 0.004 : 0)) * sin(a + (s * PI) / 2)
      ]
    })
    for (let j = 0; j < rN; j++)
      for (let i = 0; i < 9; i++) {
        const a = (i - 4 + (j % 2) * 0.5) * 0.4 + (s * PI) / 2
        if (abs(a - (s * PI) / 2) > 1.86) continue
        const o = mesh(g, SLOT, M.black, ex + 0.1132 * cos(a), 1.345 + j * 0.075, ez + 0.1132 * sin(a))
        o.rotation.y = PI / 2 - a
        o.castShadow = false
      }
    for (const y of [1.215, 2.605]) {
      lathe(
        g,
        M.bright,
        [
          [0.113, y - 0.018],
          [0.1175, y - 0.015],
          [0.1175, y + 0.015],
          [0.113, y + 0.018]
        ],
        ex,
        0,
        ez,
        44
      )
      strut(g, M.dull, [ex + 0.02, y, ez - s * 0.1], [0.71, y, s * 0.84], 0.032, 0.01)
    }
    for (const r of [R1, R2]) {
      sheet(g, M.bright, 40, [0, 0.03, 0.06, 0.2, 0.5, 0.8, 0.94, 0.97, 1], (u, v) => {
        const a = PI * (0.075 + 0.85 * u),
          k = v < 0.03 || v > 0.97 ? -0.016 : v < 0.06 || v > 0.94 ? -0.004 : 0
        return [r + (0.605 + k) * cos(a), WR + 0.02 + (0.605 + k) * sin(a), s * (0.595 + 0.575 * v)]
      })
      strut(g, M.under, [r, 1.12, s * 0.46], [r, 1.125, s * 1.05], 0.05, 0.012)
    }
    const flap = group(g, '', R2 - 0.7, 0.625, s * 0.88, -PI / 2)
    sheet(flap, M.rubber, 8, 12, (u, v) => [
      (u - 0.5) * 0.6,
      0.35 - 0.7 * v,
      -0.02 * v * v + 0.006 * sin(u * 6 + v * 3)
    ])
    panel(
      flap,
      print(
        512,
        200,
        (c, w, h) => {
          centred(c, 'Mesa', w / 2, h * 0.52, 'italic bold 170px Georgia', '#c9c0aa')
        },
        { clear: true, age: 2.4, seed: 61 + s }
      ),
      0,
      0.04,
      0.0095,
      0.36,
      0.14
    )
    soft(flap, M.bright, 0, -0.325, -0.01, 0.58, 0.055, 0.012, 0.003)
    rod(g, M.under, [R2 - 0.69, 0.98, s * 0.4], [R2 - 0.69, 0.98, s * 1.17], 0.022, 12)
    strut(g, M.under, [L0 + 0.05, 1.08, s * 0.43], [L1 - 0.05, 1.08, s * 0.43], 0.1, 0.12)
    for (const q of [L0 + 0.3, -3.0, -1.7, -0.3, L1 - 0.3]) {
      plate(g, M.under, q, 1.2, s * 0.6, 0.05, 0.34, 0.55, { r: 0.01 })
      soft(g, M.rubber, q, 1.285, s * 0.62, 0.1, 0.02, 0.5, 0.004)
    }
    const hz = s * 1.0,
      hy = 1.04
    lathe(
      g,
      M.bright,
      [
        [0.105, -1.36],
        [0.11, -1.35],
        [0.11, -1.33],
        [0.105, -1.32],
        [0.105, 0.44],
        [0.11, 0.45],
        [0.11, 0.47],
        [0.105, 0.48],
        [0.09, 0.49],
        [0, 0.495]
      ],
      0,
      hy,
      hz,
      44,
      'x'
    )
    const cap = lathe(
      g,
      M.dull,
      [
        [0, 0],
        [0.04, 0.002],
        [0.088, 0.004],
        [0.11, 0.014],
        [0.114, 0.03],
        [0.114, 0.055]
      ],
      -1.415,
      hy,
      hz,
      40,
      'x'
    )
    strut(g, M.dull, [-1.422, hy - 0.05, hz], [-1.422, hy + 0.05, hz], 0.016, 0.012)
    soft(g, M.dull, -1.372, hy + 0.118, hz, 0.075, 0.014, 0.04, 0.004)
    for (const q of [-1.12, -0.35, 0.3]) {
      lathe(
        g,
        M.dull,
        [
          [0.1055, q - 0.016],
          [0.109, q - 0.014],
          [0.109, q + 0.014],
          [0.1055, q + 0.016]
        ],
        0,
        hy,
        hz,
        44,
        'x'
      )
      strut(g, M.under, [q, 1.12, s * 0.52], [q, 1.12, s * 0.92], 0.045, 0.035)
    }
    const tl = group(g, '', L0 - 0.255, 0.93, s * 0.86, -PI / 2)
    plate(tl, M.dull, 0, 0, -0.02, 0.46, 0.15, 0.05, { r: 0.02, edge: 0.006 })
    for (const [q, m] of [
      [-s * 0.115, M.tail],
      [s * 0.115, M.amber]
    ].map(([q, m]) => [-q, m])) {
      lathe(
        tl,
        M.chrome,
        [
          [0.05, 0.006],
          [0.06, 0.01],
          [0.062, 0.022],
          [0.054, 0.026],
          [0.05, 0.02]
        ],
        q,
        0,
        0,
        40,
        'z'
      )
      const o = sheet(
        tl,
        m,
        40,
        8,
        (u, v) => {
          const a = -u * TAU,
            r = 0.0515 * v
          return [q + r * cos(a), r * sin(a), 0.03 - 0.012 * v * v + 0.001 * cos(r * 560)]
        },
        { closed: true }
      )
      o.castShadow = false
    }
    strut(g, M.under, [L0 - 0.225, 0.93, s * 0.86], [L0 + 0.1, 0.95, s * 0.5], 0.05, 0.05)
  }
  for (let i = 0; i < 4; i++) {
    const q = -1.23 + i * 0.3,
      Z = -1.0,
      hue = [0xa5261a, 0x2f7f86, 0xd0a03a, 0xe6dfcf][i]
    curve(
      g,
      M.dull,
      [
        [q, 1.16, -0.56],
        [q, 0.84, -0.56],
        [q, 0.7, -0.6],
        [q, 0.655, -0.7],
        [q, 0.655, -0.8]
      ],
      0.052,
      30,
      22
    )
    lathe(
      g,
      M.dull,
      [
        [0.052, -0.02],
        [0.086, -0.018],
        [0.086, 0.004],
        [0.074, 0.006],
        [0.076, 0.05],
        [0.086, 0.052],
        [0.086, 0.074],
        [0.056, 0.076]
      ],
      q,
      0.655,
      -0.78,
      36,
      'z'
    ).rotation.y = PI
    for (let k = 0; k < 8; k++) {
      const a = ((k + 0.5) / 8) * TAU
      for (const zz of [-0.772, -0.847])
        bolt(g, M.zinc, q + 0.076 * cos(a), 0.655 + 0.076 * sin(a), zz, 0.0085, 'z', 0.012)
    }
    lathe(
      g,
      M.brass,
      [
        [0.056, 0],
        [0.062, 0.004],
        [0.062, 0.052],
        [0.056, 0.056],
        [0.07, 0.058],
        [0.072, 0.066],
        [0.072, 0.104],
        [0.064, 0.11],
        [0, 0.112]
      ],
      q,
      0.655,
      -0.85,
      36,
      'z'
    ).rotation.y = PI
    for (const e of [-1, 1]) {
      strut(g, M.brass, [q + e * 0.076, 0.655, -0.925], [q + e * 0.082, 0.655, -0.85], 0.015, 0.011)
      mesh(g, new T.TorusGeometry(0.012, 0.0025, 6, 16), M.zinc, q + e * 0.083, 0.64, -0.85)
    }
    lathe(
      g,
      std(hue, 0.5),
      [
        [0.054, 0],
        [0.09, 0.001],
        [0.09, 0.005],
        [0.054, 0.006]
      ],
      q,
      0.655,
      -0.852,
      36,
      'z'
    ).rotation.y = PI
    cyl(g, M.dull, q, 0.745, -0.81, 0.016, 0.04, 0.016, 14)
    strut(g, M.gripRed, [q, 0.768, -0.81], [q + 0.15, 0.8, -0.83], 0.024, 0.01)
    panel(
      g,
      print(
        128,
        64,
        (c, w, h) => {
          c.fillStyle = '#e2d8bf'
          c.fillRect(0, 0, w, h)
          centred(
            c,
            ['REG', 'PREM', 'REG', 'DIESEL'][i],
            w / 2,
            h * 0.54,
            'bold 34px Arial Narrow, Arial',
            '#1b1816'
          )
        },
        { seed: 70 + i, age: 0.8 }
      ),
      q,
      0.54,
      -0.905,
      0.085,
      0.042,
      PI
    )
  }
  soft(g, M.under, -0.78, 1.03, -0.6, 1.35, 0.05, 0.07, 0.006)
  strut(g, M.dull, [-1.42, 0.53, -0.895], [-0.15, 0.53, -0.895], 0.08, 0.008)
  soft(g, B, -0.66, 0.725, 0.905, 0.86, 0.44, 0.36, 0.022)
  {
    const d = group(g, '', -0.66, 0.725, 1.0855)
    curve(
      d,
      M.black,
      outline(
        [
          [-0.385, -0.18, 0.02],
          [-0.385, 0.18, 0.02],
          [0.385, 0.18, 0.02],
          [0.385, -0.18, 0.02]
        ],
        8,
        5
      )
        .slice(0, -1)
        .map(p => [p[0], p[1], 0]),
      0.0032,
      150,
      6
    )
    plate(d, B, 0, 0, 0.002, 0.7, 0.3, 0.007, { r: 0.035, edge: 0.0033 })
    plate(d, M.chrome, 0, 0.115, 0.01, 0.12, 0.06, 0.006, { r: 0.012, edge: 0.002 })
    soft(d, M.chrome, 0, 0.115, 0.022, 0.085, 0.02, 0.014, 0.006)
    for (const q of [-0.27, 0.27]) {
      soft(d, M.dull, q, -0.185, 0.006, 0.08, 0.028, 0.01, 0.003)
      rod(d, M.dull, [q - 0.042, -0.196, 0.01], [q + 0.042, -0.196, 0.01], 0.0065, 10)
    }
    panel(
      d,
      print(
        512,
        128,
        (c, w, h) => {
          centred(c, 'TOOLS & CHAINS', w / 2, h / 2, 'bold 50px Arial Narrow, Arial', '#5a4a3a', '4px')
        },
        { clear: true, age: 1.4, seed: 71 }
      ),
      0,
      -0.055,
      0.0062,
      0.34,
      0.085
    )
  }
  for (const q of [-0.95, -0.37]) strut(g, M.under, [q, 0.96, 0.5], [q, 0.955, 0.98], 0.05, 0.03)
  {
    const e = group(g, '', 0.02, 0.6, 0.985)
    lathe(
      e,
      M.extRed,
      [
        [0, 0],
        [0.05, 0.002],
        [0.062, 0.012],
        [0.064, 0.03],
        [0.064, 0.29],
        [0.056, 0.33],
        [0.03, 0.352],
        [0.018, 0.358]
      ],
      0,
      0,
      0,
      36
    )
    lathe(
      e,
      M.brass,
      [
        [0.02, 0.355],
        [0.022, 0.362],
        [0.022, 0.385],
        [0.012, 0.392],
        [0.012, 0.404],
        [0, 0.405]
      ],
      0,
      0,
      0,
      20
    )
    strut(e, M.dull, [-0.01, 0.402, 0], [0.085, 0.432, 0], 0.018, 0.006)
    strut(e, M.dull, [0, 0.39, 0], [0.08, 0.376, 0], 0.018, 0.006)
    curve(
      e,
      M.rubber,
      [
        [-0.02, 0.375, 0],
        [-0.075, 0.36, 0],
        [-0.088, 0.27, 0.01],
        [-0.086, 0.12, 0.01]
      ],
      0.0085,
      24,
      8
    )
    for (const y of [0.08, 0.25]) {
      lathe(
        e,
        M.dull,
        [
          [0.0645, y - 0.012],
          [0.0665, y - 0.011],
          [0.0665, y + 0.011],
          [0.0645, y + 0.012]
        ],
        0,
        0,
        0,
        36
      )
      strut(e, M.under, [0, y, -0.062], [0, y, -0.45], 0.03, 0.02)
    }
  }
  const tx = L0 - 0.2
  plate(g, M.under, tx, 0.7, 0, 2.2, 0.19, 0.09, { ry: -PI / 2, r: 0.014, edge: 0.006 })
  panel(
    g,
    print(
      1024,
      64,
      (c, w, h) => {
        c.fillStyle = '#e6dfcf'
        c.fillRect(0, 0, w, h)
        c.fillStyle = '#a5261a'
        for (let i = -1; i < 18; i++) {
          c.beginPath()
          c.moveTo(i * 64, h)
          c.lineTo(i * 64 + 32, h)
          c.lineTo(i * 64 + 72, 0)
          c.lineTo(i * 64 + 40, 0)
          c.fill()
        }
      },
      { seed: 31, age: 1.4 }
    ),
    tx - 0.0457,
    0.7,
    0,
    2.16,
    0.14,
    -PI / 2
  )
  plate(g, M.chrome, tx - 0.048, 0.7, 0, 0.335, 0.182, 0.006, { ry: -PI / 2, r: 0.01, edge: 0.002 })
  panel(g, licence(M), tx - 0.0515, 0.7, 0, 0.305, 0.152, -PI / 2)
  for (const s of [-1, 1]) strut(g, M.under, [L0 + 0.1, F, s * 0.43], [L0 - 0.17, 0.72, s * 0.43], 0.09, 0.07)
  curve(
    g,
    M.steel,
    [
      [L0 - 0.1, 0.62, -0.3],
      [L0 - 0.12, 0.4, -0.31],
      [L0 - 0.13, 0.14, -0.3],
      [L0 - 0.1, 0.035, -0.29]
    ],
    0.008,
    20,
    6
  )
  for (let i = 0; i < 5; i++)
    curve(
      g,
      i % 2 ? M.black : M.gripRed,
      [
        [1.0, F + 0.1 + i * 0.018, -0.36 + i * 0.02],
        [-1, F + 0.09 + i * 0.018, -0.37 + i * 0.02],
        [-2.9, F + 0.1 + i * 0.018, -0.36 + i * 0.02],
        [-4.3, F + 0.09 + i * 0.018, -0.34]
      ],
      0.007,
      40,
      6
    )
  for (const s of [-1, 1])
    lathe(
      g,
      M.under,
      [
        [0, -0.36],
        [0.09, -0.35],
        [0.105, -0.32],
        [0.105, 0.32],
        [0.09, 0.35],
        [0, 0.36]
      ],
      -3.0,
      0.74,
      s * 0.18,
      24,
      'x'
    )
}

const SLOT = (() => {
  const s = new T.Shape(),
    r = 0.0085,
    h = 0.017
  s.absarc(0, h, r, 0, PI)
  s.absarc(0, -h, r, PI, TAU)
  return new T.ShapeGeometry(s, 6)
})()
