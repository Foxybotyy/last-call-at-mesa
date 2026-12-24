import * as T from 'three'
import { rng, mesh, batch, std } from '../engine/model.js'
import { sheet } from '../engine/shape.js'
import { kinds, leafy, scatter, boulder, stone, weave, tumbleweed } from './plants.js'
import { cactus, cactusSkin, cactusSpines } from '../engine/cactus.js'
import { DAGGER } from '../engine/botany.js'
import { LOT, ROAD } from './ground.js'
import { flora } from '../engine/flora.js'
import { patch } from '../engine/surfaces.js'
import { range } from '../engine/range.js'

const TAU = Math.PI * 2

const CACTI_AT = [
  ['saguaro', 1, -16.5, -30.5, 1, 'Saguaro'],
  ['saguaro', 2, 15.5, -28.5, 1.08, 'Saguaro'],
  ['saguaro', 3, 40.5, -13.5, 0.95, 'Saguaro'],
  ['saguaro', 2, -40.5, 11, 0.98, 'Saguaro'],
  ['saguaro', 1, -31.5, 45, 0.92, 'Saguaro'],
  ['saguaro', 3, 24, 48, 1.05, 'Saguaro'],
  ['saguaro', 1, 58, 20, 1.1, 'Saguaro'],
  ['saguaro', 3, -68, -14, 1.12, 'Saguaro'],
  ['barrel', 1, -16.4, 37.9, 1, 'Barrel cactus'],
  ['barrel', 2, 38.4, 5.2, 1.1, 'Barrel cactus'],
  ['barrel', 1, -36.6, 2.5, 1.15, 'Barrel cactus'],
  ['barrel', 2, -9.6, -26.4, 0.95, 'Barrel cactus'],
  ['barrel', 2, 9, 38.2, 0.8, 'Barrel cactus'],
  ['pear', 1, -18.6, 38.7, 1, 'Prickly pear'],
  ['pear', 2, -37.4, -6.8, 1.15, 'Prickly pear'],
  ['pear', 2, 38.7, -4.6, 1.05, 'Prickly pear'],
  ['pear', 1, 3.5, -26.8, 1.1, 'Prickly pear'],
  ['pear', 2, 17, 38.6, 1, 'Prickly pear'],
  ['cholla', 1, -38.8, 17.5, 1, 'Cholla'],
  ['cholla', 2, 40.2, 12.4, 1.05, 'Cholla'],
  ['cholla', 1, -4.2, -28.6, 1.1, 'Cholla'],
  ['cholla', 2, -27.4, 39.6, 0.95, 'Cholla'],
  ['cholla', 1, 12.6, 39.8, 0.9, 'Cholla']
]

const FOOT = { saguaro: 0.95, barrel: 0.62, pear: 1.05, cholla: 0.75 }

export function desert(A) {
  const { scene } = A,
    r = rng(4021),
    o = new T.Object3D(),
    c = new T.Color()
  const outside = (x, z, m) =>
    (x < LOT.x0 - m || x > LOT.x1 + m || z < LOT.z0 - m || z > LOT.z1 + m)
    && (z < ROAD.z0 - 1.2 || z > ROAD.z1 + 1.2)
  const plant = leafy(A.soilU.fill),
    weed = leafy({ value: 1 })
  const place = (x, z, sink, s, sy, sz, lean) => {
    o.position.set(x, A.ground(x, z) - sink, z)
    o.rotation.set((r() - 0.5) * lean, r() * 7, (r() - 0.5) * lean)
    o.scale.set(s, sy, sz)
    o.updateMatrix()
    return o.matrix.clone()
  }
  for (const [kind, count, size, near, far, tints, opt] of [
    [
      'grass',
      430,
      [0.35, 0.85],
      -2.2,
      1,
      [0xffffff, 0xf0e0c0, 0xd8d0b4],
      { reach: 16, cap: 80, shade: false }
    ],
    ['mat', 150, [0.3, 0.8], 0, 1, [0xffffff, 0xf4e4d0, 0xe0e4c8], { reach: 14, cap: 40, shade: false }]
  ]) {
    const items = []
    if (kind === 'grass') {
      const run = (x0, z0, x1, z1, n, off) => {
        for (let i = 0; i < n; i++) {
          const t = r(),
            clump = Math.sin(t * 37 + x0) + Math.sin(t * 13 + z0)
          if (clump < 0.1) continue
          const x = x0 + (x1 - x0) * t + (r() - 0.5) * off,
            z = z0 + (z1 - z0) * t + (r() - 0.5) * off,
            s = 0.1 + 0.26 * r() ** 2
          items.push({
            x,
            z,
            s,
            m: place(x, z, 0.01, s, s * (0.7 + 0.6 * r()), s, 0.3),
            c: new T.Color(tints[(r() * 3) | 0]).multiplyScalar(0.7 + 0.45 * r())
          })
        }
      }
      run(-15.68, -5.6, -15.68, 5.8, 60, 0.1)
      run(-15.6, 5.88, 1.6, 5.88, 70, 0.1)
      run(1.68, -5.6, 1.68, 5.8, 50, 0.1)
      run(-15.6, -5.68, 1.6, -5.68, 50, 0.1)
      run(-8.9, -9.0, -8.9, -19, 60, 0.16)
      run(6.55, -9.0, 6.55, -19, 50, 0.16)
      run(-8.8, -8.98, 6.4, -8.98, 60, 0.08)
      run(7.2, 9.4, 7.6, 9.8, 14, 0.4)
      run(-22.4, 14.9, -19.7, 14.0, 24, 0.7)
    }
    if (kind === 'mat') {
      const run = (x0, z0, x1, z1, n, off) => {
        for (let i = 0; i < n; i++) {
          const t = r(),
            x = x0 + (x1 - x0) * t + (r() - 0.5) * off,
            z = z0 + (z1 - z0) * t + (r() - 0.5) * off,
            s = 0.28 + 0.55 * r() ** 2
          items.push({
            x,
            z,
            s,
            m: place(x, z, 0.0, s, s * 0.8, s, 0.06),
            c: new T.Color(tints[(r() * 3) | 0]).multiplyScalar(0.75 + 0.4 * r())
          })
        }
      }
      run(-15.72, -5.4, -15.72, 5.7, 16, 0.22)
      run(-15.4, 5.95, 1.5, 5.95, 20, 0.25)
      run(1.75, -5.4, 1.75, 5.6, 12, 0.22)
      run(-9.0, -9.2, -9.0, -18.6, 12, 0.3)
      run(6.65, -9.2, 6.65, -18.6, 10, 0.3)
      run(-24, 8, -19, 15, 12, 6)
      run(8, 12, 30, 20, 16, 7)
      run(-30, -18, -20, -8, 14, 9)
    }
    kinds[kind].forEach((make, i, all) =>
      scatter(
        A,
        'Scrub',
        make(),
        weed,
        items.filter((_, k) => k % all.length === i),
        opt
      )
    )
  }
  const f = flora(A, {
    fill: A.soilU.fill,
    ground: A.ground,
    free: (x, z, m) => outside(x, z, m),
    floor: (x, z) => x > LOT.x0 - 8 && x < LOT.x1 + 8 && z > LOT.z0 - 4 && z < ROAD.z1 + 2,
    high: (x, z) => z < 34 || Math.hypot(x + 20, z - 41) > 16,
    centre: [1, 3],
    seed: 4,
    spots: CACTI_AT.map(([k, , x, z, s]) => [x, z, FOOT[k] * s])
  })
  A.soilU.soilMap.value = f.soil.map.value
  const rock = stone(A.mat.textures.rock, A.soilU.fill),
    stones = []
  while (stones.length < 620) {
    const edge = r() > 0.6,
      t = r() * Math.PI * 2,
      q = edge ? 20 + 16 * r() : 22 + 70 * r() ** 2,
      x = q * Math.cos(t) * 1.3,
      z = q * Math.sin(t)
    if (!outside(x, z, -0.6)) continue
    const s = edge ? 0.035 + 0.1 * r() ** 3 : 0.05 + 0.42 * r() ** 4.5,
      sy = s * (0.65 + 0.5 * r())
    stones.push({
      x,
      z,
      s: s * 2.6,
      m: place(x, z, sy * (0.1 + 0.14 * r()), s * (0.9 + 0.4 * r()), sy, s * (0.8 + 0.5 * r()), 0.25),
      c: c
        .setRGB(1, 0.93 + 0.1 * r(), 0.86 + 0.2 * r())
        .multiplyScalar(0.75 + 0.5 * r())
        .clone()
    })
  }
  for (let i = 0; i < 4; i++)
    scatter(
      A,
      'Stones',
      [boulder(i + 1, 24, i % 2), boulder(i + 1, 5, i % 2)],
      rock,
      stones.filter((_, k) => k % 4 === i),
      { reach: 13, cap: 7 }
    )
  if (!A.mat.bark.userData.lit) {
    A.mat.bark.userData.lit = 1
    patch(A.mat.bark, 'desert-lit', s => {
      s.uniforms.fill = A.soilU.fill
      s.fragmentShader =
        'uniform float fill;\n'
        + s.fragmentShader.replace(
          '#include <lights_fragment_maps>',
          '#include <lights_fragment_maps>\n iblIrradiance*=fill*vec3(1.25,1.05,.80);'
        )
    })
  }
  const fresh = [0x68704a, 0x58633f, 0x7c7c50].map(k => new T.Color(k)),
    dead = [0x83684a, 0x6d563d, 0x9a7c58].map(k => new T.Color(k)),
    UP = new T.Vector3(0, 1, 0)
  ;[
    [42, -31],
    [-44, -22],
    [55, -12],
    [-52, 6],
    [30, -44],
    [-24, -41],
    [64, -48]
  ].forEach(([x, z], i) => {
    const g = A.object('Joshua tree ' + (i + 1), 'Desert', x, A.ground(x, z) - 0.1, z, r() * 6).body,
      w = weave()
    const blade = (p, d, L, W, k, c0, c1) => {
      const a = new T.Vector3().crossVectors(d, UP).normalize(),
        b = new T.Vector3().crossVectors(a, d),
        m = p.clone().addScaledVector(d, L * 0.3),
        tip = p.clone().addScaledVector(d, L),
        n = d.clone().multiplyScalar(0.4).add(b).normalize(),
        l = m
          .clone()
          .addScaledVector(a, W)
          .addScaledVector(b, W * 0.5),
        e = m
          .clone()
          .addScaledVector(a, -W)
          .addScaledVector(b, W * 0.5)
      w.next()
      w.tri(p, l, tip, n.clone().addScaledVector(a, 0.55).normalize(), k, c0, c1, c1 * 1.1, DAGGER, [
        0,
        0,
        1,
        L * 0.3,
        0,
        L
      ])
      w.tri(p, tip, e, n.clone().addScaledVector(a, -0.55).normalize(), k, c0, c1 * 1.1, c1, DAGGER, [
        0,
        0,
        0,
        L,
        -1,
        L * 0.3
      ])
    }
    const limb = (pts, rad, bare) => {
      const path = new T.CatmullRomCurve3(pts),
        len = path.getLength(),
        N = Math.max(8, (len * 14) | 0),
        F = path.computeFrenetFrames(N, false),
        R = u => {
          const k = u * (rad.length - 1),
            j = Math.min(rad.length - 2, k | 0)
          return rad[j] + (rad[j + 1] - rad[j]) * (k - j)
        }
      sheet(
        g,
        A.mat.bark,
        18,
        N + 3,
        (u, v) => {
          const cap = Math.max(0, v * (N + 3) - N) / 3,
            t = Math.min(1, (v * (N + 3)) / N),
            k = Math.round(t * N),
            p = path.getPointAt(k / N),
            a = u * TAU,
            q =
              R(t)
                * Math.sqrt(Math.max(0, 1 - cap * cap))
                * (1
                  + 0.1 * Math.sin(a * 3 + k * 0.5 + i) * Math.sin(k * 0.9)
                  + 0.05 * Math.sin(a * 7 + k * 1.7))
              + (bare && t < 0.12 ? 0.1 * (1 - t / 0.12) ** 2 : 0)
          return p
            .addScaledVector(F.normals[k], q * Math.cos(a))
            .addScaledVector(F.binormals[k], q * Math.sin(a))
            .addScaledVector(F.tangents[k], cap * R(1) * 0.8)
            .toArray()
        },
        { closed: true }
      )
      const end = path.getPointAt(1),
        d = F.tangents[N],
        on = (t, a) => {
          const k = Math.round(t * N)
          return [
            path.getPointAt(k / N),
            F.normals[k].clone().multiplyScalar(Math.cos(a)).addScaledVector(F.binormals[k], Math.sin(a)),
            R(t),
            F.tangents[k]
          ]
        }
      const reach = Math.min(0.95, 1.55 / len)
      for (let k = 0; k < 430 * reach * len; k++) {
        const t = 1 - reach * r() ** 1.15,
          [p, out, q, run] = on(t, r() * TAU)
        blade(
          p.addScaledVector(out, q * 0.92),
          out
            .clone()
            .multiplyScalar(0.3 + 0.35 * r())
            .addScaledVector(run, -1)
            .addScaledVector(UP, -0.25)
            .normalize(),
          0.13 + 0.13 * r(),
          0.008,
          dead[(r() * 3) | 0],
          0.35,
          0.55 + 0.6 * r()
        )
      }
      const [a, b] = [F.normals[N], F.binormals[N]]
      for (let k = 0; k < 230; k++) {
        const y = 1 - (1.55 * (k + 0.5)) / 230,
          t = k * 2.39996,
          q = Math.sqrt(Math.max(0, 1 - y * y)),
          e = d
            .clone()
            .multiplyScalar(y)
            .addScaledVector(a, q * Math.cos(t))
            .addScaledVector(b, q * Math.sin(t))
            .add(new T.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.16))
            .normalize()
        blade(
          end
            .clone()
            .addScaledVector(d, -0.05 + 0.1 * y)
            .addScaledVector(e, R(1) * 0.5),
          e,
          0.24 + 0.1 * r(),
          0.0105,
          y < -0.28 ? dead[k % 3] : fresh[k % 3],
          0.35,
          0.75 + 0.5 * r()
        )
      }
    }
    const grow = (pts, rad, d, l, k) => {
      let p = pts.at(-1).clone()
      const e = d.clone()
      for (let j = 0; j < 3; j++) {
        e.add(new T.Vector3(r() - 0.5, 0.1, r() - 0.5).multiplyScalar(0.3)).normalize()
        p = p.clone().addScaledVector(e, l / 3)
        pts.push(p)
        rad.push(Math.max(0.085, rad.at(-1) * 0.94))
      }
      if (!k) {
        limb(pts, rad, pts[0].y < 0.1)
        return
      }
      const n = 2 + (r() > 0.55),
        turn = r() * TAU
      for (let j = n - 1; j >= 0; j--) {
        const t = turn + (j / n) * TAU + 0.5 * r(),
          f = e
            .clone()
            .multiplyScalar(0.75)
            .add(new T.Vector3(Math.cos(t), 0.45 + 0.3 * r(), Math.sin(t)).multiplyScalar(j ? 0.9 : 0.42))
            .normalize(),
          L = l * (0.55 + 0.3 * r())
        if (j)
          grow(
            [p.clone().addScaledVector(e, -rad.at(-1) * 1.5), p.clone().addScaledVector(f, rad.at(-1) * 0.6)],
            [rad.at(-1) * 0.3, rad.at(-1) * 0.8],
            f,
            L,
            k - 1 - (r() > 0.75 && k > 1)
          )
        else grow(pts, rad, f, L, k - 1)
      }
    }
    grow(
      [new T.Vector3(), new T.Vector3((r() - 0.5) * 0.1, 0.5, (r() - 0.5) * 0.1)],
      [0.21, 0.175],
      new T.Vector3((r() - 0.5) * 0.3, 1, (r() - 0.5) * 0.3).normalize(),
      1.3 + 0.8 * r(),
      3
    )
    mesh(g, w.geometry(), plant)
    batch(g)
  })
  const sky = { sky: 'iblIrradiance*=fill*vec3(1.55,1.26,.92);', uniforms: { fill: A.soilU.fill } },
    flesh = cactusSkin(sky),
    thorn = cactusSpines(sky),
    forms = new Map()
  ;(A.nearby ??= []).push(() => A.renderer.getDrawingBufferSize(thorn.userData.size.value))
  for (const [i, [kind, seed, x, z, s, name]] of CACTI_AT.entries()) {
    const k = kind + seed
    if (!forms.has(k)) forms.set(k, cactus(kind, seed, A.small))
    const f = forms.get(k),
      g = A.object(
        name + ' ' + (1 + CACTI_AT.slice(0, i).filter(c => c[5] === name).length),
        'Desert',
        x,
        A.ground(x, z) - 0.01,
        z,
        i * 2.17
      ).body
    g.scale.setScalar(s)
    mesh(g, f.skin, flesh)
    const t = mesh(g, f.spines, thorn)
    t.castShadow = false
    t.raycast = () => {}
  }
  {
    const ball = [1, 2].map(tumbleweed)
    for (const [i, [x, z, s]] of [
      [-9.42, -13.4, 0.92],
      [-9.36, -15.1, 0.7],
      [8.3, -19.2, 1.0],
      [-22.6, 13.7, 0.78],
      [24.5, 22.6, 0.95],
      [-31.5, -5.2, 1.1]
    ].entries()) {
      const g = A.object('Tumbleweed ' + (i + 1), 'Desert', x, A.ground(x, z) + 0.44 * s, z, i * 1.9).body
      g.scale.setScalar(s)
      mesh(g, ball[i & 1], weed)
    }
  }
  range(A, {
    fill: A.soilU.fill,
    seed: 9,
    buttes: [
      [-330, -590, 96, 62],
      [430, -520, 58, 50],
      [700, -330, 125, 66],
      [-690, 170, 110, 64],
      [250, 760, 80, 58]
    ]
  })
}
