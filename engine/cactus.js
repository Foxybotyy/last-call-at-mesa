import * as T from 'three'
import { rng, V } from './model.js'
import { patch } from './surfaces.js'

const { PI, sin, cos, sqrt, min, max, abs, floor, hypot } = Math,
  TAU = PI * 2,
  UP = new V(0, 1, 0),
  mix = (a, b, t) => a + (b - a) * t,
  sat = t => min(1, max(0, t)),
  ss = (a, b, x) => {
    x = sat((x - a) / (b - a))
    return x * x * (3 - 2 * x)
  }

const col = h => new T.Color(h),
  GOLD = 2.39996
export const CACTI = ['saguaro', 'barrel', 'pear', 'cholla']

function builder() {
  const pos = [],
    nor = [],
    color = [],
    sk = [],
    idx = [],
    sp = [],
    sn = [],
    sc = [],
    ss_ = []
  const a = new V(),
    b = new V(),
    n = new V()
  return {
    grid(nu, nv, f) {
      const o = pos.length / 3
      for (let j = 0; j <= nv; j++)
        for (let i = 0; i <= nu; i++) {
          const [p, q, c, s] = f(i, j)
          pos.push(p.x, p.y, p.z)
          nor.push(q.x, q.y, q.z)
          color.push(c.r, c.g, c.b)
          sk.push(...s)
        }
      for (let j = 0; j < nv; j++)
        for (let i = 0; i < nu; i++) {
          const k = o + j * (nu + 1) + i,
            l = k + nu + 1
          idx.push(k, k + 1, l, l, k + 1, l + 1)
        }
    },
    spine(p, d, L, w, c0, c1, e, steps = 1) {
      a.copy(p)
      n.copy(d).normalize()
      let W = w
      for (let i = 1; i <= steps; i++) {
        const t = i / steps
        b.copy(a).addScaledVector(n, L / steps)
        if (e) {
          n.addScaledVector(e, 1 / steps).normalize()
        }
        const w1 = i === steps ? 0 : w * (1 - t * 0.75),
          k0 = c0.clone().lerp(c1, (i - 1) / steps),
          k1 = c0.clone().lerp(c1, t),
          dir = b.clone().sub(a).normalize()
        const put = (q, s, h, k) => {
          sp.push(q.x, q.y, q.z)
          sn.push(dir.x, dir.y, dir.z)
          sc.push(k.r, k.g, k.b)
          ss_.push(s * h, h)
        }
        put(a, -1, W, k0)
        put(a, 1, W, k0)
        put(b, 1, w1, k1)
        if (w1 > 0) {
          put(a, -1, W, k0)
          put(b, 1, w1, k1)
          put(b, -1, w1, k1)
        }
        a.copy(b)
        W = w1
      }
    },
    done() {
      const g = new T.BufferGeometry(),
        F = (x, k) => new T.Float32BufferAttribute(x, k)
      g.setAttribute('position', F(pos, 3))
      g.setAttribute('normal', F(nor, 3))
      g.setAttribute('color', F(color, 3))
      g.setAttribute('aSkin', F(sk, 4))
      g.setAttribute('uv', F(new Float32Array((pos.length / 3) * 2), 2))
      g.setIndex(idx)
      const h = new T.BufferGeometry()
      h.setAttribute('position', F(sp, 3))
      h.setAttribute('normal', F(sn, 3))
      h.setAttribute('color', F(sc, 3))
      h.setAttribute('aSide', F(ss_, 2))
      return { skin: g, spines: h }
    }
  }
}

function column(
  w,
  pts,
  radius,
  { ribs, deep, green, kind = 0, cork = () => 0, gap, each, fine = 5, rows, dome = true }
) {
  const path = new T.CatmullRomCurve3(pts, false, 'centripetal'),
    len = path.getLength(),
    R = radius(1),
    N = max(10, Math.round(len / (rows || 0.07))),
    caps = dome ? 7 : 0,
    F = path.computeFrenetFrames(N, false),
    P = [...Array(N + 1)].map((_, k) => path.getPointAt(k / N)),
    nu = ribs * fine
  const ring = (q, cap) => {
    const k = min(N, q),
      t = k / N,
      f = cap ? (cap * PI) / 2 : 0,
      r0 = radius(t) * max(cap ? cos(f) : 1, 1e-3),
      at = P[k].clone().addScaledVector(F.tangents[k], cap ? R * 0.92 * sin(f) : 0)
    return { k, t, r0, at, f, y: t * len + (cap ? R * f * 0.95 : 0) }
  }
  const shape = a => {
      const c = cos(a * ribs)
      return 1 - deep * (0.5 - 0.5 * c) ** 0.75
    },
    slope = a => (shape(a + 0.004) - shape(a - 0.004)) / 0.008
  const point = (q, a) => {
    const s = shape(a),
      n = F.normals[q.k],
      b = F.binormals[q.k],
      d = n.clone().multiplyScalar(cos(a)).addScaledVector(b, sin(a)),
      e = n.clone().multiplyScalar(-sin(a)).addScaledVector(b, cos(a))
    return [
      q.at.clone().addScaledVector(d, q.r0 * s),
      d
        .clone()
        .multiplyScalar(cos(q.f) * s)
        .addScaledVector(e, -slope(a) * cos(q.f))
        .addScaledVector(F.tangents[q.k], sin(q.f))
        .normalize()
    ]
  }
  const rings = [...Array(N + 1)].map((_, k) => ring(k, 0))
  for (let c = 1; c <= caps; c++) rings.push(ring(N, c / caps))
  w.grid(nu, rings.length - 1, (i, j) => {
    const q = rings[j],
      a = (i / nu) * TAU,
      [p, n] = point(q, a)
    return [p, n, green(q.t, a), [i / fine, q.y, kind, cork(p, q.t)]]
  })
  if (each)
    for (let m = 0; m < ribs; m++) {
      const a = (m / ribs) * TAU,
        top = len + (dome ? ((R * PI) / 2) * 0.95 : 0),
        n = floor(top / gap)
      for (let i = 0; i < n; i++) {
        const y = (i + 0.5) * gap
        let q
        if (y < len) {
          const k = min(N - 1, floor((y / len) * N)),
            g = (y / len) * N - k
          q = ring(k, 0)
          const u = ring(k + 1, 0)
          q.at.lerp(u.at, g)
          q.r0 = mix(q.r0, u.r0, g)
        } else q = ring(N, (y - len) / (((R * PI) / 2) * 0.95))
        const [p, o] = point(q, a)
        each(p, o, F.tangents[q.k], y, y / top, m, i)
      }
    }
  return { path, len }
}

const around = (d, ref) => {
  const x = new V().crossVectors(d, abs(d.dot(ref)) < 0.95 ? ref : new V(1, 0, 0)).normalize()
  return [x, new V().crossVectors(d, x)]
}

const GROW = {
  saguaro(w, r, small) {
    const H = 4.3 + 1.7 * r(),
      ribs = small ? 14 : 20 + ((r() * 4) | 0),
      grn = [col(0x66774a), col(0x7a8a58)],
      pale = col(0x9a8f78),
      dark = col(0x4a3d33)
    const each = o => (p, n, t, y, k, m, i) => {
      if ((o && p.y < 0.7 && r() < 0.75) || (p.y < 1.8 && r() < 0.3)) return
      const [x, z] = around(n, t),
        top = k > 0.93,
        c = pale.clone().lerp(dark, r() * 0.7),
        c1 = c.clone().lerp(col(0x2e2621), 0.5)
      for (let s = 0; s < (small ? 3 : top ? 9 : 7); s++) {
        const a = s * GOLD + m,
          e = n
            .clone()
            .multiplyScalar(0.35 + 0.4 * r())
            .addScaledVector(x, cos(a))
            .addScaledVector(z, sin(a))
        w.spine(p, e, 0.012 + 0.018 * r(), 0.00055, c, c1)
      }
      w.spine(
        p,
        n
          .clone()
          .addScaledVector(t, (r() - 0.6) * 0.8)
          .addScaledVector(x, (r() - 0.5) * 0.6),
        0.03 + 0.035 * r(),
        0.0008,
        c,
        c1
      )
    }
    const green = (t, a) =>
        grn[0]
          .clone()
          .lerp(grn[1], 0.5 + 0.5 * sin(a * 1.3 + t * 5))
          .multiplyScalar(0.9 + 0.2 * r()),
      sway = (r() - 0.5) * 0.25
    const trunk = [
        new V(0, -0.15, 0),
        new V(sway * 0.1, H * 0.3, 0),
        new V(sway * 0.4, H * 0.65, 0.04),
        new V(sway, H, 0.0)
      ],
      rad = t => 0.165 + 0.055 * sin(min(1, t * 1.25) * PI * 0.8) - 0.02 * t
    column(w, trunk, rad, {
      ribs,
      deep: 0.16,
      green,
      gap: 0.034,
      each: each(true),
      cork: p => 1 - ss(0.25, 1.25, p.y + 0.35 * sin(p.x * 23 + p.z * 31))
    })
    const arms = 1 + ((r() * 3) | 0) + (H > 5 ? 1 : 0),
      turn = r() * TAU
    for (let i = 0; i < arms; i++) {
      const a = turn + i * GOLD * 1.03,
        y = H * (0.36 + 0.2 * r()),
        t = y / H,
        d = new V(cos(a), 0, sin(a)),
        c = new T.CatmullRomCurve3(trunk).getPointAt(t),
        out = 0.42 + 0.16 * r(),
        L = 0.7 + 1.5 * r() * (1 - t * 0.5),
        q = 0.115 + 0.02 * r()
      column(
        w,
        [
          c.clone().addScaledVector(d, 0.05),
          c
            .clone()
            .addScaledVector(d, 0.24)
            .setY(c.y + 0.01),
          c
            .clone()
            .addScaledVector(d, out * 0.86)
            .setY(c.y + 0.12),
          c
            .clone()
            .addScaledVector(d, out)
            .setY(c.y + 0.42),
          c
            .clone()
            .addScaledVector(d, out + 0.03 * r())
            .setY(c.y + 0.42 + L)
        ],
        k => q * (0.7 + 0.34 * ss(0, 0.4, k) - 0.04 * k),
        {
          ribs: small ? 10 : 14 + ((r() * 3) | 0),
          deep: 0.17,
          green,
          gap: 0.034,
          each: each(false),
          rows: 0.055
        }
      )
    }
    return 0.55
  },
  barrel(w, r, small) {
    const H = 0.42 + 0.5 * r(),
      R = 0.19 + 0.06 * r(),
      ribs = small ? 13 : 18 + ((r() * 4) | 0),
      grn = [col(0x5d6e40), col(0x73824e)],
      red = [col(0x7d4436), col(0x8f5a45), col(0x663a30)],
      tan = col(0xbfa588),
      lean = 0.1 * (r() - 0.2)
    const each = (p, n, t, y, k, m, i) => {
      const [x, z] = around(n, t),
        c = red[(r() * 3) | 0],
        c1 = c.clone().lerp(tan, 0.35 + 0.4 * r()),
        young = k > 0.86
      for (let s = 0; s < (small ? 5 : 11); s++) {
        const a = s * GOLD + m * 1.7,
          e = n
            .clone()
            .multiplyScalar(0.3 + 0.25 * r())
            .addScaledVector(x, cos(a))
            .addScaledVector(z, sin(a) * 0.9)
        w.spine(p, e, 0.026 + 0.02 * r(), 0.0005, c1, c, n.clone().multiplyScalar(-0.5), 2)
      }
      for (let s = 0; s < (small ? 2 : 4); s++) {
        const a = (s * PI) / 2 + 0.4,
          e = n
            .clone()
            .multiplyScalar(young ? 0.8 : 1)
            .addScaledVector(x, cos(a) * 0.45)
            .addScaledVector(t, sin(a) * 0.6)
        w.spine(
          p,
          e,
          0.046 + 0.03 * r(),
          0.0011,
          young ? c : c1,
          c,
          t
            .clone()
            .multiplyScalar(s === 3 ? -1.1 : 0.35)
            .addScaledVector(x, (r() - 0.5) * 0.5),
          small ? 2 : 4
        )
      }
    }
    column(
      w,
      [new V(0, -0.08, 0), new V(lean * 0.3, H * 0.4, 0), new V(lean, H, 0)],
      t => R * (0.8 + 0.24 * sin(min(1, t * 1.1 + 0.1) * PI * 0.85)),
      {
        ribs,
        deep: 0.24,
        green: (t, a) => grn[0].clone().lerp(grn[1], 0.5 + 0.5 * sin(a * 2 + t * 3)),
        gap: 0.03,
        each,
        rows: 0.045,
        cork: p => 0.9 * (1 - ss(0.02, 0.22, p.y + 0.05 * sin(p.x * 60 + p.z * 47)))
      }
    )
    for (let i = 0; i < 9; i++) {
      const a = i * GOLD,
        q = 0.055 + 0.03 * r()
      egg(
        w,
        new V(lean + cos(a) * q, H + R * 0.86, sin(a) * q),
        new V(cos(a) * 0.5, 1, sin(a) * 0.5).normalize(),
        0.013,
        0.03,
        col(0xb39a45),
        2
      )
    }
    return 0.42
  },
  pear(w, r, small) {
    const bluish = [col(0x687a5c), col(0x748463), col(0x5d6f4e)],
      plum = col(0x6d4a63),
      bone = col(0xcfc3a4),
      rust = col(0x6e4a2c)
    const pad = (c, up, face, L, lvl, old) => {
      const W = L * (0.4 + 0.07 * r()),
        D = L * 0.075 + 0.006 * lvl,
        side = new V().crossVectors(up, face).normalize(),
        green = bluish[(r() * 3) | 0].clone().multiplyScalar(old ? 0.86 : 1.05),
        q0 = (r() - 0.5) * 0.1,
        nu = small ? 16 : 28,
        nv = small ? 10 : 18,
        half = v => W * sqrt(max(0, 1 - (2 * v - 1) ** 2)) * (0.72 + 0.42 * v)
      const pt = (u, v) => {
        const a = -u * TAU,
          h = half(v)
        return c
          .clone()
          .addScaledVector(up, v * L)
          .addScaledVector(side, cos(a) * h)
          .addScaledVector(
            face,
            sin(a) * D * sqrt(max(0, 1 - (2 * v - 1) ** 4)) * (0.55 + 0.45 * abs(sin(a)))
              + q0 * L * (v - 0.5) ** 2 * 2
          )
      }
      w.grid(nu, nv, (i, j) => {
        const v = (1 - cos((j / nv) * PI)) / 2,
          u = i / nu,
          e = 1e-3,
          p = pt(u, v),
          n = pt(u + e, v)
            .sub(pt(u - e, v))
            .cross(pt(u, min(1, v + e)).sub(pt(u, max(0, v - e))))
        let k = n.lengthSq() > 1e-16 ? n.normalize() : up.clone().multiplyScalar(v > 0.5 ? 1 : -1)
        if (
          k.dot(
            p
              .clone()
              .sub(c)
              .addScaledVector(up, -0.5 * L)
          ) < 0
        )
          k.negate()
        const x = cos(u * TAU) * half(v),
          rim = ss(0.55, 1, abs(x) / max(0.01, half(v))) * 0.35 + 0.4 * ss(0.8, 1, v)
        return [
          p,
          k,
          green.clone().lerp(plum, rim * (old ? 0.4 : 0.9)),
          [x, v * L, 1, old ? 1 - ss(0, 0.5, v + 0.2 * sin(u * 17)) : 0]
        ]
      })
      const G = 0.03
      for (const s of [-1, 1])
        for (let i = -9; i <= 9; i++)
          for (let j = -1; j <= 16; j++) {
            const x = (i + (j & 1) * 0.5) * G,
              v = ((j + 0.5) * G * 0.8) / L
            if (v < 0.05 || v > 0.985 || abs(x) > half(v) * 0.96) continue
            const a = Math.acos(x / half(v)),
              p = pt((-s * a) / TAU, v),
              n = face
                .clone()
                .multiplyScalar(s * 0.9)
                .addScaledVector(side, (x / half(v)) * 0.8)
                .addScaledVector(up, (v - 0.45) * 0.7)
                .normalize()
            if (lvl && v < 0.3 && r() < 0.6) continue
            const k = small ? 1 : 1 + ((r() * 3) | 0)
            for (let e = 0; e < k; e++)
              w.spine(
                p,
                n.clone().add(new V(r() - 0.5, r() - 0.72, r() - 0.5).multiplyScalar(1.1)),
                0.018 + 0.03 * r(),
                0.00065,
                rust.clone().lerp(bone, 0.55 + 0.4 * r()),
                bone
              )
            if (!small)
              for (let e = 0; e < 4; e++)
                w.spine(
                  p,
                  n.clone().add(new V(r() - 0.5, r() - 0.4, r() - 0.5).multiplyScalar(1.6)),
                  0.004 + 0.003 * r(),
                  0.0005,
                  col(0x9a6a2e),
                  col(0xb98a45)
                )
          }
      const edge = (a, z = 0) => {
        const v = 0.5 + 0.5 * sin(a),
          x = cos(a) * half(v)
        return [
          c
            .clone()
            .addScaledVector(up, v * L)
            .addScaledVector(side, x),
          side
            .clone()
            .multiplyScalar(cos(a) * 0.8)
            .addScaledVector(up, sin(a) + 0.15)
            .normalize()
        ]
      }
      if (lvl < 3) {
        const n = lvl ? 1 + ((r() * 2.2) | 0) : 2 + ((r() * 2) | 0)
        for (let i = 0; i < n; i++) {
          const a = PI / 2 + (n > 1 ? (i / (n - 1) - 0.5) * 1.9 : 0) + (r() - 0.5) * 0.5,
            [p, d] = edge(a)
          if (r() < 0.12 * lvl) continue
          const f = face
              .clone()
              .applyAxisAngle(d, (r() - 0.5) * 2.1)
              .addScaledVector(d, -face.dot(d))
              .normalize(),
            e = d
              .clone()
              .add(new V((r() - 0.5) * 0.5, 0.35, (r() - 0.5) * 0.5))
              .normalize(),
            l = L * (0.8 + 0.22 * r())
          if (p.y + e.y * l < 0.1) continue
          f.addScaledVector(e, -f.dot(e)).normalize()
          pad(p.addScaledVector(d, -0.012), e, f, l, lvl + 1, r() < 0.15)
        }
      }
      if (lvl >= 2)
        for (let i = 0; i < 5; i++)
          if (r() < 0.45) {
            const [p, d] = edge(PI / 2 + (i - 2) * 0.36 + (r() - 0.5) * 0.12)
            egg(
              w,
              p.addScaledVector(d, -0.004),
              d,
              0.012 + 0.003 * r(),
              0.036 + 0.01 * r(),
              col(r() < 0.75 ? 0x7a2338 : 0x8f4a3a),
              2
            )
          }
    }
    const n = 3 + ((r() * 3) | 0),
      t0 = r() * TAU
    for (let i = 0; i < n; i++) {
      const a = t0 + (i / n) * TAU + 0.5 * r(),
        q = 0.06 + 0.17 * r(),
        d = new V(cos(a) * 0.55, 1, sin(a) * 0.55).normalize(),
        f = new V(cos(a + 1.2 * (r() - 0.5)), 0, sin(a + 1.2 * (r() - 0.5)))
      f.addScaledVector(d, -f.dot(d)).normalize()
      pad(new V(cos(a) * q, -0.035, sin(a) * q), d, f, 0.23 + 0.06 * r(), 0, true)
    }
    return 0.75
  },
  cholla(w, r, small) {
    const H = 0.8 + 0.45 * r(),
      gold = [col(0xe2d29c), col(0xefe3ba), col(0xcfb87e)],
      grey = col(0x4a3d33),
      grn = col(0x7f8263)
    const fur = dead => (p, n, t, y, k, m, i) => {
      const [x, z] = around(n, t),
        c = dead ? col(0x4a3b2e).lerp(gold[2], 0.25 * r()) : gold[(r() * 3) | 0]
      for (let s = 0; s < (small ? 5 : dead ? 8 : 12); s++) {
        const a = s * GOLD + m * 2.1 + i,
          e = n
            .clone()
            .multiplyScalar(0.55 + 0.7 * r())
            .addScaledVector(x, cos(a))
            .addScaledVector(z, sin(a))
        w.spine(p, e, 0.017 + 0.015 * r(), 0.0006, c.clone().multiplyScalar(0.8), c)
      }
    }
    const joint = (p, d, L, R, dead) => {
      const e = d
          .clone()
          .add(new V(r() - 0.5, r() - 0.3, r() - 0.5).multiplyScalar(0.25))
          .normalize(),
        mid = p.clone().addScaledVector(d, L * 0.5),
        end = mid.clone().addScaledVector(e, L * 0.5)
      column(w, [p, mid, end], t => R * (0.72 + 0.36 * sin(sat(t * 1.05 + 0.05) * PI * 0.9)), {
        ribs: small ? 6 : 8,
        deep: 0.22,
        green: () => (dead ? grey : grn),
        kind: 2,
        gap: 0.0165,
        each: fur(dead),
        rows: 0.022,
        fine: 3,
        cork: () => (dead ? 1 : 0)
      })
      return [end, e]
    }
    let p = new V(0, -0.05, 0),
      d = new V((r() - 0.5) * 0.2, 1, (r() - 0.5) * 0.2).normalize()
    const forks = []
    for (let y = 0; y < H * 0.72;) {
      const L = 0.16 + 0.05 * r()
      ;[p, d] = joint(p, d, L, 0.034, true)
      d.lerp(UP, 0.4).normalize()
      y += L
      if (y > H * 0.3) forks.push([p.clone(), y])
    }
    const limb = (p, d, n, R) => {
      for (let i = 0; i < n; i++) {
        const L = 0.1 + 0.06 * r()
        ;[p, d] = joint(p, d, L, R, false)
        for (let j = 0; j < 3; j++)
          if (r() < 0.72) {
            const a = r() * TAU
            joint(
              p.clone().addScaledVector(d, -0.02 - 0.03 * j),
              new V(cos(a), 0.35 + 0.8 * r(), sin(a)).normalize(),
              0.06 + 0.06 * r(),
              R * 0.92,
              false
            )
          }
        d.add(new V((r() - 0.5) * 0.7, 0.42, (r() - 0.5) * 0.7)).normalize()
      }
    }
    for (const [q, y] of forks)
      for (let i = 0, n = 3 + ((r() * 2) | 0), t = r() * TAU; i < n; i++) {
        const a = t + (i / n) * TAU + r()
        limb(q.clone(), new V(cos(a), 0.35 + 0.5 * r(), sin(a)).normalize(), 2 + ((r() * 1.6) | 0), 0.026)
      }
    limb(p, UP.clone(), 3, 0.027)
    for (let i = 0; i < 7; i++) {
      const a = r() * TAU,
        q = 0.18 + 0.35 * r()
      joint(
        new V(cos(a) * q, 0.022, sin(a) * q),
        new V(cos(a * 5), 0.05, sin(a * 5)).normalize(),
        0.06 + 0.04 * r(),
        0.019,
        r() < 0.5
      )
    }
    return 0.42
  }
}

function egg(w, p, d, R, L, c, kind) {
  const [x, z] = around(d, UP),
    n = 10,
    m = 7
  w.grid(n, m, (i, j) => {
    const v = j / m,
      a = (i / n) * TAU,
      q = R * sin(v * PI * 0.93 + 0.07) ** 0.7 * (0.8 + 0.3 * v),
      e = x.clone().multiplyScalar(cos(a)).addScaledVector(z, sin(a))
    return [
      p
        .clone()
        .addScaledVector(d, v * L)
        .addScaledVector(e, q),
      e
        .clone()
        .addScaledVector(d, (v - 0.45) * 1.6)
        .normalize(),
      c.clone().multiplyScalar(0.85 + 0.25 * v),
      [(i / n) * 6, v * L, 3, 0]
    ]
  })
}

export function cactus(kind, seed, small = false) {
  const w = builder(),
    foot = GROW[kind](w, rng(seed * 911 + 17), small)
  return { ...w.done(), foot }
}

export const cactusGLSL = `
  float kh(vec3 p){
    p=fract(p*.1031);
    p+=dot(p,p.zyx+31.32);
    return fract((p.x+p.y)*p.z);
  }
  float kn(vec3 p){
    vec3 i=floor(p),f=fract(p);
    f*=f*(3.-2.*f);
    return mix(mix(mix(kh(i),kh(i+vec3(1,0,0)),f.x),mix(kh(i+vec3(0,1,0)),kh(i+vec3(1,1,0)),f.x),f.y),
      mix(mix(kh(i+vec3(0,0,1)),kh(i+vec3(1,0,1)),f.x),mix(kh(i+vec3(0,1,1)),kh(i+1.),f.x),f.y),f.z);
  }
  float kf(vec3 p){
    return kn(p)*.5+kn(p*2.1+3.)*.3+kn(p*4.3+7.)*.2;
  }
  float ksee(float px,float size){
    return 1.-smoothstep(.20,.55,px/size);
  }
  void cactusSkin(vec3 p,vec4 s,float px,inout vec3 c,out float rough,out float h,out float shade){
    float big=kf(p*5.),mid=kf(p*22.),fine=kn(p*210.),near=ksee(px,.0022),far=1.-ksee(px,.012);
    h=0.;
    shade=1.;
    rough=.44;
    float cork=0.;
    if(s.z<.5||s.z>1.5&&s.z<2.5){
      float r=abs(fract(s.x+.5)-.5)*2.,fold=smoothstep(.35,1.,r);
      shade=1.-.46*fold;
      c=mix(c*vec3(1.16,1.14,1.10),c*vec3(.80,.92,.72),smoothstep(.10,.85,r));
      c=mix(c,vec3(dot(c,vec3(.33)))*vec3(1.02,1.12,1.0),.30*smoothstep(.35,.7,big));
      float bands=kn(vec3(s.x*.5,s.y*46.,s.z));
      c*=.90+.20*bands;
      h+=.35*bands*smoothstep(.1,.5,r);
      float gap=s.z<.5?.034:.0165;
      vec2 q=vec2(r*(s.z<.5?.026:.008),(fract(s.y/gap)-.5)*gap);
      float d=length(q*vec2(1.,.72)),felt=1.-smoothstep(.0030,.0042,d),notch=1.-smoothstep(.0042,.0085,d);
      c*=1.-.35*notch*ksee(px,.008)*(1.-felt);
      c=mix(c,vec3(.27,.225,.165)*(.7+.6*fine),felt*ksee(px,.006));
      h+=felt*.9-notch*.5;
    } else if(s.z<1.5){
      float G=.030;
      vec2 g=vec2(s.x/G,s.y/(G*.80)-.5);
      float row=floor(g.y+.5);
      g.x-=mod(row,2.)*.5;
      vec2 q=(vec2(fract(g.x+.5)-.5,fract(g.y+.5)-.5))*vec2(G,G*.8);
      float d=length(q),felt=1.-smoothstep(.0019,.0030,d),mound=exp(-d*d*26000.);
      c=mix(c,vec3(dot(c,vec3(.33)))*vec3(1.05,1.18,1.12),.45*smoothstep(.3,.7,mid));
      c*=.86+.28*big;
      c=mix(c,vec3(.23,.165,.085)*(.7+.6*fine),felt*ksee(px,.005));
      c*=1.+.10*mound;
      h+=mound*1.4+felt*.4;
      rough=.40+.14*smoothstep(.3,.7,mid);
    } else rough=.34;
    c*=mix(1.,.90+.20*fine,near);
    h+=.10*fine*near;
    float scar=smoothstep(.655,.70,kf(p*vec3(13.,5.,13.)+9.)+.05*(fine-.5));
    c=mix(c,vec3(.25,.195,.125)*(.65+.7*mid),scar*.85);
    rough=mix(rough,.85,scar);
    h+=scar*(.5+.6*fine);
    c=mix(c,c*vec3(1.35,1.15,.62),.5*smoothstep(.58,.78,kf(p*2.3+21.)));
    cork=smoothstep(.25,.72,s.w+.35*(mid-.5));
    float split=smoothstep(.10,.0,abs(kf(p*vec3(34.,9.,34.))-.5));
    vec3 wood=mix(vec3(.165,.128,.092),vec3(.27,.235,.19),kf(p*vec3(60.,14.,60.)+4.))*(1.-.6*split);
    c=mix(c,wood,cork);
    rough=mix(rough,.92,cork);
    h=mix(h,1.2*kf(p*vec3(60.,14.,60.)+4.)-1.1*split,cork);
    float dust=smoothstep(.55,.0,p.y+.22*(big-.5))*.45;
    c=mix(c,vec3(.23,.170,.115),dust*(.5+.8*mid));
    rough=mix(rough,.95,dust);
  }
  vec3 kbump(vec3 n,vec3 view,float h,float amount){
    vec3 X=dFdx(view),Y=dFdy(view),a=cross(Y,n),b=cross(n,X);
    float d=dot(X,a);
    vec3 g=sign(d)*(dFdx(h)*a+dFdy(h)*b);
    return normalize(max(abs(d),1e-12)*n-amount*g);
  }
`

export function cactusSkin({ sky = '', uniforms = {} } = {}) {
  return patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), 'cactus', s => {
    Object.assign(s.uniforms, uniforms)
    s.vertexShader =
      'attribute vec4 aSkin;varying vec4 vCac;varying vec3 vCacP;\n'
      + s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n vCac=aSkin;vCacP=position;'
      )
    s.fragmentShader =
      'varying vec4 vCac;varying vec3 vCacP;float cacR=.5,cacH=0.,cacS=1.;\n'
      + Object.keys(uniforms)
        .map(k => `uniform float ${k};\n`)
        .join('')
      + cactusGLSL
      + s.fragmentShader
        .replace(
          '#include <color_fragment>',
          '#include <color_fragment>\n cactusSkin(vCacP,vCac,length(fwidth(vViewPosition))*.7,diffuseColor.rgb,cacR,cacH,cacS);'
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=cacR;')
        .replace('#include <normal_fragment_maps>', 'normal=kbump(normal,-vViewPosition,cacH,.0011);')
        .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n' + sky)
        .replace(
          '#include <aomap_fragment>',
          '#include <aomap_fragment>\n reflectedLight.indirectDiffuse*=cacS;reflectedLight.directDiffuse*=mix(1.,cacS,.5);reflectedLight.indirectSpecular*=cacS;'
        )
  })
}

export function cactusSpines({ sky = '', uniforms = {} } = {}) {
  const m = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.5,
    side: T.DoubleSide,
    alphaToCoverage: true
  })
  const size = { value: new T.Vector2(1920, 1080) }
  m.userData.size = size
  return patch(m, 'spines', s => {
    Object.assign(s.uniforms, uniforms, { spineView: size })
    s.vertexShader =
      'attribute vec2 aSide;uniform vec2 spineView;varying float vThin;\n'
      + s.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n vThin=1.;')
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
  {
    vec3 d=normalize((modelViewMatrix*vec4(normal,0.)).xyz),e=normalize(mvPosition.xyz),w=cross(d,e);
    float l=length(w);
    w=l>1e-4?w/l:vec3(1.,0.,0.);
    float px=-mvPosition.z*2./(projectionMatrix[1][1]*spineView.y),want=max(aSide.y,.55*px*step(1e-7,aSide.y));
    vThin=clamp(max(aSide.y,.0004)/max(.55*px,1e-6),0.,1.);
    mvPosition.xyz+=w*sign(aSide.x)*want;
    gl_Position=projectionMatrix*mvPosition;
  }`
        )
        .replace(
          '#include <defaultnormal_vertex>',
          'vec3 transformedNormal=normalize((modelViewMatrix*vec4(normal,0.)).xyz);'
        )
    s.fragmentShader =
      'varying float vThin;\n'
      + Object.keys(uniforms)
        .map(k => `uniform float ${k};\n`)
        .join('')
      + s.fragmentShader
        .replace(
          '#include <normal_fragment_begin>',
          'float faceDirection=1.;vec3 normal;{vec3 d=normalize(vNormal),v=normalize(vViewPosition);normal=normalize(v-d*dot(v,d)+d*.25);}vec3 nonPerturbedNormal=normal;'
        )
        .replace(
          '#include <color_fragment>',
          '#include <color_fragment>\n diffuseColor.a=vThin;if(vThin<.05)discard;'
        )
        .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n' + sky)
        .replace(
          '#include <dithering_fragment>',
          '#include <dithering_fragment>\n if(gl_FragColor.a>.9)gl_FragColor.a=3.;'
        )
  })
}
