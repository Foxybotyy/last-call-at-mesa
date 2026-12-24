import * as T from 'three'
import { nets } from './flesh.js'

const { clamp, lerp } = T.MathUtils,
  { hypot, abs, max, min, exp, sin, cos, PI, sqrt, sign } = Math

const ss = (x, a, b) => {
    const t = clamp((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)
  },
  smin = (a, b, k) => {
    const h = max(k - abs(a - b), 0) / k
    return min(a, b) - h * h * k * 0.25
  }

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

export const HEEL_F = -68,
  TOE_F = 212

const inner = table([
  [-68, 0],
  [-65, 11],
  [-58, 20],
  [-44, 28],
  [-20, 31],
  [20, 30],
  [60, 33],
  [100, 41],
  [130, 46],
  [160, 45.5],
  [182, 41],
  [198, 32],
  [207, 20],
  [212, 0]
])

const outer = table([
  [-68, 0],
  [-65, 12],
  [-58, 21],
  [-44, 29],
  [-20, 32.5],
  [20, 35],
  [60, 40],
  [100, 46.5],
  [130, 48.5],
  [160, 44.5],
  [182, 36.5],
  [198, 27],
  [207, 16],
  [212, 0]
])

const shift = table([
  [-68, 0],
  [60, 0],
  [130, -1],
  [180, -3.5],
  [212, -5]
])

const top = table([
  [-68, 60],
  [-20, 90],
  [20, 118],
  [50, 107],
  [75, 90],
  [100, 76.5],
  [130, 65],
  [155, 58],
  [175, 52.5],
  [192, 45],
  [204, 36],
  [212, 24]
])

export const spring = f => (f > 126 ? ((f - 126) / 86) ** 2 * 7 : 0)
const BASE = 16
export const capLine = x => 157 - 0.0085 * x * x

export function upper(p, plain) {
  const [x, y0, f] = p,
    y = y0 - spring(f),
    c = shift(f),
    dx = x - c,
    w = max(0.6, dx < 0 ? inner(f) : outer(f)),
    h = top(f) - BASE,
    v = (y - BASE) / h,
    n = 2.15,
    k = ((abs(dx) / w) ** n + (v > 0 ? v ** 2.05 : 0)) ** (1 / n)
  let s = (k - 1) * max(6, min(w, h)) * (1 - 0.12 * ss(k, 1, 2))
  if (f > TOE_F || f < HEEL_F) s = max(s, max(f - TOE_F, HEEL_F - f) + 1)
  const t = ss(y, 62, 176),
    A = lerp(33.5, 37.5, t) - 6 * (1 - ss(y, 28, 74)),
    D = lerp(53, 49, t) - 2 * (1 - ss(y, 28, 60)),
    q = hypot(dx * (1 + 0), 1e-6),
    g = f - lerp(-9, -10, t),
    e = hypot(q / A, g / D),
    r = e < 1e-4 ? -A : (e * (e - 1)) / hypot(q / A / A, g / D / D)
  let shaft = max(r, y - 172)
  shaft = max(shaft, 30 - y)
  s = smin(s, shaft, 22)
  if (plain) return s
  const m = ss(y, 30, 44)
  s +=
    m * 1.25 * exp(-(((f - 112) / 24) ** 2)) * sin(f * 0.36 + abs(dx) * 0.085 + 0.6) * ss(v, 0.15, 0.7) * 0.62
  s += m * 1.1 * ss(y, 70, 92) * (1 - ss(y, 150, 170)) * sin(y * 0.2 + sin(f * 0.055 + x * 0.03) * 1.7) * 0.5
  s += m * 0.45 * sin(f * 0.093 + y * 0.11) * sin(y * 0.071 - f * 0.031 + x * 0.02)
  const d = f - capLine(dx)
  s -= 1.7 * ss(d, -1.1, 1.1)
  s -= 0.9 * ss(stay(p), -0.5, 0.5)
  s -= 0.8 * ss(7.5 - abs(dx), -0.4, 0.6) * ss(-f, 28, 34) * ss(y, 40, 44)
  return s
}

export const gap = f => lerp(14, 21.5, ss(f, 150, 20))

export function stay(p) {
  const [x, y, f] = p,
    dx = abs(x - shift(f))
  const up = y > 98 ? 1 : 0,
    o = up ? lerp(14.5, 17, ss(y, 98, 165)) : lerp(12.5, 14.5, ss(-f, -140, -45))
  if (f < 8 || f > 146) return -9
  return min(dx - o + 3.4, o + 13.5 - dx)
}

export const slope = (p, e = 0.6) => {
  const g = [0, 1, 2].map(i => {
      const a = [...p],
        b = [...p]
      a[i] += e
      b[i] -= e
      return upper(a) - upper(b)
    }),
    l = hypot(...g) || 1
  return g.map(v => v / l)
}

export function rest(x, y, f, d = 0) {
  let p = [x, y, f]
  for (let k = 0; k < 14; k++) {
    const g = slope(p),
      s = upper(p)
    p = p.map((v, i) => v - g[i] * s * 0.8)
  }
  const g = slope(p, 1.6)
  return { p: p.map((v, i) => v + g[i] * d), n: g }
}

const steps = (a, b, h) => {
  const o = []
  for (let x = a; x < b + h; x += h) o.push(x)
  return o
}

export function shoe(h = 2.35) {
  const parts = [],
    push = (pos, nor, idx, kind) => parts.push({ pos, nor, idx, kind })
  {
    const g = nets(
        p => upper([p[0], p[1], p[2]]),
        steps(-56, 56, h),
        steps(20, 176, h),
        steps(-76, 218, h),
        1
      ),
      n = g.pos.length / 3,
      N = new Float32Array(n * 3)
    for (let v = 0; v < n; v++) {
      let p = [g.pos[v * 3], g.pos[v * 3 + 1], g.pos[v * 3 + 2]]
      if (p[1] > 24)
        for (let k = 0; k < 2; k++) {
          const s = slope(p),
            d = clamp(upper(p), -1.5, 1.5)
          p = p.map((c, i) => c - s[i] * d * 0.7)
        }
      g.pos.set(p, v * 3)
      N.set(slope(p, 1), v * 3)
    }
    push([...g.pos], [...N], [...g.idx], 0)
  }
  {
    const line = [],
      M = 84
    for (const s of [1, -1])
      for (let i = 0; i < M; i++) {
        const u = s > 0 ? i / M : 1 - i / M,
          t = (1 - cos(PI * u)) / 2,
          f = lerp(HEEL_F, TOE_F, t)
        line.push([shift(f) + s * (s > 0 ? outer(f) : inner(f)), f])
      }
    const nl = line.length,
      no = line.map((_, i) => {
        const a = line[(i + nl - 2) % nl],
          b = line[(i + 2) % nl],
          x = b[0] - a[0],
          y = b[1] - a[1],
          l = hypot(x, y)
        return [(-y / l) * -1, (x / l) * -1].map(v => v)
      })
    if (no[M >> 1][0] < 0)
      no.forEach(v => {
        v[0] *= -1
        v[1] *= -1
      })
    const prof = [
        [-0.02, -12],
        [0, -4],
        [0.0, -1.6],
        [0.03, 0.3],
        [0.08, 1.3],
        [0.2, 1.6],
        [0.4, 1.5],
        [0.55, 1.5],
        [0.7, 1.5],
        [0.85, 1.45],
        [0.94, 1.2],
        [0.985, 0.4],
        [1, -0.8],
        [1, -2.6],
        [0.97, -7]
      ],
      pos = [],
      idx = [],
      np = prof.length
    for (const [i, [x, f]] of line.entries()) {
      const H = lerp(29, 34.5, ss(f, 120, 205)) + 1.5 * ss(-f, 30, 62),
        toe = 1.5 * ss(f, 163, 172)
      for (const [t, o] of prof) {
        const e = o + 2.6 + (t > 0.12 && t < 0.84 ? toe * ss(t, 0.1, 0.24) * (1 - ss(t, 0.7, 0.84)) : 0)
        pos.push(x + no[i][0] * e, max(0, t) * H + spring(f) * (t > 0.01 ? 1 : 0.95), f + no[i][1] * e)
      }
    }
    for (let i = 0; i < nl; i++)
      for (let j = 0; j < np - 1; j++) {
        const a = i * np + j,
          b = ((i + 1) % nl) * np + j
        idx.push(a, a + 1, b, b, a + 1, b + 1)
      }
    const c = pos.length / 3
    for (let i = 0; i < nl; i++)
      pos.push(line[i][0] - no[i][0] * 9, 0.0 + spring(line[i][1]) * 0.95, line[i][1] - no[i][1] * 9)
    for (let i = 0; i < M - 1; i++)
      idx.push(c + i, c + (nl - 1 - i), c + i + 1, c + i + 1, c + (nl - 1 - i), c + (nl - 2 - i))
    push(pos, null, idx, 1)
  }
  const strip = (pts, ups, w, th = 1.15, kind = 2) => {
    const n = pts.length,
      pos = [],
      idx = [],
      ring = [
        [-1, 0.15],
        [-0.86, 0.8],
        [-0.4, 1],
        [0.4, 1],
        [0.86, 0.8],
        [1, 0.15],
        [0.8, -0.3],
        [-0.8, -0.3]
      ],
      R = ring.length
    for (let i = 0; i < n; i++) {
      const a = pts[max(0, i - 1)],
        b = pts[min(n - 1, i + 1)],
        t = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(),
        u = new T.Vector3(...ups[i]),
        s = new T.Vector3().crossVectors(t, u).normalize()
      u.crossVectors(s, t).normalize()
      for (const [x, y] of ring)
        pos.push(
          ...[0, 1, 2].map(k => pts[i][k] + (s.getComponent(k) * x * w) / 2 + u.getComponent(k) * y * th)
        )
    }
    for (let i = 0; i < n - 1; i++)
      for (let j = 0; j < R; j++) {
        const a = i * R + j,
          b = i * R + ((j + 1) % R)
        idx.push(a, b, a + R, b, b + R, a + R)
      }
    const uv = []
    let run = 0
    for (let i = 0; i < n; i++) {
      if (i) run += hypot(...[0, 1, 2].map(k => pts[i][k] - pts[i - 1][k]))
      for (const [x] of ring) uv.push(run, (x * w) / 2)
    }
    parts.push({ pos, nor: null, idx, kind, uv })
  }
  const row = [
      [139, 0],
      [120, 0],
      [100, 0],
      [80, 0],
      [60, 0],
      [44, 1],
      [37.5, 2]
    ],
    hole = s =>
      row.map(([f, k], i) => {
        const o = lerp(14.5, 21, i / 6),
          y = k === 2 ? 142 : k === 1 ? 120 : top(f) + 6
        const r = rest(shift(f) + s * o, y, f, 0)
        return r
      })
  const E = { 1: hole(1), '-1': hole(-1) }
  for (const s of [1, -1])
    for (const { p, n } of E[s]) {
      const g = new T.TorusGeometry(3.05, 1.05, 6, 14),
        q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(...n)),
        m = new T.Matrix4().compose(
          new T.Vector3(...p.map((v, k) => v + n[k] * 0.7)),
          q,
          new T.Vector3(1, 1, 0.8)
        )
      g.applyMatrix4(m)
      push([...g.attributes.position.array], [...g.attributes.normal.array], [...g.index.array], 3)
      const d = new T.CircleGeometry(2.4, 12)
      d.applyMatrix4(
        new T.Matrix4().compose(new T.Vector3(...p.map((v, k) => v + n[k] * 0.35)), q, new T.Vector3(1, 1, 1))
      )
      push([...d.attributes.position.array], [...d.attributes.normal.array], [...d.index.array], 4)
    }
  for (const f of [38, 56]) {
    const { p, n } = rest(-60, 46 + (56 - f) * 0.12, f, 0),
      q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(...n))
    for (const [g, k, o] of [
      [new T.TorusGeometry(3.3, 1.1, 6, 14), 3, 0.6],
      [new T.CircleGeometry(2.6, 12), 4, 0.35]
    ]) {
      g.applyMatrix4(
        new T.Matrix4().compose(new T.Vector3(...p.map((v, i) => v + n[i] * o)), q, new T.Vector3(1, 1, 0.8))
      )
      push([...g.attributes.position.array], [...g.attributes.normal.array], [...g.index.array], k)
    }
  }
  const cross = (a, b, lift, n = 16) => {
    const P = [],
      U = []
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        q = [0, 1, 2].map(k => lerp(a.p[k], b.p[k], t))
      q[1] += 9 * sin(PI * t)
      q[2] += 3 * sin(PI * t)
      const over = lift * exp(-(((t - 0.5) / 0.17) ** 2)),
        end = 1 - ss(min(t, 1 - t), 0, 0.1),
        r = rest(...q, 1.5 + over + 1.1 * sin(PI * t) - 1.9 * end)
      P.push(r.p)
      U.push(r.n)
    }
    strip(P, U, 7.6)
  }
  cross(E[-1][0], E[1][0], 0)
  for (let i = 0; i < 6; i++) {
    const o = i & 1
    cross(E[o ? 1 : -1][i], E[o ? -1 : 1][i + 1], 0)
    cross(E[o ? -1 : 1][i], E[o ? 1 : -1][i + 1], 1.7)
  }
  const from = [shift(44), 126, 50],
    bow = (pts, w = 7.4) => {
      const c = new T.CatmullRomCurve3(
          pts.map(p => new T.Vector3(...p)),
          false,
          'centripetal'
        ).getPoints(30),
        P = [],
        U = []
      c.forEach((v, i) => {
        let p = v.toArray()
        const d = upper(p)
        if (d < 2.6) {
          const g = slope(p)
          p = p.map((q, k) => q + g[k] * (2.6 - d))
        }
        P.push(p)
        const g = slope(p, 3)
        U.push(g)
      })
      strip(P, U, w)
    }
  const at = (x, y, f, d) => rest(x, y, f, d).p,
    K = at(from[0], 122, 52, 5)
  bow([
    K,
    at(17, 112, 66, 8),
    at(35, 92, 84, 6),
    at(47, 70, 92, 5),
    at(50, 60, 82, 6),
    at(42, 78, 70, 7),
    at(22, 104, 58, 6),
    K
  ])
  bow([
    K,
    at(-18, 112, 68, 9),
    at(-34, 92, 90, 7),
    at(-43, 72, 100, 5),
    at(-46, 63, 90, 5),
    at(-38, 80, 74, 6),
    at(-20, 106, 58, 6),
    K
  ])
  bow([K, at(10, 104, 76, 7), at(26, 84, 100, 4), at(43, 58, 112, 3.5), at(50, 42, 116, 3)])
  bow([K, at(-10, 104, 78, 8), at(-22, 86, 104, 4), at(-39, 60, 122, 3.5)])
  {
    const g = new T.SphereGeometry(1, 18, 12)
    g.scale(8.2, 5.2, 6.4)
    g.rotateX(-0.7)
    g.translate(...K)
    parts.push({
      pos: [...g.attributes.position.array],
      nor: [...g.attributes.normal.array],
      idx: [...g.index.array],
      kind: 2,
      uv: [...g.attributes.uv.array].map(v => v * 20)
    })
  }
  {
    const pos = [],
      idx = [],
      uv = [],
      c = rest(-60, 132, -8, 0),
      R = 20.5,
      a = 36,
      b = 8
    const y = new T.Vector3(0, 1, 0),
      n = new T.Vector3(...c.n),
      u = new T.Vector3().crossVectors(y, n).normalize(),
      v = new T.Vector3().crossVectors(n, u)
    for (let j = 0; j <= b; j++)
      for (let i = 0; i <= a; i++) {
        const r = j === b ? R : ((R * j) / (b - 1)) * 0.985,
          t = (i / a) * 2 * PI,
          q = c.p.map((k, m) => k + (u.getComponent(m) * cos(t) + v.getComponent(m) * sin(t)) * r),
          e = rest(...q, j === b ? -0.4 : 1.0)
        pos.push(...e.p)
        uv.push((cos(t) * r) / R, (sin(t) * r) / R)
      }
    for (let j = 0; j < b; j++)
      for (let i = 0; i < a; i++) {
        const p = j * (a + 1) + i,
          q = p + a + 1
        idx.push(p, q, p + 1, p + 1, q, q + 1)
      }
    parts.push({ pos, nor: null, idx, kind: 5, uv })
  }
  const pos = [],
    nor = [],
    idx = [],
    kind = [],
    mark = []
  for (const q of parts) {
    const o = pos.length / 3,
      n = q.pos.length / 3
    if (!q.nor) {
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(q.pos, 3))
      g.setIndex(q.idx)
      g.computeVertexNormals()
      q.nor = [...g.attributes.normal.array]
    }
    for (const v of q.pos) pos.push(v)
    for (const v of q.nor) nor.push(v)
    for (const i of q.idx) idx.push(i + o)
    for (let i = 0; i < n; i++) {
      kind.push(q.kind)
      const p = q.pos.slice(i * 3, i * 3 + 3)
      if (q.kind === 0) mark.push(p[2] - capLine(p[0] - shift(p[2])), stay(p))
      else if (q.kind === 1) {
        const H = lerp(29, 34.5, ss(p[2], 120, 205)) + 1.5 * ss(-p[2], 30, 62)
        mark.push((p[1] - spring(p[2])) / H, H)
      } else mark.push(...(q.uv ? [q.uv[i * 2], q.uv[i * 2 + 1]] : [0, 0]))
    }
  }
  return { pos, nor, idx, kind, mark }
}
