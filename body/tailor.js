import * as T from 'three'

const { clamp, lerp } = T.MathUtils,
  { hypot, atan2, sin, cos, PI, abs, max, min, sign } = Math,
  ss = (x, a, b) => {
    const t = clamp((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)
  }

const GIRTH = [
    [0, 0.64],
    [0.1, 0.605],
    [0.25, 0.545],
    [0.46, 0.475],
    [0.52, 0.468],
    [0.75, 0.452],
    [1.001, 0.446]
  ],
  girth = d =>
    GIRTH.reduce(
      (o, [t, w], k, a) =>
        k && d >= a[k - 1][0] && d <= t ? lerp(a[k - 1][1], w, (d - a[k - 1][0]) / (t - a[k - 1][0])) : o,
      0.446
    )

export const CROTCH = 0.8,
  HEM = 0.054,
  N = 77,
  HALF = 66

export function tailor(c, denim, nor, WING) {
  const n = c.pos.length / 3,
    I = c.idx,
    P = c.pos,
    X = v => P[v * 3],
    Y = v => P[v * 3 + 1],
    Z = v => P[v * 3 + 2]
  let corner
  if (denim) {
    const col = new Float32Array(n),
      drop = new Float32Array(n),
      wide = new Float32Array(n)
    for (let v = 0; v < n; v++) {
      const u = c.uv[v * 2],
        y = c.uv[v * 2 + 1],
        d = clamp((CROTCH - y) / 0.746, 0, 1)
      drop[v] = d
      if (u > 0.4999) {
        const t = clamp((Z(v) + 0.136) / 0.292, 0, 1)
        col[v] = HALF + (1 - t) * 11
        wide[v] = girth(0) / N
      } else if (y > CROTCH - 0.0004) {
        const j = clamp((1.015 - y) / 0.0108, 0, 20)
        col[v] = (u / ((j / 20) * 0.5 + 0.45) + 0.5) * HALF
        wide[v] = girth(0) / N
      } else {
        col[v] = (u / girth(d) + 0.5) * N
        wide[v] = girth(d) / N
      }
    }
    const out = d => lerp(33 / N, 0.442, ss(d, 0, 0.2)),
      inn = d => lerp(0.9286, 0.938, ss(d, 0, 0.2)),
      wrap = a => a - Math.round(a)
    corner = t => {
      let m = 0,
        x = 0
      const q = t.map(v => col[v] / N),
        lo = min(...q)
      const w = q.map(a => (a - lo > 0.5 ? a - 1 : a))
      m = (w[0] + w[1] + w[2]) / 3
      for (const v of t) x += X(v)
      const e = x < 0 ? -1 : 1,
        d = (drop[t[0]] + drop[t[1]] + drop[t[2]]) / 3,
        back = wrap(m - out(d)) > 0 && m - Math.floor(m) < inn(d) && m - Math.floor(m) > out(d)
      return t.map((v, i) => {
        const g = wide[v] * N,
          f = w[i],
          base = back ? 0.7 : 0.205,
          u = (f - base) * g * e
        return {
          key: v * 8 + (back ? 4 : 0) + (e > 0 ? 2 : 0) + (f < 0 ? 1 : 0),
          mark: [
            wrap(f - out(drop[v])) * g,
            wrap(f - inn(drop[v])) * g,
            u,
            max(0, cos((f - 0.205) * 2 * PI))
          ],
          aux: [0, 0]
        }
      })
    }
  } else {
    const arm = new Float32Array(n),
      run = new Float32Array(n),
      turn = new Float32Array(n)
    for (let v = 0; v < n; v++) {
      const x = X(v),
        e = x < 0 ? -1 : 1,
        dx = x - e * 0.162,
        dy = Y(v) - 1.421,
        z = Z(v) - 0.012,
        t = dx * e * sin(WING) - dy * cos(WING),
        px = dx - e * sin(WING) * t,
        py = dy + cos(WING) * t
      arm[v] = ss(t, 0.02, 0.08) * ss(abs(x), 0.17, 0.205) * (hypot(px, py, z) < 0.12 ? 1 : 0)
      run[v] = t
      turn[v] = atan2(z, px * e * cos(WING) + py * sin(WING))
    }
    const pts = [],
      seam = new Float32Array(n).fill(0.05)
    for (let t = 0; t < I.length; t += 3)
      for (let k = 0; k < 3; k++) {
        const a = I[t + k],
          b = I[t + ((k + 1) % 3)]
        if (a < b && arm[a] > 0.5 !== arm[b] > 0.5) {
          const f = (0.5 - arm[a]) / (arm[b] - arm[a])
          pts.push([lerp(X(a), X(b), f), lerp(Y(a), Y(b), f), lerp(Z(a), Z(b), f)])
        }
      }
    for (let v = 0; v < n; v++)
      if (abs(X(v)) > 0.12 && Y(v) > 1.2) {
        let d = 0.05
        for (const p of pts) d = min(d, hypot(X(v) - p[0], Y(v) - p[1], Z(v) - p[2]))
        seam[v] = arm[v] > 0.5 ? d : -d
      } else seam[v] = -0.05
    const once = new Set(),
      rimN = [],
      neck = new Float32Array(n).fill(0.2)
    for (let t = 0; t < I.length; t += 3)
      for (let k = 0; k < 3; k++) {
        const a = I[t + k],
          b = I[t + ((k + 1) % 3)],
          q = min(a, b) * 1e6 + max(a, b)
        once.has(q) ? once.delete(q) : once.add(q)
      }
    for (const q of once) {
      const v = q % 1e6
      if (Y(v) > 1.38 && hypot(X(v), Z(v)) < 0.1) rimN.push(v)
    }
    for (let v = 0; v < n; v++)
      if (Y(v) > 1.33 && abs(X(v)) < 0.17) {
        let d = 0.2
        for (const r of rimN) d = min(d, hypot(X(v) - X(r), Y(v) - Y(r), Z(v) - Z(r)))
        neck[v] = d
      }
    const wind = (t, a) => {
      const m = max(...t.map(v => a(v))),
        l = min(...t.map(v => a(v)))
      return v => (m - l > PI && a(v) < 0 ? a(v) + 2 * PI : a(v))
    }
    corner = t => {
      const s = (arm[t[0]] + arm[t[1]] + arm[t[2]]) / 3 > 0.5,
        a = wind(t, s ? v => turn[v] : v => atan2(X(v), -Z(v)))
      return t.map(v => {
        const q = a(v)
        return {
          key: v * 8 + (s ? 4 : 0) + (q > PI ? 2 : 0),
          mark: [s ? 0.212 - run[v] : Y(v) - 0.858, neck[v], q * (s ? 0.08 : 0.165), s ? run[v] : Y(v)],
          aux: [seam[v], 0]
        }
      })
    }
  }
  const ref = [],
    pos = [],
    mark = [],
    aux = [],
    push = [],
    turnTo = [],
    use = new Map(),
    idx = []
  const add = (v, p, m, a, off, face, out) => {
    ref.push(v)
    pos.push(...p)
    mark.push(...m)
    aux.push(...a)
    push.push(off, face)
    turnTo.push(...out)
    return ref.length - 1
  }
  const thick = denim ? 0.00115 : 0.00062,
    band = denim ? 0.014 : 0.0215,
    at = v => [X(v), Y(v), Z(v)],
    Nn = v => [nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]]
  const lift = m => (denim ? 0 : m[1] < band ? thick : 0)
  const put = q => {
    const v = q.key >> 3
    if (!use.has(q.key))
      use.set(
        q.key,
        add(
          v,
          at(v),
          q.mark,
          q.aux,
          (denim ? Y(v) - HEM < band && Y(v) < 0.3 : q.mark[0] < band || q.mark[1] < band) ? thick : 0,
          1,
          [0, 0, 0]
        )
      )
    return use.get(q.key)
  }
  const edges = new Map(),
    corners = []
  for (let t = 0; t < I.length; t += 3) {
    const tri = [I[t], I[t + 1], I[t + 2]],
      q = corner(tri)
    corners.push(q)
    idx.push(...q.map(put))
    for (let k = 0; k < 3; k++) {
      const a = tri[k],
        b = tri[(k + 1) % 3],
        key = min(a, b) * 1e6 + max(a, b)
      edges.has(key) ? edges.set(key, null) : edges.set(key, [q[k], q[(k + 1) % 3]])
    }
  }
  const rim = [...edges.values()].filter(Boolean).filter(([a]) => !(denim && Y(a.key >> 3) > 0.9)),
    outward = new Map()
  const flat = new Float32Array(n * 3)
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3,
      b = I[t + 1] * 3,
      d = I[t + 2] * 3,
      ux = P[b] - P[a],
      uy = P[b + 1] - P[a + 1],
      uz = P[b + 2] - P[a + 2],
      vx = P[d] - P[a],
      vy = P[d + 1] - P[a + 1],
      vz = P[d + 2] - P[a + 2],
      x = uy * vz - uz * vy,
      y = uz * vx - ux * vz,
      z = ux * vy - uy * vx
    for (const o of [a, b, d]) {
      flat[o] += x
      flat[o + 1] += y
      flat[o + 2] += z
    }
  }
  const Fn = v => {
    const l = hypot(flat[v * 3], flat[v * 3 + 1], flat[v * 3 + 2]) || 1
    return [flat[v * 3] / l, flat[v * 3 + 1] / l, flat[v * 3 + 2] / l]
  }
  for (const [a, b] of rim) {
    const i = a.key >> 3,
      j = b.key >> 3,
      t = [X(j) - X(i), Y(j) - Y(i), Z(j) - Z(i)]
    for (const v of [i, j]) {
      const N = Fn(v),
        o = [t[1] * N[2] - t[2] * N[1], t[2] * N[0] - t[0] * N[2], t[0] * N[1] - t[1] * N[0]],
        l = hypot(...o) || 1,
        s = outward.get(v) || [0, 0, 0]
      outward.set(
        v,
        s.map((k, q) => k + o[q] / l)
      )
    }
  }
  for (const [v, o] of outward) {
    const l = hypot(...o) || 1
    outward.set(
      v,
      o.map(k => k / l)
    )
  }
  const close = []
  for (let v = 0; v < n; v++) if (denim ? Y(v) < 0.1 : true) close.push(v)
  const nearest = (p, v0) => {
    let b = v0,
      d = 1e9
    for (const v of close) {
      const x = X(v) - p[0]
      if (x > d || x < -d) continue
      const q = hypot(x, Y(v) - p[1], Z(v) - p[2])
      if (q < d) {
        d = q
        b = v
      }
    }
    return b
  }
  const rows = [
      ...[36, 72, 108, 144, 180].map(a => ({ a: (a * PI) / 180, up: 0 })),
      ...(denim
        ? [
            { a: PI, up: 0.0065 },
            { a: PI, up: 0.013 },
            { a: PI, up: 0.0136, flat: 1 }
          ]
        : [])
    ],
    made = new Map()
  const row = q => {
    if (made.has(q.key)) return made.get(q.key)
    const v = q.key >> 3,
      o = outward.get(v),
      base = at(v),
      list = [use.get(q.key)]
    rows.forEach((r, k) => {
      const p = base.map((c, i) => c + o[i] * (thick * sin(r.a) - r.up)),
        w = r.up ? nearest(p, v) : v,
        m = q.mark.slice()
      if (!denim) m[0] = min(m[0], 9)
      list.push(
        add(
          w,
          p,
          m,
          [q.aux[0], r.up ? 1 + r.up / 0.02 : 0.1 + (0.8 * (k + 1)) / 5],
          r.flat ? -0.0001 : thick * cos(r.a),
          r.up ? -1 : cos(r.a),
          r.up ? [0, 0, 0] : o.map(c => c * sin(r.a))
        )
      )
    })
    made.set(q.key, list)
    return list
  }
  for (const [a, b] of rim) {
    const A = row(a),
      B = row(b)
    for (let k = 0; k < A.length - 1; k++) idx.push(B[k], A[k], A[k + 1], B[k], A[k + 1], B[k + 1])
  }
  return {
    ref: Uint32Array.from(ref),
    pos: Float32Array.from(pos),
    mark: Float32Array.from(mark),
    aux: Float32Array.from(aux),
    push: Float32Array.from(push),
    out: Float32Array.from(turnTo),
    idx: Uint32Array.from(idx),
    count: ref.length
  }
}
