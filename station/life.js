import * as T from 'three'
import { box, soft, cyl, rod, curve, panel, mesh, batch, group, rng, basic } from '../engine/model.js'
import { sheet, plate, lathe } from '../engine/shape.js'
import { tyre } from './wheels.js'
import { print, centred } from './print.js'

const PI = Math.PI,
  TAU = PI * 2

export function life(A) {
  const { mat: M } = A,
    r = rng(2207)
  {
    const g = A.object('Tyre stack', 'Props', -10.15, 0.0, -13.4).body
    for (let i = 0; i < 3; i++) {
      const q = group(g, '', 0.03 * Math.sin(i * 4), 0.115 + i * 0.222, 0.03 * Math.cos(i * 3))
      q.rotation.set(PI / 2, 0, i * 2.1)
      tyre(q, M, 0.345, 0.205, 0.194, { turn: i, sink: 0 })
    }
    const l = group(g, '', 0.18, 0.335, 0.66)
    l.rotation.set(-0.2, 0.1, 0)
    tyre(l, M, 0.345, 0.205, 0.194, { turn: 0 })
    batch(g)
  }
  {
    const g = A.object('Crate and hose', 'Props', -6.9, 0.15, -10.35, 0.3).body,
      c = M.shellRed
    for (const s of [-1, 1])
      for (let k = 0; k < 5; k++) {
        box(g, c, 0, 0.03 + k * 0.058, s * 0.165, 0.33, 0.018, 0.012)
        box(g, c, s * 0.165, 0.03 + k * 0.058, 0, 0.012, 0.018, 0.33)
      }
    for (const a of [-1, 1]) for (const b of [-1, 1]) box(g, c, a * 0.163, 0.145, b * 0.163, 0.02, 0.29, 0.02)
    for (let k = 0; k < 5; k++) box(g, c, -0.13 + k * 0.065, 0.022, 0, 0.014, 0.01, 0.32)
    for (const [x, z] of [
      [-0.09, -0.08],
      [0.0, -0.09],
      [0.09, -0.07],
      [-0.08, 0.02]
    ])
      lathe(
        g,
        M.amber,
        [
          [0, 0.03],
          [0.03, 0.03],
          [0.032, 0.05],
          [0.032, 0.15],
          [0.013, 0.205],
          [0.013, 0.245],
          [0.0155, 0.247],
          [0.0155, 0.256],
          [0.012, 0.258]
        ],
        x,
        0,
        z,
        20
      )
    const pts = []
    for (let i = 0; i <= 150; i++) {
      const t = (i / 150) * TAU * 6.3,
        q = 0.2 + 0.018 * Math.sin(t * 0.37) + 0.012 * Math.sin(t * 2.1)
      pts.push([
        0.72 + q * Math.cos(t),
        0.014 + 0.0105 * ((i / 24) | 0) + 0.004 * Math.sin(t * 3),
        0.1 + q * Math.sin(t)
      ])
    }
    pts.push([1.02, 0.014, 0.34], [1.24, 0.014, 0.42], [1.42, 0.014, 0.36])
    curve(g, M.shellTeal, pts, 0.0098, 520, 8)
    cyl(g, M.brass, 1.45, 0.015, 0.345, 0.013, 0.05, 0.011, 14).rotation.set(0, 0, PI / 2)
    batch(g)
  }
  {
    const g = A.object('Mop and bucket', 'Props', -2.6, 0.15, -10.65, 0.7).body
    lathe(
      g,
      M.zinc,
      [
        [0, 0.012],
        [0.105, 0.012],
        [0.112, 0.0],
        [0.145, 0.27],
        [0.153, 0.275],
        [0.153, 0.283],
        [0.143, 0.283],
        [0.108, 0.02]
      ],
      0,
      0,
      0,
      40
    )
    curve(
      g,
      M.dull,
      [
        [-0.15, 0.262, 0],
        [-0.158, 0.2, 0.09],
        [-0.09, 0.15, 0.15],
        [0.09, 0.15, 0.15],
        [0.158, 0.2, 0.09],
        [0.15, 0.262, 0]
      ],
      0.0035,
      30,
      6
    )
    mesh(g, new T.CircleGeometry(0.132, 30).rotateX(-PI / 2), M.wash, 0, 0.19, 0)
    rod(g, M.wood, [0.02, 0.12, 0.0], [0.2, 1.38, -0.33], 0.0125, 12)
    for (let i = 0; i < 46; i++) {
      const a = r() * TAU,
        q = 0.02 + 0.05 * r()
      curve(
        g,
        M.rope,
        [
          [0.025, 0.25, -0.02],
          [0.025 + q * Math.cos(a), 0.215, q * Math.sin(a)],
          [0.03 + 1.3 * q * Math.cos(a), 0.12, 1.3 * q * Math.sin(a)]
        ],
        0.0032,
        6,
        5
      )
    }
    batch(g)
  }
  for (const [i, [x, z, lie]] of [
    [-10.0, -1.05, 0],
    [-7.35, -1.1, 1]
  ].entries()) {
    const g = A.object('Traffic cone ' + (i + 1), 'Props', x, 0, z, i * 1.3).body,
      q = group(g, '', 0, lie ? 0.165 : 0, 0)
    if (lie) q.rotation.set(0, 0, -PI / 2 + 0.21)
    soft(q, M.coneSkin, 0, 0.014, 0, 0.34, 0.028, 0.34, 0.008)
    lathe(
      q,
      M.coneSkin,
      [
        [0.135, 0.028],
        [0.128, 0.045],
        [0.03, 0.66],
        [0.024, 0.67],
        [0.018, 0.67],
        [0.018, 0.6]
      ],
      0,
      0,
      0,
      36
    )
    lathe(
      q,
      M.coneBand,
      [
        [0.0935, 0.27],
        [0.0735, 0.395]
      ].map(([a, b]) => [a - 0.002, b]),
      0,
      0,
      0,
      36
    )
    batch(g)
  }
  {
    const g = group(A.scene, 'Litter'),
      butt = (x, z, y) => {
        const a = r() * 6,
          q = group(g, '', x, y + 0.0042, z, a),
          L = 0.018 + 0.022 * r()
        cyl(q, M.oak, -0.012, 0, 0, 0.004, 0.022, 0.004, 8).rotation.z = PI / 2
        cyl(q, M.paper, L / 2 - 0.001, 0, 0, 0.0039, L, 0.0039, 8).rotation.z = PI / 2
        cyl(q, M.black, L + 0.001, 0, 0, 0.0036, 0.004, 0.003, 8).rotation.z = PI / 2
      }
    for (let i = 0; i < 34; i++) butt(-0.4 + (r() - 0.5) * 2.6, -9.55 + (r() - 0.5) * 0.9 + 0.0, 0.151)
    for (let i = 0; i < 30; i++) butt(-7 + (r() - 0.5) * 9, (r() > 0.5 ? 1 : -1) * (3.05 + 0.35 * r()), 0.001)
    for (let i = 0; i < 10; i++) butt(-3.0 + (r() - 0.5) * 1.4, -9.2 + (r() - 0.5) * 0.3, 0.151)
    const slip = (x, z, y, s, m) => {
      const k = r() * 9,
        q = sheet(g, m, 8, 8, (u, v) => [
          (u - 0.5) * s * 0.7,
          0.004 + 0.01 * (1 + Math.sin(u * 5 + k)) * Math.abs(v - 0.5) + 0.012 * Math.sin(v * 4 + k) ** 2,
          (v - 0.5) * s
        ])
      q.position.set(x, y, z)
      q.rotation.y = r() * 6
    }
    for (const [x, z, y] of [
      [-4.9, 1.55, 0.001],
      [-1.2, -8.7, 0.001],
      [2.7, -8.72, 0.001],
      [-11.7, 2.95, 0.001],
      [4.9, -8.9, 0.001],
      [-6.2, 3.0, 0.001],
      [-8.6, -8.75, 0.001]
    ])
      slip(x, z, y, 0.09 + 0.12 * r(), r() > 0.4 ? M.paper : M.news)
    const cup = (x, y, z, m) => {
      lathe(
        g,
        m,
        [
          [0, 0.002],
          [0.0265, 0.002],
          [0.0375, 0.094],
          [0.0395, 0.096],
          [0.0395, 0.0985],
          [0.0365, 0.0985]
        ],
        x,
        y,
        z,
        28
      )
      mesh(g, new T.CircleGeometry(0.0345, 24).rotateX(-PI / 2), M.black, x, y + 0.084, z)
    }
    cup(0.18, 0.611, -10.24, M.paper)
    {
      const q = group(g, '', -2.35, 0.012, 1.35, 0.7)
      q.scale.set(1, 0.28, 1)
      const c = lathe(
        q,
        M.paper,
        [
          [0.026, 0],
          [0.038, 0.094],
          [0.04, 0.098]
        ],
        0,
        0.036,
        0,
        24
      )
      c.rotation.z = PI / 2
    }
    for (const [x, z] of [
      [-0.9, -9.4],
      [0.6, -9.7],
      [-1.5, -9.2]
    ])
      cyl(g, M.dull, x, 0.1535, z, 0.015, 0.005, 0.016, 20)
    curve(
      g,
      M.black,
      [
        [5.32, 0.95, -10.86],
        [5.34, 0.42, -10.82],
        [5.38, 0.175, -10.7],
        [5.46, 0.16, -10.52],
        [5.36, 0.16, -10.42],
        [5.28, 0.25, -10.42]
      ],
      0.0055,
      40,
      7
    )
    soft(g, M.zinc, 5.32, 1.0, -10.88, 0.075, 0.115, 0.035, 0.006)
    batch(g)
  }
  if (!A.small) {
    const N = 34,
      m = new T.InstancedMesh(new T.PlaneGeometry(0.02, 0.012), basic(0xb9b6a4, { side: T.DoubleSide }), N),
      o = new T.Object3D(),
      base = [],
      p = new T.Vector3()
    m.castShadow = false
    m.frustumCulled = false
    m.name = 'Moths'
    m.raycast = () => {}
    A.scene.add(m)
    A.mirrorSkip?.(m)
    for (let i = 0; i < N; i++) {
      const yard = i > 25
      base.push({
        yard,
        k: [0, 2, 5, 7, 8, 10][i % 6],
        a: r() * 99,
        b: 0.7 + r() * 1.6,
        c: 0.16 + 0.42 * r() ** 1.5,
        d: r() * 6
      })
    }
    A.ticks.push(t => {
      const c = A.canopyTubes,
        y = A.props.get('Yard light')
      base.forEach((q, i) => {
        const s = t * q.b + q.a
        if (q.yard) p.set(1.42, 6.02, 0).applyMatrix4(y.body.matrixWorld)
        else p.copy(c.at[q.k]).applyMatrix4(c.group.matrixWorld)
        const f = q.c * (1 + 0.6 * Math.sin(s * 0.31))
        o.position.set(
          p.x + (q.yard ? f : f * 1.6) * Math.sin(s * 2.1 + Math.sin(s * 3.7)),
          p.y - 0.1 - 0.32 * Math.abs(Math.sin(s * 1.3 + q.d)) * (0.4 + q.c),
          p.z + f * Math.cos(s * 1.7 + Math.cos(s * 2.9))
        )
        o.rotation.set(Math.sin(s * 31) * 1.1, s * 2.1, Math.sin(s * 3))
        o.updateMatrix()
        m.setMatrixAt(i, o.matrix)
      })
      m.instanceMatrix.needsUpdate = true
    })
  }
}
