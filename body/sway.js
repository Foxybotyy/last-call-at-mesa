import * as T from 'three'
import { B, pose, newPose } from './pose.js'
import { front } from './solids.js'

const { clamp } = T.MathUtils,
  { hypot, min, max, abs, sin, cos, sqrt } = Math,
  ss = (x, a, b) => {
    const t = clamp((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)
  }

const K = 6

export function sway(c, denim, nor, WING, bindInv) {
  const n = c.pos.length / 3,
    P = c.pos,
    COUNT = denim ? 168 : 184,
    on = new Uint8Array(n)
  for (let v = 0; v < n; v++) {
    const x = P[v * 3],
      y = P[v * 3 + 1],
      s = x < 0 ? 1 : 2
    if (denim) on[v] = y < 0.785 ? s : 0
    else {
      const e = x < 0 ? -1 : 1,
        t = (x - e * 0.162) * e * sin(WING) - (y - 1.421) * cos(WING)
      on[v] = abs(x) > 0.195 && t > 0.05 && y > 1.15 ? s : 0
    }
  }
  const apart = (a, b) => (on[a] === on[b] ? 0 : on[a] && on[b] ? 0.5 : 0.05),
    far = (a, b) =>
      hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]) + apart(a, b)
  const pick = [0],
    near = new Float32Array(n).fill(9)
  while (pick.length < COUNT) {
    const l = pick.at(-1)
    let b = 0,
      d = -1
    for (let v = 0; v < n; v++) {
      const q = far(v, l)
      if (q < near[v]) near[v] = q
      if (near[v] > d) {
        d = near[v]
        b = v
      }
    }
    pick.push(b)
  }
  const hold = new Float32Array(n * 4),
    node = new Uint8Array(n * 4),
    best = new Float32Array(5),
    who = new Int32Array(5)
  for (let v = 0; v < n; v++) {
    best.fill(9)
    for (let i = 0; i < COUNT; i++) {
      const d = far(v, pick[i])
      if (d >= best[4]) continue
      let k = 4
      while (k && best[k - 1] > d) {
        best[k] = best[k - 1]
        who[k] = who[k - 1]
        k--
      }
      best[k] = d
      who[k] = i
    }
    let s = 0
    for (let k = 0; k < 4; k++) {
      const w = max(0, 1 - best[k] / (best[4] + 1e-6)) ** 2 + 1e-5
      hold[v * 4 + k] = w
      node[v * 4 + k] = who[k]
      s += w
    }
    const free = denim ? 1 : 1 - front(P[v * 3], P[v * 3 + 2]) * (1 - ss(P[v * 3 + 1], 1.0, 1.2))
    for (let k = 0; k < 4; k++) hold[v * 4 + k] *= free / s
  }
  const rest = pick.map(v => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]])
  const loose = pick.map(v => {
    const x = P[v * 3],
      y = P[v * 3 + 1],
      e = x < 0 ? -1 : 1
    if (denim) return 0.22 * (1 - ss(y, 0.62, 0.86)) + 0.52 * (1 - ss(y, 0.12, 0.44))
    if (on[v]) return 0.55 * ss((x - e * 0.162) * e * sin(WING) - (y - 1.421) * cos(WING), 0.07, 0.205)
    return 1 - ss(y, 0.93, 1.36)
  })
  const kin = pick.map((v, i) =>
    pick
      .map((w, j) => [far(v, w), j])
      .filter(q => q[1] !== i)
      .sort((a, b) => a[0] - b[0])
      .slice(0, K)
      .map(q => q[1])
  )
  const bones = pick.map(v => {
      const l = []
      for (let k = 0; k < 4; k++) if (c.sw[v * 4 + k]) l.push([c.si[v * 4 + k], c.sw[v * 4 + k] / 255])
      return l
    }),
    N = pick.map(v => [nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]])
  const data = new Float32Array(256 * 2 * 4),
    tex = new T.DataTexture(data, 256, 2, T.RGBAFormat, T.FloatType)
  tex.minFilter = tex.magFilter = T.NearestFilter
  tex.needsUpdate = true
  const o = new Float64Array(COUNT * 3),
    u = new Float64Array(COUNT * 3),
    X = new Float64Array(COUNT * 3),
    was = new Float64Array(COUNT * 3),
    dir = new Float64Array(COUNT * 3),
    pull = new Float64Array(COUNT * 3)
  const stiff = loose.map(l => (denim ? 560 - 330 * l : 480 - 385 * l)),
    slow = stiff.map(k => 2 * sqrt(k) * (denim ? 0.34 : 0.24)),
    reach = loose.map(l => (denim ? 0.03 : 0.062) * l),
    AIR = denim ? 0.55 : 1.45,
    mats = bindInv.map(() => new T.Matrix4())
  let fresh = true
  const step = (dt, calm, root, wind) => {
    const R = root.elements
    bindInv.forEach((m, i) => i < 16 && mats[i].multiplyMatrices(calm[i], m))
    was.set(X)
    for (let i = 0; i < COUNT; i++) {
      let x = 0,
        y = 0,
        z = 0,
        a = 0,
        b = 0,
        d = 0
      const p = rest[i],
        q = N[i]
      for (const [k, w] of bones[i]) {
        const e = mats[k].elements
        x += w * (e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + e[12])
        y += w * (e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13])
        z += w * (e[2] * p[0] + e[6] * p[1] + e[10] * p[2] + e[14])
        a += w * (e[0] * q[0] + e[4] * q[1] + e[8] * q[2])
        b += w * (e[1] * q[0] + e[5] * q[1] + e[9] * q[2])
        d += w * (e[2] * q[0] + e[6] * q[1] + e[10] * q[2])
      }
      const j = i * 3
      X[j] = R[0] * x + R[4] * y + R[8] * z + R[12]
      X[j + 1] = R[1] * x + R[5] * y + R[9] * z + R[13]
      X[j + 2] = R[2] * x + R[6] * y + R[10] * z + R[14]
      dir[j] = R[0] * a + R[8] * d
      dir[j + 1] = b
      dir[j + 2] = R[2] * a + R[10] * d
    }
    if (fresh || dt <= 0) {
      if (fresh) {
        o.fill(0)
        u.fill(0)
      }
      was.set(X)
      fresh = dt <= 0 && fresh
      if (dt <= 0) return write(R)
    }
    const S = max(1, Math.ceil(dt * 150)),
      h = dt / S
    for (let s = 0; s < S; s++) {
      for (let i = 0; i < COUNT; i++) {
        const j = i * 3,
          l = kin[i]
        for (let a = 0; a < 3; a++) {
          let m = 0
          for (let k = 0; k < K; k++) m += o[l[k] * 3 + a]
          pull[j + a] = (m / K - o[j + a]) * 150
        }
      }
      for (let i = 0; i < COUNT; i++) {
        const j = i * 3,
          k = stiff[i],
          f = slow[i],
          L = loose[i],
          lim = reach[i]
        if (L < 0.01) {
          o[j] = o[j + 1] = o[j + 2] = 0
          continue
        }
        let dn = 0,
          vn = 0
        for (let a = 0; a < 3; a++) {
          const V = (X[j + a] - was[j + a]) / dt,
            g = wind[a] * (1 + 0.5 * sin(X[j] * 5 + X[j + 1] * 7 + wind[3] * 2.3))
          u[j + a] += h * (-k * o[j + a] - f * (u[j + a] - V) - AIR * L * (u[j + a] - g) + pull[j + a])
          o[j + a] += h * (u[j + a] - V)
          dn += o[j + a] * dir[j + a]
          vn += (u[j + a] - V) * dir[j + a]
        }
        const gap = 0.0035 + 0.0075 * L
        if (dn < -gap) {
          const q = -gap - dn
          for (let a = 0; a < 3; a++) {
            o[j + a] += dir[j + a] * q
            if (vn < 0) u[j + a] -= dir[j + a] * vn
          }
        }
        const r = hypot(o[j], o[j + 1], o[j + 2])
        if (r > lim * 0.6) {
          const t = (lim * (0.6 + 0.4 * Math.tanh((r / lim - 0.6) / 0.4))) / r
          for (let a = 0; a < 3; a++) {
            o[j + a] *= t
          }
        }
      }
    }
    write(R)
  }
  const write = R => {
    for (let i = 0; i < COUNT; i++) {
      const j = i * 3,
        q = i * 4,
        x = o[j],
        y = o[j + 1],
        z = o[j + 2]
      data[q] = R[0] * x + R[2] * z
      data[q + 1] = y
      data[q + 2] = R[8] * x + R[10] * z
      let ax = 0,
        ay = 0,
        az = 0,
        dd = 1e-6,
        work = 0
      for (const k of kin[i]) {
        const m = k * 3,
          dx = X[m] - X[j],
          dy = X[m + 1] - X[j + 1],
          dz = X[m + 2] - X[j + 2],
          ox = o[m] - x,
          oy = o[m + 1] - y,
          oz = o[m + 2] - z,
          l = dx * dx + dy * dy + dz * dz
        ax += dy * oz - dz * oy
        ay += dz * ox - dx * oz
        az += dx * oy - dy * ox
        dd += l
        work += sqrt((ox * ox + oy * oy + oz * oz) / (l + 1e-6))
      }
      ax *= 1.5 / dd
      ay *= 1.5 / dd
      az *= 1.5 / dd
      const t = (256 + i) * 4
      data[t] = R[0] * ax + R[2] * az
      data[t + 1] = ay
      data[t + 2] = R[8] * ax + R[10] * az
      data[t + 3] = min(1, (work / K) * 2.2)
    }
    tex.needsUpdate = true
  }
  return {
    hold,
    node,
    tex,
    step,
    reset() {
      fresh = true
    },
    get most() {
      let m = 0
      for (let i = 0; i < COUNT; i++) m = max(m, hypot(o[i * 3], o[i * 3 + 1], o[i * 3 + 2]))
      return m
    },
    get mean() {
      let m = [0, 0, 0],
        w = 0
      for (let i = 0; i < COUNT; i++) {
        for (let a = 0; a < 3; a++) m[a] += o[i * 3 + a] * loose[i]
        w += loose[i]
      }
      return m.map(v => v / w)
    }
  }
}

const calm = newPose()

export const still = S => {
  pose(calm, { raise: S.raise, palm: S.palm || 0, twist: S.twist })
  return calm
}
