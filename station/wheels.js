import * as T from 'three'
import { cyl, mesh, group, std } from '../engine/model.js'
import { lathe, bolt, sheet } from '../engine/shape.js'
import { canvas } from '../engine/model.js'
import { carve, centred } from './print.js'

const PI = Math.PI,
  TAU = PI * 2,
  exp = Math.exp

function sidewall(kind) {
  const W = 2048,
    H = 256,
    truck = kind === 'truck'
  const draw = (ink, ground, rib) => c => {
    c.fillStyle = ground
    c.fillRect(0, 0, W, H)
    if (rib) {
      for (let y = 0; y < H; y++) {
        const v = 1 - y / H
        let k = 0.5
        for (const [a, w, q] of [
          [0.09, 0.012, 0.3],
          [0.17, 0.006, 0.18],
          [0.3, 0.004, 0.12],
          [0.74, 0.004, 0.12],
          [0.86, 0.01, 0.22]
        ])
          k += q * exp(-(((v - a) / w) ** 2))
        c.fillStyle = `rgb(${(k * 255) | 0},${(k * 255) | 0},${(k * 255) | 0})`
        c.fillRect(0, y, W, 1)
      }
      c.fillStyle = 'rgba(190,190,190,.55)'
      for (let x = 0; x < W; x += 8) c.fillRect(x, H * 0.03, 3, H * 0.09)
    }
    const big = truck ? 'MESA  HAUL-MASTER' : 'MESA  TRAIL-TRAC'
    c.save()
    c.translate(0, H * 0.53)
    centred(c, big, W * 0.27, 0, 'italic bold 104px Arial', ink, '10px')
    centred(
      c,
      truck ? '11R22.5   LOAD RANGE G' : 'G78-15   4 PLY RATING',
      W * 0.76,
      -20,
      'bold 40px Arial',
      ink,
      '5px'
    )
    centred(
      c,
      truck ? 'REGROOVABLE  TUBELESS' : 'TUBELESS   LOAD RANGE B   MAX 32 PSI',
      W * 0.76,
      34,
      'bold 26px Arial',
      ink,
      '4px'
    )
    c.restore()
  }
  const map = canvas(
    W,
    H,
    c => {
      draw(truck ? '#1b1a18' : '#8d877a', truck ? '#161513' : '#151413', false)(c)
      let s = kind === 'truck' ? 7 : 3
      const r = () => (s = (s * 16807) % 2147483647) / 2147483647
      for (let i = 0; i < 900; i++) {
        c.globalAlpha = 0.03 + 0.09 * r()
        c.fillStyle = r() > 0.4 ? '#4a3c2c' : '#080807'
        c.beginPath()
        c.ellipse(r() * W, r() * H, r() ** 2 * 70 + 2, r() ** 2 * 14 + 1, 0, 0, 7)
        c.fill()
      }
      for (let i = 0; i < 130; i++) {
        c.globalAlpha = 0.1 + 0.25 * r()
        c.fillStyle = '#6b6052'
        c.fillRect(r() * W, H * (0.1 + 0.2 * r()), r() * 60, 1.5)
      }
      c.globalAlpha = 1
    },
    true
  )
  const m = std(0xffffff, 0.8, 0, {
    side: T.DoubleSide,
    map,
    normalMap: carve(W, H, draw('#d8d8d8', '#808080', true), truck ? 3.2 : 2.6)
  })
  m.normalMap.wrapS = T.RepeatWrapping
  return m
}

export function tyre(g, M, R, w, rim, { turn = 0, kind = 'car', blocks = 52, sink = 0.011 } = {}) {
  const side = ((M.sidewalls ??= {})[kind] ??= sidewall(kind)),
    h = w / 2,
    dx = -Math.sin(turn),
    dy = -Math.cos(turn)
  const settle = (x, y, z) => {
    const d = x * dx + y * dy,
      r = Math.hypot(x, y),
      t = Math.max(0, Math.min(1, (r - rim) / (R - rim)))
    if (d > 0)
      z += Math.sign(z) * 0.013 * exp(-(((R - d) / 0.085) ** 2) - ((r - d) / 0.05) ** 2) * Math.sin(PI * t)
    const k = Math.max(0, d - (R - sink))
    return [x - dx * k, y - dy * k, z]
  }
  const Ts = [0, 0.05, 0.12, 0.22, 0.36, 0.52, 0.68, 0.82, 0.92, 1],
    Z = [0.72, 0.85, 0.93, 1.0, 1.045, 1.055, 1.03, 0.98, 0.93, 0.875],
    Rt = R - 0.024
  const wall = (s, m) =>
    sheet(
      g,
      m,
      112,
      Ts,
      (u, v) => {
        const a = -u * TAU * s,
          i = Ts.indexOf(v),
          r = rim + (Rt - rim) * v
        return settle(r * Math.cos(a), r * Math.sin(a), s * h * Z[i])
      },
      { closed: true, uv: (u, v) => [u * 2, v] }
    )
  wall(1, side)
  wall(-1, side)
  const crown = z => R - 0.01 * Math.abs(z / h) ** 2.4,
    base = z => crown(z) - 0.0125
  const zs = [-0.875, -0.83, -0.76, -0.4, 0, 0.4, 0.76, 0.83, 0.875]
  sheet(
    g,
    M.rubber,
    112,
    [0, 0.05, 0.1, 0.3, 0.5, 0.7, 0.9, 0.95, 1],
    (u, v) => {
      const a = u * TAU,
        z = zs[[0, 0.05, 0.1, 0.3, 0.5, 0.7, 0.9, 0.95, 1].indexOf(v)] * h,
        r = Math.abs(z) > 0.87 * h ? Rt : base(z)
      return settle(r * Math.cos(a), r * Math.sin(a), z)
    },
    { closed: true }
  )
  const pos = [],
    quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d),
    step = TAU / blocks
  const rows =
    kind === 'truck'
      ? [
          [-0.8, -0.47, 0.86, 0.0, 1],
          [-0.4, -0.15, 0.9, 0.35, 0],
          [-0.09, 0.09, 0.94, 0.0, 0],
          [0.15, 0.4, 0.9, 0.35, 0],
          [0.47, 0.8, 0.86, 0.0, 1]
        ]
      : [
          [-0.8, -0.5, 0.7, 0.0, 1],
          [-0.43, -0.18, 0.74, 0.5, 0],
          [-0.12, 0.12, 0.8, 0.15, 0],
          [0.18, 0.43, 0.74, 0.5, 0],
          [0.5, 0.8, 0.7, 0.0, 1]
        ]
  for (const [z0, z1, fill, off, lug] of rows)
    for (let i = 0; i < blocks; i++)
      for (const half of [0, 1]) {
        const a = (i + off) * step,
          len = step * fill,
          lo = a + half * len * 0.52,
          hi = lo + len * 0.47,
          skew = (z0 + z1) * 0.5 * step * (lug ? 0.25 : 0.9)
        const P = (ang, z, r) => {
          const q = ang + skew * (z / h - (z0 + z1) / 2) * 4 * (z0 + z1 > 0 ? 1 : -1)
          return settle(r * Math.cos(q), r * Math.sin(q), z)
        }
        const A = z0 * h,
          B = z1 * h,
          t0 = crown(A),
          t1 = crown(B),
          b0 = base(A) - 0.001,
          b1 = base(B) - 0.001,
          m = (lo + hi) / 2
        quad(P(lo, A, t0), P(m, A, t0), P(m, B, t1), P(lo, B, t1))
        quad(P(m, A, t0), P(hi, A, t0), P(hi, B, t1), P(m, B, t1))
        quad(P(lo, A, b0), P(lo, A, t0), P(lo, B, t1), P(lo, B, b1))
        quad(P(hi, A, t0), P(hi, A, b0), P(hi, B, b1), P(hi, B, t1))
        quad(P(lo, B, b1), P(lo, B, t1), P(hi, B, t1), P(hi, B, b1))
        quad(P(lo, A, t0), P(lo, A, b0), P(hi, A, b0), P(hi, A, t0))
        if (lug) {
          const s = Math.sign(z0),
            E = s > 0 ? B : A,
            F = s * h * 0.955,
            rt = crown(E),
            rf = R - 0.042,
            j = (q, z, r) => P(q, z, r)
          quad(j(lo, E, rt), j(hi, E, rt), j(hi, F, rf), j(lo, F, rf))
          quad(j(lo, E, rt - 0.02), j(lo, E, rt), j(lo, F, rf), j(lo, F * 0.95, rf))
          quad(j(hi, E, rt), j(hi, E, rt - 0.02), j(hi, F * 0.95, rf), j(hi, F, rf))
        }
      }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2))
  geo.computeVertexNormals()
  mesh(g, geo, M.rubber)
}

function pierced(g, m, n, r0, r1, dish, hole, deep = 0.016) {
  const N = 48,
    rows = [-1, -0.5, -0.12, 0, 0.05, 0.14, 0.34, 0.66, 1]
  for (let k = 0; k < n; k++)
    sheet(g, m, N, rows, (u, v) => {
      const t = u * TAU,
        c = Math.cos(t),
        s = Math.sin(t),
        q = 1 / Math.max(Math.abs(c), Math.abs(s)),
        [ha, hr] = hole(c, s),
        b = Math.max(0, v)
      const a = ha * (1 - b) + c * q * (PI / n) * b,
        r = hr * (1 - b) + ((r0 + r1) / 2 + (s * q * (r1 - r0)) / 2) * b,
        w = (k / n) * TAU + a
      const lip = 0.0035 * exp(-((b / 0.1) ** 2))
      return [r * Math.cos(w), r * Math.sin(w), dish(r) + lip + Math.min(0, v) * deep]
    })
}

const track = pts => r => {
  for (let i = 1; i < pts.length; i++)
    if (r <= pts[i][0] || i === pts.length - 1) {
      const [a, b] = pts[i - 1],
        [c, d] = pts[i],
        t = Math.max(0, Math.min(1, (r - a) / (c - a))),
        q = t * t * (3 - 2 * t)
      return b + (d - b) * q
    }
}

const ring = (g, m, f, r0, r1, n = 6, s = 64) =>
  lathe(
    g,
    m,
    Array.from({ length: n + 1 }, (_, i) => {
      const r = r0 + ((r1 - r0) * i) / n
      return [r, f(r)]
    }),
    0,
    0,
    0,
    s,
    'z'
  )

function drum(g, M, r, z) {
  lathe(
    g,
    M.rust,
    [
      [0, z],
      [r * 0.55, z],
      [r * 0.9, z - 0.008],
      [r, z - 0.022],
      [r, z - 0.09]
    ],
    0,
    0,
    0,
    40,
    'z'
  )
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU
    bolt(g, M.rust, r * 0.97 * Math.cos(a), r * 0.97 * Math.sin(a), z - 0.04, 0.006, 'z', 0.06)
  }
}

export function rally(g, M, x, y, z, s, { R = 0.355, w = 0.215 } = {}) {
  const q = group(g, '', x, y - 0.011, z)
  if (s < 0) q.rotation.y = PI
  const f = group(q, ''),
    turn = x * 3 + z
  f.rotation.z = turn
  tyre(f, M, R, w, 0.194, { turn })
  const dish = track([
    [0.045, 0.058],
    [0.08, 0.056],
    [0.098, 0.04],
    [0.12, 0.034],
    [0.15, 0.022],
    [0.166, 0.03],
    [0.176, 0.046]
  ])
  ring(f, M.wheelPaint, dish, 0.045, 0.106, 8)
  pierced(f, M.wheelPaint, 5, 0.106, 0.166, dish, (c, sn) => {
    const p = v => Math.sign(v) * Math.abs(v) ** 0.72,
      rr = 0.1365 + 0.015 * p(sn)
    return [(p(c) * (0.033 + 0.09 * (rr - 0.1365))) / rr, rr]
  })
  ring(f, M.wheelPaint, dish, 0.166, 0.176, 3)
  lathe(
    f,
    M.wheelPaint,
    [
      [0.176, 0.046],
      [0.181, 0.03],
      [0.184, -0.02],
      [0.187, -0.09]
    ],
    0,
    0,
    0,
    64,
    'z'
  )
  lathe(
    f,
    M.chrome,
    [
      [0.1765, 0.047],
      [0.18, 0.062],
      [0.185, 0.076],
      [0.192, 0.086],
      [0.199, 0.0885],
      [0.2035, 0.084],
      [0.2045, 0.076],
      [0.201, 0.071]
    ],
    0,
    0,
    0,
    72,
    'z'
  )
  lathe(
    f,
    M.chrome,
    [
      [0.044, 0.048],
      [0.0465, 0.06],
      [0.0465, 0.082],
      [0.043, 0.09],
      [0.034, 0.0935],
      [0.032, 0.0925]
    ],
    0,
    0,
    0,
    44,
    'z'
  )
  lathe(
    f,
    M.black,
    [
      [0.0322, 0.0922],
      [0.02, 0.0935],
      [0, 0.094]
    ],
    0,
    0,
    0,
    32,
    'z'
  )
  lathe(
    f,
    M.goldBadge,
    [
      [0.0125, 0.0938],
      [0.0105, 0.0955],
      [0, 0.096]
    ],
    0,
    0,
    0,
    6,
    'z'
  )
  for (let i = 0; i < 5; i++) {
    const a = ((i + 0.5) / 5) * TAU,
      X = 0.0665 * Math.cos(a),
      Y = 0.0665 * Math.sin(a)
    bolt(f, M.chrome, X, Y, 0.068, 0.01, 'z', 0.022)
    lathe(
      f,
      M.chrome,
      [
        [0.0088, 0.02],
        [0.006, 0.0245],
        [0, 0.026]
      ],
      X,
      Y,
      0.0585,
      16,
      'z'
    )
  }
  const v = ((8.5 / 5) * PI) / 5
  f.updateMatrix()
  cyl(f, M.black, 0.172 * Math.cos(v), 0.172 * Math.sin(v), 0.052, 0.0032, 0.03, 0.004, 8).rotation.x = PI / 2
  drum(q, M, 0.15, -0.01)
  lathe(
    q,
    M.under,
    [
      [0, -0.05],
      [0.178, -0.05],
      [0.186, -0.1]
    ],
    0,
    0,
    0,
    32,
    'z'
  )
  return q
}

export function truckWheel(g, M, x, y, z, s, { R = 0.505, dual = false, front = false } = {}) {
  const q = group(g, '', x, y - 0.012, z)
  if (s < 0) q.rotation.y = PI
  const f = group(q, ''),
    turn = x * 5
  f.rotation.z = turn
  tyre(f, M, R, 0.265, 0.29, { turn, kind: 'truck', blocks: 56, sink: 0.012 })
  if (dual) {
    const b = group(q, '', 0, 0, -0.335)
    b.rotation.z = turn + 0.3
    tyre(b, M, R, 0.265, 0.29, { turn: turn + 0.3, kind: 'truck', blocks: 56, sink: 0.012 })
    lathe(
      b,
      M.dark,
      [
        [0.292, 0.08],
        [0.27, 0.06],
        [0.265, -0.05],
        [0, -0.05]
      ],
      0,
      0,
      0,
      32,
      'z'
    )
  }
  const dish = front
      ? track([
          [0.12, 0.108],
          [0.175, 0.106],
          [0.196, 0.094],
          [0.222, 0.078],
          [0.25, 0.06],
          [0.262, 0.052]
        ])
      : track([
          [0.12, -0.07],
          [0.175, -0.069],
          [0.196, -0.062],
          [0.222, -0.052],
          [0.25, -0.04],
          [0.262, -0.032]
        ]),
    zf = dish(0.158)
  ring(f, M.rim, dish, 0.1, 0.186, 6, 72)
  pierced(
    f,
    M.rim,
    10,
    0.186,
    0.258,
    dish,
    (c, sn) => [(0.0265 * c) / (0.2215 + 0.0265 * sn), 0.2215 + 0.0265 * sn],
    0.02
  )
  lathe(
    f,
    M.rim,
    [
      [0.258, dish(0.258)],
      [0.264, dish(0.262)],
      [0.268, front ? 0.062 : 0.0],
      [0.271, 0.078],
      [0.277, 0.092],
      [0.285, 0.1],
      [0.293, 0.1005],
      [0.2965, 0.094],
      [0.294, 0.088]
    ],
    0,
    0,
    0,
    80,
    'z'
  )
  for (let i = 0; i < 10; i++) {
    const b = ((i + 0.5) / 10) * TAU,
      X = 0.158 * Math.cos(b),
      Y = 0.158 * Math.sin(b)
    lathe(
      f,
      M.dull,
      [
        [0.024, 0],
        [0.024, 0.004],
        [0.019, 0.006]
      ],
      X,
      Y,
      zf,
      20,
      'z'
    )
    bolt(f, M.chrome, X, Y, zf + 0.018, 0.0165, 'z', 0.026)
    cyl(f, M.dull, X, Y, zf + 0.034, 0.0088, 0.018, 0.0088, 10).rotation.x = PI / 2
  }
  if (front) {
    lathe(
      f,
      M.rim,
      [
        [0.112, 0.104],
        [0.11, 0.15],
        [0.104, 0.16],
        [0.082, 0.164],
        [0.08, 0.19],
        [0.072, 0.198],
        [0, 0.2]
      ],
      0,
      0,
      0,
      40,
      'z'
    )
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU
      bolt(f, M.dull, 0.093 * Math.cos(a), 0.093 * Math.sin(a), 0.166, 0.0075, 'z', 0.01)
    }
    lathe(
      f,
      M.glass,
      [
        [0.05, 0.2005],
        [0.03, 0.206],
        [0, 0.208]
      ],
      0,
      0,
      0,
      28,
      'z'
    ).castShadow = false
  } else {
    lathe(
      f,
      M.under,
      [
        [0.118, -0.07],
        [0.114, 0.03],
        [0.104, 0.046],
        [0.1, 0.06],
        [0.09, 0.066],
        [0, 0.066]
      ],
      0,
      0,
      0,
      40,
      'z'
    )
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU
      bolt(f, M.dull, 0.08 * Math.cos(a), 0.08 * Math.sin(a), 0.07, 0.0095, 'z', 0.012)
      cyl(f, M.dull, 0.08 * Math.cos(a), 0.08 * Math.sin(a), 0.08, 0.0048, 0.012, 0.0048, 8).rotation.x =
        PI / 2
    }
  }
  cyl(
    f,
    M.dull,
    0.245 * Math.cos(0.31),
    0.245 * Math.sin(0.31),
    front ? 0.085 : -0.01,
    0.0045,
    0.055,
    0.0045,
    8
  ).rotation.x = PI / 2
  drum(q, M, 0.205, front ? 0.015 : -0.12)
  return q
}
