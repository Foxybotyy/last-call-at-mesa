import * as T from 'three'
import { box, soft, cyl, rod, curve, panel, mesh, batch, group, rng, std } from '../engine/model.js'
import { sheet, plate, solid, rolled, bolt, strut, lathe, letters } from '../engine/shape.js'
import { print, centred } from './print.js'
import { rally } from './wheels.js'
import { cabin } from './cabin.js'
import { bed } from './bed.js'

const PI = Math.PI,
  abs = Math.abs,
  exp = Math.exp,
  max = Math.max,
  min = Math.min

const ss = (a, b, x) => {
  const t = min(1, max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

const tz0 = 0.705,
  ty = 1.69,
  FX = 1.5,
  RX = -1.47,
  CY = 0.355,
  AR = 0.47,
  SILL = 0.455

const ring = (x, y) => {
  const dx = min(abs(x - FX), abs(x - RX)) / AR,
    dy = max(0, y - CY) / AR
  return (dx ** 2.7 + dy ** 2.7) ** (1 / 2.7)
}

const lower = x => {
  for (const c of [FX, RX]) {
    const d = abs(x - c) / AR
    if (d < 1) return max(SILL, CY + AR * (1 - d ** 2.7) ** (1 / 2.7))
  }
  return SILL
}

function skin(x, y) {
  let z = 0.995 - 0.06 * max(0, (0.86 - y) / 0.42) ** 2 - 0.085 * max(0, (y - 0.93) / 0.24) ** 2.2
  z -= 0.0085 * exp(-(((y - 0.955) / 0.02) ** 2)) - 0.004 * exp(-(((y - 0.925) / 0.012) ** 2))
  z -= 0.055 * max(0, (x - 2.1) / 0.24) ** 2 + 0.045 * max(0, (-2.18 - x) / 0.22) ** 2
  const e = (ring(x, y) - 1) * AR
  if (e < 0.09) z += 0.017 * exp(-((max(0, e) / 0.03) ** 2))
  return z
}

const columns = (a, b) => {
  const s = new Set([a, a + 0.0025, a + 0.006, a + 0.012, b - 0.012, b - 0.006, b - 0.0025, b])
  for (let i = 1; i < 44; i++) s.add(a + ((b - a) * i) / 44)
  for (const c of [FX, RX])
    for (let i = 0; i <= 40; i++) {
      const x = c + AR * 1.004 * Math.cos((i / 40) * PI)
      if (x > a + 0.012 && x < b - 0.012) s.add(x)
    }
  return [...s].sort((p, q) => p - q)
}

function flank(g, m, s, x0, x1, top, Z, base) {
  const xs = columns(x0, x1),
    lo = x => max(lower(x), base ?? 0),
    tall = top(x0) > 0.7,
    Y = [
      0.6, 0.66, 0.72, 0.78, 0.83, 0.87, 0.895, 0.91, 0.92, 0.928, 0.935, 0.942, 0.948, 0.955, 0.962, 0.969,
      0.977, 0.988, 1.0, 1.015, 1.032, 1.05, 1.068, 1.085, 1.1, 1.113, 1.125, 1.135, 1.143, 1.15
    ],
    L = [-0.1, -0.04, 0, 0.05, 0.12, 0.25, 0.4, 0.6, 0.8],
    V = tall ? [...L, ...Y] : [-0.1, -0.04, 0, 0.1, 0.25, 0.5, 0.75, 1]
  const fold = x => {
    const d = min(x - x0, x1 - x)
    return d < 0.007 ? 0.0045 * (1 - d / 0.007) ** 2 : 0
  }
  sheet(
    g,
    m,
    xs.map(x => (x - x0) / (x1 - x0)),
    V.map((v, i) => i),
    (u, k) => {
      const x = x0 + (x1 - x0) * u,
        a = lo(x),
        b = top(x),
        v = V[k]
      if (v < 0) {
        const q = Z(x, a, s)
        return [x, a + 0.004 * v * 10, s * (q + v * 0.55)]
      }
      const y = !tall
        ? a + (b - a) * v
        : k < L.length
          ? a + (max(0.6, a + 0.075) - a) * v
          : min(b, max(0.6, a + 0.075, v))
      return [x, y, s * (Z(x, y, s) - fold(x))]
    }
  )
  for (const x of [x0, x1])
    sheet(g, m, 1, 14, (u, v) => {
      const a = lo(x),
        y = a + (top(x) - a) * v
      return [x, y, s * (Z(x, y, s) - 0.0045 - 0.03 * u)]
    }).castShadow = false
}

export const outline = (c, e = 10, a = 7) => {
  const out = [],
    n = c.length
  for (let i = 0; i < n; i++) {
    const p = c[i],
      q = c[(i + 1) % n],
      o = c[(i + n - 1) % n],
      un = (f, t) => {
        const l = Math.hypot(t[0] - f[0], t[1] - f[1])
        return [(t[0] - f[0]) / l, (t[1] - f[1]) / l]
      },
      u = un(p, o),
      w = un(p, q),
      r = p[2] || 1e-4,
      A = [p[0] + u[0] * r, p[1] + u[1] * r],
      B = [p[0] + w[0] * r, p[1] + w[1] * r]
    for (let k = 0; k <= a; k++) {
      const t = k / a,
        h = 1 - t
      out.push([
        h * h * A[0] + 2 * h * t * p[0] + t * t * B[0],
        h * h * A[1] + 2 * h * t * p[1] + t * t * B[1]
      ])
    }
    const w2 = un(q, p),
      r2 = q[2] || 1e-4,
      C = [q[0] + w2[0] * r2, q[1] + w2[1] * r2]
    for (let k = 1; k < e; k++) {
      const t = k / e
      out.push([B[0] + (C[0] - B[0]) * t, B[1] + (C[1] - B[1]) * t])
    }
  }
  out.push(out[0])
  return out
}

export function pressed(g, m, outer, inner, at, { lip = 0.03, rows = 6 } = {}) {
  const n = outer.length - 1,
    vs = []
  for (let i = 0; i <= rows + 5; i++) vs.push(i / (rows + 5))
  return sheet(g, m, n, vs, (u, v) => {
    const i = Math.round(u * n),
      k = Math.round(v * (rows + 5)),
      p = outer[i],
      q = inner[i]
    if (k <= rows) {
      const t = k / rows
      return at(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, 0)
    }
    const a = (k - rows) / 5
    return at(
      q[0],
      q[1],
      -(1 - Math.cos((min(1, a * 1.6) * PI) / 2)) * 0.01 - (max(0, a - 0.6) / 0.4) * (lip - 0.01)
    )
  })
}

export const glazed = (g, m, o, at, d) => {
  const n = o.length - 1,
    c = [0, 1].map(k => o.slice(0, n).reduce((a, p) => a + p[k], 0) / n),
    q = sheet(g, m, n, 5, (u, v) => {
      const p = o[Math.round(u * n)]
      return at(p[0] + (c[0] - p[0]) * v, p[1] + (c[1] - p[1]) * v, d)
    })
  q.castShadow = false
  q.renderOrder = 3
  return q
}

export const ringOf = (g, m, o, at, d, r) =>
  mesh(
    g,
    new T.TubeGeometry(
      new T.CatmullRomCurve3(
        o
          .slice(0, -1)
          .filter((p, i, a) => {
            const q = a[(i + 1) % a.length]
            return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-3
          })
          .map(p => new T.Vector3(...at(p[0], p[1], d))),
        true
      ),
      460,
      r,
      7,
      true
    ),
    m
  )

export const bent = (g, m, n, rows, P, C, Q) =>
  sheet(g, m, n, rows, (u, v) => {
    const p = P(u),
      c = C(u),
      q = Q(u),
      h = 1 - v
    return [0, 1, 2].map(k => h * h * p[k] + 2 * h * v * c[k] + v * v * q[k])
  })

export function pickup(A, name, x, z, ry, { body = 0x2f7f86, band, seed = 1 } = {}) {
  const { mat: M } = A,
    g = A.object(name, 'Vehicles', x, 0, z, ry).body,
    r = rng(seed * 77 + 1),
    P = M.gloss(body, { dust: 0.75, mud: seed === 3 ? 0.55 : 0.85 }),
    B = band ? M.gloss(band, { dust: 0.75, mud: seed === 3 ? 0.55 : 0.85 }) : P
  const dents = Array.from({ length: 7 }, () => [
    r() > 0.5 ? 1 : -1,
    -2.2 + 4.3 * r(),
    0.62 + 0.42 * r(),
    0.05 + 0.09 * r(),
    0.003 + 0.006 * r()
  ])
  const Z = (x, y, s) => {
    let z = skin(x, y)
    for (const [e, a, b, w, d] of dents)
      if (e === s) z -= d * exp(-(((x - a) / w) ** 2) - ((y - b) / (w * 0.7)) ** 2)
    return z
  }
  const belt = x => 1.15,
    NX = 2.33,
    rolled2 = x => {
      const q = max(0, (x - 2.278) / (NX - 2.278))
      return 0.046 * (1 - Math.sqrt(max(0, 1 - q * q)))
    }
  const wing = x => 1.16 - 0.05 * max(0, (x - 0.985) / 1.33) ** 2 - rolled2(x),
    hood = (x, z) =>
      wing(x)
      + 0.02 * (1 - (z / 0.8) ** 2)
      + 0.012 * ss(0.5, 0.43, abs(z)) * ss(NX, 2.0, x)
      + 0.004 * exp(-((z / 0.012) ** 2)) * ss(NX, 2.1, x)
  const xs2 = a => {
    const o = [0, 0.003, 0.008]
    for (let i = 1; i <= 22; i++) o.push(0.008 + ((((2.278 - a) / (NX - a)) * i) / 22) * 0.98)
    for (let i = 1; i <= 9; i++) {
      const x = 2.278 + (NX - 2.278) * Math.sin(((i / 9) * PI) / 2)
      o.push((x - a) / (NX - a))
    }
    return o.filter((v, i) => !i || v > o[i - 1])
  }
  const G = 0.0032,
    DR = -0.36,
    CB = -0.632
  const hinge = A.film && name === 'Pickup' ? group(g, 'Door', 0.968, 0, -0.915) : null,
    leaf = hinge && group(hinge, '', -0.968, 0, 0.915)
  if (hinge) {
    hinge.userData.articulated = true
    A.pickupDoor = hinge
  }
  const on = s => (leaf && s < 0 ? leaf : g)
  for (const s of [-1, 1]) {
    flank(g, P, s, 0.976 + G, NX - 0.004, x => wing(x) - 0.032, Z)
    flank(on(s), P, s, DR + G, 0.976 - G, belt, Z, 0.56)
    flank(g, P, s, DR + 0.02, 0.96, () => 0.554, Z)
    flank(g, P, s, CB, DR - G, belt, Z)
    flank(g, P, s, -2.4, -0.66, () => 1.135, Z)
    for (const x of [0.976, DR])
      sheet(g, M.black, 1, 18, (u, v) => {
        const y = 0.5 + 0.645 * v
        return [x - 0.012 + 0.024 * u, y, s * (Z(x, y, s) - 0.016)]
      }).castShadow = false
    sheet(g, M.black, 20, 1, (u, v) => {
      const x = DR + (0.976 - DR) * u
      return [x, 0.55 + 0.014 * v, s * (Z(x, 0.557, s) - 0.014)]
    }).castShadow = false
    bent(
      g,
      P,
      xs2(0.979),
      9,
      u => {
        const x = 0.979 + (NX - 0.004 - 0.979) * u,
          y = wing(x) - 0.032
        return [x, y, s * Z(x, y, s)]
      },
      u => {
        const x = 0.979 + (NX - 0.004 - 0.979) * u
        return [x, wing(x) + 0.001, s * (Z(x, wing(x) - 0.032, s) - 0.006)]
      },
      u => {
        const x = 0.979 + (NX - 0.004 - 0.979) * u
        return [x, wing(x), s * 0.8035]
      }
    )
    sheet(g, P, 30, 1, (u, v) => {
      const x = 0.979 + (NX - 0.979) * u
      return [x, wing(x) - 0.03 * v, s * 0.8035]
    }).castShadow = false
    {
      const x = NX - 0.004,
        y = wing(x),
        P0 = [x, y - 0.032, Z(x, y - 0.032, s)],
        C0 = [x, y + 0.001, Z(x, y - 0.032, s) - 0.006],
        Q0 = [x, y, 0.795]
      sheet(g, P, 10, 6, (u, v) => {
        const h = 1 - u,
          p = [0, 1, 2].map(k => h * h * P0[k] + 2 * h * u * C0[k] + u * u * Q0[k])
        return [
          p[0] + 0.0095 * Math.sin((v * PI) / 2),
          p[1] + (min(p[1], y - 0.036) - p[1] - 0.03 * u) * v,
          s * (p[2] - 0.006 * v)
        ]
      })
    }
    bent(
      g,
      P,
      [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1],
      7,
      u => {
        const y = lower(NX) + (wing(NX - 0.004) - 0.032 - lower(NX)) * u
        return [NX - 0.004, y, s * Z(NX - 0.004, y, s)]
      },
      u => {
        const y = lower(NX) + (wing(NX - 0.004) - 0.032 - lower(NX)) * u
        return [NX + 0.014, y, s * (Z(NX - 0.004, y, s) - 0.004)]
      },
      u => {
        const y = lower(NX) + (wing(NX - 0.004) - 0.01 - lower(NX)) * u
        return [NX - 0.004, y, s * (Z(NX - 0.004, y, s) - 0.085)]
      }
    )
    const strip = (x0, x1, y0, y1, m, o, n = 16, soften = 0) =>
      (sheet(
        x0 > DR && x1 < 0.976 ? on(s) : g,
        m,
        columns(x0, x1).map(x => (x - x0) / (x1 - x0)),
        n,
        (u, v) => {
          const x = x0 + (x1 - x0) * u,
            a = max(y0, lower(x) + 0.012),
            y = a + (max(y1, a + 0.001) - a) * v,
            k = soften ? Math.sqrt(max(0, 1 - (2 * v - 1) ** 2)) : 1,
            d = min(x - x0, x1 - x)
          return [x, y, s * (Z(x, y, s) + o * k - (d < 0.004 ? 0.0045 : 0))]
        }
      ).castShadow = false)
    for (const [a, b] of [
      [-2.385, -0.664],
      [CB + 0.002, DR - G - 0.001],
      [DR + G + 0.001, 0.976 - G - 0.001],
      [0.976 + G + 0.001, 2.315]
    ]) {
      if (band) {
        strip(a, b, 0.585, 0.905, B, 0.0034)
        strip(a, b, 0.897, 0.919, M.chrome, 0.0095, 6, 1)
        strip(a, b, 0.571, 0.593, M.chrome, 0.0095, 6, 1)
      } else strip(a, b, 0.688, 0.714, M.chrome, 0.0095, 6, 1)
    }
    sheet(g, P, 24, 10, (u, v) => {
      const a = v * PI,
        x = -2.4 + 1.74 * u
      return [x, 1.128 + 0.03 * Math.sin(a), s * (0.905 - 0.042 * Math.cos(a) + 0.012)]
    })
  }
  const yb = 1.15,
    yt = 1.672,
    tt = y => (y - yb) / (yt - yb),
    W = y => 0.907 - 0.112 * tt(y) - 0.026 * tt(y) ** 2,
    xA = y => 0.955 - 0.385 * tt(y) - 0.01 * tt(y) ** 2,
    xC = y => -0.612 + 0.052 * tt(y)
  const zE = y => W(y) - 0.048,
    wx = (z, y) => {
      const e = 0.963 - 0.385 * tt(y),
        c = e + 0.046
      return c - (c - e) * (z / zE(y)) ** 2
    },
    rx = (z, y) => xC(y) - 0.03 + 0.022 * (z / zE(y)) ** 4
  for (const s of [-1, 1]) {
    const at = (x, y, d) => [x, y, s * (W(y) + 0.006 * Math.sin(PI * min(1, max(0, (x + 0.6) / 1.5))) + d)]
    const o = outline([
        [0.955 - 0.034, yb, 0.01],
        [xA(yt) - 0.034, yt, 0.02],
        [xC(yt) + 0.05, yt, 0.02],
        [xC(yb) + 0.05, yb, 0.01]
      ]),
      w = outline([
        [0.852, 1.176, 0.026],
        [xA(1.626) - 0.082, 1.626, 0.05],
        [-0.306, 1.626, 0.055],
        [-0.322, 1.176, 0.03]
      ])
    const q = on(s),
      d0 = outline([
        [0.905, 1.152, 0.02],
        [xA(1.653) - 0.047, 1.653, 0.07],
        [DR + 0.024, 1.653, 0.075],
        [DR, 1.152, 0.01]
      ])
    if (q !== g) {
      const fr = pressed(g, P, o, d0, at, { lip: 0.05, rows: 4 }).geometry,
        fp = fr.attributes.position,
        ix = [...fr.index.array],
        low = i => fp.getY(i) < 1.172 && fp.getX(i) > DR + 0.002 && fp.getX(i) < 0.904
      fr.setIndex(
        Array.from({ length: ix.length / 3 }, (_, i) => ix.slice(i * 3, i * 3 + 3))
          .filter(f => !f.every(low))
          .flat()
      )
      pressed(q, P, d0, w, at, { lip: 0.034, rows: 8 })
      plate(q, P, 0.306, 0.85, s * 0.885, 1.3, 0.575, 0.05, { r: 0.03, edge: 0.006 })
      box(g, P, 0.992, 0.83, s * 0.85, 0.018, 0.66, 0.24)
      box(g, P, DR - 0.014, 0.83, s * 0.884, 0.018, 0.66, 0.15)
      soft(g, M.trimDark, DR - 0.1, 0.86, s * 0.842, 0.17, 0.6, 0.02, 0.006)
      box(g, P, 0.31, 0.543, s * 0.86, 1.35, 0.024, 0.23)
      strut(g, M.rubber, [0.93, 0.556, s * 0.8], [DR + 0.02, 0.556, s * 0.8], 0.012, 0.014)
      soft(g, M.dull, DR - 0.004, 0.93, s * 0.9, 0.012, 0.05, 0.03, 0.004)
      for (const y of [0.66, 1.02]) soft(g, P, 0.975, y, s * 0.905, 0.05, 0.07, 0.03, 0.006)
    } else pressed(g, P, o, w, at, { lip: 0.034, rows: 8 })
    glazed(q, M.carGlass, w, at, -0.022)
    ringOf(q, M.rubber, w, at, -0.017, 0.0062)
    ringOf(q, M.chrome, w, at, -0.003, 0.0035)
    const d = outline([
      [0.905, 1.152, 0.02],
      [xA(1.653) - 0.047, 1.653, 0.07],
      [DR + 0.024, 1.653, 0.075],
      [DR, 1.152, 0.01]
    ])
    curve(
      g,
      M.black,
      d.filter((p, i) => i > 0 && i < 54).map(p => at(p[0], p[1], -0.0008)),
      0.003,
      150,
      6
    )
    for (const [to, a, b] of q === g
      ? [[g, CB, 0.976]]
      : [
          [g, CB, DR - G],
          [q, DR + G, 0.976 - G]
        ])
      bent(
        to,
        P,
        44,
        5,
        u => {
          const x = a + (b - a) * u
          return [x, yb, s * Z(x, yb, s)]
        },
        u => {
          const x = a + (b - a) * u
          return [x, yb + 0.013, s * (Z(x, yb, s) - 0.004)]
        },
        u => {
          const x = a + (b - a) * u
          return [x, yb + 0.01, s * (W(yb + 0.01) - 0.004)]
        }
      )
    strut(
      q,
      M.rubber,
      [0.845, 1.17, s * (W(1.17) + 0.002)],
      [-0.318, 1.17, s * (W(1.17) + 0.002)],
      0.01,
      0.012
    )
    strut(
      q,
      M.chrome,
      [0.85, 1.163, s * (W(1.16) + 0.009)],
      [-0.322, 1.163, s * (W(1.16) + 0.009)],
      0.01,
      0.007
    )
    strut(
      q,
      M.chrome,
      [0.5, 1.176, s * (W(1.176) - 0.01)],
      [0.425, 1.626, s * (W(1.626) - 0.01)],
      0.015,
      0.018
    )
    strut(
      q,
      M.black,
      [0.488, 1.176, s * (W(1.176) - 0.012)],
      [0.413, 1.626, s * (W(1.626) - 0.012)],
      0.008,
      0.016
    )
    soft(q, M.chrome, 0.505, 1.205, s * (W(1.2) - 0.035), 0.05, 0.014, 0.018, 0.005)
    const ys = u => yb + (yt - yb) * u
    bent(
      g,
      P,
      14,
      8,
      u => [xA(ys(u)) - 0.046, ys(u), s * (W(ys(u)) - 0.0015)],
      u => [xA(ys(u)) + 0.022, ys(u), s * (W(ys(u)) + 0.002)],
      u => [wx(zE(ys(u)) - 0.01, ys(u)) - 0.001, ys(u), s * (zE(ys(u)) - 0.01)]
    )
    bent(
      g,
      P,
      14,
      9,
      u => [xC(ys(u)) + 0.064, ys(u), s * (W(ys(u)) - 0.0015)],
      u => [xC(ys(u)) - 0.022, ys(u), s * (W(ys(u)) + 0.002)],
      u => [rx(zE(ys(u)) - 0.042, ys(u)) + 0.001, ys(u), s * (zE(ys(u)) - 0.042)]
    )
    const gut = []
    for (let i = 0; i <= 8; i++) {
      const y = yb + 0.03 + ((yt - yb - 0.045) * i) / 8
      gut.push([xA(y) - 0.022, y, s * (W(y) + 0.009)])
    }
    gut.push(
      [xA(yt) - 0.052, yt + 0.01, s * (W(yt) + 0.011)],
      [0.3, yt + 0.013, s * (W(yt) + 0.013)],
      [-0.2, yt + 0.012, s * (W(yt) + 0.013)],
      [xC(yt) + 0.06, yt + 0.004, s * (W(yt) + 0.008)],
      [xC(yt) + 0.022, yt - 0.03, s * (W(yt) - 0.004)]
    )
    curve(g, P, gut, 0.0085, 90, 8)
    curve(
      g,
      M.chrome,
      gut.slice(0, -1).map(p => [p[0] + 0.001, p[1] + 0.004, p[2] + s * 0.0055]),
      0.0045,
      90,
      6
    )
  }
  {
    const at = (z, y, d) => [wx(z, y) + d, y, z],
      q = [
        [-zE(yb), yb, 0.01],
        [-zE(yt), yt, 0.02],
        [zE(yt), yt, 0.02],
        [zE(yb), yb, 0.01]
      ],
      w = [
        [-zE(1.182) + 0.03, 1.182, 0.055],
        [-zE(1.64) + 0.03, 1.64, 0.06],
        [zE(1.64) - 0.03, 1.64, 0.06],
        [zE(1.182) - 0.03, 1.182, 0.055]
      ].map(p => p),
      o = outline(q, 16),
      i2 = outline(w, 16)
    pressed(g, P, o, i2, at, { lip: 0.024, rows: 4 })
    glazed(g, M.carGlass, i2, at, -0.012)
    ringOf(g, M.rubber, i2, at, -0.006, 0.0095)
    ringOf(g, M.chrome, i2, at, 0.0035, 0.0042)
  }
  {
    const at = (z, y, d) => [rx(z, y) - d, y, z],
      e = y => zE(y) - 0.03,
      o = outline(
        [
          [-e(yb), yb, 0.01],
          [-e(yt), yt, 0.02],
          [e(yt), yt, 0.02],
          [e(yb), yb, 0.01]
        ],
        14
      ),
      w = outline(
        [
          [-0.585, 1.262, 0.06],
          [-0.565, 1.575, 0.06],
          [0.565, 1.575, 0.06],
          [0.585, 1.262, 0.06]
        ],
        14
      )
    pressed(g, P, o, w, at, { lip: 0.026, rows: 6 })
    glazed(g, M.carGlass, w, at, -0.014)
    ringOf(g, M.rubber, w, at, -0.004, 0.0095)
  }
  for (const s of [-1, 1]) {
    const dg = on(s)
    soft(dg, M.chrome, -0.135, 1.015, s * (Z(-0.13, 1.015, s) + 0.018), 0.15, 0.026, 0.018, 0.008)
    for (const q of [-0.065, 0.065])
      soft(dg, M.chrome, -0.135 + q, 1.015, s * (Z(-0.13, 1.015, s) + 0.006), 0.022, 0.022, 0.022, 0.005)
    cyl(dg, M.chrome, -0.135, 0.965, s * Z(-0.13, 0.965, s), 0.011, 0.01, 0.011, 14).rotation.x = PI / 2
    curve(
      dg,
      M.chrome,
      [
        [0.78, 1.1, s * 0.955],
        [0.8, 1.17, s * 1.06],
        [0.79, 1.26, s * 1.1]
      ],
      0.008,
      16,
      8
    )
    curve(
      dg,
      M.chrome,
      [
        [0.7, 1.12, s * 0.95],
        [0.76, 1.2, s * 1.06],
        [0.79, 1.26, s * 1.1]
      ],
      0.006,
      16,
      8
    )
    const mir = group(dg, '', 0.785, 1.315, s * 1.115)
    mir.rotation.y = s * 0.22
    soft(mir, M.chrome, 0, 0, 0, 0.045, 0.15, 0.215, 0.018)
    panel(mir, M.mirror, -0.0235, 0, 0, 0.19, 0.125, -PI / 2)
    soft(g, M.amber, 2.17, 0.785, s * (Z(2.17, 0.785, s) + 0.004), 0.095, 0.04, 0.012, 0.005)
    soft(g, M.tail, -2.27, 0.785, s * (Z(-2.27, 0.785, s) + 0.004), 0.095, 0.04, 0.012, 0.005)
    letters(g, M.chrome, 'Custom', 1.2, 1.03, s * (Z(1.2, 1.03, s) + 0.002), 0.04, 0.004, {
      ry: s > 0 ? 0 : PI,
      edge: 0
    })
    for (const c of [FX, RX])
      sheet(g, M.under, 22, 1, (u, v) => {
        const a = PI * u,
          q = AR * 0.985,
          cx = Math.cos(a),
          sx = Math.sin(a),
          k = (abs(cx) ** 2.7 + abs(sx) ** 2.7) ** (-1 / 2.7)
        return [c + q * cx * k * v, CY + q * sx * k * v, s * 0.52]
      })
    for (const c of [FX, RX])
      sheet(g, M.under, 22, 4, (u, v) => {
        const a = PI * u,
          q = AR * 0.985
        const cx = Math.cos(a),
          sx = Math.sin(a),
          k = (abs(cx) ** 2.7 + abs(sx) ** 2.7) ** (-1 / 2.7)
        return [c + q * cx * k, CY + q * sx * k, s * (0.935 - 0.42 * v)]
      })
  }
  const HX = 1.062,
    Zs = []
  for (let i = 0; i <= 8; i++) Zs.push(-0.8 + 0.012 * [0, 0.15, 0.4, 1, 2.5, 5, 9, 14, 20][i])
  for (let i = 1; i <= 40; i++) {
    const z = -0.56 + (1.12 * i) / 40
    if (z < 0.56) Zs.push(z)
  }
  for (let i = 8; i >= 0; i--) Zs.push(0.8 - 0.012 * [0, 0.15, 0.4, 1, 2.5, 5, 9, 14, 20][i])
  const hx = xs2(HX)
  sheet(
    g,
    P,
    hx,
    Zs.map(z => (z + 0.8) / 1.6),
    (u, v) => {
      const x = HX + (NX + 0.004 - HX) * u,
        z = -0.8 + 1.6 * v,
        d = min(0.8 - abs(z), x - HX)
      return [x, hood(min(x, NX), z) + 0.004 - (d < 0.006 ? 0.005 * (1 - d / 0.006) ** 2 : 0), z]
    }
  )
  for (const s of [-1, 1])
    sheet(g, M.black, 26, 1, (u, v) => {
      const x = HX + (NX - HX - 0.03) * u
      return [x, wing(x) - 0.012, s * (0.796 + 0.012 * v)]
    }).castShadow = false
  sheet(g, P, 1, 24, (u, v) => {
    const z = (v - 0.5) * 1.59
    return [NX + 0.004 - 0.02 * u, hood(NX, z) + 0.004 - 0.022 * u, z]
  })
  sheet(g, P, 10, 24, (u, v) => {
    const z = -0.8 + 1.6 * v,
      x0 = wx(z * 0.98, 1.152) - 0.02
    return [x0 + (HX - 0.006 - x0) * u, wing(1.0) + 0.018 * (1 - (z / 0.8) ** 2) - 0.006 + 0.004 * u, z]
  })
  for (let i = 0; i < 44; i++) {
    const z = -0.64 + i * 0.0298
    if (abs(z) > 0.05)
      soft(g, M.black, 1.028, wing(1) + 0.018 * (1 - (z / 0.8) ** 2) - 0.0022, z, 0.03, 0.004, 0.013, 0.0015)
  }
  {
    const cx = (xA(yt) + xC(yt)) / 2 - 0.012,
      hz = W(yt) + 0.004,
      rimUV = outline(
        [
          [1, -1, 0.1],
          [1, 1, 0.1],
          [-1, 1, 0.1],
          [-1, -1, 0.1]
        ],
        18,
        8
      ),
      rn = rimUV.length - 1
    sheet(
      g,
      P,
      rn,
      [0, 0.12, 0.25, 0.4, 0.55, 0.68, 0.78, 0.86, 0.91, 0.945, 0.97, 0.985, 0.995, 1],
      (u, v) => {
        const [p, q] = rimUV[Math.round(u * rn)],
          X = v * p,
          Q = v * q,
          m = v,
          rib = ((0.0035 * (Math.cos(min(1, abs(abs(Q) - 0.52) / 0.05) * PI) + 1)) / 2) * ss(0.9, 0.8, abs(X))
        return [
          X > 0
            ? cx + X * (wx(hz * Q, yt) + 0.014 - cx)
            : cx + X * (cx - rx(min(abs(hz * Q), zE(yt)), yt) + 0.012),
          yt - 0.01 + 0.03 * (1 - m * m) + 0.07 * Math.sqrt(max(0, 1 - m ** 9)) - rib,
          hz * Q
        ]
      },
      { closed: true }
    )
    sheet(g, M.black, 1, 1, (u, v) => [-0.55 + 0.06 * u, 1.65 + 0.03 * u, (v - 0.5) * 1.4])
  }
  sheet(g, P, 30, 26, (u, v) => {
    const y = 0.5 + 0.652 * v,
      z = (u - 0.5) * 1.76
    return [
      -0.64
        + 0.0055
          * (ss(0.5, 0.35, abs(y - 0.8) / 0.05) + ss(0.5, 0.35, abs(y - 0.98) / 0.05))
          * ss(0.8, 0.76, abs(z)),
      y,
      z
    ]
  })
  for (const s of [-0.42, 0.3]) {
    curve(
      g,
      M.black,
      [
        [1.03, 1.18, s],
        [1.015, 1.2, s + 0.1],
        [0.99, 1.222, s + 0.26]
      ],
      0.0055,
      10,
      6
    )
    strut(g, M.black, [1.02, 1.182, s + 0.06], [0.952, 1.268, s + 0.4], 0.009, 0.011)
    strut(g, M.rubber, [1.012, 1.18, s + 0.06], [0.944, 1.264, s + 0.4], 0.006, 0.012)
    cyl(g, M.black, 1.03, 1.176, s, 0.016, 0.024, 0.016, 16)
  }
  box(g, M.under, 0.18, 0.5, 0, 1.5, 0.05, 1.7)
  box(g, M.under, 0.955, 0.8, 0, 0.02, 0.62, 1.7)
  cabin(A, g, { P, on, seed, wx, W })
  box(g, M.under, -1.53, 0.628, 0, 1.74, 0.014, 1.72)
  box(g, P, -0.668, 0.89, 0, 0.018, 0.5, 1.72)
  bed(A, g, { paint: body, seed, RX })
  const gate = group(g, '', -2.405, 0, 0, -PI / 2)
  plate(gate, P, 0, 0.87, 0, 1.56, 0.515, 0.045, { r: 0.02, edge: 0.01 })
  plate(gate, B, 0, 0.85, 0.02, 1.36, 0.255, 0.014, { r: 0.03, edge: 0.006 })
  letters(gate, band ? P : M.paper, 'RANCH HAND', 0, 0.85, 0.026, 0.095, 0.006, { space: 0.022, edge: 0.002 })
  soft(gate, M.black, 0, 1.055, 0.024, 0.17, 0.045, 0.01, 0.006)
  for (const s of [-1, 1]) {
    plate(g, M.chrome, -2.412, 0.86, s * 0.875, 0.145, 0.35, 0.02, {
      ry: -PI / 2,
      r: 0.014,
      holes: [[0, 0, 0.12, 0.325, 0.008]]
    })
    soft(g, M.tail, -2.41, 0.915, s * 0.875, 0.02, 0.205, 0.118, 0.006)
    soft(g, M.lens, -2.41, 0.755, s * 0.875, 0.02, 0.095, 0.118, 0.006)
    for (let i = 0; i < 7; i++) box(g, M.tail, -2.421, 0.835 + i * 0.026, s * 0.875, 0.004, 0.004, 0.112)
  }
  const nose = group(g, '', NX + 0.01, 0, 0, PI / 2)
  box(g, M.black, NX - 0.04, 1.02, 0, 0.03, 0.12, 1.74)
  plate(nose, P, 0, 0.765, -0.018, 1.755, 0.602, 0.03, {
    r: 0.012,
    edge: 0.008,
    holes: [[0, 0.037, 1.7, 0.3, 0.02]]
  })
  box(nose, M.black, 0, 0.805, -0.085, 1.74, 0.33, 0.02)
  plate(nose, M.chrome, 0, 0.805, 0.004, 1.755, 0.35, 0.026, {
    r: 0.026,
    edge: 0.008,
    holes: [
      [0, 0, 1.09, 0.29, 0.012],
      [-0.7, 0, 0.25, 0.29, 0.02],
      [0.7, 0, 0.25, 0.29, 0.02]
    ]
  })
  for (let i = 0; i < 6; i++) soft(nose, M.dull, 0, 0.682 + i * 0.0492, -0.008, 1.09, 0.0075, 0.034, 0.002)
  for (let i = 0; i < 27; i++)
    soft(nose, M.dull, -0.533 + i * 0.041, 0.805, -0.012, 0.0045, 0.288, 0.03, 0.001)
  soft(nose, M.chrome, 0, 0.805, 0.012, 1.09, 0.013, 0.02, 0.004)
  plate(nose, M.goldBadge, 0, 0.805, 0.028, 0.15, 0.052, 0.012, { r: 0.014, edge: 0.004 })
  for (const s of [-1, 1]) {
    const l = group(nose, '', s * 0.7, 0.805, 0)
    plate(l, M.wheelPaint, 0, 0, -0.02, 0.25, 0.29, 0.012, { r: 0.02, holes: [[0, 0, 0.176, 0.176, 0.086]] })
    lathe(
      l,
      M.chrome,
      [
        [0.09, -0.02],
        [0.1, -0.004],
        [0.098, 0.008],
        [0.089, 0.01],
        [0.086, 0.0]
      ],
      0,
      0,
      0,
      40,
      'z'
    )
    lathe(
      l,
      M.reflector,
      [
        [0.086, -0.006],
        [0.06, -0.05],
        [0.02, -0.066],
        [0, -0.067]
      ],
      0,
      0,
      0,
      36,
      'z'
    )
    const d = sheet(
      l,
      M.lampGlass,
      72,
      16,
      (u, v) => {
        const a = u * PI * 2,
          q = 0.087 * v,
          x = q * Math.cos(a),
          y = q * Math.sin(a)
        return [
          x,
          y,
          0.022 - 0.024 * v * v + 0.0011 * Math.sin(x * 430) * ss(1, 0.9, v) * (abs(y) < 0.05 ? 1 : 0.4)
        ]
      },
      { closed: true }
    )
    for (const q of [0, 1, 2]) {
      const w = (q * PI * 2) / 3 + 0.5
      soft(l, M.dull, 0.093 * Math.cos(w), 0.093 * Math.sin(w), 0.01, 0.012, 0.012, 0.004, 0.002)
    }
    d.renderOrder = 2
    d.castShadow = false
    mesh(l, new T.SphereGeometry(0.013, 12, 8), M.lens, 0, 0, -0.045)
    soft(nose, M.amber, s * 0.7, 0.6, 0.0, 0.215, 0.062, 0.02, 0.01)
    for (let i = 0; i < 17; i++)
      soft(nose, M.amber, s * 0.7 - 0.096 + i * 0.012, 0.6, 0.0105, 0.0055, 0.052, 0.004, 0.0015)
    plate(nose, M.chrome, s * 0.7, 0.6, 0.004, 0.24, 0.086, 0.012, {
      r: 0.016,
      holes: [[0, 0, 0.212, 0.058, 0.01]]
    })
  }
  const bumper = (x0, d, y, m) => {
    const sec = [
      [-0.03, -0.092],
      [-0.004, -0.094],
      [0.016, -0.091],
      [0.032, -0.08],
      [0.041, -0.064],
      [0.045, -0.045],
      [0.045, -0.03],
      [0.039, -0.016],
      [0.036, 0],
      [0.039, 0.016],
      [0.045, 0.03],
      [0.045, 0.045],
      [0.041, 0.064],
      [0.032, 0.08],
      [0.016, 0.091],
      [-0.004, 0.094],
      [-0.03, 0.092]
    ]
    const pts = [],
      ZE = 0.985,
      R = 0.1
    for (let i = 0; i <= 24; i++) {
      const z = ((ZE - R) * i) / 24
      pts.push([-0.045 * (z / ZE) ** 2, z])
    }
    const xb = pts[24][0],
      sl = (-0.09 * (ZE - R)) / ZE / ZE,
      a0 = Math.atan(-sl)
    for (let i = 1; i <= 12; i++) {
      const a = a0 + ((PI / 2 - a0) * i) / 12
      pts.push([xb - R * (Math.cos(a0) - Math.cos(a)), ZE - R + R * (Math.sin(a) - Math.sin(a0))])
    }
    const e = pts[36]
    for (let i = 1; i <= 6; i++) pts.push([e[0] - (0.115 * i) / 6, e[1] - (0.004 * i) / 6])
    const n = pts.length,
      N = pts.map((p, i) => {
        const q = pts[max(0, i - 1)],
          o = pts[min(n - 1, i + 1)],
          l = Math.hypot(o[0] - q[0], o[1] - q[1])
        return i ? [(o[1] - q[1]) / l, -(o[0] - q[0]) / l] : [1, 0]
      }),
      M2 = 2 * n - 2
    const at = (i, k, f = 1) => {
      const h = i - (n - 1),
        s = h < 0 ? -1 : 1,
        p = pts[abs(h)],
        o = N[abs(h)],
        t = 1 - 0.16 * max(0, (abs(h) - 34) / 8) ** 2,
        c = sec[k]
      return [x0 + d * (p[0] + o[0] * c[0]), y + c[1] * t * f, s * (p[1] + o[1] * c[0])]
    }
    sheet(g, m, M2, sec.length - 1, (u, v) => at(Math.round(u * M2), Math.round(v * (sec.length - 1))))
    for (const i of [0, M2])
      sheet(g, m, sec.length - 1, 1, (u, v) => at(i, Math.round(u * (sec.length - 1)), 1 - v))
    for (const s of [-0.62, 0.62])
      for (const q of [-0.034, 0.034])
        cyl(
          g,
          m,
          x0 + d * (0.044 - 0.045 * (0.62 / ZE) ** 2),
          y + q * 1.6,
          s,
          0.011,
          0.006,
          0.011,
          14
        ).rotation.z = PI / 2
  }
  bumper(2.445, 1, 0.5, M.chrome)
  bumper(-2.5, -1, 0.5, M.chrome)
  for (const s of [-0.34, 0.34]) {
    soft(g, M.black, 2.5, 0.5, s, 0.03, 0.215, 0.05, 0.012)
    soft(g, M.under, 2.36, 0.5, s * 1.4, 0.2, 0.07, 0.05, 0.01)
    soft(g, M.under, -2.43, 0.5, s * 1.4, 0.2, 0.07, 0.05, 0.01)
  }
  const pl = print(
    512,
    256,
    (k, w, h) => {
      k.fillStyle = '#c9a13f'
      k.fillRect(0, 0, w, h)
      k.strokeStyle = '#5a1a10'
      k.lineWidth = 8
      k.strokeRect(12, 12, w - 24, h - 24)
      centred(
        k,
        'MS' + (seed % 10) + ' 417',
        w / 2,
        h * 0.58,
        'bold 104px Arial Narrow, Arial',
        '#5a1a10',
        '2px'
      )
      centred(k, 'DESERT STATE  73', w / 2, h * 0.17, 'bold 28px Arial', '#5a1a10')
    },
    { seed, age: 0.8 }
  )
  panel(g, pl, 2.4935, 0.5, 0, 0.305, 0.152, PI / 2)
  panel(g, pl, -2.5485, 0.5, 0, 0.305, 0.152, -PI / 2)
  for (const s of [-0.42, 0.42]) {
    box(g, M.under, 0, 0.43, s, 4.5, 0.13, 0.055)
  }
  for (const q of [-2.0, -1.0, 0.2, 1.1, 2.0]) box(g, M.under, q, 0.42, 0, 0.09, 0.09, 0.86)
  cyl(g, M.under, RX, 0.355, 0, 0.045, 1.5, 0.045, 14).rotation.x = PI / 2
  mesh(g, new T.SphereGeometry(0.15, 18, 12), M.under, RX, 0.355, 0).scale.set(0.9, 1, 0.8)
  rod(g, M.under, [RX, 0.37, 0], [0.5, 0.42, 0], 0.035, 12)
  strut(g, M.under, [FX, 0.33, -0.7], [FX, 0.33, 0.7], 0.08, 0.1)
  for (const s of [-1, 1])
    strut(g, M.under, [RX - 0.62, 0.5, s * 0.55], [RX + 0.62, 0.47, s * 0.55], 0.06, 0.03)
  curve(
    g,
    M.rust,
    [
      [1.0, 0.4, 0.25],
      [0.2, 0.34, 0.28],
      [-0.6, 0.33, 0.3],
      [-1.2, 0.42, 0.4],
      [-2.0, 0.36, 0.55],
      [-2.32, 0.34, 0.62]
    ],
    0.026,
    50,
    12
  )
  const muf = cyl(g, M.rust, -0.45, 0.335, 0.295, 0.08, 0.62, 0.08, 20)
  muf.rotation.z = PI / 2
  soft(g, M.under, 0.2, 0.44, 0, 1.4, 0.17, 0.8, 0.03)
  for (const c of [FX, RX])
    for (const s of [-1, 1]) {
      const q = rally(g, M, c, 0.355, s * 0.845, s)
      if (c === FX) q.rotation.y += seed === 3 ? 0.16 : 0
    }
  if (seed !== 3) {
    for (let i = 0; i < 5; i++) {
      const p = box(
        g,
        M.plank,
        -1.55 + 0.03 * i,
        0.69 + 0.035 * (i >> 1),
        -0.35 + 0.17 * (i % 3),
        1.6,
        0.034,
        0.14,
        0.03 * (i - 2)
      )
      p.castShadow = true
    }
    barrelBale(g, M, -0.98, 0.86, 0.36, r)
  }
  plate(g, P, -0.905, 1.01, -(Z(-0.905, 1.01, -1) + 0.0005), 0.15, 0.15, 0.004, {
    ry: PI,
    r: 0.018,
    edge: 0.0015
  })
  curve(
    g,
    M.black,
    outline(
      [
        [-0.982, 0.933, 0.02],
        [-0.982, 1.087, 0.02],
        [-0.828, 1.087, 0.02],
        [-0.828, 0.933, 0.02]
      ],
      4,
      4
    ).map(p => [p[0], p[1], -(Z(p[0], p[1], -1) + 0.0006)]),
    0.0022,
    80,
    5
  )
  cyl(g, M.chrome, -0.85, 1.01, -(Z(-0.85, 1.01, -1) + 0.004), 0.008, 0.006, 0.008, 12).rotation.x = PI / 2
  for (const s of [-1, 1]) {
    sheet(g, M.rubber, 4, 8, (u, v) => [
      RX - 0.485 - 0.025 * v * v + 0.004 * Math.sin(u * 5),
      0.5 - 0.3 * v,
      s * (0.7 + 0.22 * u)
    ])
    strut(g, M.dull, [RX - 0.482, 0.5, s * 0.7], [RX - 0.482, 0.5, s * 0.92], 0.008, 0.022)
  }
  if (hinge) batch(hinge)
  soft(g, M.under, -2.52, 0.395, 0, 0.16, 0.03, 0.07, 0.006)
  mesh(g, new T.SphereGeometry(0.025, 16, 12), M.chrome, -2.6, 0.44, 0)
  rod(g, M.chrome, [-2.6, 0.405, 0], [-2.6, 0.43, 0], 0.011, 10)
  batch(g)
}

function barrelBale(g, M, x, y, z, r) {
  const b = soft(g, M.straw, x, y, z, 0.46, 0.38, 0.8, 0.04, 0.12)
  for (const q of [-0.2, 0.2]) box(g, M.rope, x, y, z + q, 0.468, 0.388, 0.008, 0.12)
  const pos = []
  for (let i = 0; i < 900; i++) {
    const f = (r() * 4) | 0,
      u = r() - 0.5,
      v = r() - 0.5,
      p =
        f === 0
          ? [0.24, u * 0.38, v * 0.8]
          : f === 1
            ? [-0.24, u * 0.38, v * 0.8]
            : f === 2
              ? [u * 0.46, 0.2, v * 0.8]
              : [u * 0.46, v * 0.38, 0.41],
      d = [r() - 0.5, r() - 0.5, r() - 0.5].map(k => k * 0.09),
      c = Math.cos(0.12),
      s = Math.sin(0.12),
      w = q => [x + q[0] * c + q[2] * s, y + q[1], z - q[0] * s + q[2] * c]
    pos.push(...w(p), ...w([p[0] + 0.004, p[1] + 0.003, p[2]]), ...w(p.map((k, j) => k + d[j])))
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2))
  geo.computeVertexNormals()
  mesh(g, geo, M.straw)
}
