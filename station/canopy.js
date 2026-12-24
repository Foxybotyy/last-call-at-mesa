import * as T from 'three'
import { box, soft, cyl, rod, curve, panel, mesh, batch, group, rng } from '../engine/model.js'
import { sheet, plate, solid, rolled, beamSection, bolt, letters, strut, lathe } from '../engine/shape.js'
import { print, centred } from './print.js'
import { extinguisher } from './fittings.js'

const COOL = new T.Color(0.8, 1, 0.94),
  PI = Math.PI

export function tubes(A, g, list, name, open = true) {
  const M = A.mat,
    L = 1.24,
    m = new T.InstancedMesh(
      new T.CylinderGeometry(0.0165, 0.0165, L - 0.05, 12, 1).rotateZ(PI / 2),
      M.tube,
      list.length * 2
    ),
    o = new T.Object3D()
  list.forEach(([x, y, z, ry = 0], i) => {
    const loose = A.film && name === 'Canopy tubes' && i === 7,
      hang = loose && group(g, 'Loose light', x - L / 2 - 0.02, y + 0.06, z)
    let f
    if (loose) {
      hang.userData.articulated = true
      f = group(hang, '', L / 2 + 0.02, -0.06, 0)
      A.looseLight = { hang, body: f, bulbs: [] }
      for (const s of [-1, 1]) {
        const b = mesh(
          f,
          new T.CylinderGeometry(0.0165, 0.0165, L - 0.05, 14, 1).rotateZ(PI / 2),
          new T.MeshBasicMaterial(),
          0,
          0,
          s * 0.058
        )
        b.castShadow = false
        A.looseLight.bulbs.push(b)
      }
    } else f = group(g, '', x, y, z, ry)
    for (const s of [-1, 1]) {
      o.scale.setScalar(loose ? 0 : 1)
      o.position.set(x + s * 0.058 * Math.sin(ry), y, z + s * 0.058 * Math.cos(ry))
      o.rotation.y = ry
      o.updateMatrix()
      m.setMatrixAt(i * 2 + (s > 0), o.matrix)
      m.setColorAt(i * 2 + (s > 0), COOL)
      for (const e of [-1, 1]) {
        soft(f, M.white, e * (L / 2 - 0.012), 0.012, s * 0.058, 0.022, 0.055, 0.034, 0.006).castShadow = false
      }
    }
    const tray = rolled(
      f,
      M.fixture,
      [
        [-0.128, 0.004],
        [-0.066, 0.062],
        [0.066, 0.062],
        [0.128, 0.004],
        [0.132, 0.008],
        [0.07, 0.11],
        [-0.07, 0.11],
        [-0.132, 0.008]
      ],
      L + 0.06,
      0,
      0,
      0
    )
    tray.castShadow = false
    for (const e of [-1, 1]) {
      plate(f, M.fixture, e * (L / 2 + 0.032), 0.055, 0, 0.262, 0.108, 0.006, {
        ry: PI / 2,
        r: 0.02
      }).castShadow = false
    }
    soft(f, M.fixture, 0, 0.052, 0, L - 0.1, 0.022, 0.06, 0.008).castShadow = false
  })
  m.frustumCulled = false
  m.name = name
  g.add(m)
  const lamp = {
    mesh: m,
    at: list.map(p => new T.Vector3(p[0], p[1], p[2])),
    level: list.map(() => 1),
    power: 16,
    group: g
  }
  A.tubes.push(lamp)
  return lamp
}

function island(g, M, z) {
  const s = new T.Shape(),
    L = 4.42,
    R = 0.6
  s.moveTo(-L, -R)
  s.lineTo(L, -R)
  s.absarc(L, 0, R, -PI / 2, PI / 2)
  s.lineTo(-L, R)
  s.absarc(-L, 0, R, PI / 2, PI * 1.5)
  const lay = (m, k, h, y, edge) => {
    const q = solid(g, m, s, 0, y, z, h, { edge, rx: -PI / 2, steps: 20 })
    q.scale.set((L + R * k) / (L + R), k, 1)
    return q
  }
  lay(M.concrete, 1, 0.18, 0.1, 0.02)
  lay(M.kerb, 1.028, 0.145, 0.065, 0.01)
  lay(M.concrete, 1.1, 0.02, 0.006, 0.004)
}

function column(g, M, x, z, Y, k) {
  const w = 0.2
  soft(g, M.column, x, Y / 2 + 0.02, z, w, Y - 0.1, w, 0.02)
  soft(g, M.columnRed, x, 0.72, z, w + 0.004, 1.1, w + 0.004, 0.02)
  soft(g, M.concrete, x, 0.205, z, 0.46, 0.05, 0.46, 0.008)
  soft(g, M.steel, x, 0.24, z, 0.4, 0.022, 0.4, 0.004)
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      const bx = x + a * 0.155,
        bz = z + b * 0.155
      cyl(g, M.steel, bx, 0.254, bz, 0.023, 0.004, 0.023, 16)
      bolt(g, M.steel, bx, 0.266, bz, 0.0165, 'y', 0.02)
      cyl(g, M.steel, bx, 0.29, bz, 0.0085, 0.034, 0.0085, 8)
    }
  const rib = new T.Shape(
    [
      [0, 0],
      [0.085, 0],
      [0.085, 0.02],
      [0.012, 0.13],
      [0, 0.13]
    ].map(p => new T.Vector2(...p))
  )
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2,
      q = group(g, '', x, 0.25, z, a)
    solid(q, M.columnRed, rib, w / 2, 0, 0, 0.01, { edge: 0.001 })
    const top = solid(q, M.column, rib, w / 2, Y - 0.4, 0, 0.012, { edge: 0.001 })
    top.scale.set(1.15, -1.2, 1)
  }
  soft(g, M.steel, x, Y - 0.105, z, 0.4, 0.02, 0.34, 0.004)
  for (const a of [-1, 1])
    for (const b of [-1, 1]) bolt(g, M.steel, x + a * 0.145, Y - 0.125, z + b * 0.12, 0.015, 'y', 0.018)
}

export function canopy(A) {
  const { mat: M } = A,
    o = A.object('Canopy', 'Structure', -7, 0, 0),
    g = o.body,
    r = rng(77)
  const W = 16.4,
    D = 9.8,
    Y = 4.75
  box(g, M.boards, 0, Y + 0.215, 0, W - 0.2, 0.05, D - 0.2)
  box(g, M.roof, 0, Y + 0.93, 0, W - 0.1, 0.06, D - 0.1)
  for (const s of [-1, 1]) {
    rolled(g, M.beam, beamSection(0.27, 0.17), W - 0.24, 0, Y + 0.055, s * 2.3)
    rolled(g, M.beam, beamSection(0.18, 0.12, 0.01, 0.013), D - 0.24, s * 3.45, Y + 0.1, 0, 'z')
  }
  for (const x of [-7.1, -5.2, -1.75, 0, 1.75, 5.2, 7.1])
    rolled(g, M.beam, beamSection(0.13, 0.08, 0.008, 0.01), D - 0.24, x, Y + 0.125, 0, 'z')
  for (const s of [-1, 1])
    for (const x of [-3.45, 3.45])
      for (const e of [-1, 1]) {
        soft(g, M.beam, x + e * 0.1, Y + 0.05, s * 2.3, 0.01, 0.24, 0.15, 0.002)
        for (const b of [-0.045, 0.045])
          bolt(g, M.steel, x + e * 0.107, Y + 0.03, s * 2.3 + b, 0.012, 'x', 0.012)
      }
  for (const s of [-1, 1]) {
    const run = (len, n, ry, at) => {
      const f = group(g, '', ...at, ry)
      for (let i = 0; i < n; i++) {
        const w = len / n,
          x = -len / 2 + (i + 0.5) * w
        const q = box(f, M.fascia, x, Y + 0.52, 0, w - 0.006, 0.9, 0.035)
        q.rotation.x = 0.004 * (r() - 0.5)
        q.position.z += 0.006 * (r() - 0.5)
        if (i) box(f, M.trim, x - w / 2, Y + 0.52, 0.02, 0.055, 0.9, 0.008)
        for (const y of [0.12, 0.9])
          for (let k = 0; k < 5; k++)
            bolt(f, M.steel, x - w / 2 + ((k + 0.5) * w) / 5, Y + y, 0.02, 0.009, 'z', 0.006)
      }
      rolled(
        f,
        M.trim,
        [
          [-0.07, 0],
          [0.045, 0],
          [0.045, -0.075],
          [0.052, -0.075],
          [0.052, 0.022],
          [-0.07, 0.012]
        ],
        len + 0.1,
        0,
        Y + 0.965,
        0
      )
      rolled(
        f,
        M.trim,
        [
          [-0.12, 0],
          [0.03, 0],
          [0.03, 0.09],
          [0.04, 0.09],
          [0.04, -0.028],
          [0.034, -0.028],
          [0.034, -0.008],
          [-0.12, -0.008]
        ],
        len + 0.08,
        0,
        Y + 0.055,
        0
      )
      box(f, M.red, 0, Y + 0.3, 0.0225, len + 0.045, 0.155, 0.01)
      for (const y of [0.218, 0.382]) box(f, M.trim, 0, Y + y, 0.024, len + 0.048, 0.012, 0.014)
    }
    run(W, 6, s > 0 ? 0 : PI, [0, 0, (s * D) / 2])
    run(D, 4, (s * PI) / 2, [(s * W) / 2, 0, 0])
  }
  for (const s of [-1, 1]) {
    const f = group(g, '', 0, 0, s * (D / 2 + 0.018), s > 0 ? 0 : PI)
    letters(f, A.mat.signLit, 'MESA', -5.55, Y + 0.665, 0.01, 0.36, 0.045, { space: 0.05 })
    const row = letters(f, A.mat.signLit, 'GASOLINE', 4.9, Y + 0.665, 0.01, 0.26, 0.035, { space: 0.07 })
    row.children[s > 0 ? 4 : 1].material = A.mat.signRed
  }
  for (const s of [-1, 1]) {
    for (const x of [-3.45, 3.45]) column(g, M, x, s * 2.3, Y, x)
    island(g, M, s * 2.3)
  }
  const px = 3.45,
    pz = -2.3
  curve(
    g,
    M.zinc,
    [
      [px - 0.8, Y + 0.1, pz - 0.1],
      [px - 0.4, Y - 0.1, pz - 0.15],
      [px - 0.05, Y - 0.24, pz - 0.15],
      [px, Y - 0.42, pz - 0.152],
      [px, 2.4, pz - 0.152],
      [px, 0.55, pz - 0.152],
      [px, 0.36, pz - 0.165],
      [px, 0.25, pz - 0.27]
    ],
    0.038,
    70,
    14
  )
  for (const y of [1.15, 2.6, 3.9]) {
    box(g, M.zinc, px, y, pz - 0.125, 0.11, 0.028, 0.075)
  }
  for (const [x, z] of [
    [-3.45, 2.3],
    [3.45, 2.3]
  ]) {
    const e = x + 0.112
    rod(g, M.zinc, [e, 1.75, z], [e, Y - 0.02, z], 0.0125, 10)
    for (const y of [2.2, 3.1, 4.0]) box(g, M.zinc, e - 0.004, y, z, 0.01, 0.02, 0.055)
    soft(g, M.fixture, e + 0.03, 1.62, z, 0.085, 0.26, 0.18, 0.008)
    box(g, M.dull, e + 0.075, 1.62, z, 0.004, 0.2, 0.13)
    rod(g, M.black, [e + 0.074, 1.6, z + 0.03], [e + 0.1, 1.65, z + 0.03], 0.007, 8)
  }
  extinguisher(A, g, -3.45, 1.2, 2.3 + 0.198)
  const notice = print(
    512,
    640,
    (c, w, h) => {
      c.fillStyle = '#d8d0bb'
      c.fillRect(0, 0, w, h)
      c.strokeStyle = '#8d1d10'
      c.lineWidth = 14
      c.strokeRect(18, 18, w - 36, h - 36)
      centred(c, 'NO', w / 2, 150, 'bold 170px Arial', '#8d1d10')
      centred(c, 'SMOKING', w / 2, 300, 'bold 88px Arial', '#8d1d10')
      c.fillStyle = '#8d1d10'
      c.fillRect(70, 368, w - 140, 7)
      centred(c, 'SHUT OFF MOTOR', w / 2, 435, 'bold 44px Arial', '#2a2722')
      centred(c, 'ATTENDANT ON DUTY', w / 2, 510, '32px Arial', '#2a2722')
      centred(c, '6 AM TO 10 PM', w / 2, 560, '32px Arial', '#2a2722')
    },
    { seed: 9, age: 0.8 }
  )
  for (const [x, z, ry] of [
    [-3.45, -2.3 + 0.1035, 0],
    [3.45, 2.3 + 0.1035, 0],
    [3.45, -2.3 - 0.1035 - 0.09, PI]
  ])
    if (ry !== PI) panel(g, notice, x, 1.98, z, 0.18, 0.225, ry)
  const ext = print(
    320,
    640,
    (c, w, h) => {
      c.fillStyle = '#b3231a'
      c.fillRect(0, 0, w, h)
      c.strokeStyle = '#f3ead4'
      c.lineWidth = 9
      c.strokeRect(14, 14, w - 28, h - 28)
      ;['FIRE', 'EXTIN-', 'GUISHER'].forEach((t, i) =>
        centred(
          c,
          t,
          w / 2,
          110 + i * 92,
          'bold ' + (i ? 64 : 86) + 'px Arial Narrow, Arial',
          '#f3ead4',
          '2px'
        )
      )
      c.fillStyle = '#f3ead4'
      c.beginPath()
      c.moveTo(w / 2, 590)
      c.lineTo(w / 2 - 86, 470)
      c.lineTo(w / 2 - 34, 470)
      c.lineTo(w / 2 - 34, 370)
      c.lineTo(w / 2 + 34, 370)
      c.lineTo(w / 2 + 34, 470)
      c.lineTo(w / 2 + 86, 470)
      c.fill()
    },
    { seed: 97, age: 0.7 }
  )
  plate(g, M.fixture, -3.45, 1.86, 2.3 + 0.104, 0.176, 0.336, 0.004, { r: 0.01, edge: 0.001 })
  panel(g, ext, -3.45, 1.86, 2.3 + 0.1068, 0.168, 0.328)
  for (const s of [-1, 1])
    for (const x of [-4.8, 4.8]) {
      const out = Math.sign(x),
        lean = 0.01 + 0.05 * r(),
        skew = (r() - 0.5) * 0.05,
        at = 0.52 + 0.1 * r(),
        deep = 0.004 + 0.008 * r(),
        push = y =>
          -out * (lean * Math.max(0, (y - 0.15) / 0.82) ** 1.3 + deep * Math.exp(-(((y - at) / 0.15) ** 2)))
      const P = (y, z) => [x + push(y), y, s * 2.3 + z + skew * Math.max(0, (y - 0.2) / 0.8)]
      curve(
        g,
        M.rail,
        [
          P(0.1, -0.36),
          P(0.34, -0.36),
          P(at, -0.36),
          P(0.72, -0.36),
          P(0.9, -0.29),
          P(0.965, -0.13),
          P(0.968 - 0.006 * r(), 0),
          P(0.965, 0.13),
          P(0.9, 0.29),
          P(0.72, 0.36),
          P(0.45, 0.362),
          P(0.1, 0.36)
        ],
        0.046,
        96,
        20
      )
      for (const e of [-1, 1]) {
        lathe(
          g,
          M.steel,
          [
            [0.046, 0.03],
            [0.078, 0.022],
            [0.085, 0.006],
            [0.085, 0]
          ],
          x,
          0.19,
          s * 2.3 + e * 0.36,
          18
        )
      }
    }
  const list = []
  for (const z of [-3.55, 0, 3.55])
    for (const x of [-6.1, -2.6, 2.6, 6.1].map(v => v * 0.93)) list.push([x, Y + 0.03, z])
  A.canopyTubes = tubes(A, g, list, 'Canopy tubes')
  for (const z of [-3.55, 0, 3.55]) {
    rod(g, M.zinc, [-7.2, Y + 0.165, z], [7.2, Y + 0.165, z], 0.011, 8)
    for (const x of [-4.0, 0, 4.0]) soft(g, M.zinc, x, Y + 0.16, z, 0.1, 0.055, 0.1, 0.006)
  }
  batch(g)
  A.canopyTubes.level.splice(0, 12, 1, 0, 0.95, 0.05, 0, 0.9, 0, 1, 0.95, 0.06, 0.85, 0)
  A.tubeLamps(A.canopyTubes, 'canopy', { rgb: [0.9, 1, 0.86], power: 33, reach: 30, near: 0.25 })
}
