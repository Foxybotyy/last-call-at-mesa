import * as T from 'three'
import { box, soft, cyl, rod, curve, panel, mesh, group, rng, basic, std } from '../engine/model.js'
import { sheet, plate, solid, bolt, strut, lathe } from '../engine/shape.js'
import { print, centred } from './print.js'

const PI = Math.PI,
  TAU = PI * 2

const wrap = (g, m, R, y0, y1, a0, a1, mid = PI / 2) => {
  const o = sheet(g, m, 28, 1, (u, v) => {
    const a = mid - (a0 + (a1 - a0) * u)
    return [R * Math.cos(a), y0 + (y1 - y0) * v, R * Math.sin(a)]
  })
  o.castShadow = false
  return o
}

export function extinguisher(A, p, x, y, z) {
  const { mat: M } = A,
    g = group(p, '', x, y, z),
    R = 0.082,
    red = M.extRed
  lathe(
    g,
    red,
    [
      [0, -0.262],
      [0.06, -0.262],
      [0.074, -0.258],
      [R, -0.246],
      [R, 0.15],
      [0.0805, 0.168],
      [0.0745, 0.19],
      [0.063, 0.21],
      [0.047, 0.224],
      [0.033, 0.231],
      [0.029, 0.236],
      [0.029, 0.246]
    ],
    0,
    0,
    0,
    56
  )
  lathe(
    g,
    M.gripBlack,
    [
      [0.0835, -0.268],
      [0.085, -0.262],
      [0.085, -0.236],
      [0.0828, -0.232]
    ],
    0,
    0,
    0,
    56
  )
  lathe(
    g,
    red,
    [
      [0.0822, 0.147],
      [0.0834, 0.15],
      [0.0834, 0.154],
      [0.0818, 0.158]
    ],
    0,
    0,
    0,
    56
  )
  const face = print(
    1024,
    900,
    (c, w, h) => {
      c.fillStyle = '#ece5d2'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#b3231a'
      c.fillRect(0, 0, w, 150)
      centred(c, 'FIRE EXTINGUISHER', w / 2, 78, 'bold 82px Arial Narrow, Arial', '#fff6e0', '4px')
      const step = (i, t, s) => {
        const X = 175 + i * 337
        c.fillStyle = '#1d1b18'
        c.beginPath()
        c.arc(X - 110, 212, 30, 0, 7)
        c.fill()
        centred(c, '' + (i + 1), X - 110, 214, 'bold 42px Arial', '#fff')
        centred(c, t, X + 18, 214, 'bold 34px Arial', '#1d1b18')
        c.strokeStyle = '#1d1b18'
        c.lineWidth = 5
        c.strokeRect(X - 140, 262, 280, 230)
        c.save()
        c.translate(X, 380)
        s()
        c.restore()
      }
      const can = () => {
        c.fillStyle = '#b3231a'
        c.beginPath()
        c.roundRect(-34, -42, 60, 130, 16)
        c.fill()
        c.fillStyle = '#1d1b18'
        c.fillRect(-22, -62, 36, 22)
      }
      step(0, 'PULL PIN', () => {
        can()
        c.strokeStyle = '#1d1b18'
        c.lineWidth = 7
        c.beginPath()
        c.arc(52, -58, 17, 0, 7)
        c.stroke()
        c.beginPath()
        c.moveTo(12, -58)
        c.lineTo(36, -58)
        c.stroke()
      })
      step(1, 'AIM LOW', () => {
        can()
        c.strokeStyle = '#1d1b18'
        c.lineWidth = 11
        c.beginPath()
        c.moveTo(-20, -50)
        c.quadraticCurveTo(-84, -30, -70, 44)
        c.stroke()
        c.fillStyle = '#e58a1f'
        c.beginPath()
        c.moveTo(60, 92)
        c.quadraticCurveTo(48, 46, 78, 18)
        c.quadraticCurveTo(110, 52, 98, 92)
        c.fill()
      })
      step(2, 'SQUEEZE', () => {
        can()
        c.fillStyle = '#1d1b18'
        c.beginPath()
        c.moveTo(-26, -66)
        c.lineTo(76, -90)
        c.lineTo(78, -78)
        c.lineTo(-20, -52)
        c.fill()
        c.fillRect(-20, -50, 96, 11)
      })
      c.fillStyle = '#1d1b18'
      c.fillRect(35, 520, w - 70, 5)
      ;['DRY CHEMICAL   ·   20 LB   ·   RATING 40-B:C', 'FOR GASOLINE, GREASE AND ELECTRICAL FIRES'].forEach(
        (t, i) => centred(c, t, w / 2, 565 + i * 46, 'bold 31px Arial', i ? '#b3231a' : '#1d1b18')
      )
      for (let i = 0; i < 3; i++) {
        const X = 190 + i * 322
        c.fillStyle = '#1d1b18'
        if (i === 0) {
          c.beginPath()
          c.moveTo(X, 652)
          c.lineTo(X + 76, 790)
          c.lineTo(X - 76, 790)
          c.fill()
        } else if (i === 1) c.fillRect(X - 66, 660, 132, 132)
        else {
          c.beginPath()
          c.arc(X, 726, 70, 0, 7)
          c.fill()
        }
        centred(c, 'ABC'[i], X, i ? 728 : 745, 'bold 74px Arial', '#ece5d2')
        if (!i) {
          c.strokeStyle = '#b3231a'
          c.lineWidth = 13
          c.beginPath()
          c.moveTo(X - 86, 660)
          c.lineTo(X + 86, 800)
          c.stroke()
        }
      }
      centred(c, 'INSPECT EACH MONTH   ·   RECHARGE AFTER USE', w / 2, 850, '25px Arial', '#1d1b18')
    },
    { seed: 91, age: 0.5, rough: 0.34 }
  )
  face.side = T.DoubleSide
  wrap(g, face, R + 0.0006, -0.11, 0.108, -1.02, 1.02)
  lathe(
    g,
    M.dull,
    [
      [0.03, 0.236],
      [0.03, 0.25],
      [0.0265, 0.254]
    ],
    0,
    0,
    0,
    6
  )
  lathe(
    g,
    M.brass,
    [
      [0.022, 0.25],
      [0.022, 0.282],
      [0.019, 0.29],
      [0, 0.29]
    ],
    0,
    0,
    0,
    28
  )
  soft(g, M.dull, 0, 0.282, -0.004, 0.03, 0.03, 0.052, 0.005)
  const gauge = group(g, '', 0, 0.268, 0.024)
  lathe(
    gauge,
    M.chrome,
    [
      [0, -0.006],
      [0.0185, -0.006],
      [0.0195, 0],
      [0.0195, 0.007],
      [0.017, 0.009]
    ],
    0,
    0,
    0,
    32,
    'z'
  )
  const dial = mesh(
    gauge,
    new T.CircleGeometry(0.0172, 32),
    print(
      256,
      256,
      (c, w) => {
        c.fillStyle = '#f3efe2'
        c.fillRect(0, 0, w, w)
        c.lineWidth = 26
        for (const [a, b, k] of [
          [2.6, 3.9, '#c0281c'],
          [3.9, 5.5, '#2f8a45'],
          [5.5, 6.8, '#c0281c']
        ]) {
          c.strokeStyle = k
          c.beginPath()
          c.arc(128, 128, 88, a, b)
          c.stroke()
        }
        centred(c, '195', 128, 178, 'bold 34px Arial', '#1d1b18')
        c.strokeStyle = '#1d1b18'
        c.lineWidth = 8
        c.beginPath()
        c.moveTo(128, 140)
        c.lineTo(134, 54)
        c.stroke()
      },
      { seed: 92, age: 0.1 }
    ),
    0,
    0,
    0.0075
  )
  dial.castShadow = false
  mesh(gauge, new T.CircleGeometry(0.0172, 28), M.jar, 0, 0, 0.0088).castShadow = false
  const bar = (pts, m, w) => {
    const s = new T.Shape(pts.map(q => new T.Vector2(...q)))
    return solid(g, m, s, 0, 0, 0, w, { edge: 0.0016 })
  }
  bar(
    [
      [-0.018, 0.286],
      [0.02, 0.286],
      [0.055, 0.276],
      [0.118, 0.27],
      [0.124, 0.262],
      [0.118, 0.256],
      [0.05, 0.262],
      [0.014, 0.272],
      [-0.018, 0.272]
    ],
    M.gripBlack,
    0.022
  )
  const lever = bar(
    [
      [-0.026, 0.296],
      [-0.01, 0.318],
      [0.04, 0.336],
      [0.124, 0.352],
      [0.13, 0.345],
      [0.126, 0.337],
      [0.046, 0.322],
      [0.004, 0.3]
    ],
    M.gripBlack,
    0.024
  )
  for (const e of [-1, 1]) bolt(g, M.chrome, -0.008, 0.302, e * 0.014, 0.0045, 'z', 0.004)
  rod(g, M.chrome, [0.028, 0.3, -0.024], [0.028, 0.3, 0.022], 0.0022, 8)
  const ringPull = mesh(g, new T.TorusGeometry(0.0125, 0.0016, 8, 28), M.chrome, 0.028, 0.3, 0.0345)
  ringPull.rotation.y = PI / 2
  curve(
    g,
    M.gripRed,
    [
      [0.028, 0.3, 0.021],
      [0.04, 0.288, 0.024],
      [0.046, 0.268, 0.018],
      [0.036, 0.262, 0.01]
    ],
    0.001,
    18,
    5
  )
  curve(
    g,
    M.rubber,
    [
      [-0.016, 0.282, 0.002],
      [-0.046, 0.286, 0.006],
      [-0.082, 0.262, 0.012],
      [-0.103, 0.2, 0.018],
      [-0.107, 0.1, 0.022],
      [-0.106, -0.02, 0.024],
      [-0.104, -0.08, 0.024]
    ],
    0.0088,
    64,
    14
  )
  cyl(g, M.brass, -0.026, 0.283, 0.003, 0.0105, 0.018, 0.0105, 6).rotation.z = PI / 2
  lathe(
    g,
    M.gripBlack,
    [
      [0.0088, 0.03],
      [0.011, 0.024],
      [0.011, 0.006],
      [0.0125, -0.012],
      [0.0165, -0.066],
      [0.015, -0.066],
      [0.007, 0.0]
    ],
    -0.104,
    -0.104,
    0.024,
    22
  )
  plate(g, M.dull, -0.094, 0.06, 0.02, 0.03, 0.012, 0.022, { r: 0.004 })
  soft(g, M.shellBlack, 0, -0.02, -R - 0.012, 0.06, 0.46, 0.006, 0.002)
  for (const y of [-0.215, 0.175]) bolt(g, M.dull, 0, y, -R - 0.007, 0.008, 'z', 0.005)
  lathe(
    g,
    M.dull,
    [
      [0.0815, 0.1125],
      [0.0834, 0.114],
      [0.0834, 0.1385],
      [0.0815, 0.14]
    ],
    0,
    0,
    0,
    56
  ).scale.set(1, 1, 1)
  soft(g, M.dull, 0.0, 0.1262, 0.085, 0.036, 0.03, 0.007, 0.002)
  soft(g, M.dull, 0.018, 0.1262, 0.089, 0.03, 0.012, 0.004, 0.001)
  soft(g, M.shellBlack, 0, -0.272, -0.02, 0.075, 0.007, 0.14, 0.002)
  const tag = group(g, '', 0.05, 0.235, 0.04)
  tag.rotation.set(0.12, -0.2, 0.1)
  panel(
    tag,
    print(
      256,
      420,
      (c, w, h) => {
        c.fillStyle = '#e0c25a'
        c.fillRect(0, 0, w, h)
        centred(c, 'INSPECTION', w / 2, 64, 'bold 34px Arial', '#1d1b18')
        c.fillStyle = '#1d1b18'
        for (let i = 0; i < 9; i++) c.fillRect(20, 100 + i * 33, w - 40, 2.5)
        c.font = '26px Georgia'
        c.textAlign = 'left'
        ;['Jan 73  RH', 'Mar 73  RH', 'May 73  JM', 'Jul 73  RH'].forEach((t, i) =>
          c.fillText(t, 28, 124 + i * 33)
        )
        c.beginPath()
        c.arc(w / 2, 22, 9, 0, 7)
        c.fill()
      },
      { seed: 93, age: 0.5, both: true }
    ),
    0,
    -0.05,
    0,
    0.046,
    0.076
  ).castShadow = false
  return g
}

export function stand(A, g) {
  const { mat: M } = A,
    m = M.shellRed
  soft(g, M.dark, 0, 0.03, 0, 0.3, 0.06, 0.24, 0.006)
  plate(g, m, 0, 0.47, 0.125, 0.325, 0.8, 0.018, {
    r: 0.016,
    edge: 0.005,
    holes: [[0, 0.255, 0.205, 0.105, 0.012]]
  })
  for (const e of [-1, 1])
    plate(g, m, e * 0.1565, 0.47, 0, 0.236, 0.8, 0.016, { ry: PI / 2, r: 0.014, edge: 0.005 })
  plate(g, m, 0, 0.47, -0.125, 0.325, 0.8, 0.016, { r: 0.014, edge: 0.004 })
  box(g, M.black, 0, 0.725, 0.095, 0.24, 0.14, 0.03)
  const flap = plate(g, m, 0, 0.722, 0.118, 0.198, 0.098, 0.008, { r: 0.01, edge: 0.002 })
  flap.rotation.x = 0.14
  soft(g, M.chrome, 0, 0.683, 0.131, 0.1, 0.01, 0.012, 0.003)
  panel(
    g,
    print(
      512,
      256,
      (c, w, h) => {
        centred(c, 'LITTER', w / 2, h * 0.42, 'bold 104px Arial Narrow, Arial', '#efe6cf', '8px')
        centred(c, 'THANK YOU', w / 2, h * 0.78, 'bold 38px Arial', '#efe6cf', '6px')
      },
      { clear: true, age: 1.1, seed: 94 }
    ),
    0,
    0.55,
    0.135,
    0.21,
    0.105
  )
  for (const e of [-1, 1])
    for (const y of [0.1, 0.84]) bolt(g, M.dull, e * 0.146, y, 0.1355, 0.0052, 'z', 0.003)
  const lk = cyl(g, M.chrome, 0.125, 0.4, 0.137, 0.01, 0.008, 0.01, 16)
  lk.rotation.x = PI / 2
  box(g, M.black, 0.125, 0.4, 0.1414, 0.0018, 0.008, 0.001)
  for (const y of [0.22, 0.62]) cyl(g, M.dull, -0.166, y, 0.122, 0.007, 0.07, 0.007, 12)
  const top = new T.Shape()
  top.moveTo(-0.17, -0.133)
  top.lineTo(0.17, -0.133)
  top.lineTo(0.17, 0.133)
  top.lineTo(-0.17, 0.133)
  top.closePath()
  const hole = new T.Path()
  hole.absarc(-0.04, -0.018, 0.103, 0, TAU, true)
  top.holes.push(hole)
  solid(g, M.brushed, top, 0, 0.882, 0, 0.02, { edge: 0.004, rx: -PI / 2, steps: 28 })
  lathe(
    g,
    M.zinc,
    [
      [0.112, 0.03],
      [0.114, 0.034],
      [0.111, 0.037],
      [0.103, 0.033],
      [0.09, -0.17],
      [0, -0.172]
    ],
    -0.04,
    0.866,
    0.018,
    44
  )
  lathe(
    g,
    M.zinc,
    [
      [0.1015, 0.03],
      [0.089, -0.168]
    ],
    -0.04,
    0.866,
    0.018,
    44
  )
  const water = mesh(g, new T.CircleGeometry(0.0985, 40).rotateX(-PI / 2), M.wash, -0.04, 0.842, 0.018)
  water.castShadow = false
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4,
      q = 0.03 + 0.06 * (((i * 37) % 16) / 16)
    const o = mesh(
      g,
      new T.SphereGeometry(0.006 + 0.004 * (((i * 7) % 5) / 5), 10, 6),
      M.jar,
      -0.04 + q * Math.cos(a),
      0.842,
      0.018 + q * Math.sin(a)
    )
    o.scale.y = 0.5
    o.castShadow = false
  }
  const squeegee = (x, y, z, rx, rz) => {
    const q = group(g, '', x, y, z)
    q.rotation.set(rx, 0, rz)
    rod(q, M.plank, [0, 0, 0], [0, 0.52, 0], 0.0095, 14, 0.0105)
    lathe(
      q,
      M.gripRed,
      [
        [0.0115, 0.42],
        [0.0135, 0.43],
        [0.0135, 0.52],
        [0.01, 0.532],
        [0, 0.534]
      ],
      0,
      0,
      0,
      16
    )
    lathe(
      q,
      M.dull,
      [
        [0.0125, -0.02],
        [0.0125, 0.045],
        [0.0105, 0.05]
      ],
      0,
      0,
      0,
      16
    )
    strut(q, M.dull, [0, 0, 0], [-0.055, -0.035, 0], 0.01, 0.006)
    strut(q, M.dull, [0, 0, 0], [0.055, -0.035, 0], 0.01, 0.006)
    soft(q, M.dull, 0, -0.045, 0, 0.205, 0.02, 0.016, 0.004)
    soft(q, M.sponge, 0, -0.047, 0.017, 0.198, 0.03, 0.024, 0.006)
    sheet(q, M.rubber, 8, 2, (u, v) => [(u - 0.5) * 0.208, -0.054 - 0.022 * v, -0.006 - 0.004 * v * v])
  }
  squeegee(-0.055, 0.9, 0.01, 0.1, -0.32)
  squeegee(0.12, 1.02, 0.062, -0.05, 0.05)
  curve(
    g,
    M.dull,
    [
      [0.12, 1.29, -0.085],
      [0.12, 1.27, 0.02],
      [0.12, 1.262, 0.052],
      [0.12, 1.285, 0.064]
    ],
    0.0035,
    18,
    8
  )
  plate(g, m, 0, 1.1, -0.118, 0.325, 0.46, 0.014, { r: 0.02, edge: 0.004 })
  const d = group(g, '', -0.035, 1.155, -0.06)
  plate(d, M.towelBox, 0, 0, 0.048, 0.232, 0.25, 0.01, {
    r: 0.016,
    edge: 0.004,
    holes: [[0, -0.045, 0.04, 0.105, 0.018]]
  })
  for (const e of [-1, 1]) soft(d, M.towelBox, e * 0.1125, 0, 0, 0.008, 0.248, 0.1, 0.003)
  soft(d, M.towelBox, 0, 0.123, 0, 0.23, 0.008, 0.1, 0.003)
  box(d, M.paper, 0, -0.012, 0.03, 0.205, 0.2, 0.026)
  soft(d, M.towelBox, 0, -0.127, 0.034, 0.23, 0.01, 0.028, 0.003)
  panel(
    d,
    print(
      512,
      200,
      (c, w, h) => {
        centred(c, 'WINDSHIELD', w / 2, 64, 'bold 62px Arial Narrow, Arial', '#b3231a', '5px')
        centred(c, 'TOWELS', w / 2, 138, 'bold 62px Arial Narrow, Arial', '#1d1b18', '8px')
      },
      { clear: true, age: 0.5, seed: 95 }
    ),
    0,
    0.066,
    0.0535,
    0.19,
    0.074
  )
  const tw = sheet(d, M.towel, 10, 16, (u, v) => [
    (u - 0.5) * 0.196 + 0.004 * Math.sin(v * 5),
    -0.125 - 0.125 * v,
    0.036 + 0.03 * Math.sin(v * 2.2) + 0.007 * Math.sin(u * 11 + v * 3) * v
  ])
  tw.castShadow = true
  const h = group(g, '', 0, 1.322, -0.11)
  plate(h, M.fixture, 0, 0.04, 0, 0.325, 0.09, 0.01, { r: 0.014 })
  panel(
    h,
    print(
      768,
      200,
      (c, w, h) => {
        c.fillStyle = '#ece4cd'
        c.fillRect(0, 0, w, h)
        centred(c, 'Clean windshield, safer trip', w / 2, h * 0.4, 'italic bold 50px Georgia', '#a02a18')
        centred(c, 'HELP YOURSELF', w / 2, h * 0.76, 'bold 36px Arial', '#1d1b18', '8px')
      },
      { seed: 96, age: 0.6 }
    ),
    0,
    0.04,
    0.0056,
    0.308,
    0.078
  ).castShadow = false
}

export function lampHead(A, g, x, y, z) {
  const { mat: M } = A,
    h = group(g, '', x, y, z)
  lathe(
    h,
    M.zinc,
    [
      [0, 0.215],
      [0.03, 0.213],
      [0.033, 0.205],
      [0.033, 0.17],
      [0.04, 0.166],
      [0.04, 0.156]
    ],
    0,
    0,
    0,
    28
  )
  lathe(
    h,
    M.lampEye,
    [
      [0.0335, 0.2],
      [0.034, 0.178]
    ],
    0,
    0,
    0,
    20
  )
  lathe(
    h,
    M.lampBody,
    [
      [0.04, 0.156],
      [0.076, 0.15],
      [0.092, 0.136],
      [0.096, 0.11],
      [0.096, 0.05],
      [0.104, 0.04],
      [0.104, 0.022],
      [0.09, 0.014]
    ],
    0,
    0,
    0,
    44
  )
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU,
      f = box(h, M.lampBody, 0.098 * Math.cos(a), 0.09, 0.098 * Math.sin(a), 0.016, 0.07, 0.0045)
    f.rotation.y = -a
  }
  lathe(
    h,
    M.lampBody,
    [
      [0.09, 0.018],
      [0.12, 0.01],
      [0.168, -0.02],
      [0.205, -0.066],
      [0.224, -0.108],
      [0.231, -0.112],
      [0.231, -0.12],
      [0.224, -0.122]
    ],
    0,
    0,
    0,
    64
  )
  lathe(
    h,
    M.lampInner,
    [
      [0.092, 0.01],
      [0.12, 0.002],
      [0.163, -0.026],
      [0.199, -0.07],
      [0.219, -0.116]
    ],
    0,
    0,
    0,
    64
  )
  A.yardBulb = basic(0xffd9a0, { side: T.DoubleSide })
  const b = lathe(
    h,
    A.yardBulb,
    [
      [0, -0.15],
      [0.034, -0.144],
      [0.05, -0.12],
      [0.054, -0.086],
      [0.04, -0.04],
      [0.022, -0.006],
      [0.022, 0.01]
    ],
    0,
    0,
    0,
    30
  )
  b.castShadow = false
  const lens = sheet(
    h,
    M.lampLens,
    120,
    [0, 0.08, 0.2, 0.35, 0.5, 0.62, 0.72, 0.8, 0.87, 0.93, 0.97, 1],
    (u, v) => {
      const a = u * TAU,
        t = (v * PI) / 2,
        R =
          0.122
          * Math.cos(t) ** 0.55
          * (1 + 0.016 * Math.sin(a * 30) * (1 - v * 0.7))
          * (1 + 0.01 * Math.sin(v * 44))
      return [R * Math.cos(a), -0.052 - 0.15 * Math.sin(t), R * Math.sin(a)]
    },
    { closed: true }
  )
  lens.castShadow = false
  lens.renderOrder = 3
  lathe(
    h,
    M.chrome,
    [
      [0.121, -0.046],
      [0.127, -0.05],
      [0.127, -0.06],
      [0.121, -0.064]
    ],
    0,
    0,
    0,
    48
  )
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.4
    soft(h, M.chrome, 0.128 * Math.cos(a), -0.052, 0.128 * Math.sin(a), 0.012, 0.022, 0.012, 0.003)
  }
  return h
}

export function wallLamp(A, g, x, y, z, ry, { up = 0.7 } = {}) {
  const { mat: M } = A,
    h = group(g, '', x, y, z, ry)
  A.wallBulb ??= basic(0xffc070, { side: T.DoubleSide })
  const back = lathe(
    h,
    M.lampBody,
    [
      [0, 0.03],
      [0.052, 0.03],
      [0.06, 0.024],
      [0.066, 0.008],
      [0.066, 0]
    ],
    0,
    0,
    0,
    36
  )
  back.rotation.x = PI / 2
  for (const e of [-1, 1]) bolt(h, M.zinc, e * 0.046, 0, 0.03, 0.007, 'z', 0.008)
  curve(
    h,
    M.lampBody,
    [
      [0, 0, 0.02],
      [0, 0.012, 0.055],
      [0, 0.006, 0.088],
      [0, -0.018, 0.098]
    ],
    0.02,
    16,
    16
  )
  lathe(
    h,
    M.lampBody,
    [
      [0.012, -0.004],
      [0.04, -0.012],
      [0.049, -0.022],
      [0.049, -0.044],
      [0.044, -0.048]
    ],
    0,
    0,
    0.098,
    36
  )
  const bulb = lathe(
    h,
    A.wallBulb,
    [
      [0, -0.128],
      [0.015, -0.124],
      [0.025, -0.108],
      [0.027, -0.092],
      [0.018, -0.066],
      [0.012, -0.05]
    ],
    0,
    0,
    0.098,
    20
  )
  bulb.castShadow = false
  const jar = sheet(
    h,
    M.lampLens,
    72,
    [0, 0.12, 0.3, 0.5, 0.7, 0.85, 0.95, 1],
    (u, v) => {
      const a = u * TAU,
        t = (v * PI) / 2,
        R = 0.041 * Math.cos(t) ** 0.42 * (1 + 0.03 * Math.sin(a * 18) * (1 - v))
      return [R * Math.cos(a), -0.046 - 0.112 * Math.sin(t), 0.098 + R * Math.sin(a)]
    },
    { closed: true }
  )
  jar.castShadow = false
  jar.renderOrder = 3
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.3,
      p = (r, q) => [r * Math.cos(a), q, 0.098 + r * Math.sin(a)]
    curve(
      h,
      M.zinc,
      [p(0.05, -0.03), p(0.055, -0.06), p(0.055, -0.12), p(0.04, -0.158), p(0.004, -0.17)],
      0.0022,
      20,
      6
    ).castShadow = false
  }
  for (const q of [-0.052, -0.112]) {
    const c = mesh(h, new T.TorusGeometry(0.0555, 0.002, 6, 40).rotateX(PI / 2), M.zinc, 0, q, 0.098)
    c.castShadow = false
  }
  rod(h, M.zinc, [0, 0.06, 0.016], [0, up, 0.016], 0.0095, 10)
  soft(h, M.zinc, 0, 0.105, 0.018, 0.062, 0.085, 0.036, 0.006)
  for (const q of [0.24, up - 0.1]) {
    box(h, M.zinc, 0, q, 0.008, 0.05, 0.014, 0.016)
  }
  A.lamp(h, 'shop', 0, -0.11, 0.115, {
    dir: [0, -0.62, 1],
    rgb: [1, 0.6, 0.27],
    power: 7.5,
    reach: 15,
    near: 0.1,
    wide: 80,
    level: () => (!A.tracing && A.indoors?.(A.cam.position) ? 0 : 1)
  })
  return h
}
