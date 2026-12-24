import * as T from 'three'
import { box, soft, cyl, rod, curve, panel, mesh, batch, rng, std, group } from '../engine/model.js'
import { sheet, plate, lathe, bolt, rounded, solid, letters } from '../engine/shape.js'
import { print, centred } from './print.js'

const PI = Math.PI

function drums() {
  const make = (ink, ground) =>
    std(0xffffff, 0.55, 0, {
      map: print(
        96,
        1280,
        (c, w, h) => {
          c.fillStyle = ground
          c.fillRect(0, 0, w, h)
          for (let i = 0; i < 10; i++) {
            centred(c, String(i), w / 2, h - (i + 0.5) * 128 + 6, 'bold 112px Arial Narrow, Arial', ink)
            c.fillStyle = '#0004'
            c.fillRect(0, i * 128 - 1, w, 2)
          }
        },
        { age: 0.5, seed: ink.length + ground.length }
      ).map
    })
  return [make('#ece4cf', '#141414'), make('#8d1d10', '#e6dcc2')]
}

function wheel(g, m, x, y, z, w, digit, turn) {
  const R = 0.047,
    at = digit + 0.5 + turn
  sheet(
    g,
    m,
    1,
    10,
    (u, v) => {
      const a = (v - 0.5) * 2.2
      return [x + (u - 0.5) * w, y + R * Math.sin(a), z - R + R * Math.cos(a)]
    },
    { uv: (u, v) => [u, (at + ((v - 0.5) * 2.2) / 0.628) / 10] }
  ).castShadow = false
}

function dialCard(grade, octane) {
  return (c, w, h) => {
    c.fillStyle = '#d9cfb6'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#8d2616'
    c.fillRect(0, 0, w, h * 0.025)
    c.fillRect(0, h * 0.975, w, h * 0.025)
    centred(c, 'THIS SALE', w * 0.18, h * 0.17, '600 34px Arial', '#26231d', '2px')
    centred(c, '$', w * 0.325, h * 0.245, 'bold 70px Arial', '#26231d')
    centred(c, 'GALLONS', w * 0.18, h * 0.48, '600 34px Arial', '#26231d', '2px')
    centred(c, 'PRICE PER GALLON', w * 0.27, h * 0.77, '600 27px Arial', '#26231d', '1px')
    centred(c, 'INCLUDES ALL TAXES', w * 0.27, h * 0.85, '20px Arial', '#4c463a', '1px')
    centred(c, '¢', w * 0.9, h * 0.8, 'bold 58px Arial', '#26231d')
    centred(c, '10THS', w * 0.945, h * 0.37, '600 20px Arial', '#8d2616')
  }
}

function hull(g, m, rows, n = 28, power = 2.3) {
  const at = v => {
    const k = v * (rows.length - 1),
      i = Math.min(rows.length - 2, k | 0),
      t = k - i,
      q = j => rows[Math.max(0, Math.min(rows.length - 1, j))],
      a = q(i - 1),
      b = q(i),
      c = q(i + 1),
      d = q(i + 2)
    return b.map(
      (_, j) =>
        0.5
        * (2 * b[j]
          + (c[j] - a[j]) * t
          + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t
          + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)
    )
  }
  const bend = x => Math.sign(x) * Math.abs(x) ** (2 / power)
  return sheet(
    g,
    m,
    n,
    (rows.length - 1) * 4,
    (u, v) => {
      const [y, w, d, z] = at(v),
        e = u * PI * 2
      return [w * bend(Math.cos(e)), y, z - d * bend(Math.sin(e))]
    },
    { closed: true }
  )
}

function web(g, m, points, thick, edge, holes = []) {
  const loop = (P, l) => {
    const s = new P()
    s.moveTo(...l[0])
    new T.CatmullRomCurve3(
      l.map(p => new T.Vector3(p[0], p[1], 0)),
      true,
      'centripetal'
    )
      .getPoints(l.length * 4)
      .slice(1, -1)
      .forEach(p => s.lineTo(p.x, p.y))
    s.closePath()
    return s
  }
  const s = loop(T.Shape, points)
  for (const h of holes) s.holes.push(loop(T.Path, h))
  return solid(g, m, s, 0, 0, 0, thick, { edge, ry: -PI / 2 })
}

const hex = (g, m, x, y, z, r, h, axis = 'y') => bolt(g, m, x, y, z, r, axis, h)

function screw(g, m, x, y, z, r, axis = 'x', turn = 0) {
  const s = lathe(
    g,
    m,
    [
      [0, 0.0022],
      [r * 0.55, 0.0019],
      [r * 0.92, 0.0009],
      [r, 0]
    ],
    x,
    y,
    z,
    12,
    'y'
  )
  s.rotation.set(0, 0, axis === 'x' ? (-PI / 2) * Math.sign(x || 1) : 0)
  if (axis === 'z') s.rotation.x = PI / 2
  return s
}

export function nozzle(g, M, x, y, z, grip) {
  const n = group(g, '', x, y, z)
  const way = [
    [0, -0.19, -0.06],
    [0, -0.15, -0.05],
    [0, -0.095, -0.034],
    [0, -0.05, -0.019],
    [0, -0.02, -0.012]
  ]
  curve(n, M.cast, way, 0.0104, 28, 16).castShadow = true
  curve(
    n,
    M.dull,
    [
      [0, -0.1915, -0.0604],
      [0, -0.183, -0.058]
    ],
    0.0112,
    3,
    16
  )
  curve(
    n,
    M.black,
    [
      [0, -0.1922, -0.0606],
      [0, -0.1912, -0.0603]
    ],
    0.0088,
    2,
    14
  )
  mesh(n, new T.CircleGeometry(0.0022, 10), M.black, 0, -0.17, -0.0665).rotation.y = PI
  const coil = []
  for (let i = 0; i <= 150; i++) {
    const t = i / 150,
      a = t * PI * 22
    coil.push([0.0129 * Math.cos(a), -0.052 - 0.062 * t, -0.0195 - 0.0185 * t + 0.0129 * Math.sin(a)])
  }
  curve(n, M.dull, coil, 0.0014, 300, 5)
  lathe(
    n,
    M.black,
    [
      [0.011, -0.004],
      [0.029, -0.007],
      [0.031, -0.004],
      [0.03, -0.001],
      [0.012, 0.003]
    ],
    0,
    -0.047,
    -0.0185,
    28
  ).rotation.x = 0.28
  hex(n, M.dull, 0, -0.034, -0.0155, 0.0195, 0.013).rotation.x = 0.2
  lathe(
    n,
    M.dull,
    [
      [0.0155, 0],
      [0.0185, 0.001],
      [0.0185, 0.004],
      [0.0155, 0.005]
    ],
    0,
    -0.0265,
    -0.013,
    24
  )
  hull(n, M.cast, [
    [-0.026, 0.0165, 0.0165, -0.012],
    [-0.016, 0.0205, 0.022, -0.008],
    [0.004, 0.0255, 0.03, -0.003],
    [0.03, 0.03, 0.0355, 0.001],
    [0.054, 0.029, 0.0345, 0.003],
    [0.076, 0.0225, 0.027, 0.003],
    [0.094, 0.0185, 0.0205, 0.003],
    [0.13, 0.018, 0.019, 0.003],
    [0.16, 0.0195, 0.0205, 0.003],
    [0.176, 0.0195, 0.0205, 0.003]
  ]).castShadow = true
  web(
    n,
    M.cast,
    [
      [0.011, -0.022],
      [0.025, -0.004],
      [0.0345, 0.018],
      [0.0395, 0.036],
      [0.0385, 0.056],
      [0.0305, 0.078],
      [0.02, 0.09],
      [0, 0.09],
      [-0.018, 0.088],
      [-0.029, 0.07],
      [-0.034, 0.04],
      [-0.0325, 0.014],
      [-0.028, -0.012],
      [-0.012, -0.026]
    ],
    0.003,
    0.0009
  )
  for (const s of [-1, 1]) {
    letters(n, M.cast, 'MESA', s * 0.029, 0.031, 0.002, 0.0078, 0.0008, {
      ry: (s * PI) / 2,
      space: 0.0008,
      edge: 0.0003
    })
    letters(n, M.cast, '1-A  UL', s * 0.0288, 0.018, 0.001, 0.0046, 0.0006, {
      ry: (s * PI) / 2,
      space: 0.0005,
      edge: 0.0002
    })
    lathe(
      n,
      M.forged,
      [
        [0, 0.0065],
        [0.0085, 0.006],
        [0.0098, 0.0045],
        [0.0098, -0.004]
      ],
      s * 0.0265,
      0.056,
      0.004,
      20,
      'x'
    ).scale.x = s
    box(n, M.black, s * 0.0329, 0.056, 0.004, 0.0009, 0.0022, 0.013)
    screw(n, M.dull, s * 0.0245, 0.004, 0.01, 0.0036)
    screw(n, M.dull, s * 0.0215, 0.076, 0.012, 0.0032)
  }
  lathe(
    n,
    M.forged,
    [
      [0, 0.024],
      [0.012, 0.0235],
      [0.0145, 0.021],
      [0.0145, 0.01],
      [0.0195, 0.008],
      [0.0195, 0]
    ],
    0,
    0.036,
    0.031,
    24,
    'z'
  )
  hex(n, M.dull, 0, 0.036, 0.057, 0.0085, 0.007, 'z')
  web(
    n,
    M.cast,
    [
      [-0.012, -0.02],
      [-0.045, 0.008],
      [-0.08, 0.036],
      [-0.097, 0.074],
      [-0.095, 0.122],
      [-0.074, 0.16],
      [-0.036, 0.181],
      [-0.004, 0.184],
      [0.004, 0.18],
      [0.002, 0.17],
      [-0.03, 0.169],
      [-0.06, 0.151],
      [-0.0815, 0.119],
      [-0.083, 0.08],
      [-0.07, 0.05],
      [-0.04, 0.027],
      [-0.02, 0.012]
    ],
    0.0135,
    0.0042
  ).castShadow = true
  for (const s of [-1, 1])
    lathe(
      n,
      M.forged,
      [
        [0, 0.004],
        [0.0052, 0.0036],
        [0.0062, 0.002],
        [0.0062, 0]
      ],
      s * 0.0066,
      0.176,
      -0.018,
      14,
      'x'
    ).scale.x = s
  web(
    n,
    M.forged,
    [
      [-0.022, 0.044],
      [-0.033, 0.04],
      [-0.044, 0.052],
      [-0.055, 0.078],
      [-0.063, 0.108],
      [-0.0665, 0.14],
      [-0.0625, 0.148],
      [-0.0575, 0.144],
      [-0.055, 0.112],
      [-0.047, 0.084],
      [-0.036, 0.062],
      [-0.024, 0.056]
    ],
    0.0165,
    0.003
  )
  web(
    n,
    M.dull,
    [
      [-0.06, 0.132],
      [-0.066, 0.141],
      [-0.074, 0.137],
      [-0.0755, 0.132],
      [-0.0785, 0.134],
      [-0.0805, 0.128],
      [-0.0835, 0.129],
      [-0.085, 0.122],
      [-0.082, 0.118],
      [-0.072, 0.124]
    ],
    0.0045,
    0.001
  )
  for (const s of [-1, 1])
    lathe(
      n,
      M.dull,
      [
        [0, 0.003],
        [0.0042, 0.0026],
        [0.0048, 0]
      ],
      s * 0.0086,
      0.05,
      -0.032,
      12,
      'x'
    ).scale.x = s
  const rows = [[0.09, 0.0205, 0.0225, 0.003]]
  for (let i = 0; i <= 20; i++) {
    const t = i / 20
    rows.push([
      0.092 + 0.076 * t,
      0.0222 + 0.0011 * Math.cos(i * PI) * (i > 1 && i < 19) + 0.0018 * (t < 0.08 || t > 0.92),
      0.0238 + 0.0013 * Math.cos(i * PI) * (i > 1 && i < 19) + 0.0018 * (t < 0.08 || t > 0.92),
      0.003
    ])
  }
  rows.push([0.17, 0.0195, 0.021, 0.003])
  hull(n, grip, rows, 24, 2.2)
  hex(n, M.dull, 0, 0.18, 0.003, 0.0205, 0.012)
  lathe(
    n,
    M.forged,
    [
      [0.015, -0.001],
      [0.0172, 0],
      [0.0172, 0.005],
      [0.015, 0.0065]
    ],
    0,
    0.187,
    0.003,
    24
  )
  hex(n, M.dull, 0, 0.1995, 0.003, 0.0195, 0.0115)
  crimp(n, M, [0, 0.205, 0.003], [0, 0.233, 0.004])
  return n
}

export function crimp(g, M, a, b, r = 0.0178) {
  const p = new T.Vector3(...a),
    q = new T.Vector3(...b),
    L = p.distanceTo(q),
    rows = [
      [r * 0.82, 0],
      [r * 0.98, 0.0015]
    ]
  for (let i = 0; i < 4; i++) {
    const y = L * (0.12 + 0.21 * i)
    rows.push([r, y], [r * 0.93, y + L * 0.045], [r * 0.93, y + L * 0.1], [r, y + L * 0.15])
  }
  rows.push([r * 1.03, L * 0.97], [r * 0.86, L])
  const o = lathe(g, M.dull, rows, ...a, 22)
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), q.sub(p).normalize())
  return o
}

export function hoseLine(g, M, points, r = 0.0148, n = 190) {
  const o = curve(g, M.hose, points, r, n, 16),
    uv = o.geometry.attributes.uv,
    L = o.geometry.parameters.path.getLength() / 0.95
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * L)
  o.castShadow = true
  return o
}

export function pumpParts(A) {
  const M = A.mat
  if (M.drums) return
  M.drums = drums()
  const skin = ink =>
    print(
      2048,
      256,
      (c, w, h) => {
        const r = rng(77)
        c.fillStyle = ink ? '#23211f' : '#808080'
        c.fillRect(0, 0, w, h)
        for (let i = -6; i < 150; i++) {
          c.strokeStyle = ink ? 'rgba(0,0,0,.07)' : 'rgba(40,40,40,.55)'
          c.lineWidth = 2.2
          c.beginPath()
          c.moveTo(i * 14, 0)
          c.lineTo(i * 14 + 42, h)
          c.stroke()
          c.strokeStyle = ink ? 'rgba(255,240,220,.015)' : 'rgba(190,190,190,.40)'
          c.beginPath()
          c.moveTo(i * 14 + 4, 0)
          c.lineTo(i * 14 + 46, h)
          c.stroke()
        }
        if (ink) {
          c.save()
          c.translate(60, h * 0.5)
          c.font = 'bold 44px Arial Narrow, Arial'
          c.fillStyle = 'rgba(203,178,92,.62)'
          c.textBaseline = 'middle'
          c.fillText('MESA FLEX   3/4 IN  GASOLINE HOSE   50 PSI   7-71', 0, 0)
          c.restore()
          for (let i = 0; i < 900; i++) {
            c.fillStyle = r() < 0.6 ? 'rgba(30,28,26,.75)' : 'rgba(24,22,20,.5)'
            c.fillRect(60 + r() * 1160, h * 0.5 - 30 + r() * 58, 1 + r() * 7, 1 + r() * 4)
          }
        }
        for (let i = 0; i < 260; i++) {
          const x = r() * w,
            y = r() * h,
            l = 6 + r() ** 3 * 120
          c.strokeStyle = ink
            ? `rgba(${(120 + 60 * r()) | 0},${(108 + 50 * r()) | 0},${(92 + 40 * r()) | 0},${0.05 + 0.22 * r() * r()})`
            : `rgba(20,20,20,${0.2 + 0.4 * r()})`
          c.lineWidth = 0.8 + 2.4 * r() * r()
          c.beginPath()
          c.moveTo(x, y)
          c.lineTo(x + l, y + (r() - 0.5) * 10)
          c.stroke()
        }
        if (ink)
          for (let i = 0; i < 60; i++) {
            const x = r() * w,
              y = r() * h,
              q = 20 + 90 * r(),
              G = c.createRadialGradient(x, y, 0, x, y, q)
            G.addColorStop(0, `rgba(142,122,96,${0.05 + 0.13 * r()})`)
            G.addColorStop(1, 'rgba(142,122,96,0)')
            c.fillStyle = G
            c.fillRect(x - q, y - q, 2 * q, 2 * q)
          }
      },
      { age: 0, seed: 5 }
    ).map
  const map = skin(true)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.needsUpdate = true
  M.hose = std(0xffffff, 0.66, 0, { map })
  M.pumpRun = print(
    384,
    1024,
    (c, w, h) => {
      const r = rng(31)
      for (let i = 0; i < 70; i++) {
        const x = w * (0.5 + 0.42 * (r() + r() + r() - 1.5)),
          y = r() ** 2 * h * 0.3,
          l = h * (0.12 + 0.8 * r() * r()),
          k = 1.5 + 9 * r() * r(),
          G = c.createLinearGradient(0, y, 0, y + l)
        G.addColorStop(0, 'rgba(34,24,14,0)')
        G.addColorStop(0.12, `rgba(34,24,14,${0.1 + 0.3 * r()})`)
        G.addColorStop(1, 'rgba(48,34,20,0)')
        c.fillStyle = G
        c.beginPath()
        c.moveTo(x - k, y)
        let q = x
        for (let j = 1; j <= 12; j++) {
          q += (r() - 0.5) * 2.4
          c.lineTo(q - k * (1 - j / 14), y + (l * j) / 12)
        }
        for (let j = 12; j >= 0; j--) c.lineTo(q + k * (1 - j / 14), y + (l * j) / 12)
        c.fill()
      }
    },
    { clear: true, age: 0, seed: 3, rough: 0.42 }
  )
}

export function pump(
  A,
  name,
  x,
  z,
  { grade = 'REGULAR', octane = '87', red = true, side = 1, seed = 1 } = {}
) {
  pumpParts(A)
  const { mat: M } = A,
    g = A.object(name, 'Pumps', x, 0.19, z).body,
    r = rng(seed * 391 + 17),
    W = 0.7,
    D = 0.46,
    skin = red ? M.pumpRed : M.pumpTeal
  soft(g, M.dark, 0, 0.035, 0, W + 0.05, 0.07, D + 0.05, 0.012)
  for (const a of [-1, 1])
    for (const b of [-1, 1]) bolt(g, M.steel, a * (W / 2 + 0.008), 0.078, b * (D / 2 + 0.008), 0.012)
  box(g, M.black, 0, 0.55, 0, W - 0.05, 0.94, D - 0.045)
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      soft(g, M.pumpSteel, a * (W / 2 - 0.02), 0.545, b * (D / 2 - 0.02), 0.04, 0.95, 0.04, 0.012)
  for (const ry of [0, PI]) {
    const f = group(g, '', 0, 0, 0, ry),
      k = ry ? 1 : 0
    const door = plate(f, skin, 0, 0.335, D / 2 - 0.006, W - 0.09, 0.505, 0.016, {
      r: 0.012,
      edge: 0.005,
      holes: [[0, -0.17, 0.4, 0.075, 0.004]]
    })
    for (let i = 0; i < 5; i++) {
      const l = box(f, skin, 0, 0.1445 + i * 0.0165, D / 2 - 0.006, 0.4, 0.017, 0.0025)
      l.rotation.x = -0.75
    }
    plate(f, M.pumpWhite, 0, 0.775, D / 2 - 0.006, W - 0.09, 0.355, 0.016, { r: 0.012, edge: 0.005 })
    box(f, M.brushed, 0, 0.5935, D / 2 - 0.002, W - 0.086, 0.012, 0.012)
    const lock = cyl(f, M.chrome, 0.265, 0.545, D / 2 + 0.004, 0.013, 0.01, 0.013, 16)
    lock.rotation.x = PI / 2
    box(f, M.black, 0.265, 0.545, D / 2 + 0.0095, 0.002, 0.01, 0.002)
    plate(f, M.dull, -0.255, 0.545, D / 2 + 0.003, 0.075, 0.03, 0.008, {
      r: 0.013,
      holes: [[0, 0, 0.055, 0.014, 0.007]]
    })
    for (const a of [-1, 1])
      for (const y of [0.115, 0.555, 0.625, 0.93])
        bolt(f, M.dull, a * 0.292, y, D / 2 + 0.0025, 0.005, 'z', 0.003)
    const badge = print(
      1024,
      512,
      (c, w, h) => {
        centred(c, 'Mesa', w / 2, h * 0.4, 'italic bold 270px Georgia', '#a02a18')
        c.fillStyle = '#a02a18'
        c.fillRect(w * 0.2, h * 0.7, w * 0.6, 9)
        centred(c, grade, w / 2, h * 0.86, 'bold 92px Arial', '#2a2722', '20px')
      },
      { clear: true, age: 0.8, seed: seed + k }
    )
    panel(f, badge, -0.045, 0.785, D / 2 + 0.0035, 0.42, 0.21)
    if (!ry && (seed === 2 || seed === 3)) {
      const out = seed === 3,
        n = panel(
          f,
          print(
            512,
            384,
            (c, w, h) => {
              c.fillStyle = out ? '#a8865c' : '#ddd6bf'
              c.fillRect(0, 0, w, h)
              const hand = 'Ink Free, Segoe Print, Bradley Hand, cursive'
              c.save()
              c.translate(w / 2, h / 2)
              c.rotate(-0.025)
              ;(out
                ? [
                    ['OUT OF', -78, 104],
                    ['ORDER', 50, 116]
                  ]
                : [
                    ['PLEASE', -104, 72],
                    ['PAY FIRST', -10, 84],
                    ['after dark  - Ray', 92, 54]
                  ]
              ).forEach(([t, y, s]) => {
                for (const d of [0, 1.6, 3])
                  centred(c, t, d - 1, y + d * 0.6, 'bold ' + s + 'px ' + hand, out ? '#1d1712' : '#23304e')
              })
              c.restore()
              c.fillStyle = 'rgba(214,200,150,.75)'
              c.fillRect(w * 0.38, 0, w * 0.22, 34)
            },
            { seed: 71 + seed, age: 0.7, rough: 0.95 }
          ),
          out ? 0.02 : 0.13,
          out ? 1.18 : 1.14,
          D / 2 + (out ? 0.03 : 0.024),
          out ? 0.36 : 0.22,
          out ? 0.27 : 0.165
        )
      n.rotation.z = out ? 0.035 : -0.05
    }
    panel(
      f,
      print(
        256,
        320,
        (c, w, h) => {
          c.fillStyle = '#e0b22a'
          c.fillRect(0, 0, w, h)
          c.strokeStyle = '#1b1a17'
          c.lineWidth = 9
          c.strokeRect(12, 12, w - 24, h - 24)
          centred(c, octane, w / 2, h * 0.43, 'bold 150px Arial', '#1b1a17')
          centred(c, 'MINIMUM OCTANE', w / 2, h * 0.72, 'bold 22px Arial', '#1b1a17')
          centred(c, 'RATING (R+M)/2', w / 2, h * 0.81, 'bold 21px Arial', '#1b1a17')
        },
        { seed: seed * 3 + k, age: 0.6 }
      ),
      0.235,
      0.83,
      D / 2 + 0.0032,
      0.08,
      0.1,
      0
    ).rotation.z = 0.03 * (r() - 0.5)
    panel(
      f,
      print(
        512,
        220,
        (c, w, h) => {
          c.fillStyle = '#cfc7b2'
          c.fillRect(0, 0, w, h)
          c.fillStyle = '#8d1d10'
          c.fillRect(0, 0, w, 56)
          centred(c, 'STOP ENGINE  ·  NO SMOKING', w / 2, 29, 'bold 29px Arial', '#efe7d2')
          c.fillStyle = '#38342c'
          c.font = '22px Arial'
          c.textAlign = 'left'
          ;[
            'It is unlawful to dispense gasoline into',
            'any portable container unless it is',
            'approved and marked as required.'
          ].forEach((t, i) => c.fillText(t, 24, 92 + i * 38))
        },
        { seed: seed * 5 + k, age: 0.7 }
      ),
      0.17,
      0.655,
      D / 2 + 0.0032,
      0.2,
      0.086
    )
    panel(
      f,
      print(
        256,
        256,
        (c, w) => {
          c.beginPath()
          c.arc(128, 128, 120, 0, 7)
          c.fillStyle = '#2f6f8a'
          c.fill()
          c.strokeStyle = '#efe7d2'
          c.lineWidth = 7
          c.beginPath()
          c.arc(128, 128, 104, 0, 7)
          c.stroke()
          centred(c, '73', 128, 122, 'bold 96px Arial', '#efe7d2')
          centred(c, 'WEIGHTS & MEASURES', 128, 56, 'bold 17px Arial', '#efe7d2')
          centred(c, 'TESTED  ·  SEALED', 128, 196, 'bold 19px Arial', '#efe7d2')
        },
        { clear: true, seed: seed * 9 + k, age: 0.2 }
      ),
      -0.262,
      0.905,
      D / 2 + 0.0036,
      0.052,
      0.052
    ).castShadow = false
    plate(f, M.dull, 0.235, 0.115, D / 2 + 0.003, 0.105, 0.04, 0.002, { r: 0.004, edge: 0.0005 })
    panel(
      f,
      print(
        512,
        196,
        (c, w, h) => {
          centred(c, 'MESA MEASURING PUMP CO.', w / 2, 48, 'bold 31px Arial', '#1b1a18')
          centred(c, 'MODEL 1172-B    SERIAL ' + (40218 + seed * 173), w / 2, 102, '26px Arial', '#1b1a18')
          centred(c, '115 V    60 CY    1/3 HP', w / 2, 152, '26px Arial', '#1b1a18')
        },
        { clear: true, seed: seed * 11, age: 0.2 }
      ),
      0.235,
      0.115,
      D / 2 + 0.0045,
      0.1,
      0.037
    ).castShadow = false
    const y = 1.245
    box(f, M.brushed, 0, 0.985, D / 2 - 0.028, W - 0.03, 0.045, 0.05)
    plate(f, M.pumpBlack, 0, y, D / 2 + 0.002, W - 0.01, 0.45, 0.03, {
      r: 0.022,
      edge: 0.006,
      holes: [[0, 0, 0.592, 0.352, 0.016]],
      steps: 6
    })
    plate(f, M.chrome, 0, y, D / 2 + 0.019, 0.616, 0.376, 0.012, {
      r: 0.02,
      edge: 0.0045,
      holes: [[0, 0, 0.58, 0.34, 0.012]],
      steps: 6
    })
    const card = std(0xffffff, 0.62, 0, {
      map: print(1024, 600, dialCard(grade, octane), { seed: seed * 7 + k, age: 0.6 }).map,
      emissive: 0xffe9c4,
      emissiveIntensity: 0.16
    })
    card.emissiveMap = card.map
    const holes = [],
      cells = []
    const row = (cy, x0, n, w, lead, value) => {
      const s = String(value).padStart(n, '0')
      for (let i = 0; i < n; i++) {
        const cx = x0 + i * (w + 0.012) + (i >= lead ? 0.016 : 0)
        holes.push([cx, cy, w, 0.074, 0.004])
        cells.push([cx, cy, w, +s[i], i === n - 1])
      }
    }
    row(0.088, -0.055, 4, 0.058, 2, ((seed * 317) % 3900) + 200)
    row(-0.014, -0.055, 4, 0.058, 2, ((seed * 173) % 1900) + 120)
    row(-0.112, 0.085, 3, 0.04, 3, [659, 729, 599][seed % 3])
    const shape = rounded(0.586, 0.346, 0.01)
    for (const [a, b, w, h, q] of holes) shape.holes.push(rounded(w, h, q, a, b, T.Path))
    const geo = new T.ShapeGeometry(shape, 4),
      p = geo.attributes.position,
      uv = geo.attributes.uv
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 0.586 + 0.5, p.getY(i) / 0.346 + 0.5)
    mesh(f, geo, card, 0, y, D / 2 - 0.01).castShadow = false
    if (A.film?.hose && name === 'Pump 2' && !ry) {
      const live = group(f, 'Register')
      live.userData.articulated = true
      A.register = cells.map(([a, b, w, d], i) => {
        const m = M.drums[i > 7 ? 1 : 0].clone()
        m.map = m.map.clone()
        m.map.wrapT = T.RepeatWrapping
        m.map.needsUpdate = true
        wheel(live, m, a, y + b, D / 2 - 0.013, w - 0.003, 0, 0)
        return m
      })
      A.registerStart = cells.map(c => c[3])
    } else
      cells.forEach(([a, b, w, d, last], i) =>
        wheel(
          f,
          M.drums[i > 7 ? 1 : 0],
          a,
          y + b,
          D / 2 - 0.013,
          w - 0.003,
          d,
          last ? (r() - 0.5) * 0.55 : (r() - 0.5) * 0.05
        )
      )
    for (const [a, b] of [
      [0.046, 0.053],
      [0.046, -0.049]
    ])
      mesh(f, new T.CircleGeometry(0.005, 10), M.black, a + 0.0145, y + b, D / 2 - 0.0085)
    const pane = panel(f, M.dialGlass, 0, y, D / 2 + 0.017, 0.584, 0.344)
    pane.renderOrder = 2
    plate(f, M.brushed, 0, 1.555, D / 2 - 0.012, W - 0.004, 0.165, 0.022, {
      r: 0.012,
      edge: 0.004,
      holes: [[0, 0, 0.63, 0.115, 0.008]]
    })
    panel(f, A.pumpSign[red ? 0 : 1], 0, 1.555, D / 2 - 0.014, 0.636, 0.121)
  }
  box(g, M.dark, 0, 1.555, 0, W - 0.03, 0.15, D - 0.07)
  soft(g, M.pumpBlack, 0, 1.245, 0, W - 0.016, 0.446, D - 0.03, 0.02)
  sheet(g, M.brushed, 8, [0, 0.12, 0.5, 0.88, 1], (u, v) => [
    (u - 0.5) * (W + 0.03),
    1.648 + 0.014 * Math.sin(PI * v) + (v === 0 || v === 1 ? -0.022 : 0),
    (v - 0.5) * (D + 0.03)
  ])
  for (const a of [-1, 1]) soft(g, M.brushed, a * (W / 2 + 0.01), 1.632, 0, 0.008, 0.03, D + 0.026, 0.003)
  for (const s of [-1, 1]) {
    box(g, M.pumpSteel, s * (W / 2 - 0.014), 0.545, 0, 0.016, 0.94, D - 0.08)
    for (let i = 0; i < 9; i++)
      soft(g, M.pumpSteel, s * (W / 2 - 0.004), 0.6, -0.152 + i * 0.038, 0.012, 0.76, 0.017, 0.005)
    box(g, M.brushed, s * (W / 2 - 0.01), 1.555, 0, 0.02, 0.158, D - 0.03)
    plate(g, M.dull, s * (W / 2 + 0.0015), 0.155, 0, 0.24, 0.085, 0.006, { ry: (s * PI) / 2, r: 0.008 })
    for (const a of [-1, 1]) bolt(g, M.dull, s * (W / 2 + 0.005), 0.155, a * 0.105, 0.006, 'x', 0.004)
  }
  const s = side,
    X = (e, d) => e * (W / 2 + d),
    turned = e => ({ ry: (e * PI) / 2 })
  for (const e of [-1, 1]) {
    plate(g, M.pumpBlack, X(e, -0.001), 1.245, 0, 0.408, 0.424, 0.014, {
      ...turned(e),
      r: 0.02,
      edge: 0.004,
      steps: 6
    })
    for (const a of [-1, 0, 1])
      for (const b of [-1, 1]) screw(g, M.dull, X(e, 0.006), 1.245 + b * 0.196, a * 0.186, 0.0056)
    for (const b of [-1, 1]) screw(g, M.dull, X(e, 0.006), 1.245, b * 0.19, 0.0056)
    for (const a of [-1, 1])
      for (let i = 0; i < 5; i++) screw(g, M.dull, X(e, -0.004), 0.165 + i * 0.195, a * 0.193, 0.0052)
    soft(g, M.brushed, X(e, -0.004), 1.0275, 0, 0.016, 0.012, D - 0.05, 0.003)
    soft(g, M.brushed, X(e, -0.004), 1.462, 0, 0.016, 0.01, D - 0.05, 0.003)
  }
  {
    const e = -s,
      o = turned(e)
    plate(g, M.pumpBlack, X(e, 0.008), 1.235, 0.02, 0.225, 0.27, 0.008, { ...o, r: 0.01, edge: 0.0025 })
    for (const y of [1.15, 1.32]) cyl(g, M.dull, X(e, 0.0125), y, 0.02 + 0.1165, 0.0052, 0.046, 0.0052, 12)
    const lock = lathe(
      g,
      M.chrome,
      [
        [0, 0.007],
        [0.0095, 0.0065],
        [0.0115, 0.004],
        [0.0115, 0]
      ],
      X(e, 0.011),
      1.235,
      -0.066,
      20,
      'x'
    )
    lock.scale.x = e
    box(g, M.black, X(e, 0.0182), 1.235, -0.066, 0.0006, 0.009, 0.002)
    curve(
      g,
      M.dull,
      [
        [X(e, 0.013), 1.262, -0.07],
        [X(e, 0.022), 1.255, -0.08],
        [X(e, 0.02), 1.238, -0.086],
        [X(e, 0.014), 1.225, -0.082]
      ],
      0.0008,
      16,
      5
    )
    lathe(
      g,
      M.forged,
      [
        [0, 0.002],
        [0.006, 0.0018],
        [0.0065, 0],
        [0, -0.001]
      ],
      X(e, 0.018),
      1.222,
      -0.083,
      14,
      'x'
    )
    panel(
      g,
      print(
        320,
        420,
        (c, w, h) => {
          c.fillStyle = '#d5caa8'
          c.fillRect(0, 0, w, h)
          c.fillStyle = '#2f4a72'
          c.fillRect(0, 0, w, 70)
          centred(c, 'INSPECTED', w / 2, 37, 'bold 40px Arial', '#eee6cd')
          c.fillStyle = '#3b3830'
          c.font = '23px Arial'
          c.textAlign = 'left'
          ;['DATE', 'METER', 'BY'].forEach((t, i) => {
            c.fillText(t, 22, 120 + i * 52)
            c.fillRect(100, 124 + i * 52, w - 122, 2)
          })
          ;[
            ['4-12-73', 118],
            ['OK', 170],
            ['R. Tully', 222]
          ].forEach(([t, y]) =>
            centred(c, t, 205, y - 10, 'italic 34px Segoe Script, Segoe Print, cursive', '#28345c')
          )
          centred(c, 'DO NOT REMOVE', w / 2, h - 44, 'bold 27px Arial', '#8d1d10')
        },
        { seed: seed * 13, age: 0.7 }
      ),
      X(e, 0.0128),
      1.285,
      0.05,
      0.062,
      0.082,
      (e * PI) / 2
    ).castShadow = false
  }
  const h = group(g, '', s * (W / 2), 0, 0.03),
    flat = turned(s)
  plate(h, M.pumpSteel, s * 0.0085, 1.165, 0, 0.158, 0.3, 0.004, { ...flat, r: 0.01, edge: 0.0012 })
  for (const a of [-1, 1])
    for (const b of [-1, 1]) screw(h, M.dull, s * 0.0105, 1.165 + b * 0.138, a * 0.068, 0.0044)
  const scoop = (k, m) =>
    sheet(h, m, 26, [0, 0.03, 0.12, 0.5, 0.85, 1], (u, v) => {
      const a = PI * (u - 0.5),
        w = (0.04 + 0.017 * v + 0.004 * v * v) * k,
        d = (0.066 + 0.018 * v) * k
      return [
        s * (0.008 + d * Math.max(0, Math.cos(a)) ** 0.72),
        (k < 1 ? 0.963 : 0.96) + 0.142 * v - 0.03 * v * Math.cos(a),
        -0.044 + w * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.82
      ]
    })
  scoop(1, M.pumpBlack).castShadow = true
  scoop(0.94, M.black)
  {
    const rim = []
    for (let i = 0; i <= 26; i++) {
      const a = PI * (i / 26 - 0.5)
      rim.push([
        s * (0.008 + 0.0825 * Math.max(0, Math.cos(a)) ** 0.72),
        1.103 - 0.03 * Math.cos(a),
        -0.044 + 0.0615 * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.82
      ])
    }
    curve(h, M.brushed, rim, 0.0028, 60, 8)
    const base = new T.Shape()
    for (let i = 0; i <= 20; i++) {
      const a = PI * (i / 20 - 0.5),
        x = 0.008 + 0.066 * Math.max(0, Math.cos(a)) ** 0.72,
        z = 0.04 * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.82
      i ? base.lineTo(z, x) : base.moveTo(z, x)
    }
    const fl = mesh(h, new T.ShapeGeometry(base), M.black, 0, 0.962, -0.044)
    fl.rotation.set(PI / 2, 0, 0)
    if (s < 0) fl.scale.y = -1
  }
  for (const a of [-1, 1]) screw(h, M.dull, s * 0.0112, 1.088, -0.044 + a * 0.07, 0.0044)
  for (const a of [-1, 1])
    curve(
      h,
      M.forged,
      [
        [s * 0.008, 1.232, -0.052 + a * 0.013],
        [s * 0.04, 1.23, -0.052 + a * 0.013],
        [s * 0.074, 1.234, -0.052 + a * 0.012],
        [s * 0.088, 1.25, -0.052 + a * 0.011]
      ],
      0.0045,
      16,
      8
    )
  plate(h, M.forged, s * 0.0125, 1.232, -0.052, 0.05, 0.026, 0.006, { ...flat, r: 0.006, edge: 0.0015 })
  plate(h, M.brushed, s * 0.0115, 1.375, -0.03, 0.19, 0.062, 0.005, { ...flat, r: 0.008, edge: 0.0014 })
  for (const a of [-1, 1]) screw(h, M.dull, s * 0.014, 1.375, -0.03 + a * 0.086, 0.004)
  panel(
    h,
    print(
      640,
      208,
      (c, w, h) => {
        c.fillStyle = '#8d1d10'
        c.fillRect(0, 0, w, h)
        c.strokeStyle = '#e9dfc6'
        c.lineWidth = 5
        c.strokeRect(9, 9, w - 18, h - 18)
        centred(c, 'LIFT LEVER', w * 0.36, h * 0.33, 'bold 52px Arial', '#efe7d2')
        centred(c, 'TO START PUMP', w * 0.36, h * 0.66, 'bold 37px Arial', '#efe7d2')
        centred(c, 'ON', w * 0.86, h * 0.25, 'bold 40px Arial', '#efe7d2')
        centred(c, 'OFF', w * 0.86, h * 0.78, 'bold 40px Arial', '#efe7d2')
      },
      { seed: seed * 17, age: 0.85 }
    ),
    s * 0.0142,
    1.375,
    -0.03,
    0.156,
    0.05,
    (s * PI) / 2
  ).castShadow = false
  {
    const z = -0.03 - s * 0.092 * 0 + 0.112,
      l = group(h, '', s * 0.012, 1.375, z)
    lathe(
      l,
      M.forged,
      [
        [0, 0.03],
        [0.012, 0.029],
        [0.015, 0.026],
        [0.015, 0.006],
        [0.021, 0.004],
        [0.021, 0]
      ],
      0,
      0,
      0,
      22,
      'x'
    ).scale.x = s
    const arm = soft(l, M.cast, s * 0.025, -0.047, 0.006, 0.012, 0.1, 0.021, 0.005)
    arm.rotation.x = -0.12
    const knob = soft(l, M.gripRed, s * 0.027, -0.096, 0.012, 0.02, 0.04, 0.026, 0.008)
    knob.rotation.x = -0.12
    screw(l, M.dull, s * 0.03, 0, 0, 0.005)
  }
  const loose = A.film?.hose && name === 'Pump 2'
  if (!loose) {
    const nz = nozzle(h, M, s * 0.066, 1.165, 0.006, red ? M.gripBlack : M.gripRed)
    nz.rotation.z = -s * 0.05
  }
  {
    const run = panel(g, M.pumpRun, X(s, 0.0036), 0.7, -0.012, 0.25, 0.62, (s * PI) / 2)
    run.castShadow = false
    run.renderOrder = 1
  }
  plate(g, M.forged, X(s, 0.0095), 1.405, -0.15, 0.074, 0.074, 0.009, { ...flat, r: 0.014, edge: 0.002 })
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      hex(g, M.dull, X(s, 0.0165), 1.405 + a * 0.025, -0.15 + b * 0.025, 0.0058, 0.006, 'x')
  curve(
    g,
    M.cast,
    [
      [X(s, 0.01), 1.405, -0.15],
      [X(s, 0.04), 1.406, -0.15],
      [X(s, 0.06), 1.42, -0.15],
      [X(s, 0.064), 1.44, -0.15]
    ],
    0.0165,
    18,
    16
  )
  lathe(
    g,
    M.cast,
    [
      [0.0165, 0],
      [0.022, 0.003],
      [0.022, 0.01],
      [0.0165, 0.014]
    ],
    X(s, 0.014),
    1.405,
    -0.15,
    20,
    'x'
  ).scale.x = s
  hex(g, M.dull, X(s, 0.0645), 1.446, -0.15, 0.0215, 0.014)
  const mz = -0.206,
    mx = X(s, 0.03)
  curve(
    g,
    M.chrome,
    [
      [mx, 0.64, mz],
      [mx, 1.2, mz],
      [mx, 1.84, mz],
      [mx + s * 0.01, 1.955, mz],
      [mx + s * 0.052, 2.035, mz],
      [mx + s * 0.112, 2.052, mz]
    ],
    0.0112,
    70,
    14
  )
  lathe(
    g,
    M.rubber,
    [
      [0, -0.012],
      [0.0125, -0.01],
      [0.0135, 0],
      [0.0135, 0.022],
      [0.0115, 0.024]
    ],
    mx,
    0.64,
    mz,
    16
  )
  for (const y of [0.72, 1.1, 1.415]) {
    plate(g, M.forged, X(s, 0.0075), y, mz + 0.02, 0.08, 0.03, 0.005, { ...flat, r: 0.008, edge: 0.0012 })
    curve(
      g,
      M.forged,
      [
        [X(s, 0.01), y, mz - 0.017],
        [mx, y, mz - 0.0165],
        [mx + s * 0.0145, y, mz],
        [mx, y, mz + 0.0165],
        [X(s, 0.01), y, mz + 0.017]
      ],
      0.0042,
      24,
      8
    )
    hex(g, M.dull, X(s, 0.0125), y, mz + 0.044, 0.006, 0.006, 'x')
  }
  const px = mx + s * 0.136,
    py = 2.04
  for (const a of [-1, 1])
    plate(g, M.forged, px - s * 0.01, py + 0.004, mz + a * 0.0095, 0.062, 0.036, 0.0028, {
      r: 0.014,
      edge: 0.0008
    })
  lathe(
    g,
    M.dull,
    [
      [0, -0.006],
      [0.019, -0.006],
      [0.0205, -0.0045],
      [0.0155, 0],
      [0.0205, 0.0045],
      [0.019, 0.006],
      [0, 0.006]
    ],
    px,
    py,
    mz,
    28,
    'z'
  )
  for (const a of [-1, 1]) hex(g, M.dull, px, py, mz + a * 0.0125, 0.0062, 0.004, 'z')
  const top = [X(s, 0.198), 1.8, -0.13],
    tie = [px + s * 0.0165, py - 0.004, mz],
    eye = [top[0], top[1] + 0.03, top[2]]
  curve(
    g,
    M.dull,
    [tie, [tie[0] + s * 0.003, tie[1] - 0.075, mz + 0.018], [eye[0], eye[1] + 0.07, eye[2] - 0.012], eye],
    0.0016,
    30,
    6
  )
  curve(
    g,
    M.dull,
    [
      [px - s * 0.014, py + 0.012, mz],
      [mx + s * 0.04, 1.9, mz + 0.004],
      [mx + s * 0.014, 1.66, mz + 0.013],
      [mx + s * 0.004, 1.47, mz + 0.017]
    ],
    0.0016,
    40,
    6
  )
  lathe(
    g,
    M.dull,
    [
      [0.0155, -0.013],
      [0.0195, -0.012],
      [0.0195, 0.012],
      [0.0155, 0.013]
    ],
    ...top,
    22
  )
  for (const a of [-1, 1]) {
    soft(g, M.dull, top[0] + a * 0.0245, top[1], top[2], 0.014, 0.022, 0.012, 0.003)
    hex(g, M.forged, top[0] + a * 0.0255, top[1], top[2] + 0.0085, 0.0048, 0.005, 'z')
  }
  mesh(g, new T.TorusGeometry(0.0075, 0.0019, 8, 20), M.dull, eye[0], eye[1] - 0.007, eye[2])
  const o = W / 2 + 0.066,
    P = (d, y, z) => [X(s, d), y, z],
    start = P(0.0645, 1.48, -0.15)
  crimp(g, M, P(0.0645, 1.452, -0.15), start)
  hoseLine(
    g,
    M,
    loose
      ? A.film.hose(top)
      : [
          P(0.0645, 1.462, -0.15),
          P(0.065, 1.5, -0.15),
          P(0.083, 1.625, -0.148),
          P(0.13, 1.77, -0.14),
          P(0.176, 1.822, -0.133),
          top,
          P(0.214, 1.735, -0.126),
          P(0.226, 1.5, -0.112),
          P(0.236, 1.05, -0.082),
          P(0.247, 0.55, -0.036),
          P(0.258, 0.19, 0.018),
          P(0.262, 0.062, 0.07),
          P(0.254, 0.022, 0.14),
          P(0.222, 0.0165, 0.222),
          P(0.17, 0.0165, 0.268),
          P(0.118, 0.03, 0.276),
          P(0.09, 0.11, 0.262),
          P(0.08, 0.32, 0.222),
          P(0.08, 0.7, 0.176),
          P(0.084, 1.06, 0.142),
          P(0.089, 1.3, 0.122),
          P(0.092, 1.415, 0.11),
          P(0.091, 1.478, 0.088),
          P(0.086, 1.492, 0.062),
          P(0.0805, 1.462, 0.0415),
          P(0.0772, 1.425, 0.0355),
          P(0.077, 1.392, 0.0355)
        ]
  )
  batch(g)
}
