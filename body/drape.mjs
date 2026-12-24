import * as T from 'three'
import fs from 'node:fs'
import zlib from 'node:zlib'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { B, HIP, THIGH, ANKLE, SHOULDER, UARM, FARM, pose, newPose, GAIT } from './pose.js'
import { nets, arm, nail } from './flesh.js'
import { shoe } from './shoe.js'
import { bodySolids, front, ring, WAIST, TUCK, EXIT } from './solids.js'

const here = path.dirname(fileURLToPath(import.meta.url)),
  ALL = ['jeans', 'shirt', 'arm', 'shoe'],
  one = process.argv[2] === 'part' ? process.argv[3] : ''

if (!one) {
  const todo = process.argv[2] ? [process.argv[2]] : ALL
  fs.mkdirSync(here + '/parts', { recursive: true })
  const codes = await Promise.all(
    todo.map(
      n =>
        new Promise(r =>
          spawn(process.execPath, [fileURLToPath(import.meta.url), 'part', n], { stdio: 'inherit' }).on(
            'close',
            r
          )
        )
    )
  )
  if (codes.some(c => c)) process.exit(1)
  const heads = {},
    bodies = []
  for (const n of ALL) {
    const b = zlib.inflateRawSync(fs.readFileSync(`${here}/parts/${n}.bin`)),
      l = b.readUInt32LE(0)
    Object.assign(heads, JSON.parse(b.subarray(4, 4 + l)))
    bodies.push(b.subarray(4 + l))
  }
  const h = Buffer.from(JSON.stringify(heads)),
    l = Buffer.alloc(4)
  l.writeUInt32LE(h.length)
  const z = zlib.deflateRawSync(Buffer.concat([l, h, ...bodies]), { level: 9 })
  fs.writeFileSync(here + '/../assets/body.bin', z)
  console.log('assets/body.bin', ((z.length / 1024) | 0) + ' KiB')
  process.exit(0)
}

const { clamp, lerp } = T.MathUtils,
  ss = (x, a, b) => {
    const t = clamp((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)
  },
  { hypot, min, max, sin, cos, PI, round } = Math,
  began = Date.now(),
  log = (...a) => console.log(((Date.now() - began) / 1000).toFixed(1) + 's', ...a)

const V = (...a) => new T.Vector3(...a)

const WING = 0.62,
  ankleY = ANKLE,
  bind = newPose().map(m => m.identity()),
  put = (n, p, q) => bind[B[n]].compose(V(...p), q || new T.Quaternion(), V(1, 1, 1))

put('pelvis', [0, 0.985, 0])
put('chest', [0, 1.09, 0.005])

for (const [s, e] of [
  ['L', -1],
  ['R', 1]
]) {
  put('thigh' + s, [e * HIP[0], HIP[1], 0])
  put('shin' + s, [e * HIP[0], HIP[1] - THIGH, 0])
  put('foot' + s, [e * HIP[0], ankleY, 0])
  put('toe' + s, [e * HIP[0], 0, -0.128])
  const q = new T.Quaternion().setFromAxisAngle(V(0, 0, 1), e * WING),
    d = V(0, -1, 0).applyQuaternion(q),
    a = V(e * SHOULDER[0], SHOULDER[1], SHOULDER[2]),
    b = a.clone().addScaledVector(d, UARM)
  put('uarm' + s, a.toArray(), q)
  put('farm' + s, b.toArray(), q)
  put('hand' + s, b.clone().addScaledVector(d, FARM).toArray(), q)
}

const bindInv = bind.map(m => m.clone().invert())
const solids = bodySolids(bind, bindInv)

function jeans() {
  const M = 66,
    K = 10,
    N = M + K + 1,
    H = 20,
    L = 112,
    rise = 0.215,
    inseam = 0.752,
    pos = [],
    uv = [],
    w = [],
    pin = [],
    hip = [],
    leg = [[], []],
    tri = [],
    link = [],
    bendy = []
  const add = (p, t) => {
      pos.push(...p)
      uv.push(...t)
      return pos.length / 3 - 1
    },
    Y0 = 1.015,
    crotch = Y0 - rise
  const ringAt = (y, e, i) => {
    const a = PI * (i / M),
      k = ss(y, crotch, Y0),
      rx = lerp(0.19, 0.17, k),
      rz = lerp(0.146, 0.127, k)
    return [e * rx * Math.sign(sin(a)) * Math.abs(sin(a)) ** 0.9, y, lerp(0.01, -0.006, k) - rz * cos(a)]
  }
  const girth = v =>
    v < 0
      ? lerp(1.06, 0.94, clamp(-v / H, 0, 1))
      : [
          [0, 0.64],
          [0.1, 0.605],
          [0.25, 0.545],
          [0.46, 0.475],
          [0.52, 0.468],
          [0.75, 0.452],
          [1, 0.446]
        ].reduce((o, [t, c], i, a) => {
          if (i && v >= a[i - 1][0] && v <= t) o = lerp(a[i - 1][1], c, (v - a[i - 1][0]) / (t - a[i - 1][0]))
          return o
        }, 0.446)
  for (let j = 0; j <= H; j++) {
    const y = Y0 - (rise * j) / H,
      row = [[], []]
    hip.push(row)
    for (const s of [0, 1])
      for (let i = 0; i <= M; i++) {
        if (s && (i === 0 || i === M)) {
          row[1].push(row[0][i])
          continue
        }
        row[s].push(add(ringAt(y, s ? 1 : -1, i), [(i / M - 0.5) * ((j / H) * 0.5 + 0.45), y]))
      }
  }
  const under = []
  for (let k = 1; k <= K; k++) {
    const t = k / (K + 1)
    under.push(add([0, crotch - 0.012 * sin(PI * t), lerp(-0.136, 0.156, t)], [0.5, crotch]))
  }
  for (const s of [0, 1]) {
    const e = s ? 1 : -1,
      top = [...hip[H][s], ...under.slice().reverse()]
    leg[s].push(top)
    for (let j = 1; j <= L; j++) {
      const v = j / L,
        y = crotch - v * (inseam - 0.006),
        R = (girth(v) / (2 * PI)) * 1.0,
        k = ss(v, 0, 0.16),
        row = []
      for (let i = 0; i < N; i++) {
        const a = 2 * PI * (i / N) * 1,
          p0 = V().fromArray(pos, top[i] * 3),
          q = V(e * (HIP[0] + 0.004) + e * R * sin(a * 1 + 0.0), y, 0.004 - R * cos(a))
        const m = p0.clone().setY(y).lerp(q, k)
        row.push(add([m.x, y, m.z], [(i / N - 0.5) * girth(v), y]))
      }
      leg[s].push(row)
    }
  }
  const seen = new Set(),
    dist = (a, b, l, c, list = link) => {
      const k = min(a, b) * 1e6 + max(a, b)
      if (a === b || seen.has(k)) return
      seen.add(k)
      list.push([a, b, l, c])
    }
  const quad = (a, b, c, d, f) => {
    f ? tri.push(a, c, b, b, c, d) : tri.push(a, b, c, b, d, c)
  }
  const HC = 0,
    row = H ? rise / H : 0,
    dr = (inseam - 0.024) / L
  for (let j = 0; j <= H; j++)
    for (const s of [0, 1]) {
      const r = hip[j][s],
        l = girth(-(H - j) - 1e-6) / (2 * M)
      for (let i = 0; i < M; i++) {
        dist(r[i], r[i + 1], l, HC)
        if (i < M - 1) dist(r[i], r[i + 2], 2 * l, 1, bendy)
        if (j < H) {
          const q = hip[j + 1][s]
          dist(r[i], q[i], row, HC)
          dist(r[i], q[i + 1], hypot(l, row), 2)
          dist(r[i + 1], q[i], hypot(l, row), 2)
          quad(r[i], r[i + 1], q[i], q[i + 1], s)
        }
      }
      if (j < H) dist(r[M], hip[j + 1][s][M], row, HC)
      if (j < H - 1) for (let i = 0; i <= M; i++) dist(r[i], hip[j + 2][s][i], 2 * row, 1, bendy)
      if (j < H - 4) for (let i = 0; i <= M; i++) dist(r[i], hip[j + 5][s][i], 5 * row, 3, bendy)
    }
  for (const s of [0, 1])
    for (let j = 0; j <= L; j++) {
      const r = leg[s][j],
        l = girth(j / L) / N
      for (let i = 0; i < N; i++) {
        const n = (i + 1) % N
        dist(r[i], r[n], l, HC)
        dist(r[i], r[(i + 2) % N], 2 * l, 1, bendy)
        if (j < L) {
          const q = leg[s][j + 1]
          dist(r[i], q[i], dr, HC)
          dist(r[i], q[n], hypot(l, dr), 2)
          dist(r[n], q[i], hypot(l, dr), 2)
          quad(r[i], r[n], q[i], q[n], s)
        }
        if (j < L - 1) dist(r[i], leg[s][j + 2][i], 2 * dr, 1, bendy)
        if (j < L - 4) dist(r[i], leg[s][j + 5][i], 5 * dr, 3, bendy)
        dist(r[i], r[(i + 5) % N], (girth(j / L) / PI) * sin((PI * 5) / N), 3, bendy)
      }
    }
  for (const s of [0, 1]) for (let i = 0; i <= M; i++) for (let j = 0; j < 5; j++) pin.push(hip[j][s][i])
  const guard = []
  for (const s of [0, 1])
    for (let j = 6; j <= L; j++)
      for (const [k, near, far] of [
        [2, 0.1, 0.34],
        [5, 0.2, 0.46],
        [9, 0.26, 0.52]
      ])
        if (j >= k)
          for (let i = 0; i < N; i++) {
            const a = leg[s][j - k][i],
              b = leg[s][j][i],
              y = crotch - ((j - k / 2) / L) * (inseam - 0.006),
              least = lerp(near, far, ss(y, 0.5, 0.36))
            guard.push([a, b, least * k * dr, s, ss(y, 0.585, 0.425)])
          }
  const n = pos.length / 3,
    side = new Int8Array(n)
  for (const s of [0, 1]) leg[s].forEach((r, j) => j && r.forEach(v => (side[v] = s ? 1 : -1)))
  for (let v = 0; v < n; v++) {
    const [x, y] = [pos[v * 3], pos[v * 3 + 1]],
      e = side[v] || Math.sign(x) || 1,
      t = ss(y, 0.965, 0.8) * (side[v] ? 1 : ss(Math.abs(x), 0, 0.05)),
      k = ss(y, 0.585, 0.425),
      q = e < 0 ? 'L' : 'R'
    w.push([
      [B.pelvis, 1 - t],
      [B['thigh' + q], t * (1 - k)],
      [B['shin' + q], t * k]
    ])
  }
  return {
    name: 'jeans',
    pos: new Float32Array(pos),
    uv,
    tri,
    link,
    bendy,
    pin: [...new Set(pin)],
    w,
    side,
    hem: [leg[0][L], leg[1][L]],
    guard,
    mass: 0.42,
    stiff: [0, 4e-7, 2.2e-6, 1.1e-5],
    near: solids.filter(s => !/^a/.test(s.tag) && s.bone !== B.chest),
    skin: 0.0045,
    mu: 0.42
  }
}

function shirt() {
  const P = [
    [0.7, 0.196, 0.142, 0.004],
    [0.84, 0.193, 0.14, 0.004],
    [1.0, 0.186, 0.139, 0.0],
    [1.12, 0.184, 0.137, -0.004],
    [1.25, 0.192, 0.14, -0.004],
    [1.34, 0.196, 0.137, 0.0],
    [1.405, 0.184, 0.112, 0.01],
    [1.445, 0.128, 0.092, 0.012],
    [1.475, 0.086, 0.08, 0.01],
    [1.51, 0.074, 0.074, 0.006],
    [1.6, 0.072, 0.072, 0.002]
  ]
  const prof = y => {
    let i = 0
    while (i < P.length - 2 && y > P[i + 1][0]) i++
    const a = P[i],
      b = P[i + 1],
      t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1),
      u = t * t * (3 - 2 * t)
    return [1, 2, 3].map(k => lerp(a[k], b[k], u))
  }
  const smin = (a, b, k) => {
      const h = max(k - Math.abs(a - b), 0) / k
      return min(a, b) - h * h * k * 0.25
    },
    arms = [-1, 1].map(e => ({
      o: V(e * (SHOULDER[0] - 0.02), SHOULDER[1] - 0.004, SHOULDER[2]),
      d: V(e * sin(WING), -cos(WING), 0)
    }))
  const f = p => {
    const [a, b, c] = prof(p[1]),
      x = p[0] / a,
      z = (p[2] - c) / b,
      n = 2.35,
      k = (Math.abs(x) ** n + Math.abs(z) ** n) ** (1 / n)
    let s = (k - 1) * min(a, b)
    for (const A of arms) {
      const u = p[0] - A.o.x,
        v = p[1] - A.o.y,
        w = p[2] - A.o.z,
        t = clamp(u * A.d.x + v * A.d.y, 0, 0.34)
      s = smin(s, hypot(u - A.d.x * t, v - A.d.y * t, w) - lerp(0.078, 0.0815, t / 0.24), 0.045)
    }
    return s
  }
  const h = 0.0084,
    list = (a, b) => Array.from({ length: Math.ceil((b - a) / h) + 1 }, (_, i) => a + i * h),
    g = nets(f, list(-0.47, 0.47), list(0.78, 1.56), list(-0.2, 0.2), 4)
  const cuts = [{ n: V(0, -1, 0), d: -0.858 }, ...arms.map(A => ({ n: A.d, d: A.d.dot(A.o) + 0.212 }))]
  const NECK = 0.081,
    neck = p => hypot(p.x, p.z - 0.002)
  const n0 = g.pos.length / 3,
    out = new Int8Array(n0).fill(-1),
    p = V()
  for (let v = 0; v < n0; v++) {
    p.fromArray(g.pos, v * 3)
    cuts.forEach((c, i) => {
      if ((i === 1 && p.x > 0) || (i === 2 && p.x < 0) || 0) return
      if (i === 1 || i === 2) {
        const A = arms[i - 1],
          t = (p.x - A.o.x) * A.d.x + (p.y - A.o.y) * A.d.y
        if (
          hypot(p.x - A.o.x - A.d.x * t, p.y - A.o.y - A.d.y * t, p.z - A.o.z) > 0.108
          || Math.abs(p.x) < 0.204
        )
          return
      }
      if (c.n.dot(p) > c.d) out[v] = i
    })
    if (p.y > 1.4 && neck(p) < NECK) out[v] = 3
  }
  const tri = [],
    use = new Map(),
    pos = [],
    edge = [],
    id = v => {
      if (!use.has(v)) {
        p.fromArray(g.pos, v * 3)
        const c = cuts[out[v]]
        if (c) p.addScaledVector(c.n, c.d - c.n.dot(p))
        else if (out[v] === 3) {
          const k = NECK / max(neck(p), 0.02)
          p.x *= k
          p.z = 0.002 + (p.z - 0.002) * k
          let lo = 1.38,
            hi = 1.56
          for (let b = 0; b < 22; b++) {
            const y = (lo + hi) / 2
            f([p.x, y, p.z]) < 0 ? (lo = y) : (hi = y)
          }
          p.y = lo
        }
        use.set(v, pos.length / 3)
        pos.push(p.x, p.y, p.z)
        edge.push(out[v])
      }
      return use.get(v)
    }
  for (let i = 0; i < g.idx.length; i += 3) {
    const t = [0, 1, 2].map(k => g.idx[i + k])
    if (t.some(v => out[v] < 0)) tri.push(...t.map(id))
  }
  const n = pos.length / 3,
    link = [],
    bendy = [],
    E = new Map(),
    d = (a, b) =>
      hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1], pos[a * 3 + 2] - pos[b * 3 + 2])
  for (let i = 0; i < tri.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const a = tri[i + k],
        b = tri[i + ((k + 1) % 3)],
        c = tri[i + ((k + 2) % 3)],
        key = min(a, b) * 1e6 + max(a, b)
      if (E.has(key)) bendy.push([E.get(key), c, d(E.get(key), c) * 1.035, 1])
      else {
        E.set(key, c)
        link.push([a, b, d(a, b) * 1.035, 0])
      }
    }
  const w = [],
    uv = [],
    side = new Int8Array(n)
  for (let v = 0; v < n; v++) {
    p.fromArray(pos, v * 3)
    const e = p.x < 0 ? -1 : 1,
      A = arms[e < 0 ? 0 : 1],
      t = (p.x - A.o.x) * A.d.x + (p.y - A.o.y) * A.d.y,
      s = ss(t, -0.035, 0.105) * ss(Math.abs(p.x), 0.13, 0.2),
      k = max(ss(p.y, 1.16, 0.93), front(p.x, p.z) * ss(p.y, 1.09, 1.0))
    w.push([
      [B.chest, (1 - s) * (1 - k)],
      [B.pelvis, (1 - s) * k],
      [B[e < 0 ? 'uarmL' : 'uarmR'], s]
    ])
    const a = Math.atan2(p.x, -p.z)
    uv.push(s > 0.5 ? t : a * 0.165, s > 0.5 ? p.z : p.y)
  }
  const pin = []
  for (let v = 0; v < n; v++)
    if (pos[v * 3 + 1] > 1.42 && hypot(pos[v * 3], pos[v * 3 + 2] - 0.002) < NECK + 0.014) pin.push(v)
  const tucked = new Map()
  for (let v = 0; v < n; v++) {
    p.fromArray(pos, v * 3)
    const a = Math.atan2(Math.abs(p.x), -p.z)
    if (p.y > TUCK || a > EXIT) continue
    const d = ss(a, EXIT, EXIT - 0.22),
      [x, z] = ring(a, -0.0052)
    tucked.set(v, [Math.sign(p.x) * x, WAIST - 0.0025 - d * (0.004 + (TUCK - p.y) * 0.2), z])
    pin.push(v)
  }
  const rim = [0, 1, 2, 3].map(c => edge.map((e, v) => (e === c ? v : -1)).filter(v => v >= 0))
  const tight = Float64Array.from(
    { length: n },
    (_, v) => 0.0125 * front(pos[v * 3], pos[v * 3 + 2]) * (1 - ss(pos[v * 3 + 1], 1.16, 1.34))
  )
  return {
    name: 'shirt',
    tucked,
    tight,
    torso: Uint8Array.from(w, l => (l[2][1] < 0.35 ? 1 : 0)),
    pos: new Float32Array(pos),
    uv,
    tri,
    link,
    bendy,
    pin,
    w,
    side,
    rim,
    mass: 0.17,
    stiff: [2e-8, 3e-6, 0],
    near: solids.filter(s => !/^(L|R)$/.test(s.tag) || s.ra > 0.07),
    skin: 0.0035,
    mu: 0.1,
    hold: 0.03,
    over: 0.0085
  }
}

function drape(c) {
  const n = c.pos.length / 3,
    x = new Float64Array(c.pos),
    x0 = new Float64Array(n * 3),
    v = new Float64Array(n * 3),
    q = new Float64Array(n * 3),
    wi = new Float64Array(n).fill(1),
    wm = c.w.map(l => l.filter(k => k[1] > 0.0005))
  for (const p of c.pin) wi[p] = 0
  const pack = list => {
    const a = new Int32Array(list.length * 2),
      l = new Float64Array(list.length),
      k = new Float64Array(list.length)
    list.forEach((e, i) => {
      a[i * 2] = e[0]
      a[i * 2 + 1] = e[1]
      l[i] = e[2]
      k[i] = c.stiff[e[3]]
    })
    return { a, l, k }
  }
  const sets = [pack(c.link), pack(c.bendy)],
    m = new T.Matrix4(),
    sum = new T.Matrix4(),
    P = newPose(),
    old = newPose(),
    D = BONEN().map(() => new T.Matrix4()),
    pt = new T.Vector3()
  const axis = new Float64Array(12),
    G = c.guard && {
      n: c.guard.length,
      a: Int32Array.from(c.guard.flatMap(g => [g[0], g[1]])),
      l: Float64Array.from(c.guard, g => g[2]),
      s: Uint8Array.from(c.guard, g => g[3]),
      t: Float32Array.from(c.guard, g => g[4])
    }
  const goal = V(),
    arms = s => (c.torso && /^a/.test(s.tag) ? (s.tag === 'aL' ? -1 : 1) : 0)
  const extra = s =>
    !c.over || s.bone === B.chest || /^a/.test(s.tag) ? 0 : s.bone === B.pelvis ? 0.013 : 0.024
  const near = c.near
    .map(s => ({
      ...s,
      A: V(),
      B: V(),
      r0: s.ra + c.skin + extra(s),
      r1: s.rb + c.skin + extra(s),
      side: s.tag === 'L' ? -1 : s.tag === 'R' ? 1 : 0,
      arm: arms(s)
    }))
    .sort((a, b) => Math.abs(b.arm) - Math.abs(a.arm))
  const skinned = (i, o) => {
    sum.elements.fill(0)
    for (const [b, k] of wm[i]) {
      m.multiplyMatrices(P[b], bindInv[b])
      for (let e = 0; e < 16; e++) sum.elements[e] += m.elements[e] * k
    }
    return o ? o.fromArray(c.pos, i * 3).applyMatrix4(sum) : sum
  }
  const tidy = again => {
    if (!c.guard) return
    if (again)
      for (const [e, q] of [
        [0, 'L'],
        [1, 'R']
      ]) {
        const h = P[B['thigh' + q]].elements,
          k = P[B['shin' + q]].elements,
          f = P[B['foot' + q]].elements
        let x = k[12] - h[12],
          y = k[13] - h[13],
          z = k[14] - h[14],
          l = hypot(x, y, z)
        axis[e * 6] = x / l
        axis[e * 6 + 1] = y / l
        axis[e * 6 + 2] = z / l
        x = f[12] - k[12]
        y = f[13] - k[13]
        z = f[14] - k[14]
        l = hypot(x, y, z)
        axis[e * 6 + 3] = x / l
        axis[e * 6 + 4] = y / l
        axis[e * 6 + 5] = z / l
      }
    for (let j = 0; j < G.n; j++) {
      const o = G.s[j] * 6,
        t = G.t[j],
        A = G.a[j * 2] * 3,
        Q = G.a[j * 2 + 1] * 3
      let ux = axis[o] + (axis[o + 3] - axis[o]) * t,
        uy = axis[o + 1] + (axis[o + 4] - axis[o + 1]) * t,
        uz = axis[o + 2] + (axis[o + 5] - axis[o + 2]) * t
      const l = Math.sqrt(ux * ux + uy * uy + uz * uz)
      ux /= l
      uy /= l
      uz /= l
      const g = G.l[j] - ((x[Q] - x[A]) * ux + (x[Q + 1] - x[A + 1]) * uy + (x[Q + 2] - x[A + 2]) * uz)
      if (g <= 0) continue
      const k = g * 0.42
      x[A] -= ux * k
      x[A + 1] -= uy * k
      x[A + 2] -= uz * k
      x[Q] += ux * k
      x[Q + 1] += uy * k
      x[Q + 2] += uz * k
    }
  }
  let grip = 1,
    tuckIn = 1
  const step = (at, h, settle) => {
    P.forEach((k, i) => old[i].copy(k))
    at(P)
    for (const s of near) {
      s.A.copy(s.a).applyMatrix4(P[s.bone])
      s.B.copy(s.b).applyMatrix4(P[s.bone])
      D[s.bone].copy(P[s.bone]).invert().premultiply(old[s.bone])
    }
    for (const i of c.pin) {
      skinned(i, pt)
      const h = c.tucked?.get(i)
      if (h) {
        for (let e = 0; e < 3; e++) goal.setComponent(e, lerp(c.pos[i * 3 + e], h[e], tuckIn))
        pt.copy(goal).applyMatrix4(sum)
      }
      x[i * 3] = pt.x
      x[i * 3 + 1] = pt.y
      x[i * 3 + 2] = pt.z
    }
    const drag = Math.exp(-h * (settle ? 5 : 1.6))
    for (let i = 0; i < n; i++) {
      const k = i * 3
      q[k] = x[k]
      q[k + 1] = x[k + 1]
      q[k + 2] = x[k + 2]
      if (!wi[i]) continue
      v[k + 1] -= 9.8 * h
      let s = hypot(v[k], v[k + 1], v[k + 2])
      const cap = s > 5 ? 5 / s : 1
      for (let e = 0; e < 3; e++) {
        v[k + e] *= drag * cap
        x[k + e] += v[k + e] * h
      }
    }
    for (const { a, l, k } of sets)
      for (let j = 0; j < l.length; j++) {
        const i = a[j * 2] * 3,
          o = a[j * 2 + 1] * 3,
          A = wi[a[j * 2]],
          Bw = wi[a[j * 2 + 1]],
          W = A + Bw
        if (!W) continue
        const dx = x[i] - x[o],
          dy = x[i + 1] - x[o + 1],
          dz = x[i + 2] - x[o + 2],
          d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9,
          g = (d - l[j]) / (d * (W + k[j] / (h * h * c.mass * 2.2)))
        x[i] -= dx * g * A
        x[i + 1] -= dy * g * A
        x[i + 2] -= dz * g * A
        x[o] += dx * g * Bw
        x[o + 1] += dy * g * Bw
        x[o + 2] += dz * g * Bw
      }
    tidy(1)
    for (const s of near) {
      const ax = s.A.x,
        ay = s.A.y,
        az = s.A.z,
        ux = s.B.x - ax,
        uy = s.B.y - ay,
        uz = s.B.z - az,
        uu = ux * ux + uy * uy + uz * uz + 1e-9,
        R = max(s.r0, s.r1),
        e = D[s.bone].elements
      const lo = min(ay, s.B.y) - R,
        hi = max(ay, s.B.y) + R,
        cx = (ax + s.B.x) / 2,
        cz = (az + s.B.z) / 2,
        rr = (R + Math.sqrt(ux * ux + uz * uz) / 2) ** 2
      for (let i = 0; i < n; i++) {
        const k = i * 3,
          y = x[k + 1]
        if (y < lo || y > hi || !wi[i] || (s.side && c.side[i] && s.side !== c.side[i])) continue
        const px = x[k],
          pz = x[k + 2]
        if ((px - cx) ** 2 + (pz - cz) ** 2 > rr) continue
        let t = clamp(((px - ax) * ux + (y - ay) * uy + (pz - az) * uz) / uu, 0, 1),
          nx = px - ax - ux * t
        const ny = y - ay - uy * t,
          nz = pz - az - uz * t,
          r = s.r0 + (s.r1 - s.r0) * t - (c.tight && s.tag === '' ? c.tight[i] : 0),
          d2 = nx * nx + ny * ny + nz * nz
        if (d2 >= r * r) continue
        if (s.arm && c.torso[i]) {
          const d = Math.sqrt(d2) + 1e-9,
            X = -s.arm * max(Math.abs(nx), 0.45 * d),
            l = r / hypot(X, ny, nz)
          x[k] += (ax + ux * t + X * l - px) * 0.5
          x[k + 1] += (ay + uy * t + ny * l - y) * 0.5
          x[k + 2] += (az + uz * t + nz * l - pz) * 0.5
          continue
        }
        const d = Math.sqrt(d2) + 1e-9,
          g = (r - d) / d
        x[k] += nx * g
        x[k + 1] += ny * g
        x[k + 2] += nz * g
        const X = x[k],
          Y = x[k + 1],
          Z = x[k + 2],
          wx = X - (e[0] * X + e[4] * Y + e[8] * Z + e[12]),
          wy = Y - (e[1] * X + e[5] * Y + e[9] * Z + e[13]),
          wz = Z - (e[2] * X + e[6] * Y + e[10] * Z + e[14])
        let fx = X - q[k] - wx,
          fy = Y - q[k + 1] - wy,
          fz = Z - q[k + 2] - wz
        const dn = (fx * nx + fy * ny + fz * nz) / d2
        fx -= dn * nx
        fy -= dn * ny
        fz -= dn * nz
        const f = hypot(fx, fy, fz) + 1e-12,
          m2 = min(1, ((c.mu * (r - d)) / f + (c.hold ?? 0.1)) * grip)
        x[k] -= fx * m2
        x[k + 1] -= fy * m2
        x[k + 2] -= fz * m2
      }
    }
    tidy(0)
    for (let i = 0; i < n; i++) {
      const k = i * 3
      if (x[k + 1] < 0.003) {
        x[k + 1] = 0.003
      }
      for (let e = 0; e < 3; e++) v[k + e] = (x[k + e] - q[k + e]) / h
    }
  }
  const keep = () => {
    if (c.torso) calmDown()
    const o = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      const M = skinned(i)
      m.copy(M).invert()
      pt.fromArray(c.torso ? x0 : x, i * 3).applyMatrix4(m)
      o[i * 3] = pt.x - c.pos[i * 3]
      o[i * 3 + 1] = pt.y - c.pos[i * 3 + 1]
      o[i * 3 + 2] = pt.z - c.pos[i * 3 + 2]
    }
    return o
  }
  const mates = c.torso && Array.from({ length: n }, () => [])
  if (mates)
    for (const [a, b] of c.link) {
      mates[a].push(b)
      mates[b].push(a)
    }
  const calmDown = () => {
    const y = new Float64Array(x)
    let a = y,
      b = new Float64Array(x)
    for (const f of [0.55, -0.57, 0.55, -0.57, 0.55, -0.57]) {
      for (let i = 0; i < n; i++)
        for (let e = 0; e < 3; e++) {
          let s = 0
          for (const m of mates[i]) s += a[m * 3 + e]
          b[i * 3 + e] = wi[i] ? a[i * 3 + e] + f * (s / mates[i].length - a[i * 3 + e]) : a[i * 3 + e]
        }
      ;[a, b] = [b, a]
    }
    x0.set(a)
  }
  const A = newPose(),
    pa = V(),
    qa = new T.Quaternion(),
    sa = V(),
    pb = V(),
    qb = new T.Quaternion()
  const enter = (o, seconds, settle) => {
    const S = Math.round(seconds * 60 * 9),
      h = 1 / 540
    pose(A, o)
    x.set(c.pos)
    if (c.hem)
      for (let i = 0; i < n; i++)
        if (c.side[i]) x[i * 3 + 1] = lerp(0.8, 0.122, (0.8 - c.pos[i * 3 + 1]) / 0.746)
    v.fill(0)
    bind.forEach((k, i) => P[i].copy(k))
    for (let k = 1; k <= S; k++) {
      const t = ss(k / S, 0, 0.45)
      tuckIn = ss(k / S, 0, 0.35)
      grip = c.name === 'jeans' ? ss(k / S, 0.55, 0.8) : 1
      step(
        P =>
          A.forEach((g, i) => {
            bind[i].decompose(pa, qa, sa)
            g.decompose(pb, qb, sa)
            P[i].compose(pa.lerp(pb, t), qa.slerp(qb, t), sa.set(1, 1, 1))
          }),
        h,
        settle
      )
    }
    grip = tuckIn = 1
  }
  const out = {}
  enter({}, 2.1, true)
  out.idle = [keep()]
  log(c.name, 'standing')
  if (c.name === 'shirt') {
    enter({ raise: 1 }, 1.6, true)
    out.raise = [keep()]
    log(c.name, 'hands up')
  }
  for (const [g, speed, F, cyc] of [
    ['walk', 1.9, 12, 3],
    ['run', 4.6, 10, 4]
  ]) {
    const T0 = GAIT[g].length / speed,
      sub = Math.round((T0 * 60 * 9) / F) * F,
      h = T0 / sub,
      o = { [g]: 1 }
    enter({ ...o, phase: 0 }, 1.2, true)
    out[g] = []
    for (let k = 0; k < sub * cyc; k++) {
      step(P => pose(P, { ...o, phase: (k % sub) / sub }), h)
      if (k >= sub * (cyc - 1) && k % (sub / F) === 0) out[g].push(keep())
    }
    log(c.name, g)
  }
  return out
}

function BONEN() {
  return Object.keys(B)
}

const parts = [],
  head = {},
  store = (o, k, a) => {
    o[k] = [a.constructor.name, a.length]
    parts.push(Buffer.from(a.buffer, a.byteOffset, a.byteLength))
  }

const small = (o, k, a, unit, stride = 3) => {
  const q = Int16Array.from(a, v => clamp(round(v / unit), -32000, 32000)),
    n = q.length,
    b = new Uint8Array(n * 2)
  for (let c = 0; c < stride; c++) {
    let last = 0
    for (let i = c, j = 0; i < n; i += stride, j++) {
      const d = ((q[i] - last) << 16) >> 16
      last = q[i]
      const z = ((d << 1) ^ (d >> 15)) & 65535,
        at = c * (n / stride) + j
      b[at] = z & 255
      b[n + at] = z >> 8
    }
  }
  o[k] = ['delta', n, unit, stride]
  parts.push(Buffer.from(b))
}

const only = one

for (const make of [jeans, shirt]) {
  if (only && only !== make.name) continue
  const c = make()
  log(c.name, c.pos.length / 3 + ' points', c.tri.length / 3 + ' triangles')
  const r = drape(c),
    o = (head[c.name] = { frames: {} })
  small(o, 'pos', c.pos, 0.00005)
  small(o, 'uv', c.uv, 0.0001, 2)
  small(o, 'idx', c.tri, 1, 3)
  const si = new Uint8Array((c.pos.length / 3) * 4),
    sw = new Uint8Array(si.length)
  c.w.forEach((l, i) => {
    l = l.filter(k => k[1] > 0.002)
    let left = 255
    l.forEach(([b, k], j) => {
      const u = j === l.length - 1 ? left : round(k * 255)
      left -= u
      si[i * 4 + j] = b
      sw[i * 4 + j] = u
    })
  })
  store(o, 'si', si)
  store(o, 'sw', sw)
  for (const g in r) {
    let last = r.idle[0]
    o.frames[g] = r[g].length
    r[g].forEach((f, i) => {
      small(o, g + i, g === 'idle' ? f : f.map((v, k) => v - last[k]), 0.00012)
      if (g !== 'idle' && g !== 'raise')
        last = last.map((v, k) => v + Math.round((f[k] - v) / 0.00012) * 0.00012)
    })
  }
  if (c.hem) o.hem = c.hem
  if (c.rim) o.rim = c.rim
}

if (!only || only === 'arm') {
  const a = arm(0.86),
    o = (head.arm = {}),
    I = new Int32Array(a.idx.length)
  log('arm', a.pos.length / 3 + ' points')
  small(o, 'pos', a.pos, 0.02)
  small(o, 'nor', a.nor, 1 / 16000)
  o.idx = null
  let last = 0
  const hi = new Uint8Array(a.idx.length * 3)
  a.idx.forEach((v, i) => {
    const d = v - last,
      z = ((d << 1) ^ (d >> 31)) >>> 0
    last = v
    hi[i] = z & 255
    hi[i + a.idx.length] = (z >> 8) & 255
    hi[i + 2 * a.idx.length] = (z >> 16) & 255
  })
  store(o, 'idx3', hi)
  store(o, 'si', Uint8Array.from(a.si))
  const sw = new Uint8Array(a.sw.length)
  for (let i = 0; i < sw.length; i += 4) {
    let left = 255
    for (let k = 0; k < 4; k++) {
      const u = k === 3 ? left : min(left, round(a.sw[i + k] * 255))
      sw[i + k] = u
      left -= u
    }
    sw[i] += sw[i + 3]
    sw[i + 3] = 0
  }
  store(o, 'sw', sw)
  store(o, 'on', a.on)
  store(o, 'own', a.own)
}

if (!only || only === 'shoe') {
  const s = shoe(),
    o = (head.shoe = {})
  log('shoe', s.pos.length / 3 + ' points')
  small(o, 'pos', s.pos, 0.01)
  small(o, 'nor', s.nor, 1 / 16000)
  small(o, 'mark', s.mark, 0.02, 2)
  store(o, 'kind', Uint8Array.from(s.kind))
  let last = 0
  const hi = new Uint8Array(s.idx.length * 3)
  s.idx.forEach((v, i) => {
    const d = v - last,
      z = ((d << 1) ^ (d >> 31)) >>> 0
    last = v
    hi[i] = z & 255
    hi[i + s.idx.length] = (z >> 8) & 255
    hi[i + 2 * s.idx.length] = (z >> 16) & 255
  })
  store(o, 'idx3', hi)
}

const h = Buffer.from(JSON.stringify(head)),
  len = Buffer.alloc(4)
len.writeUInt32LE(h.length)
const raw = Buffer.concat([len, h, ...parts]),
  z = zlib.deflateRawSync(raw, { level: 9 }),
  file = `${here}/parts/${only}.bin`
fs.writeFileSync(file, z)
log('stored', ((raw.length / 1024) | 0) + ' KiB as', ((z.length / 1024) | 0) + ' KiB')
