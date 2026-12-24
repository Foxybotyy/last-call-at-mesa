import * as T from 'three'
import { box, soft, cyl, rod, curve, panel, mesh, batch, group, rng, basic, std } from '../engine/model.js'
import { sheet, plate, rolled, beamSection, bolt, strut, lathe, letters } from '../engine/shape.js'
import { print, centred } from './print.js'
import { stand, lampHead } from './fittings.js'

const PI = Math.PI,
  TAU = PI * 2

export function barrel(
  g,
  m,
  { R = 0.286, H = 0.876, hoops = [0.32, 0.62], dents = [], open = true, inner, oval } = {}
) {
  const vs = [0, 0.006, 0.014, 0.022, 0.034]
  for (let i = 1; i < 64; i++) vs.push(0.034 + ((0.966 - 0.034) * i) / 64)
  vs.push(0.966, 0.978, 0.986, 0.994, 1)
  const wall = (k, mat) =>
    sheet(
      g,
      mat,
      112,
      vs,
      (u, v) => {
        const a = u * TAU,
          y = v * H
        let r = R
        for (const h of hoops)
          r += 0.011 * Math.exp(-(((v - h) / 0.013) ** 2)) - 0.004 * Math.exp(-(((v - h) / 0.03) ** 2))
        if (v < 0.03 || v > 0.97)
          r += 0.0085 * Math.sin(Math.min(1, (v < 0.5 ? 0.03 - v : v - 0.97) / 0.03) * PI)
        for (const [da, dv, size, deep, fold] of dents) {
          const q = Math.atan2(Math.sin(a - da), Math.cos(a - da)) / size,
            p = (v - dv) / (size * 0.42),
            k = Math.exp(-q * q - p * p)
          r -=
            deep
              * (fold ? 0.62 * k + 0.38 * Math.max(0, 1 - Math.hypot(q * 0.9, p * 0.9 + 0.35 * q)) ** 0.9 : k)
            - 0.1 * deep * Math.exp(-((Math.hypot(q, p) - 1.5) ** 2) * 5)
        }
        if (oval !== undefined) r += 0.006 * Math.cos(2 * (a - oval)) * Math.sin(Math.min(1, v / 0.8) * PI)
        r += 0.0012 * Math.sin(a * 5 + v * 9)
        return [(r - k) * Math.cos(a), y, (r - k) * Math.sin(a)]
      },
      { closed: true }
    )
  wall(0, m)
  if (open) wall(0.004, inner || m)
  return { R, H }
}

function trash(A, name, x, y, z, red, seed) {
  const { mat: M } = A,
    r = rng(seed * 71 + 5),
    g = A.object(name, 'Props', x, y, z, r() * 6).body,
    m = red ? M.binRed : M.bin,
    H = 0.9
  barrel(g, m, {
    R: 0.28,
    H,
    oval: r() * 6,
    dents: [
      [0.8 + r() * 0.3, 0.4 + 0.2 * r(), 0.24, 0.026, 1],
      [1.15, 0.2, 0.16, 0.012],
      [PI + 0.75 + r() * 0.3, 0.22 + 0.2 * r(), 0.22, 0.022, 1],
      [-0.8 - r() * 0.3, 0.52, 0.18, 0.016, 1],
      [PI - 0.7, 0.14, 0.2, 0.016],
      [-1.05, 0.27, 0.11, 0.01],
      [0.12, 0.3, 0.09, 0.01]
    ],
    inner: M.rust
  })
  mesh(g, new T.CircleGeometry(0.27, 28).rotateX(-PI / 2), M.rust, 0, 0.03, 0)
  const film = M.film,
    turn = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)),
    p0 = r() * 6,
    p1 = r() * 6,
    p2 = r() * 6
  const pleats = Array.from({ length: 54 }, () => [
    r() * TAU,
    0.022 + 0.052 * r() ** 2,
    0.25 + 0.75 * r(),
    (r() - 0.5) * 0.34,
    0.35 + 0.65 * r()
  ])
  const pleat = (a, t, inside) => {
    let s = 0
    for (const [c, w, h, lean, long] of pleats) {
      const d = Math.abs(turn(a, c + lean * t + (inside ? 0.05 : 0))) / (w * (0.55 + 1.5 * t))
      if (d < 1)
        s = Math.max(
          s,
          h * (1 - d) * (1 - 0.45 * d) * Math.min(1, (t + 0.12) * 5) * Math.max(0, 1 - (t / long) * 0.75)
        )
    }
    return s
  }
  const slack = (a, t) => 0.5 + 0.27 * Math.sin(a * 3 + p0 + t * 2.1) + 0.23 * Math.sin(a * 7 + p1 - t * 3.4),
    hem = a =>
      0.128
      + 0.026 * Math.sin(a + p0)
      + 0.017 * Math.sin(a * 2 + p1)
      + 0.01 * Math.sin(a * 5 + p2)
      + 0.004 * Math.sin(a * 13 + p0)
      - 0.034 * Math.exp(-((turn(a, p2) / 0.35) ** 2))
  const rows = []
  for (let i = 0; i <= 20; i++) rows.push((i / 20) * 0.42)
  for (let i = 1; i <= 7; i++) rows.push(0.42 + (i / 7) * 0.1)
  for (let i = 1; i <= 18; i++) rows.push(0.52 + (i / 18) * 0.48)
  sheet(
    g,
    film,
    480,
    rows,
    (u, v) => {
      const a = u * TAU
      let R, Y
      if (v <= 0.42) {
        const q = 1 - v / 0.42
        R =
          0.2915
          + 0.0165 * pleat(a, q)
          + 0.018 * q ** 1.4 * slack(a, q)
          + 0.0035 * Math.sin(q * PI) * slack(a + 1, q)
        Y = H - 0.004 - hem(a) * q
        if (v === 0) R -= 0.0015
      } else if (v <= 0.52) {
        const w = ((v - 0.42) / 0.1) * PI
        R = 0.2835 + (0.008 + 0.0055 * pleat(a, 0.06)) * Math.cos(w)
        Y = H - 0.004 + (0.0125 + 0.002 * slack(a, 0)) * Math.sin(w)
      } else {
        const q = (v - 0.52) / 0.48
        R = 0.2755 - 0.03 * Math.min(1, q * 2.4) * slack(a, q) - 0.02 * pleat(a, q, 1) - 0.05 * q * q
        Y = H - 0.004 - 0.27 * q ** 1.15
      }
      return [R * Math.cos(a), Y, R * Math.sin(a)]
    },
    {
      closed: true,
      uv: (u, v) => [
        u * 4,
        v < 0.42 ? (v / 0.42) * 0.29 : v < 0.52 ? 0.29 + (v - 0.42) * 0.7 : 0.36 + (v - 0.52) * 1.27
      ]
    }
  )
  sheet(
    g,
    film,
    96,
    22,
    (u, v) => {
      const a = u * TAU,
        x = 0.246 * v * Math.cos(a),
        z = 0.246 * v * Math.sin(a),
        k =
          Math.abs(Math.sin(x * 31 + p0 + Math.sin(z * 17)))
          + Math.abs(Math.sin(z * 37 + p1 + Math.sin(x * 21) * 1.3))
          + 0.6 * Math.abs(Math.sin((x + z) * 58 + p2))
      return [x, H - 0.232 - 0.03 * k * Math.min(1, v * 3) + 0.028 * v ** 4, z]
    },
    { closed: true, uv: (u, v) => [0.5 + 0.55 * v * Math.cos(u * TAU), 0.5 + 0.55 * v * Math.sin(u * TAU)] }
  )
  {
    const e = group(g, '', 0.302 * Math.cos(p2), H - 0.03, 0.302 * Math.sin(p2), -p2 + PI / 2)
    e.rotation.x = 0.14
    mesh(e, new T.SphereGeometry(0.0105, 14, 10).scale(1.15, 0.85, 0.9), film)
    for (const k of [-1, 1])
      sheet(
        e,
        film,
        72,
        14,
        (u, v) => {
          const a = u * TAU,
            q = v ** 0.8,
            rr =
              (0.0045 + 0.021 * q)
              * (1 + 0.26 * Math.sin(a * 6 + k + p0) * q + 0.12 * Math.sin(a * 11 + p1) * q)
          return [
            rr * Math.cos(a) + k * 0.017 * q,
            -0.004 - (0.066 + 0.012 * Math.sin(a * 3 + k)) * v,
            rr * 0.42 * Math.sin(a) + 0.006 * q
          ]
        },
        { closed: true, uv: (u, v) => [u * 0.5, v * 0.2] }
      )
  }
  const cup = (px, py, pz, rx, rz, c) => {
    const q = group(g, '', px, py, pz)
    q.rotation.set(rx, 0, rz)
    lathe(
      q,
      c,
      [
        [0, -0.06],
        [0.027, -0.06],
        [0.039, 0.055],
        [0.041, 0.058],
        [0.041, 0.062]
      ],
      0,
      0,
      0,
      20
    )
    if (r() > 0.4) rod(q, M.white, [0.01, 0.02, 0], [0.03, 0.12, 0.01], 0.0035, 6)
  }
  cup(0.06, H - 0.15, 0.03, 0.5, 0.3, M.paper)
  cup(-0.09, H - 0.17, 0.08, -0.9, 0.7, M.gripRed)
  cup(-0.03, H - 0.16, -0.1, 1.2, -0.5, M.paper)
  for (let i = 0; i < 5; i++) {
    const s = 0.05 + 0.04 * r(),
      q = sheet(g, i % 2 ? M.paper : M.cloth, 5, 5, (u, v) => [
        (u - 0.5) * s * 2 + 0.02 * Math.sin(v * 7 + i),
        0.02 * Math.sin(u * 9 + i) + 0.02 * Math.cos(v * 8),
        (v - 0.5) * s * 2 + 0.02 * Math.sin(u * 6)
      ])
    q.position.set((r() - 0.5) * 0.26, H - 0.185 + 0.03 * r(), (r() - 0.5) * 0.26)
    q.rotation.set(r() * 2, r() * 6, r() * 2)
  }
  for (let i = 0; i < 3; i++) {
    const q = group(g, '', (r() - 0.5) * 0.24, H - 0.155 + 0.02 * r(), (r() - 0.5) * 0.24)
    q.rotation.set(r() * 3, r() * 6, r() * 3)
    const k = r() * 6
    sheet(
      q,
      [M.gripRed, M.dull, M.shellTeal][i],
      22,
      8,
      (u, v) => {
        const a = u * TAU,
          R = 0.032 * (1 - 0.42 * Math.exp(-(((v - 0.5) / 0.22) ** 2)) * (0.5 + 0.5 * Math.cos(a * 2 + k)))
        return [R * Math.cos(a), (v - 0.5) * 0.115, R * Math.sin(a)]
      },
      { closed: true }
    )
    for (const e of [-1, 1])
      lathe(
        q,
        M.dull,
        [
          [0, e * 0.0565],
          [0.026, e * 0.0565],
          [0.031, e * 0.0595],
          [0.033, e * 0.057]
        ],
        0,
        0,
        0,
        22
      )
  }
  const stencil = print(
    512,
    256,
    (c, w, h) => {
      centred(
        c,
        red ? 'TRASH' : 'LITTER',
        w / 2,
        h * 0.44,
        'bold 128px Arial Narrow, Arial',
        '#e9e0ca',
        '8px'
      )
      centred(c, 'KEEP THE DESERT CLEAN', w / 2, h * 0.76, 'bold 33px Arial', '#e9e0ca', '2px')
    },
    { clear: true, age: 1.4, seed, both: true }
  )
  for (const a of [0, PI])
    sheet(g, stencil, 18, 1, (u, v) => {
      const q = a + PI / 2 - (u - 0.5) * 1.25
      return [0.2835 * Math.cos(q), 0.335 + 0.175 * v, 0.2835 * Math.sin(q)]
    }).castShadow = false
  for (const s of [-1, 1]) {
    curve(
      g,
      M.dull,
      [
        [s * 0.284, 0.66, -0.055],
        [s * 0.312, 0.655, -0.047],
        [s * 0.319, 0.62, 0],
        [s * 0.312, 0.655, 0.047],
        [s * 0.284, 0.66, 0.055]
      ],
      0.0055,
      24,
      8
    )
    for (const q of [-0.055, 0.055]) soft(g, M.dull, s * 0.286, 0.66, q, 0.012, 0.034, 0.026, 0.004)
  }
  batch(g)
}

function drum(A, name, x, z, m, seed) {
  const M = A.mat,
    r = rng(seed * 19 + 3),
    g = A.object(name, 'Props', x, 0, z, r() * 6).body
  barrel(g, m, {
    R: 0.291,
    H: 0.88,
    open: false,
    oval: r() * 6,
    dents: [
      [r() * 6, 0.48, 0.3, 0.032, 1],
      [r() * 6, 0.76, 0.22, 0.018],
      [r() * 6, 0.22, 0.24, 0.022, 1],
      [r() * 6, 0.6, 0.12, 0.012]
    ]
  })
  lathe(
    g,
    m,
    [
      [0, 0.852],
      [0.262, 0.852],
      [0.277, 0.857],
      [0.281, 0.876]
    ],
    0,
    0,
    0,
    40
  )
  lathe(
    g,
    m,
    [
      [0.281, 0.876],
      [0.277, 0.857],
      [0.262, 0.852]
    ],
    0,
    0,
    0,
    40
  )
  for (const [a, q] of [
    [0.2, 0.034],
    [-0.21, 0.02]
  ]) {
    cyl(g, M.dull, a, 0.858, 0, q, 0.014, q, 20)
    bolt(g, M.dull, a, 0.868, 0, q * 0.6, 'y', 0.01)
  }
  batch(g)
}

export function islandKit(A) {
  const { mat: M } = A
  for (const [n, z, seed] of [
    ['Oil rack', 2.3, 1],
    ['Service stand', -2.3, 2]
  ]) {
    const g = A.object(n, 'Props', -7, 0.19, z).body,
      r = rng(seed * 331)
    if (seed === 1) {
      const W = 0.62,
        D = 0.3
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          rod(g, M.shellBlack, [(a * W) / 2, 0, (b * D) / 2], [(a * W) / 2, 1.12, (b * D) / 2], 0.009, 10)
      for (const y of [0.16, 0.5, 0.84]) {
        for (const b of [-1, 1]) {
          rod(g, M.shellBlack, [-W / 2, y, (b * D) / 2], [W / 2, y, (b * D) / 2], 0.006)
          rod(g, M.shellBlack, [-W / 2, y + 0.07, (b * D) / 2], [W / 2, y + 0.07, (b * D) / 2], 0.0045)
        }
        for (const a of [-1, 1]) {
          rod(g, M.shellBlack, [(a * W) / 2, y, -D / 2], [(a * W) / 2, y, D / 2], 0.006)
          rod(g, M.shellBlack, [(a * W) / 2, y + 0.07, -D / 2], [(a * W) / 2, y + 0.07, D / 2], 0.0045)
        }
        for (let i = 1; i < 10; i++)
          rod(
            g,
            M.shellBlack,
            [-W / 2 + (i * W) / 10, y, -D / 2],
            [-W / 2 + (i * W) / 10, y, D / 2],
            0.003,
            6
          )
        for (let i = 0; i < 5; i++)
          for (let j = 0; j < 2; j++)
            if (r() > 0.14)
              for (let k = 0; k < (r() > 0.6 ? 1 : 2); k++) {
                const c = M.cans[((y * 10) | 0) % 3]
                const q = group(
                  g,
                  '',
                  -W / 2 + 0.075 + i * 0.118,
                  y + 0.077 + k * 0.146,
                  -0.068 + j * 0.136,
                  (j ? 0 : PI) - PI / 2 + (r() - 0.5) * 0.8
                )
                lathe(
                  q,
                  c,
                  [
                    [0.0502, -0.0655],
                    [0.0502, 0.0655]
                  ],
                  0,
                  0,
                  0,
                  36
                )
                for (const e of [-1, 1]) {
                  lathe(
                    q,
                    M.dull,
                    [
                      [0, e * 0.064],
                      [0.04, e * 0.064],
                      [0.0468, e * 0.0632],
                      [0.048, e * 0.069],
                      [0.051, e * 0.0705],
                      [0.0528, e * 0.0685],
                      [0.0524, e * 0.064],
                      [0.0504, e * 0.0622]
                    ],
                    0,
                    0,
                    0,
                    36
                  )
                  lathe(
                    q,
                    M.dull,
                    [
                      [0.03, e * 0.0641],
                      [0.032, e * 0.0652],
                      [0.034, e * 0.0641]
                    ],
                    0,
                    0,
                    0,
                    28
                  )
                }
              }
      }
      plate(g, M.shell, 0, 1.24, 0, W + 0.05, 0.24, 0.012, { r: 0.012 })
      for (const s of [0, PI]) panel(g, M.oilSign, 0, 1.24, s ? -0.0072 : 0.0072, W + 0.02, 0.215, s)
    } else {
      stand(A, g)
    }
    batch(g)
  }
}

export function props(A) {
  const { mat: M } = A
  M.cans = [
    ['#b5321f', 'Mesa', 'HD-30'],
    ['#1f4d6e', 'Mesa', '10W-40'],
    ['#c08a24', 'Sol', '2-CYCLE']
  ].map(([bg, n, s], i) =>
    std(0xffffff, 0.36, 0, {
      side: T.DoubleSide,
      map: print(
        2048,
        840,
        (c, w, h) => {
          c.fillStyle = '#e8dfc8'
          c.fillRect(0, 0, w, h)
          c.fillStyle = bg
          c.fillRect(0, h * 0.13, w, h * 0.74)
          c.fillStyle = '#f3ead2'
          c.fillRect(0, h * 0.155, w, 7)
          c.fillRect(0, h * 0.835, w, 7)
          for (const x of [0.25, 0.75]) {
            const X = w * x
            c.fillStyle = '#f3ead2'
            c.beginPath()
            c.ellipse(X, h * 0.41, 345, h * 0.2, 0, 0, 7)
            c.fill()
            c.strokeStyle = bg
            c.lineWidth = 7
            c.beginPath()
            c.ellipse(X, h * 0.41, 322, h * 0.178, 0, 0, 7)
            c.stroke()
            centred(c, n, X, h * 0.42, 'italic bold 200px Georgia', bg)
            centred(c, 'PREMIUM MOTOR OIL', X, h * 0.675, 'bold 52px Arial', '#f3ead2', '6px')
            centred(c, 'SAE ' + s, X, h * 0.765, 'bold 66px Arial', '#f0c65a', '5px')
            centred(c, 'ONE U.S. QUART', X, h * 0.93, 'bold 36px Arial', '#2a2722', '5px')
          }
          c.fillStyle = '#e8dfc8'
          for (const x of [0, 0.5]) {
            c.fillRect(w * x - 90, h * 0.2, 180, h * 0.58)
            c.fillStyle = '#2a2722'
            for (let q = 0; q < 22; q++) c.fillRect(w * x - 74, h * 0.225 + q * 21, 70 + ((q * 37) % 70), 5)
            c.fillStyle = '#e8dfc8'
          }
        },
        { seed: i + 60, age: 0.22 }
      ).map
    })
  )
  M.oilSign = print(
    768,
    288,
    (c, w, h) => {
      c.fillStyle = '#e6dcc4'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#b5321f'
      c.fillRect(0, h * 0.62, w, h * 0.38)
      centred(c, 'Change your oil?', w / 2, h * 0.33, 'italic bold 80px Georgia', '#b5321f')
      centred(c, 'ASK ANY MESA MAN  ·  79¢ QT', w / 2, h * 0.81, 'bold 40px Arial', '#f1e7cf')
    },
    { seed: 8 }
  )
  for (const [n, x, y, z, red, s] of [
    ['Trash can 1', -12.7, 0.0, -1.2, 0, 1],
    ['Trash can 2', -1.55, 0.0, 3.7, 1, 2],
    ['Trash can 3', 2.2, 0.15, -10.1, 0, 3]
  ])
    trash(A, n, x, y, z, red, s)
  for (const [i, [x, z, m]] of [
    [6.75, -10.5, M.rust],
    [7.4, -10.85, M.bin],
    [-9.7, -11.7, M.rust],
    [-10.3, -11.35, M.binRed]
  ].entries())
    drum(A, 'Oil drum ' + (i + 1), x, z, m, i + 1)
  islandKit(A)
  const b = A.object('Bench', 'Props', -0.4, 0.15, -10.2).body
  for (let i = 0; i < 5; i++)
    soft(b, M.plank, 0, 0.445 - 0.004 * i, -0.2 + i * 0.098, 1.75, 0.03, 0.082, 0.006)
  for (let i = 0; i < 3; i++) {
    const p = soft(b, M.plank, 0, 0.6 + i * 0.115, -0.262 - i * 0.022, 1.75, 0.09, 0.028, 0.006)
    p.rotation.x = -0.18
  }
  for (const s of [-0.7, 0.7]) {
    curve(
      b,
      M.dark,
      [
        [s, 0.02, 0.22],
        [s, 0.2, 0.17],
        [s, 0.41, 0.2],
        [s, 0.425, 0.0],
        [s, 0.415, -0.2],
        [s, 0.62, -0.285],
        [s, 0.9, -0.345]
      ],
      0.018,
      50,
      10
    )
    curve(
      b,
      M.dark,
      [
        [s, 0.02, -0.33],
        [s, 0.2, -0.24],
        [s, 0.415, -0.2]
      ],
      0.018,
      20,
      10
    )
    curve(
      b,
      M.dark,
      [
        [s, 0.43, 0.17],
        [s, 0.6, 0.2],
        [s, 0.655, 0.12],
        [s, 0.64, -0.1],
        [s, 0.63, -0.27]
      ],
      0.014,
      30,
      8
    )
    for (const z of [0.22, -0.33]) soft(b, M.dark, s, 0.012, z, 0.07, 0.024, 0.09, 0.006)
    for (let i = 0; i < 5; i++) bolt(b, M.dull, s, 0.462 - 0.004 * i, -0.2 + i * 0.098, 0.008, 'y', 0.004)
  }
  batch(b)
  const g = A.object('Ice box', 'Props', 4.6, 0.15, -10.35).body
  soft(g, M.ice, 0, 0.82, 0, 1.42, 1.44, 0.76, 0.035)
  soft(g, M.dark, 0, 0.06, 0, 1.34, 0.12, 0.66, 0.01)
  sheet(g, M.ice, 1, [0, 0.02, 0.98, 1], (u, v) => [
    (u - 0.5) * 1.46,
    1.72 - 0.17 * v + (v === 0 || v === 1 ? -0.03 : 0),
    -0.4 + 0.82 * v
  ])
  for (const s of [-1, 1]) {
    plate(g, M.ice, s * 0.345, 1.02, 0.388, 0.64, 0.86, 0.035, { r: 0.03, edge: 0.01 })
    plate(g, M.dull, s * 0.085, 1.02, 0.412, 0.05, 0.17, 0.014, { r: 0.012 })
    const l = soft(g, M.chrome, s * 0.105, 1.03, 0.43, 0.026, 0.13, 0.018, 0.007)
    l.rotation.z = s * 0.12
    for (const y of [0.72, 1.32]) cyl(g, M.dull, s * 0.672, y, 0.4, 0.014, 0.09, 0.014, 12)
  }
  for (let i = 0; i < 9; i++) {
    const q = box(g, M.dark, 0.0, 0.17 + i * 0.024, 0.384, 1.1, 0.01, 0.01)
    q.castShadow = false
  }
  panel(
    g,
    print(
      1024,
      360,
      (c, w, h) => {
        c.fillStyle = '#d9e3e2'
        c.fillRect(0, 0, w, h)
        c.fillStyle = '#1e4e7c'
        c.fillRect(0, h * 0.74, w, h * 0.26)
        centred(c, 'ICE', w / 2, h * 0.4, 'italic bold 250px Georgia', '#1e4e7c', '26px')
        centred(c, '10 LB BAG   ·   PAY INSIDE', w / 2, h * 0.875, 'bold 50px Arial', '#e6ecea')
        c.fillStyle = '#fff'
        for (let i = 0; i < 9; i++) {
          c.beginPath()
          c.moveTo(60 + i * 113, h * 0.74)
          c.lineTo(76 + i * 113, h * 0.86)
          c.lineTo(94 + i * 113, h * 0.74)
          c.fill()
        }
      },
      { seed: 12 }
    ),
    0,
    1.285,
    0.4085,
    0.8,
    0.27
  )
  batch(g)
}

export function yardLight(A) {
  const { mat: M } = A,
    g = A.object('Yard light', 'Structure', 7.4, 0, 9.6, 1.05).body
  lathe(
    g,
    M.pole,
    [
      [0.135, -0.1],
      [0.128, 1.5],
      [0.112, 4],
      [0.095, 6.6],
      [0.02, 6.63],
      [0, 6.63]
    ],
    0,
    0,
    0,
    22
  )
  curve(
    g,
    M.zinc,
    [
      [0.09, 5.8, 0],
      [0.3, 6.12, 0],
      [0.66, 6.42, 0],
      [1.06, 6.55, 0],
      [1.36, 6.53, 0],
      [1.42, 6.49, 0]
    ],
    0.03,
    60,
    18
  )
  rod(g, M.zinc, [0.1, 6.42, 0], [0.74, 6.46, 0], 0.01, 10)
  for (const y of [5.78, 6.4]) {
    plate(g, M.zinc, 0.112, y, 0, 0.12, 0.2, 0.01, { ry: PI / 2, r: 0.02 })
    for (const e of [-1, 1]) {
      bolt(g, M.zinc, 0.124, y + e * 0.06, 0, 0.014, 'x', 0.016)
      cyl(g, M.zinc, -0.112, y + e * 0.06, 0, 0.024, 0.006, 0.024, 14).rotation.z = PI / 2
    }
  }
  lampHead(A, g, 1.42, 6.3, 0)
  for (const y of [2.2, 3.6, 5.0])
    sheet(g, M.zinc, 14, 1, (u, v) => {
      const a = PI * 0.62 + u * PI * 0.76,
        R = 0.126
      return [R * Math.cos(a), y + 0.022 * v, R * Math.sin(a) + 0.02]
    })
  curve(
    g,
    M.black,
    [
      [-0.1, 6.5, 0.05],
      [-0.14, 4, 0.05],
      [-0.135, 1.8, 0.05]
    ],
    0.01,
    20,
    6
  )
  soft(g, M.zinc, -0.16, 1.62, 0.05, 0.08, 0.28, 0.17, 0.01)
  plate(g, M.paper, 0.135, 1.9, 0, 0.16, 0.1, 0.003, { ry: PI / 2, r: 0.004 })
  bolt(g, M.steel, 0.137, 1.93, 0, 0.007, 'x', 0.01)
  batch(g)
  A.lamp(g, 'yard', 1.42, 6.05, 0, {
    dir: [0.85, -1, 0],
    rgb: [1, 0.56, 0.22],
    power: 330,
    reach: 34,
    cone: 66,
    near: 0.3
  })
}

export function roadside(A) {
  const { mat: M } = A,
    r = rng(404)
  const s = A.object('Roadside sign', 'Structure', -21, 0, 14.5, 0.42).body
  for (const x of [-1.3, 1.3]) {
    rolled(s, M.column, beamSection(0.24, 0.18, 0.012, 0.016), 8.1, x, 4.05, 0, 'y')
    soft(s, M.concrete, x, 0.06, 0, 0.7, 0.2, 0.7, 0.02)
    soft(s, M.steel, x, 0.17, 0, 0.38, 0.024, 0.38, 0.004)
    for (const a of [-1, 1])
      for (const b of [-1, 1]) bolt(s, M.steel, x + a * 0.14, 0.195, b * 0.14, 0.016, 'y', 0.024)
  }
  A.signFace = print(
    1024,
    512,
    (c, w, h) => {
      c.fillStyle = '#f1e6cd'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#a8331f'
      c.fillRect(0, 330, w, 182)
      centred(c, 'Mesa', w / 2, 172, 'italic bold 230px Georgia', '#a8331f')
      centred(c, 'GASOLINE', w / 2 + 8, 424, 'bold 108px Arial', '#f6ead0', '18px')
      c.fillStyle = '#a8331f'
      c.fillRect(110, 290, w - 220, 9)
    },
    { lit: 1, seed: 3, age: 0.5 }
  )
  A.priceFace = print(
    1024,
    640,
    (c, w, h) => {
      c.fillStyle = '#ece3cf'
      c.fillRect(0, 0, w, h)
      ;[
        ['REGULAR', '65'],
        ['PREMIUM', '72'],
        ['DIESEL', '59']
      ].forEach(([a, b], i) => {
        const y = 100 + i * 205
        c.fillStyle = '#1b1a18'
        c.fillRect(30, y + 100, w - 60, 4)
        c.font = 'bold 82px Arial'
        c.textBaseline = 'middle'
        c.textAlign = 'left'
        c.fillText(a, 50, y)
        c.font = 'bold 170px Arial'
        c.textAlign = 'right'
        c.fillText(b, w - 140, y + 8)
        c.font = 'bold 70px Arial'
        c.fillText('9', w - 90, y - 34)
        c.fillRect(w - 134, y + 4, 48, 6)
        c.fillText('¢', w - 42, y - 30)
      })
    },
    { lit: 1, seed: 4, age: 0.6 }
  )
  for (const [y, w, h, d, f] of [
    [7, 4.3, 2.2, 0.42, A.signFace],
    [4.55, 3, 1.95, 0.3, A.priceFace]
  ]) {
    soft(s, M.dark, 0, y, 0, w - 0.06, h - 0.06, d - 0.1, 0.02)
    for (const k of [-1, 1]) {
      plate(s, M.shellRed, 0, y, k * (d / 2 - 0.02), w, h, 0.05, {
        r: 0.05,
        edge: 0.01,
        holes: [[0, 0, w - 0.2, h - 0.18, 0.03]]
      })
      panel(s, f, 0, y, k * (d / 2 - 0.028), w - 0.19, h - 0.17, k < 0 ? PI : 0)
    }
    for (const e of [-1, 1]) {
      soft(s, M.shellRed, 0, y + e * (h / 2 - 0.012), 0, w - 0.02, 0.03, d - 0.03, 0.005)
      soft(s, M.shellRed, e * (w / 2 - 0.012), y, 0, 0.03, h - 0.02, d - 0.03, 0.005)
    }
  }
  for (const x of [-1.2, 1.2])
    for (const k of [-1, 1]) {
      curve(
        s,
        M.zinc,
        [
          [x, 8.08, k * 0.12],
          [x, 8.45, k * 0.22],
          [x, 8.52, k * 0.55],
          [x, 8.42, k * 0.75]
        ],
        0.016,
        20,
        8
      )
      lathe(
        s,
        M.shellRed,
        [
          [0.03, 0.09],
          [0.05, 0.08],
          [0.13, -0.03],
          [0.135, -0.04]
        ],
        x,
        8.38,
        k * 0.76,
        20
      )
    }
  batch(s)
  const tops = [],
    glass = std(0x4b7f78, 0.12, 0.1),
    X = [-92, -52, -12, 28, 68, 108]
  X.forEach((x, i) => {
    const z = -27 - 0.02 * x,
      g = A.object('Power pole ' + (i + 1), 'Structure', x, A.ground(x, z), z).body,
      lean = (r() - 0.5) * 0.016
    const q = group(g, '', 0, 0, 0)
    q.rotation.set(lean, 0, lean * 0.7)
    sheet(
      q,
      M.pole,
      20,
      24,
      (u, v) => {
        const a = u * TAU,
          R =
            (0.185 - 0.062 * v)
            * (1
              + 0.028 * Math.sin(a * 3 + v * 5 + i)
              + 0.018 * Math.sin(a * 7 - v * 9)
              - (Math.abs(Math.sin(a * 2 + i + v * 0.8)) < 0.05 ? 0.05 : 0))
        return [R * Math.cos(a) + 0.05 * Math.sin(v * 2.2 + i), v * 9.6 - 0.3, R * Math.sin(a)]
      },
      { closed: true }
    )
    lathe(
      q,
      M.pole,
      [
        [0, 0.02],
        [0.09, 0.012],
        [0.124, 0]
      ],
      0.05 * Math.sin(2.2 + i),
      9.3,
      0,
      20
    )
    for (const [y, l] of [
      [8.72, 2.6],
      [7.86, 1.8]
    ]) {
      soft(q, M.plank, 0.13, y, 0, 0.095, 0.115, l, 0.01)
      for (const k of [-1, 1])
        strut(q, M.zinc, [0.185, y - 0.02, k * l * 0.3], [0.13, y - 0.62, k * 0.03], 0.034, 0.006)
      bolt(q, M.zinc, 0.185, y, 0, 0.018, 'x', 0.02)
      bolt(q, M.zinc, 0.14, y - 0.62, 0, 0.016, 'x', 0.03)
    }
    for (const k of [-1.12, -0.5, 0.5, 1.12]) {
      cyl(q, M.zinc, 0.13, 8.83, k, 0.009, 0.12, 0.009, 8)
      lathe(
        q,
        glass,
        [
          [0.018, -0.05],
          [0.048, -0.045],
          [0.05, -0.025],
          [0.03, -0.018],
          [0.03, 0],
          [0.04, 0.008],
          [0.038, 0.022],
          [0.026, 0.03],
          [0.026, 0.042],
          [0.016, 0.055],
          [0, 0.057]
        ],
        0.13,
        8.93,
        k,
        16
      )
      if (i < 5) tops.push([i, k])
    }
    if (i === 2 || i === 4) {
      lathe(
        q,
        M.zinc,
        [
          [0, -0.5],
          [0.25, -0.5],
          [0.265, -0.485],
          [0.265, 0.42],
          [0.285, 0.425],
          [0.285, 0.45],
          [0.21, 0.5],
          [0, 0.505]
        ],
        -0.44,
        6.95,
        0,
        28
      )
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * TAU
        const f = box(q, M.zinc, -0.44 + 0.295 * Math.cos(a), 6.9, 0.295 * Math.sin(a), 0.065, 0.62, 0.008)
        f.rotation.y = -a
      }
      for (const y of [6.7, 7.2]) soft(q, M.steel, -0.18, y, 0, 0.16, 0.07, 0.16, 0.006)
      for (const k of [-0.1, 0.1]) {
        lathe(
          q,
          M.stone,
          [
            [0.018, 0],
            [0.04, 0.02],
            [0.022, 0.04],
            [0.04, 0.06],
            [0.022, 0.08],
            [0.036, 0.1],
            [0.012, 0.13]
          ],
          -0.44,
          7.44,
          k,
          14
        )
        curve(
          q,
          M.black,
          [
            [-0.44, 7.57, k],
            [-0.35, 7.85, k * 2],
            [-0.05, 8.3, k * 4],
            [0.13, 8.86, k * 5]
          ],
          0.006,
          30,
          6
        )
      }
      curve(
        q,
        M.black,
        [
          [-0.3, 6.6, 0.2],
          [-0.2, 6.0, 0.18],
          [-0.16, 4.2, 0.05],
          [-0.16, 3.1, 0.02]
        ],
        0.018,
        40,
        8
      )
      soft(q, M.zinc, -0.2, 1.55, 0, 0.13, 0.42, 0.26, 0.01)
      rod(q, M.zinc, [-0.17, 1.7, 0.05], [-0.16, 3.3, 0.04], 0.022, 10)
      mesh(q, new T.CylinderGeometry(0.075, 0.075, 0.06, 20).rotateZ(PI / 2), M.shellBlack, -0.28, 1.6, 0)
    }
    for (let y = 0.9; y < 1.9; y += 0.35) bolt(q, M.steel, -0.16, y, 0.05, 0.009, 'x', 0.05)
    plate(q, M.dull, 0.17, 1.8, 0, 0.07, 0.1, 0.003, { ry: PI / 2, r: 0.004 })
    if (i === 2) rod(g, M.steel, [0, 8.4, 0], [1.6, 0.1, -5.2], 0.006, 6)
    batch(g)
  })
  const wires = new T.Group()
  wires.name = 'Wires'
  A.scene.add(wires)
  A.wires = wires
  for (const [i, k] of tops) {
    const x = X[i] + 0.13,
      xb = x + 40,
      z = -27 - 0.02 * x,
      zb = -27 - 0.02 * xb,
      a = A.ground(x - 0.13, z) + 8.99,
      b = A.ground(xb - 0.13, zb) + 8.99,
      pts = []
    for (let j = 0; j <= 24; j++) {
      const t = j / 24
      pts.push(
        new T.Vector3(
          x + 40 * t,
          a + (b - a) * t - 4 * (1.15 + 0.14 * Math.sin(i * 7 + k * 9)) * t * (1 - t),
          z + (zb - z) * t + k
        )
      )
    }
    wires.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 48, 0.011, 5), M.black))
  }
}
