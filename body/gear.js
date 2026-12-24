import * as T from 'three'
import { ring, WAIST } from './solids.js'
import { KIND } from './look.js'

const { hypot, sin, cos, PI, abs, min, max, atan2 } = Math,
  ss = (x, a, b) => {
    const t = min(1, max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)
  },
  lerp = (a, b, t) => a + (b - a) * t

export const BELT_Y = WAIST - 0.0195,
  BADGE_AT = 0.655

const on = (a, y, d) => {
  const [x, z] = ring(a, 0.0016 + d * 0.001, BELT_Y + y * 0.001)
  return [x, BELT_Y + y * 0.001, z]
}

export function gear() {
  const pos = [],
    kind = [],
    mark = [],
    idx = []
  const grid = (nu, nv, wrapU, wrapV, k, f) => {
    const o = pos.length / 3,
      U = wrapU ? nu : nu + 1,
      W = wrapV ? nv : nv + 1
    for (let i = 0; i < U; i++)
      for (let j = 0; j < W; j++) {
        const [p, m] = f(i / nu, j / nv, i, j)
        pos.push(...p)
        mark.push(m[0], m[1], m[2] || 0, m[3] || 0)
        kind.push(k)
      }
    for (let i = 0; i < nu; i++)
      for (let j = 0; j < nv; j++) {
        const a = o + (i % U) * W + (j % W),
          b = o + ((i + 1) % U) * W + (j % W),
          c = o + (i % U) * W + ((j + 1) % W),
          d = o + ((i + 1) % U) * W + ((j + 1) % W)
        idx.push(a, b, c, b, d, c)
      }
  }
  const arc = a => {
    let s = 0,
      q = on(0, 0, 0)
    for (let i = 1; i <= 40; i++) {
      const p = on((a * i) / 40, 0, 0)
      s += hypot(p[0] - q[0], p[2] - q[2])
      q = p
    }
    return s * 1000 * Math.sign(a)
  }
  const strap = [
    [0.2, -17.2],
    [1.6, -18],
    [2.9, -17.5],
    [3.4, -16.2],
    [3.5, -12],
    [3.6, -4],
    [3.6, 4],
    [3.5, 12],
    [3.4, 16.2],
    [2.9, 17.5],
    [1.6, 18],
    [0.2, 17.2],
    [0, 8],
    [0, -8]
  ]
  const E = 1.42,
    N = 150
  grid(N, strap.length, false, true, KIND.leather, (u, v, i, j) => {
    const a = lerp(E, -E, u),
      [d, y] = strap[j]
    return [on(a, y, d), [arc(a), y, d > 1 ? 1 : 0, 0]]
  })
  const tip = -0.8,
    s0 = arc(tip)
  grid(70, strap.length, false, true, KIND.leather, (u, v, i, j) => {
    const a = lerp(0.1, tip, u ** 0.92),
      [d, y] = strap[j],
      s = arc(a),
      left = abs(s0 - s),
      w = left < 13 ? Math.sqrt(max(0.0009, 1 - ((13 - left) / 13) ** 2)) : 1,
      rise = 3.7 + 1.1 * ss(a, -0.16, 0.02)
    return [on(a, y * 0.985 * w, d * 0.96 + rise), [s, y * w, d > 1 ? 1 : 0, 1 + left]]
  })
  const RX = 25.5,
    RY = 24.5,
    R = 7,
    per = 2 * (2 * (RX - R) + 2 * (RY - R)) + 2 * PI * R,
    rr = t => {
      let s = (((t % 1) + 1) % 1) * per
      const legs = [
        [RX, -(RY - R), 0, 1, 2 * (RY - R)],
        [RX - R, RY - R, 0, 0, (R * PI) / 2, 0],
        [RX - R, RY, -1, 0, 2 * (RX - R)],
        [-(RX - R), RY - R, 0, 0, (R * PI) / 2, 1],
        [-RX, RY - R, 0, -1, 2 * (RY - R)],
        [-(RX - R), -(RY - R), 0, 0, (R * PI) / 2, 2],
        [-(RX - R), -RY, 1, 0, 2 * (RX - R)],
        [RX - R, -(RY - R), 0, 0, (R * PI) / 2, 3]
      ]
      for (const l of legs) {
        if (s > l[4]) {
          s -= l[4]
          continue
        }
        if (l.length === 5) return [l[0] + l[2] * s, l[1] + l[3] * s, l[3], -l[2]]
        const q = s / R + (l[5] * PI) / 2
        return [l[0] + R * cos(q), l[1] + R * sin(q), cos(q), sin(q)]
      }
      return [RX, -(RY - R), 1, 0]
    }
  const toA = x => (x / arc(0.2)) * 0.2
  grid(112, 12, true, true, KIND.steel, (u, v) => {
    const [x, y, nx, ny] = rr(u),
      q = v * 2 * PI,
      o = 2.7 * Math.sign(cos(q)) * abs(cos(q)) ** 0.75,
      h = 1.75 * Math.sign(sin(q)) * abs(sin(q)) ** 0.75
    return [on(toA(x + nx * o), y + ny * o, 8.6 + h - 0.0022 * x * x), [u * per, v * 20, 0, 0]]
  })
  grid(26, 10, false, true, KIND.steel, (u, v) => {
    const x = lerp(24.5, -26.8, u),
      q = v * 2 * PI,
      w = (1.75 - 0.5 * u) * (u > 0.96 ? 0.6 : 1),
      d = 10.2 + 1.9 * sin(PI * min(1, u * 1.05)) - 0.4 * u
    return [on(toA(x), w * cos(q), d + w * 0.85 * sin(q)), [x, v * 9, 0, 0]]
  })
  grid(12, 12, false, true, KIND.steel, (u, v) => {
    const q = v * 2 * PI,
      y = lerp(-5, 5, u)
    return [on(toA(25.2 + 3.1 * cos(q)), y, 8.8 + 2.8 * sin(q)), [y, v * 18, 0, 0]]
  })
  const hoop = (a0, wide, k, thick, over, H) => {
    const n = 44,
      path = Array.from({ length: n }, (_, i) => {
        const q = (i / n) * 2 * PI,
          p = 5
        return [
          H * Math.sign(cos(q)) * abs(cos(q)) ** (2 / p),
          over * 0.5 + over * 0.5 * Math.sign(sin(q)) * abs(sin(q)) ** (2 / p)
        ]
      })
    grid(n, 8, true, true, k, (u, v, i) => {
      const [y, d] = path[i],
        q = v * 2 * PI,
        x = (wide / 2) * Math.sign(cos(q)) * abs(cos(q)) ** 0.4,
        t = (thick / 2) * Math.sign(sin(q)) * abs(sin(q)) ** 0.7,
        m = hypot(y / H, (d - over / 2) / (over / 2))
      return [
        on(a0 + toA(x), y + ((t * (y / H)) / m) * 1.2, d + (t * ((d - over / 2) / (over / 2))) / m),
        [x, y, sin(q) > 0.2 ? 1 : 0, 99]
      ]
    })
  }
  hoop(-0.285, 12, KIND.leather, 2, 9.4, 19.2)
  for (const [a0, over] of [
    [-0.55, 9],
    [0.315, 5.2],
    [-1.28, 5.2],
    [1.28, 5.2]
  ])
    grid(40, 8, false, true, KIND.loop, (u, v) => {
      const y = lerp(-23.5, 20.6, u),
        q = v * 2 * PI,
        x = 5.6 * Math.sign(cos(q)) * abs(cos(q)) ** 0.35,
        t = 0.95 * Math.sign(sin(q)) * abs(sin(q)) ** 0.7,
        d = over * ss(y, -22.5, -18.2) * (1 - ss(y, 17.8, 20.6)) + 0.4
      return [on(a0 + toA(x), y, d + t), [x, y, sin(q) > 0.1 ? 1 : 0, 0]]
    })
  const c = on(BADGE_AT, 0, 0),
    e = on(BADGE_AT + 0.02, 0, 0),
    tx = e[0] - c[0],
    tz = e[2] - c[2],
    tl = hypot(tx, tz),
    tan = [tx / tl, tz / tl],
    nor = [tan[1], -tan[0]],
    LEAN = 0.1
  const hang = (x, y, d) => {
    const Y = y - 24,
      D = d + 6.2 + (18 - y) * 0 - LEAN * (Y + 8) * 0.55 + 0.0016 * x * x * -1
    return [
      c[0] + (tan[0] * x + nor[0] * D) * 0.001,
      BELT_Y + Y * 0.001,
      c[2] + (tan[1] * x + nor[1] * D) * 0.001
    ]
  }
  grid(8, 72, false, true, KIND.leather, (u, v) => {
    const q = v * 2 * PI,
      r = u < 0.7 ? u / 0.7 : 1,
      x = 39 * r * cos(q),
      y = 42 * r * sin(q) + 1,
      d = u < 0.7 ? 2.8 : lerp(2.8, -0.4, (u - 0.7) / 0.3)
    return [hang(x * (u > 0.7 ? 1 + 0.012 * sin(((u - 0.7) / 0.3) * PI) : 1), y, d), [x, y, 2, 42 * (1 - r)]]
  })
  const tongue = [
    [-20.5, 2.2],
    [-20.8, 4.6],
    [20.8, 4.6],
    [20.5, 2.2]
  ]
  grid(14, 3, false, false, KIND.leather, (u, v, i, j) => {
    const q = u * PI,
      [x] = tongue[j]
    return [
      hang(x, 42.5 + 3.4 * sin(q) - 1 * (u > 0.5 ? (u - 0.5) * 30 : (0.5 - u) * 4), 2.4 - 7.2 * u),
      [x, 42 + u * 20, 2, 99]
    ]
  })
  const P = 7,
    OUT = 36,
    IN = 21.5,
    half = PI / P,
    edge = q => {
      let a = ((q % (2 * half)) + 2 * half) % (2 * half)
      a = min(a, 2 * half - a)
      const A = [OUT, 0],
        B = [IN * cos(half), IN * sin(half)],
        ex = B[0] - A[0],
        ey = B[1] - A[1]
      return [(A[0] * ey - A[1] * ex) / (cos(a) * ey - sin(a) * ex), a / half]
    }
  const rise = (r, t, f) => {
    const flat =
      3.0
      + 1.6 * (1 - ss(r, 17.6, 19.2))
      + 0.55 * (ss(r, 16.8, 17.6) - ss(r, 18.5, 19.3))
      - 1.0 * (1 - ss(r, 16.0, 16.9))
      + 0.65 * (1 - ss(r, 9.6, 10.6)) * (1 - 0.25 * (r / 10) ** 2)
    return flat + 1.7 * (1 - f) * ss(r, 18, 22) * (1 - t ** 2.2 * 0.55)
  }
  grid(P * 16, 46, true, false, KIND.badge, (u, v, i, j) => {
    const q = u * 2 * PI,
      [R0, f] = edge(q),
      t = min(1, j / 42),
      r = t * R0,
      ball = 0,
      d = j > 42 ? lerp(rise(R0, 1, f), 2.6, (j - 42) / 4) : rise(r, t, f),
      k = j > 42 ? 1 + 0.01 * sin(((j - 42) / 4) * PI) : 1,
      x = r * sin(q) * k,
      y = r * cos(q) * k
    return [hang(x, y + 1, d), [-x, y, r / OUT, t]]
  })
  for (let k = 0; k < P; k++) {
    const q = k * 2 * half,
      bx = (OUT + 0.6) * sin(q),
      by = (OUT + 0.6) * cos(q)
    grid(12, 8, true, false, KIND.badge, (u, v) => {
      const a = u * 2 * PI,
        b = ((v * PI) / 2) * 1.15,
        r = 2.35 * sin(b)
      return [
        hang(bx + r * sin(a), by + 1 + r * cos(a), 2.6 + 2.35 * cos(b)),
        [-bx - r * sin(a), by + r * cos(a), 2, 1]
      ]
    })
  }
  const g = new T.BufferGeometry(),
    n = kind.length
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  g.setAttribute(
    'aAt',
    new T.Float32BufferAttribute(
      pos.map(v => v * 1000),
      3
    )
  )
  g.setAttribute('aKind', new T.Float32BufferAttribute(kind, 1))
  g.setAttribute('aMark', new T.Float32BufferAttribute(mark, 4))
  return g
}

export function badgeDie() {
  const S = 1024,
    c = document.createElement('canvas')
  c.width = c.height = S
  const k = c.getContext('2d'),
    mm = S / 84
  k.fillStyle = '#800000'
  k.fillRect(0, 0, S, S)
  k.translate(S / 2, S / 2)
  k.textAlign = 'center'
  k.textBaseline = 'middle'
  const round = (text, r, size, from, turn, colour) => {
    k.font = `bold ${size * mm}px Georgia, "Times New Roman", serif`
    k.fillStyle = colour
    const w = [...text].map(t => k.measureText(t).width / mm + 0.35),
      all = w.reduce((a, b) => a + b, 0)
    let s = -all / 2
    ;[...text].forEach((t, i) => {
      const a = from + (turn * (s + w[i] / 2)) / r
      s += w[i]
      k.save()
      k.rotate(a)
      k.translate(0, -r * mm)
      if (turn < 0) k.rotate(PI)
      k.fillText(t, 0, 0)
      k.restore()
    })
  }
  k.lineWidth = 5.2 * mm
  k.strokeStyle = '#60ff00'
  k.beginPath()
  k.arc(0, 0, 13.2 * mm, 0, 2 * PI)
  k.stroke()
  round('DEPUTY SHERIFF', 13.2, 3.7, 0, 1, '#d00000')
  round('COPPER MESA CO.', 13.2, 3.0, PI, -1, '#d00000')
  k.strokeStyle = '#c00000'
  k.lineWidth = 0.55 * mm
  for (const r of [16.6, 10.1]) {
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * 2 * PI
      k.beginPath()
      k.moveTo((r - 0.5) * mm * cos(a), (r - 0.5) * mm * sin(a))
      k.lineTo((r + 0.5) * mm * cos(a + 0.05), (r + 0.5) * mm * sin(a + 0.05))
      k.stroke()
    }
  }
  k.save()
  k.beginPath()
  k.arc(0, 0, 9.3 * mm, 0, 2 * PI)
  k.clip()
  k.strokeStyle = '#a80000'
  k.lineWidth = 0.4 * mm
  for (let i = 0; i <= 16; i++) {
    const a = PI + (i / 16) * PI
    k.beginPath()
    k.moveTo(3.2 * mm * cos(a), 1 * mm + 3.2 * mm * sin(a))
    k.lineTo(10 * mm * cos(a), 1 * mm + 10 * mm * sin(a))
    k.stroke()
  }
  k.fillStyle = '#d00000'
  k.beginPath()
  k.arc(0, 1 * mm, 2.7 * mm, PI, 0)
  k.fill()
  k.fillStyle = '#b80000'
  k.beginPath()
  for (const [x, y] of [
    [-10, 4.6],
    [-6.2, 4.2],
    [-4.6, 0.6],
    [1.2, 0.6],
    [2.4, 3.2],
    [4.2, 2.4],
    [6, 2.4],
    [7, 4.6],
    [10, 5],
    [10, 10],
    [-10, 10]
  ])
    k.lineTo(x * mm, y * mm)
  k.fill()
  k.strokeStyle = '#600000'
  for (const y of [5.8, 7.2, 8.6]) {
    k.beginPath()
    k.moveTo(-9 * mm, y * mm)
    k.lineTo(9 * mm, y * mm)
    k.stroke()
  }
  k.restore()
  k.strokeStyle = '#580000'
  k.lineWidth = 0.32 * mm
  for (let p = 0; p < 7; p++)
    for (let i = -4; i <= 4; i++) {
      const a = (p * 2 * PI) / 7 + i * 0.034
      k.beginPath()
      k.moveTo(21.5 * mm * sin(a), -21.5 * mm * cos(a))
      k.lineTo((31 - abs(i) * 2.1) * mm * sin(a * 1), -(31 - abs(i) * 2.1) * mm * cos(a * 1))
      k.stroke()
    }
  const t = new T.CanvasTexture(c)
  t.anisotropy = 8
  t.generateMipmaps = true
  t.minFilter = T.LinearMipmapLinearFilter
  return t
}
