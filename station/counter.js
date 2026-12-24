import * as T from 'three'
import { box, soft, cyl, rod, curve, panel, mesh, group, rng, std } from '../engine/model.js'
import { sheet, plate, rolled, bolt, strut, lathe } from '../engine/shape.js'
import { print, centred } from './print.js'

const PI = Math.PI,
  TAU = PI * 2

export function counter(A, g, boxes, walls) {
  const { mat: M } = A,
    r = rng(626),
    X = -6,
    Z = 0.7,
    L = 3.0,
    D = 0.82,
    Y = 1.1
  walls.push([X, Z, 0.95, 3.1, 0])
  box(g, M.oak, X, 0.66, Z, D - 0.04, 0.88, L - 0.04)
  box(g, M.black, X, 0.2, Z, D - 0.14, 0.12, L - 0.12)
  const front = (w, n, x, z, ry) => {
    const f = group(g, '', x, 0.68, z, ry)
    const pw = w / n
    for (let i = 0; i < n; i++) {
      const u = -w / 2 + pw * (i + 0.5)
      plate(f, M.oak, u, 0, 0, pw - 0.004, 0.84, 0.03, {
        r: 0.004,
        edge: 0.003,
        holes: [[0, 0, pw - 0.17, 0.62, 0.006]]
      })
      plate(f, M.oak, u, 0, -0.012, pw - 0.13, 0.66, 0.02, { r: 0.004, edge: 0.002 })
      plate(f, M.oak, u, 0, 0.004, pw - 0.27, 0.52, 0.02, { r: 0.004, edge: 0.009 })
    }
    box(f, M.dull, 0, -0.375, 0.018, w - 0.02, 0.075, 0.004)
  }
  front(L, 4, X + D / 2, Z, PI / 2)
  front(D, 1, X, Z + L / 2, 0)
  front(D, 1, X, Z - L / 2, PI)
  soft(g, M.laminate, X, Y, Z, D + 0.12, 0.044, L + 0.12, 0.004)
  for (const e of [-1, 1]) {
    box(g, M.brushed, X + e * (D / 2 + 0.061), Y, Z, 0.004, 0.042, L + 0.126)
    box(g, M.brushed, X, Y, Z + e * (L / 2 + 0.061), D + 0.126, 0.042, 0.004)
    for (const q of [-0.01, 0, 0.01]) {
      box(g, M.chrome, X + e * (D / 2 + 0.0635), Y + q, Z, 0.002, 0.004, L + 0.13)
      box(g, M.chrome, X, Y + q, Z + e * (L / 2 + 0.0635), D + 0.13, 0.004, 0.002)
    }
  }
  const T0 = Y + 0.022
  register(A, g, X - 0.02, T0, Z + 0.72)
  const S = new T.SphereGeometry(1, 12, 8),
    d = new T.Object3D(),
    c = new T.Color(),
    sweets = [
      [0xc4281c, 0xf0e4d0, 0xd8482c],
      [0xe0a63a, 0xf2d06a, 0xc97a1e],
      [0x3f8f5a, 0xe9f0dc, 0x74b86a],
      [0x6a3c8a, 0xd06a9a, 0xf0d9e6]
    ]
  sweets.forEach((cols, i) => {
    const x = X + 0.27 - 0.02 * (i % 2),
      z = Z + 0.18 - i * 0.165,
      R = 0.066
    lathe(
      g,
      M.jar,
      [
        [0, 0.004],
        [0.056, 0.002],
        [R, 0.012],
        [R, 0.125],
        [0.06, 0.146],
        [0.05, 0.155],
        [0.05, 0.168]
      ],
      x,
      T0,
      z,
      32
    ).castShadow = false
    const o = new T.InstancedMesh(S, std(0xffffff, 0.22), 120)
    for (let k = 0; k < 120; k++) {
      const a = r() * TAU,
        q = r() ** 0.5 * (R - 0.017),
        h = 0.018 + (k / 120) * 0.108 + 0.006 * r()
      d.position.set(x + q * Math.cos(a), T0 + h, z + q * Math.sin(a))
      const s = 0.0115 + 0.002 * r()
      d.scale.set(s, s * (i % 2 ? 0.72 : 1), s)
      d.rotation.set(r() * 3, r() * 3, 0)
      d.updateMatrix()
      o.setMatrixAt(k, d.matrix)
      o.setColorAt(k, c.set(cols[(r() * 3) | 0]))
    }
    o.name = 'Candy'
    o.castShadow = true
    g.add(o)
    lathe(
      g,
      M.dull,
      [
        [0.056, 0.158],
        [0.057, 0.18],
        [0.052, 0.186],
        [0.02, 0.188],
        [0.012, 0.194],
        [0.014, 0.206],
        [0, 0.209]
      ],
      x,
      T0,
      z,
      30
    )
    const t = panel(
      g,
      print(
        192,
        96,
        (k, w, h) => {
          k.fillStyle = '#f3ebd4'
          k.fillRect(0, 0, w, h)
          k.strokeStyle = '#a02a18'
          k.lineWidth = 5
          k.strokeRect(6, 6, w - 12, h - 12)
          centred(
            k,
            ['CINNAMON', 'BUTTERSCOTCH', 'SPEARMINT', 'GRAPE'][i],
            w / 2,
            34,
            'bold 21px Arial',
            '#2a2722'
          )
          centred(k, '2 for 1¢', w / 2, 66, 'bold 24px Georgia', '#a02a18')
        },
        { seed: 80 + i, age: 0.3 }
      ),
      x + R + 0.0012,
      T0 + 0.07,
      z,
      0.078,
      0.04,
      PI / 2
    )
    t.castShadow = false
  })
  const page = print(
    1024,
    700,
    (k, w, h) => {
      const q = rng(19)
      k.fillStyle = '#d8d0bb'
      k.fillRect(0, 0, w, h)
      centred(k, 'The Mesa Courier', w / 2, 62, 'bold 82px Georgia', '#1d1b18')
      k.fillStyle = '#1d1b18'
      k.fillRect(30, 112, w - 60, 3)
      k.fillRect(30, 142, w - 60, 2)
      centred(k, 'VOL. XLI   No. 208', 150, 129, '15px Georgia', '#1d1b18')
      centred(k, 'FIFTEEN CENTS', w - 130, 129, '15px Georgia', '#1d1b18')
      centred(k, 'THURSDAY EVENING, SEPTEMBER 13, 1973', w / 2, 129, '15px Georgia', '#1d1b18')
      centred(k, 'HIGHWAY 9 TO STAY OPEN', w / 2, 188, 'bold 62px Georgia', '#1d1b18')
      centred(k, 'County Votes to Repave Desert Stretch', w / 2, 236, 'italic 30px Georgia', '#1d1b18')
      const P = k.createLinearGradient(0, 270, 0, 520)
      P.addColorStop(0, '#8f897b')
      P.addColorStop(0.6, '#c4bca8')
      P.addColorStop(0.62, '#3a362f')
      P.addColorStop(1, '#6d675b')
      k.fillStyle = P
      k.fillRect(360, 270, 310, 250)
      k.fillStyle = '#2a2722'
      k.beginPath()
      k.moveTo(360, 424)
      k.lineTo(420, 372)
      k.lineTo(500, 372)
      k.lineTo(530, 410)
      k.lineTo(670, 404)
      k.lineTo(670, 426)
      k.lineTo(360, 430)
      k.fill()
      k.fillStyle = '#d8d0bb'
      k.beginPath()
      k.moveTo(500, 520)
      k.lineTo(520, 428)
      k.lineTo(526, 428)
      k.lineTo(560, 520)
      k.fill()
      k.fillStyle = '#4a463e'
      for (const [x, y0] of [
        [36, 270],
        [196, 270],
        [360, 540],
        [520, 540],
        [690, 270],
        [850, 270]
      ])
        for (let y = y0; y < h - 20; y += 9) k.fillRect(x, y, q() > 0.1 ? 138 : 60 + q() * 60, 3.6)
    },
    { seed: 81, age: 0.12, rough: 0.92 }
  )
  for (let i = 0; i < 11; i++) {
    const t = 0.03 * (r() - 0.5),
      n = box(
        g,
        M.paper,
        X + 0.12 + 0.008 * (r() - 0.5),
        T0 + 0.005 + i * 0.0092,
        Z - 0.86 + 0.008 * (r() - 0.5),
        0.32,
        0.0082,
        0.44,
        t
      )
    n.castShadow = true
    for (const e of [-1, 1])
      box(g, M.news, X + 0.12 + e * 0.1605, T0 + 0.005 + i * 0.0092, Z - 0.86, 0.001, 0.0025, 0.43, t)
  }
  const p = panel(g, page, X + 0.12, T0 + 0.1065, Z - 0.86, 0.44, 0.318, PI / 2, -PI / 2)
  p.castShadow = false
  lathe(
    g,
    M.shellBlack,
    [
      [0, 0.012],
      [0.044, 0.012],
      [0.046, 0]
    ],
    X + 0.27,
    T0,
    Z + 1.28,
    28
  )
  lathe(
    g,
    M.chrome,
    [
      [0.043, 0.014],
      [0.0425, 0.022],
      [0.036, 0.038],
      [0.022, 0.049],
      [0.006, 0.053],
      [0.006, 0.062],
      [0.009, 0.064],
      [0.008, 0.069],
      [0, 0.07]
    ],
    X + 0.27,
    T0,
    Z + 1.28,
    32
  )
  const tray = group(g, '', X + 0.25, T0, Z - 0.5)
  soft(tray, M.shellRed, 0, 0.014, 0, 0.17, 0.028, 0.2, 0.003)
  for (const e of [-1, 1]) soft(tray, M.shellRed, 0, 0.035, e * 0.099, 0.17, 0.07, 0.004, 0.001)
  soft(tray, M.shellRed, -0.084, 0.055, 0, 0.004, 0.11, 0.2, 0.001)
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++)
      boxes.push([
        X + 0.25 - 0.055 + i * 0.034,
        T0 + 0.075 + 0.008 * r(),
        Z - 0.5 - 0.062 + j * 0.062,
        0.052,
        0.094,
        0.013,
        PI / 2 + 0.06 * (r() - 0.5),
        [12, 7, 15][j],
        1,
        -0.16
      ])
  const strawTin = group(g, '', X - 0.24, T0, Z - 0.3)
  lathe(
    strawTin,
    M.chrome,
    [
      [0, 0.004],
      [0.055, 0.002],
      [0.058, 0.012],
      [0.052, 0.018]
    ],
    0,
    0,
    0,
    32
  )
  lathe(
    strawTin,
    M.jar,
    [
      [0.051, 0.015],
      [0.051, 0.235]
    ],
    0,
    0,
    0,
    32
  ).castShadow = false
  lathe(
    strawTin,
    M.chrome,
    [
      [0.054, 0.225],
      [0.055, 0.243],
      [0.045, 0.252],
      [0.01, 0.256],
      [0.01, 0.27],
      [0, 0.274]
    ],
    0,
    0,
    0,
    32
  )
  for (let i = 0; i < 46; i++) {
    const a = r() * TAU,
      q = r() ** 0.5 * 0.043
    cyl(
      strawTin,
      i % 3 ? M.paper : M.gripRed,
      q * Math.cos(a),
      0.122,
      q * Math.sin(a),
      0.0029,
      0.205,
      0.0029,
      6
    )
  }
  for (const y of [1.22, 1.56, 1.9]) {
    soft(g, M.oak, -6.97, y, 0.65, 0.22, 0.024, 2.3, 0.004)
    for (const z of [-0.38, 0.65, 1.68])
      plate(g, M.oak, -6.98, y - 0.07, z, 0.19, 0.12, 0.018, { r: 0.05, edge: 0.003 })
    let z = -0.44
    while (z < 1.66) {
      const n = 3 + ((r() * 4) | 0),
        brand = (r() * 16) | 0,
        q = 0.8 + 0.25 * r(),
        w = 0.14 * q
      for (let i = 0; i < n && z < 1.7; i++, z += w + 0.005)
        for (let j = 0; j < 2; j++)
          boxes.push([
            -6.915 - j * 0.065,
            y + 0.012 + (w * 1.39) / 2,
            z + w / 2,
            w,
            w * 1.39,
            w * 0.39,
            PI / 2 + 0.05 * (r() - 0.5),
            brand,
            0.85 + 0.15 * r()
          ])
      z += 0.03 + 0.06 * r()
    }
  }
  const cl = group(g, '', -7.045, 2.42, 0.65, PI / 2)
  lathe(
    cl,
    M.shellRed,
    [
      [0.18, 0],
      [0.186, 0.03],
      [0.178, 0.05],
      [0.165, 0.052],
      [0.16, 0.04]
    ],
    0,
    0,
    0,
    56,
    'z'
  )
  const face = mesh(
    cl,
    new T.CircleGeometry(0.163, 48),
    print(
      512,
      512,
      (k, w) => {
        k.fillStyle = '#efe6cf'
        k.fillRect(0, 0, w, w)
        for (let i = 1; i < 13; i++) {
          const a = (i / 12) * TAU
          centred(
            k,
            '' + i,
            w / 2 + 190 * Math.sin(a),
            w / 2 - 190 * Math.cos(a),
            'bold 52px Georgia',
            '#1d1b18'
          )
        }
        for (let i = 0; i < 60; i++) {
          k.save()
          k.translate(w / 2, w / 2)
          k.rotate((i / 60) * TAU)
          k.fillStyle = '#1d1b18'
          k.fillRect(-2, -238, 4, i % 5 ? 10 : 18)
          k.restore()
        }
        centred(k, 'Red Rock', w / 2, w * 0.36, 'italic bold 46px Georgia', '#a02a18')
        centred(k, 'COLA', w / 2, w * 0.45, 'bold 26px Arial', '#a02a18', '6px')
      },
      { seed: 82, age: 0.15 }
    ),
    0,
    0,
    0.03
  )
  face.castShadow = false
  for (const [a, l, w] of [
    [-0.93, 0.085, 0.01],
    [1.55, 0.128, 0.007]
  ]) {
    const h = box(cl, M.black, l * 0.4 * Math.sin(a), l * 0.4 * Math.cos(a), 0.036, w, l * 1.2, 0.002)
    h.rotation.z = -a
  }
  cyl(cl, M.chrome, 0, 0, 0.038, 0.008, 0.006, 0.008, 16).rotation.x = PI / 2
  const cg = mesh(cl, new T.CircleGeometry(0.163, 40), M.glass, 0, 0, 0.046)
  cg.renderOrder = 2
}

function register(A, g, x, y, z) {
  const { mat: M } = A,
    q = group(g, '', x, y, z, PI / 2 - 0.32),
    W = 0.42,
    P = M.regPaint
  soft(q, P, 0, 0.062, 0, W + 0.05, 0.122, 0.46, 0.012)
  plate(q, P, 0, 0.064, 0.232, W - 0.01, 0.088, 0.012, { r: 0.008, edge: 0.003 })
  plate(q, M.chrome, 0, 0.064, 0.24, 0.15, 0.034, 0.008, {
    r: 0.014,
    edge: 0.003,
    holes: [[0, -0.002, 0.118, 0.012, 0.005]]
  })
  cyl(q, M.chrome, 0.165, 0.064, 0.241, 0.0085, 0.008, 0.0085, 16).rotation.x = PI / 2
  const side = [
    [0.205, 0.124],
    [0.205, 0.142],
    [0.06, 0.262],
    [0.04, 0.3],
    [0.04, 0.33],
    [-0.01, 0.398],
    [-0.01, 0.52],
    [-0.03, 0.536],
    [-0.15, 0.536],
    [-0.17, 0.52],
    [-0.205, 0.3],
    [-0.205, 0.124]
  ]
  rolled(
    q,
    P,
    side.map(([a, b]) => [-a, b]),
    W,
    0,
    0,
    0,
    'x'
  )
  for (const e of [-1, 1]) {
    rolled(
      q,
      M.chrome,
      side.map(([a, b]) => [-(a * 1.012), (b - 0.33) * 1.01 + 0.33]),
      0.005,
      e * (W / 2 + 0.001),
      0,
      0,
      'x'
    )
    rolled(
      q,
      P,
      side.map(([a, b]) => [-a * 0.94, (b - 0.33) * 0.95 + 0.33]),
      0.006,
      e * (W / 2 + 0.003),
      0,
      0,
      'x'
    )
  }
  const slope = Math.atan2(0.12, 0.145),
    kb = group(q, '', 0, 0.202, 0.1325)
  kb.rotation.x = -(PI / 2 - slope)
  kb.rotation.order = 'XYZ'
  plate(kb, M.shellBlack, -0.03, 0, 0.004, 0.325, 0.168, 0.006, { r: 0.008, edge: 0.002 })
  const face = print(
    1024,
    512,
    (k, w, h) => {
      k.clearRect(0, 0, w, h)
      for (let i = 0; i < 8; i++)
        for (let j = 0; j < 4; j++) {
          const X = (i + 0.5) * 128,
            Y = (j + 0.5) * 128
          k.fillStyle = j === 3 ? '#1c1b19' : j ? '#efe7d2' : '#a8281a'
          k.beginPath()
          k.arc(X, Y, 62, 0, 7)
          k.fill()
          const t =
            j === 3
              ? ['TAX', 'NO SALE', 'CHG', 'PAID', 'GRO', 'OIL', 'GAS', 'MISC'][i]
              : j === 2
                ? '' + (i + 1)
                : j === 1
                  ? (i + 1) * 10 + ''
                  : '$' + (i + 1)
          centred(
            k,
            t,
            X,
            Y + 4,
            'bold ' + (t.length > 3 ? 24 : t.length > 2 ? 36 : 58) + 'px Arial',
            j === 1 || j === 2 ? '#1c1b19' : '#f4ecd6'
          )
        }
    },
    { age: 0, rough: 0.25 }
  )
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 4; j++) {
      const X = -0.168 + i * 0.0385,
        Yk = -0.06 + j * 0.04,
        h = 0.02 + 0.004 * j
      cyl(kb, M.dull, X, Yk, h * 0.5 + 0.005, 0.004, h, 0.004, 8).rotation.x = PI / 2
      lathe(
        kb,
        M.chrome,
        [
          [0.0125, -0.003],
          [0.015, 0],
          [0.015, 0.0045],
          [0.0135, 0.0065]
        ],
        X,
        Yk,
        h + 0.006,
        20,
        'z'
      )
      const geo = new T.CircleGeometry(0.0136, 20),
        uv = geo.attributes.uv
      for (let n = 0; n < uv.count; n++) uv.setXY(n, (i + uv.getX(n)) / 8, (j + uv.getY(n)) / 4)
      mesh(kb, geo, face, X, Yk, h + 0.0122).castShadow = false
    }
  soft(kb, M.gripRed, 0.164, 0, 0.02, 0.032, 0.15, 0.026, 0.008)
  plate(q, M.chrome, 0, 0.462, -0.004, W - 0.05, 0.1, 0.012, {
    r: 0.012,
    edge: 0.003,
    holes: [[0, 0, W - 0.082, 0.07, 0.006]]
  })
  box(q, M.black, 0, 0.462, -0.014, W - 0.08, 0.072, 0.008)
  const flag = print(
    1024,
    256,
    (k, w, h) => {
      k.fillStyle = '#0b0b0c'
      k.fillRect(0, 0, w, h)
      ;['$', '4', '7', '5'].forEach((t, i) => {
        const X = [300, 440, 650, 800][i]
        k.fillStyle = '#f1ead8'
        k.fillRect(X - 58, 26, 116, 204)
        centred(k, t, X, 138, 'bold 170px Arial', '#141312')
      })
      centred(k, 'SALE', 116, 132, 'bold 62px Arial', '#c9a24a')
      k.fillStyle = '#f1ead8'
      k.beginPath()
      k.arc(546, 214, 11, 0, 7)
      k.fill()
    },
    { seed: 83, age: 0.05 }
  )
  panel(q, flag, 0, 0.462, -0.0075, W - 0.085, 0.07).castShadow = false
  const gl = panel(q, M.glass, 0, 0.462, 0.0005, W - 0.082, 0.07)
  gl.renderOrder = 2
  plate(q, M.brass, 0, 0.364, 0.018, 0.13, 0.03, 0.004, { r: 0.012, edge: 0.001, rx: -0.92 })
  for (const e of [-1, 1])
    for (const u of [0, 1, 2]) bolt(q, M.dull, e * (W / 2 + 0.007), 0.17 + u * 0.12, -0.12, 0.005, 'x', 0.004)
  box(q, M.black, 0.12, 0.537, -0.09, 0.07, 0.003, 0.012)
  sheet(q, M.paper, 4, 10, (u, v) => [
    0.092 + 0.056 * u,
    0.536 + 0.085 * v - 0.03 * v * v,
    -0.09 - 0.035 * v * v
  ]).castShadow = false
  lathe(
    q,
    M.chrome,
    [
      [0, 0.022],
      [0.022, 0.02],
      [0.026, 0]
    ],
    W / 2 + 0.008,
    0.255,
    -0.05,
    24,
    'x'
  ).rotation.z = 0
  strut(q, M.chrome, [W / 2 + 0.024, 0.255, -0.05], [W / 2 + 0.024, 0.335, 0.02], 0.014, 0.009)
  const knob = lathe(
    q,
    M.gripBlack,
    [
      [0, 0.072],
      [0.01, 0.07],
      [0.013, 0.05],
      [0.009, 0.02],
      [0.008, 0]
    ],
    W / 2 + 0.026,
    0.335,
    0.02,
    18,
    'x'
  )
  knob.castShadow = true
}
