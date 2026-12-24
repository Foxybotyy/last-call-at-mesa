import * as T from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { rng, std, V } from '../engine/model.js'
import { patch } from '../engine/surfaces.js'
import { TWIG, BLADE, LEAF, DAGGER, HUSK, skinAt, skinned } from '../engine/botany.js'

const PI = Math.PI,
  TAU = PI * 2,
  UP = new V(0, 1, 0)
const col = h => new T.Color(h)
const wander = (r, k) => new V(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(2 * k)

const across = d => {
  const a = new V().crossVectors(d, Math.abs(d.y) < 0.9 ? UP : new V(1, 0, 0)).normalize()
  return [a, new V().crossVectors(d, a)]
}

export function weave() {
  const pos = [],
    nor = [],
    color = [],
    uv = []
  let piece = 0
  const put = (p, n, c, k = 1, kind = LEAF, x = 0, y = 0) => {
    pos.push(p.x, p.y, p.z)
    nor.push(n.x, n.y, n.z)
    color.push(c.r * k, c.g * k, c.b * k)
    uv.push(...skinAt(kind, x, y, piece))
  }
  return {
    put,
    next() {
      piece++
    },
    tri(a, b, c, n, q, ka = 1, kb = 1, kc = 1, kind = LEAF, st = [-1, 0, 1, 0, 0, a.distanceTo(c)]) {
      put(a, n, q, ka, kind, st[0], st[1])
      put(b, n, q, kb, kind, st[2], st[3])
      put(c, n, q, kc, kind, st[4], st[5])
    },
    stem(pts, r0, r1, sides, c, k0 = 1, k1 = 1) {
      let last,
        y = 0
      const n = pts.length
      piece++
      for (let i = 0; i < n; i++) {
        const d = pts[Math.min(n - 1, i + 1)]
            .clone()
            .sub(pts[Math.max(0, i - 1)])
            .normalize(),
          [a, b] = across(d),
          t = i / (n - 1),
          rad = r0 + (r1 - r0) * t,
          ring = [],
          y0 = y
        if (i) y += pts[i].distanceTo(pts[i - 1])
        for (let s = 0; s < sides; s++) {
          const w = (s / sides) * TAU,
            o = a.clone().multiplyScalar(Math.cos(w)).addScaledVector(b, Math.sin(w))
          ring.push([pts[i].clone().addScaledVector(o, rad), o, k0 + (k1 - k0) * t])
        }
        if (last)
          for (let s = 0; s < sides; s++) {
            const e = (s + 1) % sides,
              [A, B, C, D] = [last[s], last[e], ring[s], ring[e]]
            const x0 = (s / sides) * 2 - 1,
              x1 = x0 + 2 / sides
            for (const [q, x, z] of [
              [A, x0, y0],
              [B, x1, y0],
              [C, x0, y],
              [C, x0, y],
              [B, x1, y0],
              [D, x1, y]
            ])
              put(q[0], q[1], c, q[2], TWIG, x, z)
          }
        last = ring
      }
    },
    geometry() {
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3))
      g.setAttribute('color', new T.Float32BufferAttribute(color, 3))
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      return g
    }
  }
}

export const leafy = (fill = { value: 1 }) =>
  skinned(std(0xffffff, 0.82, 0, { vertexColors: true, side: T.DoubleSide }), 'leafy', s => {
    s.uniforms.fill = fill
    s.fragmentShader =
      'uniform float fill;\n'
      + s.fragmentShader
        .replace(
          '#include <lights_fragment_maps>',
          '#include <lights_fragment_maps>\n iblIrradiance*=fill*vec3(1.30,1.04,.72)*(1.+.35*leafThin);'
        )
        .replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS>0
  reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.05,1.,.62)*directionalLights[0].color*.22*leafThin
    *pow(max(0.,-dot(normal,directionalLights[0].direction)*.6+.4),2.);
#endif`
        )
  })

function skeleton(seed, o) {
  const r = rng(seed),
    stems = [],
    leaves = []
  const grow = (p, d, len, rad, level) => {
    const n = [6, 4, 3][level] ?? 3,
      pts = [p.clone()],
      dir = d.clone(),
      q = p.clone()
    for (let i = 1; i <= n; i++) {
      dir
        .add(wander(r, o.crook))
        .addScaledVector(UP, (o.lift * (level ? 0.6 : 1)) / n)
        .normalize()
      q.addScaledVector(dir, len / n)
      if (q.y < 0.015) q.y = 0.015
      pts.push(q.clone())
    }
    const tip = rad * [0.24, 0.26, 0.35][level]
    stems.push({ pts, r0: rad, r1: tip, level })
    if (level < 2)
      for (let k = 0; k < o.fork[level]; k++) {
        const t = level ? 0.25 + (0.75 * (k + r())) / o.fork[1] : 0.22 + (0.78 * (k + r())) / o.fork[0],
          f = Math.min(n - 0.001, t * n),
          i = f | 0,
          at = pts[i].clone().lerp(pts[i + 1], f - i),
          run = pts[i + 1].clone().sub(pts[i]).normalize(),
          [a, b] = across(run),
          w = r() * TAU,
          open = o.open * (0.7 + 0.6 * r())
        grow(
          at,
          run
            .multiplyScalar(Math.cos(open))
            .addScaledVector(a, Math.sin(open) * Math.cos(w))
            .addScaledVector(b, Math.sin(open) * Math.sin(w))
            .normalize(),
          len * (o.shrink * (0.7 + 0.6 * r())) * (1 - 0.35 * t),
          rad * (1 - 0.5 * t) * 0.62,
          level + 1
        )
      }
    if (level)
      for (let k = 0, m = level === 2 ? o.leaf : o.leaf >> 1; k < m; k++) {
        const f = Math.min(n - 0.001, (0.18 + (0.82 * (k + r())) / m) * n),
          i = f | 0,
          run = pts[i + 1].clone().sub(pts[i]).normalize(),
          [a, b] = across(run),
          w = k * 2.4 + r(),
          out = a.multiplyScalar(Math.cos(w)).addScaledVector(b, Math.sin(w))
        leaves.push({
          p: pts[i].clone().lerp(pts[i + 1], f - i),
          d: run
            .multiplyScalar(0.55 + 0.5 * r())
            .add(out)
            .add(new V(0, 0.25, 0))
            .normalize(),
          s: o.size * (0.6 + 0.7 * r()),
          k: r()
        })
      }
  }
  for (let i = 0; i < o.stems; i++) {
    const t = ((i + r() * 0.8) / o.stems) * TAU,
      e = o.low + (o.high - o.low) * r(),
      d = new V(Math.cos(t) * Math.cos(e), Math.sin(e), Math.sin(t) * Math.cos(e))
    grow(
      new V(d.x * 0.05, -0.02, d.z * 0.05),
      d,
      o.tall * (0.65 + 0.45 * r()),
      o.thick * (0.6 + 0.5 * r()),
      0
    )
  }
  return { stems, leaves }
}

function bush(sk, o, far) {
  const w = weave(),
    bark = col(o.bark),
    twig = col(o.twig),
    green = o.greens.map(col),
    c = new T.Color(),
    mid = new V(0, o.tall * 0.3, 0)
  for (const s of sk.stems) {
    if (far && s.level === 2 && (s.pts[0].x * 97) % 1 > 0.35) continue
    const pts = far ? [s.pts[0], s.pts[s.pts.length >> 1], s.pts.at(-1)] : s.pts,
      fat = far ? 1.7 : 1,
      low = 0.42 + 0.5 * Math.min(1, s.pts.at(-1).length() / o.tall)
    if (far && s.level) w.stem([pts[0], pts[2]], s.r0 * fat * 1.3, s.r1 * fat, 2, twig, low * 0.8, low)
    else
      w.stem(
        pts,
        s.r0 * fat,
        s.r1 * fat,
        far ? 3 : [6, 4, 3][s.level],
        s.level ? twig : bark,
        low * 0.75,
        low
      )
  }
  const step = far ? o.thin : 1,
    big = far ? Math.sqrt(o.thin) * 1.05 : 1
  for (let i = 0; i < sk.leaves.length; i += step) {
    const l = sk.leaves[i],
      [a, b] = across(l.d),
      L = l.s * big,
      W = L * o.wide,
      n = l.p
        .clone()
        .sub(mid)
        .normalize()
        .multiplyScalar(0.75)
        .add(b.y < 0 ? b.negate() : b)
        .normalize()
    const tip = l.p.clone().addScaledVector(l.d, L),
      m = l.p.clone().addScaledVector(l.d, L * 0.45),
      x = m
        .clone()
        .addScaledVector(a, W)
        .addScaledVector(b, W * 0.35),
      y = m.addScaledVector(a, -W).addScaledVector(b, W * 0.35),
      deep = 0.4 + 0.6 * Math.min(1, l.p.length() / (o.tall * 0.95)) ** 1.4
    c.copy(green[(l.k * green.length) | 0]).multiplyScalar((0.75 + 0.5 * ((l.k * 7) % 1)) * deep)
    w.next()
    w.tri(l.p, x, tip, n.clone().addScaledVector(a, 0.35).normalize(), c, 0.8, 1, 1.1, LEAF, [
      0,
      0,
      1,
      L * 0.45,
      0,
      L
    ])
    w.tri(l.p, tip, y, n.clone().addScaledVector(a, -0.35).normalize(), c, 0.8, 1.1, 1, LEAF, [
      0,
      0,
      0,
      L,
      -1,
      L * 0.45
    ])
  }
  return w.geometry()
}

const CREOSOTE = {
  stems: 13,
  tall: 1.0,
  thick: 0.0088,
  low: 0.62,
  high: 1.42,
  crook: 0.19,
  lift: 0.2,
  fork: [8, 4],
  open: 0.66,
  shrink: 0.44,
  leaf: 9,
  size: 0.019,
  wide: 0.21,
  thin: 10,
  bark: 0x6b5d50,
  twig: 0x8a7862,
  greens: [0x767c40, 0x86864a, 0x667036, 0x9a8c50]
}

const BRUSH = {
  stems: 19,
  tall: 0.6,
  thick: 0.0072,
  low: 0.16,
  high: 1.25,
  crook: 0.3,
  lift: 0.24,
  fork: [7, 4],
  open: 0.8,
  shrink: 0.5,
  leaf: 4,
  size: 0.016,
  wide: 0.26,
  thin: 6,
  bark: 0x74644f,
  twig: 0xa38f70,
  greens: [0x9c9670, 0xac9a6c, 0x86805c]
}

function grass(seed, far) {
  const r = rng(seed),
    w = weave(),
    straw = [0xb59a62, 0x9c8450, 0xc4ab74, 0x84774a].map(col),
    foot = col(0x6f5a3a),
    pale = col(0xdccb9f),
    q0 = new T.Color(),
    q1 = new T.Color(),
    n = far ? 34 : 130
  for (let i = 0; i < n; i++) {
    const t = r() * TAU,
      q = 0.1 * Math.sqrt(r()),
      L = 0.45 + 0.6 * r() ** 1.3,
      lean = 0.12 + 0.75 * r() ** 1.5,
      c = straw[(r() * 4) | 0],
      o = new V(Math.cos(t), 0, Math.sin(t)),
      side = new V(-o.z, 0, o.x),
      W = (0.0045 + 0.004 * r()) * (far ? 2.6 : 1),
      nrm = o.clone().multiplyScalar(0.6).add(UP).normalize(),
      N = far ? 1 : 5
    const at = u => {
      const a = lean * (0.25 + u * 1.15)
      return new V(Math.cos(t * 3) * q, -0.01, Math.sin(t * 5) * q)
        .addScaledVector(o, L * u * Math.sin(a))
        .addScaledVector(UP, L * u * Math.cos(a * 0.9))
    }
    w.next()
    const shade = (t, q) =>
        q
          .copy(c)
          .lerp(foot, 0.7 * Math.max(0, 1 - t / 0.3))
          .lerp(pale, 0.45 * Math.max(0, (t - 0.5) / 0.5)),
      nl = nrm.clone().addScaledVector(side, -0.55).normalize(),
      nr = nrm.clone().addScaledVector(side, 0.55).normalize()
    for (let k = 0; k < N; k++) {
      shade(k / N, q0)
      shade((k + 1) / N, q1)
      const y0 = (L * k) / N,
        y1 = (L * (k + 1)) / N,
        a = at(k / N),
        b = at((k + 1) / N),
        wa = W * (1 - (k / N) * 0.8),
        wb = W * (1 - ((k + 1) / N) * 0.8),
        ka = 0.35 + (0.75 * k) / N,
        kb = 0.35 + (0.75 * (k + 1)) / N,
        a0 = a.clone().addScaledVector(side, -wa),
        a1 = a.clone().addScaledVector(side, wa)
      if (k === N - 1) {
        w.put(a0, nl, q0, ka, BLADE, -1, y0)
        w.put(a1, nr, q0, ka, BLADE, 1, y0)
        w.put(b, nrm, q1, kb, BLADE, 0, y1)
        continue
      }
      const b0 = b.clone().addScaledVector(side, -wb),
        b1 = b.clone().addScaledVector(side, wb)
      for (const [p, n, q, k2, x, y] of [
        [a0, nl, q0, ka, -1, y0],
        [a1, nr, q0, ka, 1, y0],
        [b1, nr, q1, kb, 1, y1],
        [a0, nl, q0, ka, -1, y0],
        [b1, nr, q1, kb, 1, y1],
        [b0, nl, q1, kb, -1, y1]
      ])
        w.put(p, n, q, k2, BLADE, x, y)
    }
    if (!far && r() > 0.62) {
      const top = at(1),
        d = top.clone().sub(at(0.85)).normalize()
      for (let k = 0; k < 7; k++) {
        const p = top.clone().addScaledVector(d, -k * 0.013),
          e = wander(r, 0.5).add(d).normalize()
        w.tri(
          p,
          p.clone().addScaledVector(e, 0.013).addScaledVector(side, 0.0035),
          p.clone().addScaledVector(e, 0.022),
          nrm,
          c,
          1,
          1.15,
          1.2,
          HUSK
        )
      }
    }
  }
  return w.geometry()
}

function mat(seed, far) {
  const r = rng(seed),
    w = weave(),
    red = [0x7a3d2c, 0x8d5038].map(col),
    green = [0x5f6b3e, 0x6e7748, 0x7b6a45].map(col)
  for (let i = 0, n = far ? 9 : 17; i < n; i++) {
    let a = (i / n) * TAU + r() * 0.4,
      p = new V(0, 0.02, 0)
    const pts = [p],
      L = 0.28 + 0.3 * r()
    for (let k = 1; k <= 5; k++) {
      a += (r() - 0.5) * 0.55
      p = p.clone().add(new V(Math.cos(a), (r() - 0.45) * 0.1, Math.sin(a)).multiplyScalar(L / 5))
      p.y = Math.max(0.008, p.y)
      pts.push(p)
    }
    w.stem(pts, far ? 0.006 : 0.0036, 0.0014, far ? 2 : 4, red[(r() * 2) | 0], 0.6, 1)
    for (let k = 0, m = far ? 8 : 26; k < m; k++) {
      const f = (0.12 + (0.88 * (k + r())) / m) * 4.99,
        j = f | 0,
        at = pts[j].clone().lerp(pts[j + 1], f - j),
        s = k & 1 ? 1 : -1,
        d = pts[j + 1].clone().sub(pts[j]).normalize(),
        e = new V(-d.z * s, 0.25 + 0.4 * r(), d.x * s).addScaledVector(d, 0.5).normalize(),
        z = new V().crossVectors(e, UP).normalize(),
        l = (far ? 0.05 : 0.026) * (0.7 + 0.6 * r()),
        W = l * 0.3,
        b = at.clone().addScaledVector(e, l * 0.5),
        tip = at.clone().addScaledVector(e, l),
        n = UP.clone().addScaledVector(e, -0.3).normalize(),
        c = green[(r() * 3) | 0].clone().multiplyScalar(0.75 + 0.5 * r())
      w.next()
      w.tri(
        at,
        b.clone().addScaledVector(z, W),
        tip,
        n.clone().addScaledVector(z, 0.4).normalize(),
        c,
        0.8,
        1,
        1.05,
        LEAF,
        [0, 0, 1, l * 0.5, 0, l]
      )
      w.tri(
        at,
        tip,
        b.addScaledVector(z, -W),
        n.clone().addScaledVector(z, -0.4).normalize(),
        c,
        0.8,
        1.05,
        1,
        LEAF,
        [0, 0, 0, l, -1, l * 0.5]
      )
    }
  }
  return w.geometry()
}

export function tumbleweed(seed) {
  const r = rng(seed * 57 + 3),
    w = weave(),
    wood = [0x8a6f4b, 0xa3865c, 0x6f573a].map(col),
    R = 0.5
  const wire = (p, d, L, rad, lvl) => {
    const pts = [p.clone()],
      q = p.clone(),
      e = d.clone(),
      n = lvl ? 4 : 7
    for (let i = 1; i <= n; i++) {
      q.addScaledVector(e, L / n)
      const o = q.length() / R
      if (o > 0.8) e.addScaledVector(q.clone().normalize(), -(o - 0.8) * 2.6)
      e.add(wander(r, 0.22)).normalize()
      pts.push(q.clone())
    }
    w.stem(
      pts,
      rad,
      rad * 0.45,
      lvl > 1 ? 3 : 4,
      wood[(r() * 3) | 0],
      0.45 + (0.35 * pts[0].length()) / R,
      0.55 + (0.55 * q.length()) / R
    )
    if (lvl < 3)
      for (let k = 0, m = [7, 4, 3][lvl]; k < m; k++) {
        const f = (0.22 + (0.78 * (k + r())) / m) * (n - 0.01),
          i = f | 0,
          run = pts[i + 1].clone().sub(pts[i]).normalize(),
          [a, b] = across(run),
          t = r() * TAU
        wire(
          pts[i].clone().lerp(pts[i + 1], f - i),
          run
            .multiplyScalar(0.75)
            .addScaledVector(a, Math.cos(t) * 0.7)
            .addScaledVector(b, Math.sin(t) * 0.7)
            .normalize(),
          L * (0.36 + 0.24 * r()),
          rad * 0.62,
          lvl + 1
        )
      }
    else
      for (let k = 0; k < 3; k++) {
        const at = pts[1 + k],
          e2 = wander(r, 1).normalize(),
          z = across(e2)[0]
        w.next()
        w.tri(
          at,
          at.clone().addScaledVector(z, 0.0022),
          at.clone().addScaledVector(e2, 0.013),
          at.clone().normalize(),
          wood[1],
          1,
          1,
          1.2,
          HUSK
        )
      }
  }
  for (let i = 0; i < 15; i++) {
    const y = 1 - (2 * (i + 0.5)) / 15,
      a = i * 2.4 + r(),
      q = Math.sqrt(1 - y * y)
    wire(
      new V(0, -0.1, 0),
      new V(q * Math.cos(a), y * 0.9 + 0.12, q * Math.sin(a)).normalize(),
      0.7,
      0.0062,
      0
    )
  }
  return w.geometry()
}

export const kinds = {
  mat: [9, 31].map(s => () => [mat(s), mat(s, true)]),
  creosote: [11, 29].map(s => {
    const k = skeleton(s, CREOSOTE)
    return () => [bush(k, CREOSOTE), bush(k, CREOSOTE, true)]
  }),
  brush: [7, 19].map(s => {
    const k = skeleton(s, BRUSH)
    return () => [bush(k, BRUSH), bush(k, BRUSH, true)]
  }),
  grass: [5].map(s => () => [grass(s), grass(s, true)])
}

const h3 = (x, y, z) => {
  const q = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453
  return q - Math.floor(q)
}

function n3(x, y, z) {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z),
    f = x - i,
    g = y - j,
    h = z - k,
    s = t => t * t * (3 - 2 * t),
    a = s(f),
    b = s(g),
    c = s(h),
    l = (p, q, t) => p + (q - p) * t
  return l(
    l(l(h3(i, j, k), h3(i + 1, j, k), a), l(h3(i, j + 1, k), h3(i + 1, j + 1, k), a), b),
    l(l(h3(i, j, k + 1), h3(i + 1, j, k + 1), a), l(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), a), b),
    c
  )
}

const f3 = (x, y, z, n) => {
  let s = 0,
    a = 0.5,
    w = 0
  for (let i = 0; i < n; i++) {
    s += a * n3(x, y, z)
    w += a
    a *= 0.5
    x = x * 2.03 + 1.7
    y = y * 2.03 + 9.2
    z = z * 2.03 + 4.4
  }
  return s / w
}

export function boulder(seed, detail, layered = 0.5) {
  const r = rng(seed * 131 + 7),
    planes = []
  for (let i = 0; i < 15; i++) {
    const y = 1 - (2 * (i + 0.5)) / 15,
      a = i * 2.4 + r() * 1.1,
      q = Math.sqrt(1 - y * y)
    planes.push([q * Math.cos(a), y + 0.25 * (r() - 0.5), q * Math.sin(a), 0.62 + 0.36 * r()])
  }
  let g = new T.IcosahedronGeometry(1, detail)
  g.deleteAttribute('normal')
  g.deleteAttribute('uv')
  g = mergeVertices(g, 1e-5)
  const p = g.attributes.position,
    o = seed * 3.7
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    let s = 0
    for (const [a, b, c, h] of planes) {
      const d = (a * x + b * y + c * z) / h
      if (d > 0) s += d ** 22
    }
    let R = s ** (-1 / 22)
    const X = x * R,
      Y = y * R,
      Z = z * R
    const big = f3(X * 1.6 + o, Y * 1.6, Z * 1.6, 3) - 0.5,
      mid = f3(X * 4.5 + o, Y * 6.5, Z * 4.5, 4) - 0.5,
      cut = Math.abs(f3(X * 2.3 + o + 20, Y * 2.3, Z * 2.3, 3) - 0.5),
      bed = Y * 7 + 1.4 * big + 0.5 * mid,
      step = bed - Math.floor(bed)
    R +=
      0.17 * big
      + 0.085 * mid
      - 0.055 * Math.max(0, 1 - cut / 0.035) * (0.4 + n3(X * 3, Y * 3, Z * 3 + o))
      - 0.03 * layered * (step > 0.86 ? (step - 0.86) / 0.14 : step < 0.1 ? 1 - step / 0.1 : 0)
    if (detail > 12) R += 0.022 * (f3(X * 17 + o, Y * 17, Z * 17, 2) - 0.5)
    p.setXYZ(i, x * R, Math.max(-0.34, y * R * 0.74) + 0.3, z * R)
  }
  g.computeVertexNormals()
  return g
}

export function stone(tex, fill = { value: 1 }) {
  const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1 })
  return patch(m, 'stone', s => {
    s.uniforms.fill = fill
    s.uniforms.sMap = { value: tex.maps.map }
    s.uniforms.sNor = { value: tex.maps.normalMap }
    s.vertexShader =
      'varying vec3 sP,sN;varying float sH;varying mat3 sM;\n'
      + s.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
  mat3 sI=mat3(1.);
  vec3 sS=vec3(1.),sO=vec3(0.);
#ifdef USE_INSTANCING
  sI=mat3(instanceMatrix);
  sS=vec3(length(sI[0]),length(sI[1]),length(sI[2]));
  sO=instanceMatrix[3].xyz;
  sI=mat3(sI[0]/sS.x,sI[1]/sS.y,sI[2]/sS.z);
#endif
  sP=position*sS;
  sH=sP.y;
  sP+=sO.zxy*.731;
  sN=normalize(normal/sS);
  sM=mat3(viewMatrix)*sI;`
      )
    s.fragmentShader =
      'uniform float fill;uniform sampler2D sMap,sNor;varying vec3 sP,sN;varying float sH;varying mat3 sM;\n'
      + s.fragmentShader
        .replace(
          '#include <lights_fragment_maps>',
          '#include <lights_fragment_maps>\n iblIrradiance*=fill*vec3(1.6,1.3,.95);'
        )
        .replace(
          '#include <map_fragment>',
          `  vec3 sW=pow(abs(sN),vec3(5.));
  sW/=sW.x+sW.y+sW.z;
  const float R1=.72,R2=3.1;
#define TRI(t,k) (texture2D(t,sP.zy*(k))*sW.x+texture2D(t,sP.xz*(k))*sW.y+texture2D(t,sP.xy*(k))*sW.z)
  vec4 c1=TRI(sMap,R1),c2=TRI(sMap,R2);
  diffuseColor.rgb*=c1.rgb*mix(1.,clamp(dot(c2.rgb,vec3(.33))/.20,.45,1.7),.55);
  vec3 up=normalize(sM*sN)*mat3(viewMatrix);
  float dusty=smoothstep(.55,.98,up.y+.25*(c1.a-.5)),skirt=smoothstep(.115,.0,sH+.10*(c1.a-.5)-.035);
  vec3 sandy=vec3(.215,.150,.100)*(.75+.5*c2.a);
  diffuseColor.rgb=mix(diffuseColor.rgb,sandy,max(dusty*.38,skirt*.92));
  diffuseColor.rgb*=1.-.45*smoothstep(.16,.02,sH)*(1.-skirt);`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          'float roughnessFactor=mix(TRI(sNor,R1).a,.95,max(dusty*.5,skirt));'
        )
        .replace(
          '#include <normal_fragment_maps>',
          `  {
    vec3 b=vec3(0.);
#define ADD(k,f) {vec2 a=texture2D(sNor,sP.zy*(k)).xy*2.-1.,t=texture2D(sNor,sP.xz*(k)).xy*2.-1.,q=texture2D(sNor,sP.xy*(k)).xy*2.-1.;b+=(f)*(vec3(0.,a.y,a.x)*sW.x+vec3(t.x,0.,t.y)*sW.y+vec3(q.xy,0.)*sW.z);}
    ADD(R1,1.05) ADD(R2,.55) normal=normalize(normal+sM*b*(1.-.6*skirt));
  }`
        )
  })
}

export function scatter(A, name, [near, far], mat, items, { reach = 15, cap = 16, shade = true } = {}) {
  const n = items.length,
    make = (g, c) => {
      const m = new T.InstancedMesh(g, mat, c)
      m.setColorAt(0, items[0].c)
      m.frustumCulled = false
      m.receiveShadow = true
      m.name = name
      A.scene.add(m)
      A.mirrorSkip(m)
      return m
    }
  const all = make(far, n),
    few = make(near, cap)
  let key = null
  few.count = 0
  few.castShadow = false
  all.castShadow = shade
  let light = n
  all.onBeforeRender = () => {
    all.count = light
  }
  all.onBeforeShadow = () => {
    all.count = n
  }
  all.onAfterShadow = () => {
    all.count = light
  }
  const last = new V(1e9, 0, 0),
    order = items.map((_, i) => i),
    dist = new Float32Array(n)
  ;(A.nearby ??= []).push(p => {
    if (p.distanceToSquared(last) < 0.36) return
    last.copy(p)
    for (let i = 0; i < n; i++) {
      const q = items[i]
      dist[i] = Math.hypot(q.x - p.x, q.z - p.z) / Math.max(0.35, q.s)
    }
    const close = order
        .filter(i => dist[i] < reach)
        .sort((a, b) => dist[a] - dist[b])
        .slice(0, cap),
      k = close
        .slice()
        .sort((a, b) => a - b)
        .join()
    if (k === key) return
    key = k
    const is = new Set(close)
    let j = 0
    for (let i = 0; i < n; i++)
      if (!is.has(i)) {
        all.setMatrixAt(j, items[i].m)
        all.setColorAt(j++, items[i].c)
      }
    light = all.count = j
    for (const i of close) {
      all.setMatrixAt(j, items[i].m)
      all.setColorAt(j++, items[i].c)
    }
    close.forEach((i, e) => {
      few.setMatrixAt(e, items[i].m)
      few.setColorAt(e, items[i].c)
    })
    few.count = close.length
    for (const m of [all, few]) {
      m.instanceMatrix.needsUpdate = true
      m.instanceColor.needsUpdate = true
    }
  })
}
