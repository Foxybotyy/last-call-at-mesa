import * as T from 'three'

const { hypot, sin, cos, PI, abs, min, max, sign, round } = Math,
  TAU = PI * 2,
  lerp = (a, b, t) => a + (b - a) * t,
  ss = (x, a, b) => {
    const t = min(1, max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)
  }

export const CAM = { plastic: 17, rubber: 18, glass: 19, foam: 20, alloy: 21, lamp: 22, window: 23 }
export const TILT = { y: -110, f: -2 },
  GLASS = { r: 41, f: 204, rise: 6.5 }

const SHEET = 1024,
  PX = 8

const PRINT = {
  brand: [0, 0, 62, 11],
  model: [0, 12, 62, 6],
  side: [0, 19, 62, 6],
  rec: [64, 0, 18, 5],
  zoom: [64, 6, 26, 5],
  white: [64, 12, 34, 5],
  focus: [64, 18, 34, 5],
  eject: [64, 24, 18, 5],
  counter: [84, 24, 26, 5],
  batt: [0, 26, 40, 5],
  rim: [0, 34, 128, 5],
  zoomScale: [0, 41, 128, 5],
  focusScale: [0, 48, 128, 5],
  iris: [0, 55, 128, 4]
}

export function camcorderInk() {
  const c = document.createElement('canvas')
  c.width = c.height = SHEET
  const k = c.getContext('2d')
  k.fillStyle = '#000'
  k.fillRect(0, 0, SHEET, SHEET)
  k.textBaseline = 'middle'
  const text = (
    n,
    s,
    size,
    {
      ink = '#f00',
      font = 'Arial, Helvetica, sans-serif',
      weight = 'bold',
      space = 0,
      align = 'left',
      at = 0
    } = {}
  ) => {
    const [x, y, w, h] = PRINT[n]
    k.fillStyle = ink
    k.font = `${weight} ${size * PX}px ${font}`
    k.letterSpacing = space * PX + 'px'
    k.textAlign = align
    k.fillText(s, (x + (align === 'center' ? w / 2 : at + 0.5)) * PX, (y + h / 2 + 0.2) * PX)
  }
  text('brand', 'MIRADOR', 9.6, { space: 0.9, weight: '900 italic' })
  text('model', 'VIDEO SYSTEM  VX-80', 4.0, { space: 0.35 })
  text('side', '6x POWER ZOOM  ·  AUTO IRIS', 3.0, { space: 0.25, weight: 'normal' })
  text('rec', 'REC / STBY', 2.7, { ink: '#0f0' })
  text('zoom', 'W  ZOOM  T', 2.8)
  text('white', 'WHITE BAL   IN / OUT', 2.6)
  text('focus', 'AUTO FOCUS  ON / OFF', 2.6)
  text('eject', 'EJECT', 2.8)
  text('counter', 'TAPE COUNTER', 2.6)
  text('batt', '◄ BATT RELEASE', 3)
  const round_ = (n, list, size, ink = '#f00') => {
    const [x, y, w, h] = PRINT[n]
    for (const [t, s, i] of list) {
      k.fillStyle = i || ink
      k.font = `bold ${size * PX}px Arial, Helvetica, sans-serif`
      k.textAlign = 'center'
      k.letterSpacing = '0px'
      k.fillText(s, (x + w * t) * PX, (y + h / 2 + 0.2) * PX)
    }
  }
  text('rim', 'MIRADOR ZOOM LENS   12.5 – 75 mm   1 : 1.4   Ø 82   MACRO', 2.6, { space: 0.25, at: 14 })
  round_(
    'zoomScale',
    [
      [0.1, '75'],
      [0.17, '50'],
      [0.24, '35'],
      [0.32, '20'],
      [0.42, '12.5'],
      [0.6, '75'],
      [0.67, '50'],
      [0.74, '35'],
      [0.82, '20'],
      [0.92, '12.5']
    ],
    3.0
  )
  round_(
    'focusScale',
    [
      [0.06, '∞'],
      [0.12, '10'],
      [0.19, '5'],
      [0.27, '3'],
      [0.36, '2'],
      [0.44, '1.5 m'],
      [0.56, '∞'],
      [0.62, '30', '#0f0'],
      [0.69, '15', '#0f0'],
      [0.77, '10', '#0f0'],
      [0.86, '6', '#0f0'],
      [0.94, '4 ft', '#0f0']
    ],
    3.0
  )
  round_(
    'iris',
    [
      [0.08, '1.4'],
      [0.15, '2'],
      [0.22, '2.8'],
      [0.29, '4'],
      [0.36, '5.6'],
      [0.43, '8'],
      [0.5, '11'],
      [0.57, '16'],
      [0.64, 'C']
    ],
    2.6
  )
  const t = new T.CanvasTexture(c)
  t.anisotropy = 8
  t.generateMipmaps = true
  t.minFilter = T.LinearMipmapLinearFilter
  return t
}

const uvOf = (n, u, v) => {
  const [x, y, w, h] = PRINT[n],
    S = SHEET / PX
  return [(x + w * u) / S, 1 - (y + h * (1 - v)) / S]
}

export function camcorder() {
  const pos = [],
    kind = [],
    mark = [],
    low = [],
    idx = []
  let bone = 0
  const grid = (nu, nv, wrapU, wrapV, k, f) => {
    const o = pos.length / 3,
      U = wrapU ? nu : nu + 1,
      W = wrapV ? nv : nv + 1
    for (let i = 0; i < U; i++)
      for (let j = 0; j < W; j++) {
        const [p, m, b = bone] = f(i / nu, j / nv, i, j)
        pos.push(...p)
        mark.push(m[0], m[1] || 0, m[2] ?? -1, m[3] ?? -1)
        kind.push(k)
        low.push(b)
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
  const box = (c, h, r, k, tone = 0, o = {}) => {
    r = min(r, h[0], h[1], h[2])
    const arcs = [1, 0.4142, 0],
      worn = [1, 0.62, 0.22],
      inset = min(5, r * 1.2)
    const line = H => {
      const e = H - r,
        l = []
      arcs.forEach((a, i) => l.push([-e - r * a, worn[i]]))
      if (e > inset * 1.3) l.push([-e + inset, 0], [e - inset, 0])
      for (const i of [2, 1, 0]) l.push([e + r * arcs[i], worn[i]])
      return l
    }
    for (let a = 0; a < 3; a++)
      for (const s of [-1, 1]) {
        const b = (a + 1) % 3,
          d = (a + 2) % 3,
          A = line(h[b]),
          D = line(h[d])
        grid(A.length - 1, D.length - 1, false, false, k, (u, v, i, j) => {
          const p = [0, 0, 0]
          p[a] = s * h[a]
          p[b] = A[i][0]
          p[d] = D[j][0]
          const q = p.map((x, n) => max(-(h[n] - r), min(h[n] - r, x))),
            n = p.map((x, m) => x - q[m]),
            l = hypot(...n) || 1
          let P = q.map((x, m) => x + (n[m] / l) * r)
          if (o.warp) P = o.warp(P)
          return [P.map((x, m) => x + c[m]), [max(A[i][1], D[j][1]), tone]]
        })
      }
  }
  const turn = (c, axis, rows, k, tone = 0, { n = 64, rib, squash, ink, own } = {}) =>
    grid(n, rows.length - 1, true, false, k, (u, v, i, j) => {
      const a = u * TAU,
        [r0, z, e = 0] = rows[j],
        r = r0 + (rib ? rib(a, z, j, i) : 0),
        X = r * sin(a),
        Y = r * cos(a)
      let p = axis === 2 ? [X, Y, z] : axis === 0 ? [z, Y, X] : [X, z, Y]
      if (squash) p = squash(p, a, r)
      return [p.map((x, m) => x + c[m]), own ? own(p, r) : [e, tone]]
    })
  const band = (r, f0, f1, name, tone, k = CAM.alloy) => {
    const n = 96
    grid(n, 1, false, false, k, (u, v) => {
      const a = u * TAU,
        [s, t] = uvOf(name, u, v)
      return [
        [r * sin(a), r * cos(a), lerp(f1, f0, v)],
        [0, tone, s, t]
      ]
    })
  }
  const label = (c, ux, uy, name, tone = 0, size = 1, k = CAM.plastic) => {
    const [, , w, h] = PRINT[name]
    grid(1, 1, false, false, k, (u, v) => {
      const x = (u - 0.5) * w * size,
        y = (v - 0.5) * h * size,
        [s, t] = uvOf(name, u, v)
      return [c.map((q, m) => q + ux[m] * x + uy[m] * y), [0, tone, s, t]]
    })
  }
  const sweep = (pts, steps, sides, k, section, tone = 0, { closed = false, fix, bones } = {}) => {
    const curve = new T.CatmullRomCurve3(
      pts.map(p => new T.Vector3(...p)),
      closed,
      'centripetal'
    )
    let side = fix ? new T.Vector3(...fix) : null
    const P = []
    for (let i = 0; i <= steps; i++) {
      const t = i / steps,
        p = curve.getPoint(t),
        d = curve.getTangent(t)
      let s
      if (fix) s = side.clone()
      else {
        if (!side)
          side = new T.Vector3().crossVectors(
            d,
            abs(d.y) < 0.9 ? new T.Vector3(0, 1, 0) : new T.Vector3(1, 0, 0)
          )
        side.addScaledVector(d, -side.dot(d)).normalize()
        s = side.clone()
      }
      P.push([p, s, new T.Vector3().crossVectors(d, s).normalize()])
    }
    grid(steps, sides, false, true, k, (u, v, i) => {
      const [p, s, n] = P[i],
        [x, y, e = 0] = section(v * TAU, u, i)
      return [
        [p.x + s.x * x + n.x * y, p.y + s.y * x + n.y * y, p.z + s.z * x + n.z * y],
        [e, tone],
        bones ? bones(u) : bone
      ]
    })
  }
  const tube =
      (r, e = 0) =>
      q => [r * cos(q), r * sin(q), e],
    slab =
      (w, t, p = 4) =>
      q => {
        const C = cos(q),
          S = sin(q)
        return [w * sign(C) * abs(C) ** (2 / p), t * sign(S) * abs(S) ** (2 / p), min(1, abs(C * S) * 2.2)]
      }
  const screw = (c, axis, s, r = 2.6) =>
    turn(
      c,
      axis,
      [
        [0, 0.9 * s],
        [r * 0.72, 0.9 * s],
        [r, 0.45 * s, 1],
        [r, -0.5 * s]
      ],
      CAM.alloy,
      0.55,
      {
        n: 16,
        own: p => {
          const q = axis === 2 ? [p[0], p[1]] : axis === 0 ? [p[2], p[1]] : [p[0], p[2]]
          return [0.4, 0.55, -20 - q[0] / r, -20 - q[1] / r]
        }
      }
    )
  const { plastic, rubber, glass, foam, alloy, lamp, window } = CAM

  box([3, -7, -60], [52, 69, 76], 9, plastic, 0)
  box([3, -3, 55], [49, 62, 40], 9, plastic, 0)
  box([3, -4, 16], [47, 60, 6], 3, plastic, 1)
  box([3, -78, -28], [40, 8, 86], 5, plastic, 1)
  box([3, 63, -52], [34, 5, 58], 4, plastic, 0)
  box([3, -14, -150], [44, 50, 20], 6, plastic, 1)
  box([3, 40, -142], [15, 6, 8], 3, plastic, 0.5)
  box([56, -3, -64], [4.6, 54, 62], 4, plastic, 0)
  box([60.4, 12, -64], [1.8, 21, 36], 1.6, plastic, 1)
  grid(1, 1, false, false, window, (u, v) => {
    const f = -64 + (u - 0.5) * 64,
      y = 12 + (v - 0.5) * 34
    return [
      [62.35, y, f],
      [f + 64, y - 12, 0, 0]
    ]
  })
  for (const f of [-112, -16]) box([60.3, -44, f], [1.2, 3.2, 8], 1, plastic, 1)
  box([57, 58, -64], [4, 4, 16], 2.5, plastic, 0.5)
  label([61.0, -44, -64], [0, 0, 1], [0, 1, 0], 'brand', 0, 1.05)
  label([61.0, 42, -90], [0, 0, 1], [0, 1, 0], 'counter', 0, 1)
  label([61.0, 42, -34], [0, 0, 1], [0, 1, 0], 'eject', 0, 1)
  for (const [y, f] of [
    [46, -122],
    [46, -6],
    [-52, -122],
    [-52, -6]
  ])
    screw([60.7, y, f], 0, 1)
  box([52.6, -4, 56], [1.6, 50, 30], 1.5, plastic, 1)
  for (const [y, o, n] of [
    [34, -5, 'zoom'],
    [10, 6, 'focus'],
    [-14, -3, 'white']
  ]) {
    box([54.4, y, 56], [0.9, 4.4, 15], 0.8, alloy, 0.1)
    box([56.4, y, 56 + o], [2.7, 3.3, 4.6], 1.2, plastic, 0.5)
    for (const q of [-2.4, 0, 2.4]) box([59.1, y, 56 + o + q], [0.5, 2.7, 0.45], 0.3, plastic, 0.5)
    label([54.5, y + 9, 56], [0, 0, 1], [0, 1, 0], n, 1, 0.98)
  }
  turn(
    [54, -38, 56],
    0,
    [
      [9, -1],
      [9, 1.6, 1],
      [8, 2.4, 1],
      [7, 2.4]
    ],
    alloy,
    0.35,
    { n: 32 }
  )
  turn(
    [54, -38, 56],
    0,
    [
      [0, 5.4],
      [5, 5.2],
      [6.6, 4.4, 1],
      [6.8, 1]
    ],
    plastic,
    2,
    { n: 32 }
  )
  label([54.5, -50.5, 56], [0, 0, 1], [0, 1, 0], 'rec', 1, 1)
  label([-49.25, 30, -66], [0, 0, -1], [0, 1, 0], 'brand', 0, 1.25)
  label([-49.25, 17, -66], [0, 0, -1], [0, 1, 0], 'model', 0, 1.25)
  label([-46.25, -34, 55], [0, 0, -1], [0, 1, 0], 'side', 0, 0.98)
  for (const y of [-6, -22])
    turn(
      [-46, y, 70],
      0,
      [
        [0, -0.4],
        [2.6, -0.4],
        [2.8, -1.6, 1],
        [6, -1.8, 1],
        [6.6, 0]
      ],
      alloy,
      0.45,
      { n: 24 }
    )
  for (const [y, f] of [
    [52, -126],
    [52, 6],
    [-64, -126],
    [-64, 6]
  ])
    screw([-49.2, y, f], 0, -1)
  for (const [y, f] of [
    [50, 86],
    [-54, 86],
    [50, 28],
    [-54, 28]
  ])
    screw([-46.2, y, f], 0, -1)
  for (const [x, y] of [
    [-38, -54],
    [43, -54],
    [-38, 48],
    [44, 50]
  ])
    screw([x, y, 95.1], 2, 1)
  turn(
    [39, 31, 95],
    2,
    [
      [6.4, -1],
      [6.4, 1.6, 1],
      [5.2, 2.4, 1],
      [4.6, 1.4]
    ],
    alloy,
    0.1,
    { n: 28 }
  )
  turn(
    [39, 31, 95],
    2,
    [
      [0, 4.4],
      [2, 4.1],
      [3.6, 2.9],
      [4.5, 0.8]
    ],
    lamp,
    0,
    { n: 24 }
  )
  turn(
    [-37, 31, 95],
    2,
    [
      [5.6, -1],
      [5.6, 1.2, 1],
      [4.6, 1.8, 1],
      [4.2, 1]
    ],
    alloy,
    0.1,
    { n: 24 }
  )
  turn(
    [-37, 31, 95],
    2,
    [
      [0, 3.2],
      [2.6, 2.6],
      [4.2, 0.8]
    ],
    lamp,
    1,
    { n: 20 }
  )
  box([3, -54, 95], [21, 6.2, 1.2], 1.1, plastic, 1)
  grid(1, 1, false, false, window, (u, v) => [
    [3 + (u - 0.5) * 36, -54 + (v - 0.5) * 8, 96.35],
    [(u - 0.5) * 36, (v - 0.5) * 8, 1, 0]
  ])
  turn(
    [41, -36, 95],
    2,
    [
      [8.6, -1],
      [8.6, 8, 1],
      [7.8, 9, 1],
      [0, 9.2]
    ],
    alloy,
    0.25,
    { n: 60, rib: (a, z, j) => (j < 2 ? 0.35 * sign(cos(a * 30)) : 0) }
  )
  label([-24, 56, 95.25], [-1, 0, 0], [0, 1, 0], 'model', 0, 0.5)

  const knurl = (n, d) => (a, z, j) => (j > 1 && j < 6 ? d * ss(cos(a * n), -0.35, 0.35) : 0)
  turn(
    [0, 0, 0],
    2,
    [
      [50, 93],
      [50, 99, 1],
      [49, 100, 1],
      [46, 100],
      [46, 103, 0.6],
      [45, 104, 1],
      [41.5, 104.5]
    ],
    alloy,
    0.12,
    { n: 80 }
  )
  turn(
    [0, 0, 0],
    2,
    [
      [41.5, 104],
      [41.5, 117, 0.2],
      [41.5, 118.4, 1]
    ],
    alloy,
    0,
    { n: 80 }
  )
  band(41.62, 105.5, 109.5, 'iris', 0)
  turn(
    [0, 0, 0],
    2,
    [
      [41, 118],
      [43.6, 118.6, 1],
      [43.8, 119.4],
      [43.8, 122],
      [43.8, 125],
      [43.8, 127.4],
      [43.6, 128.2, 1],
      [41, 128.8]
    ],
    alloy,
    0.06,
    { n: 240, rib: knurl(60, -0.7) }
  )
  turn(
    [0, 0, 0],
    2,
    [
      [42, 129],
      [44.4, 129.6, 1],
      [44.6, 131, 0.5],
      [44.6, 136.6, 0.4],
      [44.4, 137.4, 1]
    ],
    alloy,
    0,
    { n: 80 }
  )
  band(44.72, 131.2, 136.4, 'zoomScale', 0)
  turn(
    [0, 0, 0],
    2,
    [
      [44, 137],
      [46.4, 138, 1],
      [46.8, 139.6],
      [46.8, 146],
      [46.8, 153],
      [46.8, 159],
      [46.4, 160.6, 1],
      [44, 161.4]
    ],
    rubber,
    0,
    { n: 288, rib: knurl(48, -1.5) }
  )
  turn(
    [0, 0, 0],
    2,
    [
      [43, 161],
      [45.4, 162, 1],
      [45.6, 163, 0.4],
      [45.6, 169.4, 0.4],
      [45.4, 170.2, 1]
    ],
    alloy,
    0,
    { n: 80 }
  )
  band(45.72, 163.6, 169, 'focusScale', 0)
  turn(
    [0, 0, 0],
    2,
    [
      [45, 170],
      [48.2, 171, 1],
      [48.6, 172.6],
      [48.6, 179],
      [48.6, 185],
      [48.6, 190.6],
      [48.2, 192.2, 1],
      [46, 193]
    ],
    rubber,
    0,
    { n: 288, rib: knurl(36, -1.7) }
  )
  turn(
    [0, 0, 0],
    2,
    [
      [46, 192],
      [49.5, 193.4, 1],
      [50.5, 196],
      [56, 203, 0.6],
      [57.4, 205, 1],
      [57.4, 207, 0.7]
    ],
    alloy,
    0.04,
    { n: 96 }
  )
  turn(
    [0, 0, 0],
    2,
    [
      [57, 205.6],
      [59.4, 206.4, 1],
      [60.2, 209],
      [61.6, 222],
      [63, 234, 0.4],
      [63, 236.6, 1],
      [61.4, 238.2, 1],
      [59.6, 237, 1],
      [58.4, 233],
      [56.2, 222],
      [54.6, 214],
      [54.2, 212.4, 1],
      [50.6, 211.6]
    ],
    rubber,
    0.2,
    { n: 96 }
  )
  turn(
    [0, 0, 0],
    2,
    [
      [52, 212],
      [50.4, 211, 1],
      [50, 209.4],
      [47.2, 209],
      [46.8, 207.8],
      [44.0, 207.4, 0.3],
      [41.4, 206.8, 1],
      [41, 203]
    ],
    alloy,
    0,
    { n: 96 }
  )
  grid(110, 1, false, false, alloy, (u, v) => {
    const a = u * TAU,
      [s, t] = uvOf('rim', u, v),
      r = lerp(44.2, 46.9, v)
    return [
      [r * sin(a), r * cos(a), 207.62 + 0.4 * v],
      [0, 0, s, t]
    ]
  })
  {
    const R = (GLASS.r ** 2 + GLASS.rise ** 2) / (2 * GLASS.rise)
    grid(48, 10, true, false, glass, (u, v) => {
      const a = u * TAU,
        r = GLASS.r * sin((v * PI) / 2)
      return [
        [r * sin(a), r * cos(a), GLASS.f + GLASS.rise - (R - Math.sqrt(R * R - r * r))],
        [r * sin(a), r * cos(a), R, 0]
      ]
    })
  }
  {
    const a = 2.35,
      c = cos(a),
      s = sin(a)
    box([51 * s, 51 * c, 149], [3.2, 3.2, 3.4], 1.4, plastic, 0.5)
    box([57 * s, 57 * c, 149], [4.2, 4.2, 2.6], 1.6, plastic, 0.5)
  }
  box([0, -52, 122], [15, 11, 20], 5, plastic, 1)
  box([0, -45, 146], [7, 6, 8], 3, plastic, 1)

  sweep(
    [
      [2, 56, 84],
      [2, 86, 72],
      [2, 111, 38],
      [2, 117, -10],
      [2, 115, -66],
      [2, 96, -112],
      [2, 60, -124]
    ],
    44,
    20,
    plastic,
    (q, u) => slab(lerp(15, 12.5, sin(u * PI)), lerp(9.5, 7.6, sin(u * PI)))(q),
    0,
    { fix: [1, 0, 0] }
  )
  sweep(
    [
      [2, 106.5, 24],
      [2, 108.8, -10],
      [2, 107.6, -58]
    ],
    18,
    14,
    rubber,
    slab(10.8, 3.4, 3),
    0,
    { fix: [1, 0, 0] }
  )
  box([2, 126.8, -14], [11, 1.6, 19], 1, alloy, 0.3)
  for (const s of [-1, 1]) {
    box([2 + s * 9.6, 130, -14], [1.5, 2.6, 18], 0.8, alloy, 0.3)
    box([2 + s * 7.4, 132, -14], [3.6, 0.9, 18], 0.6, alloy, 0.3)
  }
  for (const [f, y] of [
    [79, 71],
    [-119, 74]
  ])
    for (const s of [-1, 1]) screw([2 + s * 14.1, y, f], 0, s, 2.4)

  const MX = 37,
    MY = 97
  turn(
    [MX, MY, 0],
    2,
    [
      [0, 131],
      [8, 130],
      [14.6, 126.6],
      [18.6, 120],
      [20, 111],
      [20.2, 90],
      [20.2, 60],
      [20.2, 38],
      [19.6, 31],
      [17, 27],
      [11, 26]
    ],
    foam,
    0,
    { n: 40 }
  )
  turn(
    [MX, MY, 0],
    2,
    [
      [11, 30],
      [11.4, 24, 1],
      [11.4, -34, 0.2],
      [11, -38, 1],
      [8, -40, 1],
      [6.4, -46],
      [4, -50],
      [0, -50]
    ],
    alloy,
    0.05,
    { n: 40 }
  )
  turn(
    [MX, MY, -4],
    2,
    [
      [12, -7],
      [16.4, -7, 1],
      [17.6, -5.6, 1],
      [17.6, 5.6, 1],
      [16.4, 7, 1],
      [12, 7]
    ],
    rubber,
    0,
    { n: 48 }
  )
  box([MX - 3, 74, -4], [5.5, 13, 6], 2.5, plastic, 1)
  box([MX - 6, 64, -4], [12, 3.5, 11], 2, plastic, 1)
  turn(
    [MX + 17, MY, -4],
    0,
    [
      [4.2, -2],
      [4.2, 5, 1],
      [3.4, 6, 1],
      [0, 6]
    ],
    alloy,
    0.4,
    { n: 20, rib: (a, z, j) => (j < 2 ? 0.25 * cos(a * 14) : 0) }
  )
  sweep(
    [
      [MX, MY, -48],
      [MX + 1, MY, -60],
      [MX - 1, MY - 7, -74],
      [MX - 5, 78, -82],
      [MX - 9, 68, -79],
      [MX - 10, 60, -74]
    ],
    30,
    8,
    rubber,
    tube(2.3),
    0
  )
  turn(
    [MX - 10, 64, -75],
    1,
    [
      [4.4, -6],
      [4.4, 3, 1],
      [3.2, 5, 1],
      [2.4, 7]
    ],
    alloy,
    0.1,
    { n: 20 }
  )

  const VX = -85,
    VY = 74
  turn(
    [0, VY, 40],
    0,
    [
      [12, -26],
      [14.5, -27, 1],
      [14.5, -46, 1],
      [12.6, -47],
      [12.6, -52],
      [14.5, -53, 1],
      [14.5, -66, 1],
      [12, -70]
    ],
    plastic,
    1,
    { n: 36 }
  )
  box([-34, 66, 40], [14, 10, 16], 5, plastic, 0)
  turn(
    [VX, VY, 0],
    2,
    [
      [0, 84],
      [12, 83.6],
      [17.5, 82.2],
      [20, 79, 1],
      [20.6, 74],
      [21.4, 50, 0.1],
      [21.4, 8, 0.1],
      [20.8, 2, 1],
      [18, 0, 1],
      [17.6, -3],
      [17.6, -46, 0.1],
      [18.4, -48, 1],
      [18.4, -60, 1],
      [16, -62]
    ],
    plastic,
    0.12,
    { n: 44 }
  )
  turn(
    [VX, VY, 0],
    2,
    [
      [16, -61],
      [18.6, -63],
      [15.4, -67],
      [19.6, -71],
      [16.2, -75],
      [20.6, -79],
      [17.4, -83],
      [21, -88],
      [25, -98],
      [29.4, -107, 0.6],
      [31, -111, 1],
      [30.2, -112.8, 1],
      [28, -111.6, 1],
      [23, -101],
      [18.4, -92],
      [16, -88]
    ],
    rubber,
    0.1,
    {
      n: 44,
      squash: (p, a) => [
        p[0] * (p[2] < -88 ? 1 + 0.1 * ss(-p[2], 90, 112) : 1),
        p[1],
        p[2] + (p[2] < -95 ? -5 * ss(-p[2], 95, 112) * max(0, -sin(a)) : 0)
      ]
    }
  )
  turn(
    [VX, VY, 0],
    2,
    [
      [0, -87.5],
      [8, -88],
      [14.5, -89.6],
      [16.2, -90]
    ],
    glass,
    0,
    { n: 32, own: p => [p[0] * 0.5, p[1] * 0.5, 260, 1] }
  )
  turn(
    [VX + 7, VY - 7, 82.6],
    2,
    [
      [5.4, -1],
      [5.4, 1.6, 1],
      [4.4, 2.2, 1],
      [4, 1.2]
    ],
    alloy,
    0.1,
    { n: 24 }
  )
  turn(
    [VX + 7, VY - 7, 82.6],
    2,
    [
      [0, 3.6],
      [2, 3.2],
      [3.3, 2.2],
      [4, 0.6]
    ],
    lamp,
    0,
    { n: 20 }
  )
  turn(
    [VX, VY + 20.6, 58],
    1,
    [
      [2.6, -1],
      [2.6, 1.2, 1],
      [1.6, 2],
      [0, 2.2]
    ],
    lamp,
    0,
    { n: 16 }
  )
  label([VX - 21.6, VY, 29], [0, 0, -1], [0, 1, 0], 'side', 0.12, 0.52)
  sweep(
    [
      [-60, 62, 34],
      [-58, 50, 30],
      [-52, 40, 34],
      [-47, 34, 40]
    ],
    16,
    8,
    rubber,
    tube(2.6),
    0
  )

  box([3, -90, -16], [35, 4.6, 50], 2.4, alloy, 0.18)
  box([38, -91, -24], [8, 2.6, 16], 2, alloy, 0.5)
  for (const f of [-52, 20]) for (const x of [-22, 28]) screw([x, -94.4, f], 1, -1)
  for (const s of [-1, 1]) box([s * 23, -108, TILT.f], [5.2, 17, 16], 5, alloy, 0.12)
  turn(
    [0, TILT.y, TILT.f],
    0,
    [
      [0, -33],
      [9, -33],
      [10.4, -31.6, 1],
      [10.4, -28, 1],
      [7.4, -28],
      [7.4, 28],
      [10.4, 28, 1],
      [10.4, 30, 1]
    ],
    alloy,
    0.8,
    { n: 36 }
  )
  turn(
    [0, TILT.y, TILT.f],
    0,
    [
      [8, 29],
      [14.4, 30, 1],
      [14.8, 31.4],
      [14.8, 36],
      [14.8, 40],
      [14.8, 42.4],
      [14, 43.8, 1],
      [0, 44.4]
    ],
    alloy,
    0.1,
    { n: 120, rib: knurl(24, -1) }
  )
  bone = 1
  box([0, -114, TILT.f], [16, 19, 14], 8, alloy, 0.35)
  turn(
    [0, 0, -6],
    1,
    [
      [17, -126],
      [23, -130, 1],
      [24, -133, 1],
      [24, -140],
      [21.5, -142],
      [21.5, -150],
      [24, -152, 1],
      [24, -160],
      [21.5, -162],
      [21.5, -172],
      [27, -176],
      [30, -182]
    ],
    alloy,
    0.16,
    { n: 48 }
  )
  for (const s of [-1, 1]) {
    turn(
      [s * 27, 0, -24],
      1,
      [
        [3, -122],
        [3, -166]
      ],
      alloy,
      1,
      { n: 16 }
    )
    turn(
      [s * 27, 0, -24],
      1,
      [
        [2, -140],
        [5.2, -141, 1],
        [5.4, -143],
        [5.4, -172],
        [5.2, -176]
      ],
      alloy,
      0.2,
      { n: 20 }
    )
    box([s * 25, -124, -22], [6, 4, 6], 2.5, alloy, 0.12)
  }
  const plate = [
    [24, -176],
    [40, -179],
    [52, -176],
    [56, -170, 1],
    [59, -166.6, 1],
    [63, -167.0, 1],
    [65.4, -170, 1],
    [66, -176, 0.2],
    [70, -181],
    [80, -180],
    [96, -178],
    [112, -182],
    [128, -196]
  ]
  turn([0, 0, -16], 1, plate, alloy, 0.24, {
    n: 72,
    squash: (p, a, r) => {
      const c = cos(a),
        w = c * c,
        over = max(0, r - 66),
        front = c > 0 ? 0.1 : 0.34
      return [p[0], p[1] - w * over * 1.15, (p[2] * (66 + over * front)) / max(66, r)]
    }
  })
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TAU,
      r = 47.5
    turn(
      [r * sin(a), -176.6, -16 + r * cos(a)],
      1,
      [
        [0, 3.6],
        [2.6, 3.4],
        [4, 2.4, 1],
        [4.2, -2]
      ],
      alloy,
      0.6,
      { n: 6 }
    )
  }
  bone = 0
  {
    const A = [
        [47, -60, 34],
        [60, -72, 34],
        [68, -96, 30],
        [66, -128, 24],
        [56, -152, 14],
        [45, -168, 6],
        [42, -178, 2]
      ],
      path = new T.CatmullRomCurve3(
        A.map(p => new T.Vector3(...p)),
        false,
        'centripetal'
      ),
      TURNS = 19,
      N = TURNS * 14,
      pts = [],
      s = new T.Vector3(0, 0, 1),
      n = new T.Vector3()
    for (let i = 0; i <= N; i++) {
      const t = i / N,
        p = path.getPointAt(t),
        d = path.getTangentAt(t)
      s.addScaledVector(d, -s.dot(d)).normalize()
      n.crossVectors(d, s)
      const R = 6.2 * ss(t, 0.09, 0.16) * (1 - ss(t, 0.9, 0.97)),
        a = ss(t, 0.08, 0.98) * TURNS * TAU
      pts.push([
        p.x + (s.x * cos(a) + n.x * sin(a)) * R,
        p.y + (s.y * cos(a) + n.y * sin(a)) * R,
        p.z + (s.z * cos(a) + n.z * sin(a)) * R
      ])
    }
    sweep(pts, N * 1, 7, rubber, tube(2.05), 0, { bones: u => ss(u, 0.1, 0.92) })
    turn(
      [48, -60, 34],
      0,
      [
        [0, 4],
        [4, 4],
        [5.4, 3, 1],
        [5.6, -4, 1],
        [7.4, -4.4, 1],
        [7.4, -8]
      ],
      alloy,
      0.2,
      { n: 24 }
    )
  }

  const g = new T.BufferGeometry()
  g.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      pos.map((v, i) => (i % 3 === 2 ? -v * 0.001 : v * 0.001)),
      3
    )
  )
  g.setIndex(idx)
  g.computeVertexNormals()
  g.setAttribute('aAt', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('aKind', new T.Float32BufferAttribute(kind, 1))
  g.setAttribute('aMark', new T.Float32BufferAttribute(mark, 4))
  g.userData.low = Float32Array.from(low)
  return g
}

export const camGLSL = `
float cmh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float cmh3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float cmn(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(cmh(i),cmh(i+vec2(1,0)),f.x),mix(cmh(i+vec2(0,1)),cmh(i+1.),f.x),f.y);}
float cmn3(vec3 p){vec3 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(mix(cmh3(i),cmh3(i+vec3(1,0,0)),f.x),mix(cmh3(i+vec3(0,1,0)),cmh3(i+vec3(1,1,0)),f.x),f.y),mix(mix(cmh3(i+vec3(0,0,1)),cmh3(i+vec3(1,0,1)),f.x),mix(cmh3(i+vec3(0,1,1)),cmh3(i+1.),f.x),f.y),f.z);}
float cmf(vec3 p){return cmn3(p)*.52+cmn3(p*2.03+7.1)*.28+cmn3(p*4.1+3.7)*.20;}
float cmsee(float px,float size){return 1.-smoothstep(.17,.42,px/size);}
vec2 cmcell(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=vec2(cmh(i+g),cmh(i+g+57.3));float d=dot(g+o-f,g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(vec2(a,b));}
vec2 cmflat(vec3 p,vec3 n){vec3 a=abs(n);return a.x>a.y&&a.x>a.z?p.zy:a.y>a.z?p.xz:p.xy;}
struct CamLook{vec3 c,glow;float r,m,h,ao,glass;};
float cmscratch(vec2 u,float px){float s=0.;for(int k=0;k<3;k++){float a=float(k)*2.17+.55;vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*u,z=vec2(31.,9.),id=floor(q/z);vec2 h=vec2(cmh(id+float(k)*17.),cmh(id+float(k)*31.+5.));if(h.x>.86){vec2 f=fract(q/z)-.5;float len=.12+.34*h.y,line=f.y+(h.y-.5)*.7+f.x*(h.y-.5)*1.1+.5*(h.x-.93)*sin(f.x*5.+h.y*9.);s=max(s,(1.-smoothstep(.004,.012+px*.09,abs(line)))*smoothstep(len,len*.4,abs(f.x))*(.35+.65*h.y));}}return s*smoothstep(.40,.62,cmn(u*.021+3.));}
vec3 cmbarrel(vec2 at,vec3 V){
 vec2 s=-V.xy/max(V.z,.12)*.72;vec3 c=vec3(.0016,.0014,.0020);
 float D[5];D[0]=9.;D[1]=20.;D[2]=33.;D[3]=48.;D[4]=66.;float R[5];R[0]=36.5;R[1]=30.;R[2]=23.;R[3]=16.5;R[4]=12.;
 for(int k=0;k<5;k++){vec2 q=at+s*D[k];float r=length(q),d=r-R[k];
  if(k==3){float a=atan(q.y,q.x),w=6.28318/7.;d=r*cos(mod(a+.3,w)-w*.5)-9.5;if(d>0.&&r<17.){float b=abs(fract((a+.3+r*.05)/w)-.5);return vec3(.020,.019,.021)*(.6+1.1*smoothstep(.02,.0,b))+vec3(.05)*exp(-d*3.);}}
  if(d>0.){float up=.5+.5*q.y/max(r,1.);return mix(vec3(.007),vec3(.024,.023,.026),up)*exp(-d*.05)+vec3(.13,.125,.14)*up*exp(-d*d*3.2)+vec3(.010)*step(.5,fract(d*.55))*cmsee(.3,1.);}
 }
 float r=length(at+s*92.);return c+vec3(.020,.0035,.003)*exp(-r*r*.012);
}
void camLook(int kind,vec3 p,vec3 n,vec4 mark,float px,vec3 V,sampler2D sheet,float rec,out CamLook L){
 L.c=vec3(.5);L.glow=vec3(0.);L.r=.6;L.m=0.;L.h=0.;L.ao=1.;L.glass=0.;vec2 u=cmflat(p,n);
 float big=cmf(p*.022),mid=cmf(p*.085+3.),edge=smoothstep(.25,.95,mark.x),up=smoothstep(.35,.95,n.y);
 float white=0.,red=0.;if(mark.z>=0.&&kind!=${CAM.glass}&&kind!=${CAM.window}&&kind!=${CAM.lamp}){vec2 k=texture(sheet,mark.zw).rg;float wear=smoothstep(.62,.80,mid+.25*cmn(u*.6));white=k.r*(1.-.8*wear);red=k.g*(1.-.8*wear);}
 float dust=up*(.25+.75*smoothstep(.35,.7,big))*(.55+.45*cmn(u*1.7));
 if(kind==${CAM.plastic}){
  vec2 b=cmcell(u*1.15+.4*vec2(cmn(u*.9),cmn(u*.9+7.)));float see=cmsee(px,.9),peb=smoothstep(.03,.30,b.y-b.x),worn=clamp(edge*(.45+.9*mid)+smoothstep(.60,.80,big)*.55,0.,1.);
  vec3 c=mark.y>1.5?vec3(.33,.012,.010):mix(vec3(.040,.040,.043),vec3(.016,.016,.018),mark.y);if(mark.y>.4&&mark.y<.6)c=vec3(.085,.084,.082);
  L.h=.11*peb*see*(1.-.8*worn);L.r=mix(.60,.36,worn)+.08*(1.-peb)*see*(1.-worn);c*=mix(.95,.80+.26*peb,see*(1.-worn));
  float chip=smoothstep(.74,.86,mark.x*(.36+.50*cmn3(p*.13+4.)+.34*cmn3(p*.75)+.12*cmn3(p*2.3)));c=mix(c,vec3(.092,.090,.087),chip*.7);L.r+=.10*chip;
  float sc=cmscratch(u,px)*(1.-.5*mark.y);c=mix(c,vec3(.13,.128,.125),.55*sc);L.h-=.04*sc;
  if(mark.y<.05&&abs(n.x)>.9){
   float y1=min(abs(p.y+57.),abs(p.y-47.));if(p.z<18.&&p.x<56.){float g=1.-smoothstep(.45,.45+max(px,.25),y1);c*=1.-.72*g;L.h-=.5*g;}
   if(p.x<0.&&p.z>-118.&&p.z<-30.&&p.y<-12.&&p.y>-50.){float s=abs(fract(p.z/5.5)-.5)*5.5,e=min(min(p.z+118.,-30.-p.z),min(-12.-p.y,p.y+50.)),g=(1.-smoothstep(1.,1.+max(px,.3),s))*smoothstep(1.,2.,e);c*=1.-.90*g;L.h-=.9*g;L.ao*=1.-.7*g;}
  }
  L.c=c;L.c=mix(L.c,vec3(.17,.140,.105),.34*dust*(1.-worn*.6));L.r=mix(L.r,.92,.5*dust);
  float oil=smoothstep(.55,.75,cmf(p*.05+11.));L.r-=.10*oil*(1.-dust);
 }else if(kind==${CAM.rubber}){
  float bloom=smoothstep(.45,.75,cmf(p*.06+5.));L.c=mix(vec3(.014,.014,.015),vec3(.050,.049,.047),.45*bloom+.35*edge);L.r=.78-.14*edge;L.c=mix(L.c,vec3(.17,.135,.10),.30*dust+.16*smoothstep(.5,.8,mid));L.h=.03*cmn(u*3.)*cmsee(px,.5);
  if(p.z>205.&&length(p.xy)<59.5)L.ao=.55;
 }else if(kind==${CAM.alloy}){
  float t=mark.y,line=cmn(vec2(atan(p.y,p.x)*3.+p.x*.05,p.z*5.)),sc=cmscratch(u,px),bare=max(t,clamp(edge*(.55+.75*mid)*.95+sc*.7,0.,1.)*(.35+.65*smoothstep(.35,.7,mid)));
  L.c=mix(vec3(.018,.018,.020),vec3(.50,.488,.465),bare);L.m=mix(.30,1.,bare);L.r=mix(.40,.27,bare)+.10*mid+.05*line*cmsee(px,.3);L.c=mix(L.c,vec3(.15,.09,.05),.40*bare*smoothstep(.62,.85,cmf(p*.2+9.)));
  L.h=.012*line*cmsee(px,.4);if(mark.z<-10.){vec2 q=mark.zw+20.;float k=min(max(abs(q.x)-.62,abs(q.y)-.13),max(abs(q.y)-.62,abs(q.x)-.13));float s=1.-smoothstep(0.,.08+px*.3,k);L.c*=1.-.92*s;L.h-=.5*s;}
  L.c=mix(L.c,vec3(.17,.140,.105),.30*dust);L.r=mix(L.r,.9,.35*dust);L.m*=1.-.4*dust;
 }else if(kind==${CAM.foam}){
  vec3 q=p*1.35;float a=cmn3(q),b=cmn3(q*2.1+4.),pit=smoothstep(.34,.62,a*.6+b*.4),see=cmsee(px,.8);L.c=mix(vec3(.022),mix(vec3(.004),vec3(.034,.034,.036),pit),see);L.c=mix(L.c,vec3(.13,.108,.08),.45*dust*(.4+.6*pit));L.r=1.;L.h=.42*pit*see;L.ao=mix(.85,.45+.6*pit,see);
 }else if(kind==${CAM.lamp}){
  if(mark.y>.5){L.c=vec3(.42,.40,.36);L.r=.35;}
  else{float hot=pow(clamp(dot(n,V),0.,1.),1.6);L.c=vec3(.20,.006,.004);L.r=.12;L.glow=vec3(7.5,.30,.16)*rec*(.35+1.5*hot);}
 }else if(kind==${CAM.window}){
  L.r=.09;L.c=vec3(.004,.004,.005);
  if(mark.z<.5){
   vec2 q=mark.xy-V.zy/max(abs(V.x),.25)*6.;L.c=vec3(.010,.010,.011);
   for(int k=0;k<2;k++){vec2 c=vec2(k==0?-16.:16.,1.);float r=length(q-c),full=k==0?13.8:9.4,a=atan(q.y-c.y,q.x-c.x);float tape=1.-smoothstep(full-.3,full+.3,r);L.c=mix(L.c,vec3(.026,.016,.011)*(1.+.35*sin(r*9.)*cmsee(px,.7)),tape);float hub=1.-smoothstep(5.6,5.9,r);L.c=mix(L.c,vec3(.20,.198,.19),hub);float hole=1.-smoothstep(3.4,3.7,r-1.1*smoothstep(.6,.9,cos(a*6.)));L.c=mix(L.c,vec3(.006),hole);}
   L.c=mix(L.c,vec3(.19,.185,.17),step(abs(q.y+13.),2.6)*step(abs(q.x),24.)*.8);L.c*=.55;
   vec2 e=vec2(32.,17.)-abs(mark.xy);L.c*=smoothstep(0.,2.5,min(e.x,e.y));
  }else L.c=vec3(.018,.0022,.003);
  float sc=cmscratch(mark.xy*1.3+40.,px);L.r+=.25*sc+.25*smoothstep(.5,.8,mid);L.c+=.03*sc;L.glass=1.;
 }else{
  float r=length(mark.xy);vec3 v=normalize(V);
  if(mark.w>.5)L.c=vec3(.003,.003,.004);else L.c=cmbarrel(mark.xy,v)*(.55+.45*smoothstep(41.,34.,r));
  float smear=smoothstep(.52,.80,cmf(vec3(mark.xy*.06,3.)))*.6+.4*smoothstep(.70,.9,cmn(mark.xy*vec2(.35,.09)+9.));float fleck=smoothstep(.80,.93,cmn(mark.xy*1.4))*smoothstep(.4,.7,cmn(mark.xy*.12+2.));
  L.c+=vec3(.012,.011,.009)*smear+vec3(.05,.045,.036)*fleck;L.r=.05+.16*smear+.4*fleck;L.glass=2.;
 }
 L.c=mix(L.c,vec3(.62,.61,.57),white);L.c=mix(L.c,vec3(.48,.030,.018),red);L.m*=1.-max(white,red);L.r=mix(L.r,.55,max(white,red));
}
vec3 cmcoat(int k,float slant){float s=1.-slant;return k==0?mix(vec3(.36,.16,.62),vec3(.55,.42,.40),s):k==1?mix(vec3(.10,.42,.20),vec3(.45,.40,.16),s):k==2?mix(vec3(.60,.10,.34),vec3(.55,.30,.18),s):mix(vec3(.16,.24,.62),vec3(.22,.45,.42),s);}
vec2 cmghost(int k){return k==0?vec2(132.,.055):k==1?vec2(-74.,.045):k==2?vec2(46.,.050):vec2(-30.,.030);}
`
