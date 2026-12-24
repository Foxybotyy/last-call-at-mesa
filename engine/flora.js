import * as T from 'three'
import { rng, std, V } from './model.js'
import { noise } from './surfaces.js'
import { TWIG, BLADE, LEAF, HUSK, skinAt, skinned } from './botany.js'
import { fieldGLSL } from './field.js'

const TAU = Math.PI * 2,
  UP = new V(0, 1, 0),
  GOLD = 2.39996
const col = h => new T.Color(h),
  mix = (a, b, t) => a + (b - a) * t,
  sat = t => Math.min(1, Math.max(0, t))

const COLS = 8,
  ROWS = 6,
  KINDS = 16,
  TILT = [4, 27, 56]

function loom() {
  const pos = [],
    nor = [],
    color = [],
    st = []
  let stem = 0
  const put = (p, n, c, k, kind, x, y) => {
    pos.push(p.x, p.y, p.z)
    nor.push(n.x, n.y, n.z)
    color.push(c.r * k, c.g * k, c.b * k)
    st.push(...skinAt(kind, x, y, stem))
  }
  const side = new V(),
    n = new V(),
    nl = new V(),
    nr = new V(),
    c0 = new T.Color(),
    c1 = new T.Color(),
    a0 = new V(),
    a1 = new V(),
    b0 = new V(),
    b1 = new V()
  return {
    tri(
      a,
      b,
      c,
      q,
      k,
      ka,
      kb,
      kc,
      kind = LEAF,
      xa = -1,
      xb = 1,
      xc = 0,
      ya = 0,
      yb = 0,
      yc = a.distanceTo(c)
    ) {
      stem++
      put(a, q, k, ka, kind, xa, ya)
      put(b, q, k, kb, kind, xb, yb)
      put(c, q, k, kc, kind, xc, yc)
    },
    ribbon(pts, w0, w1, c, shade, out, twist, kind = TWIG, tint) {
      const N = pts.length - 1,
        round = kind === BLADE ? 0.55 : 0.95
      let y = 0
      stem++
      for (let i = 0; i < N; i++) {
        const a = pts[i],
          b = pts[i + 1],
          t0 = i / N,
          t1 = (i + 1) / N
        side.subVectors(b, a).cross(twist).normalize()
        if (!(side.lengthSq() > 0.5)) side.set(1, 0, 0)
        const u = mix(w0, w1, t0),
          v = mix(w0, w1, t1)
        a0.copy(a).addScaledVector(side, -u)
        a1.copy(a).addScaledVector(side, u)
        b0.copy(b).addScaledVector(side, -v)
        b1.copy(b).addScaledVector(side, v)
        n.copy(out).normalize()
        nl.copy(n).addScaledVector(side, -round).normalize()
        nr.copy(n).addScaledVector(side, round).normalize()
        const ka = shade(a),
          kb = shade(b),
          z = y + a.distanceTo(b)
        c0.copy(c)
        c1.copy(c)
        if (tint) {
          tint(t0, c0)
          tint(t1, c1)
        }
        put(a0, nl, c0, ka, kind, -1, y)
        put(a1, nr, c0, ka, kind, 1, y)
        put(b1, nr, c1, kb, kind, 1, z)
        if (i < N - 1 || w1 > w0 * 0.5) {
          put(a0, nl, c0, ka, kind, -1, y)
          put(b1, nr, c1, kb, kind, 1, z)
          put(b0, nl, c1, kb, kind, -1, z)
        }
        y = z
      }
    },
    geometry() {
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3))
      g.setAttribute('color', new T.Float32BufferAttribute(color, 3))
      g.setAttribute('uv', new T.Float32BufferAttribute(st, 2))
      return g
    }
  }
}

const wave = (d, s) =>
  Math.sin(d.x * 3.1 + s) * Math.cos(d.z * 2.7 + s * 1.7)
  + 0.5 * Math.sin(d.x * 6.3 - d.y * 5.1 + s * 2.3) * Math.cos(d.z * 7.1 + s)

function cushion(seed, o) {
  const r = rng(seed * 977 + 13),
    w = loom(),
    R = 0.5,
    H = o.high,
    lobes = Array.from({ length: 5 + ((r() * 3) | 0) }, () => {
      const a = r() * TAU,
        y = 0.1 + 0.8 * r(),
        q = Math.sqrt(1 - y * y)
      return [new V(q * Math.cos(a), y, q * Math.sin(a)), 0.16 + 0.3 * r(), 4 + 8 * r()]
    }),
    shell = d => {
      let m = 0
      for (const [e, h, w] of lobes) m = Math.max(m, h * Math.exp(w * (d.dot(e) - 1)))
      return 0.76 + m + o.lump * wave(d, seed * 1.9)
    },
    gone = lobes[0][0].clone().setY(0.2).normalize(),
    bone = col(0x8b8478),
    tips = o.tones.map(col),
    wood = col(o.wood),
    leaf = o.leaves.map(col),
    limbs = []
  const place = (d, k) => new V(d.x * R * k, Math.max(0.004, d.y * H * k), d.z * R * k),
    unit = new V(),
    deep = p => {
      const e = Math.sqrt((p.x * p.x + p.z * p.z) / (R * R) + (p.y * p.y) / (H * H)),
        q = e / shell(unit.set(p.x / R, p.y / H, p.z / R).normalize())
      return (0.2 + 0.98 * sat((q - 0.3) / 0.66) ** 1.5) * (0.55 + 0.45 * sat(p.y / (H * 0.45)))
    }
  const dirAt = (i, n, low) => {
    const y = mix(low, 1, (i + 0.5) / n),
      a = i * GOLD + seed,
      q = Math.sqrt(Math.max(0, 1 - y * y))
    return new V(q * Math.cos(a), y, q * Math.sin(a))
  }
  for (let i = 0; i < o.limbs; i++) {
    const d = dirAt(i, o.limbs, 0.1)
        .add(new V(r() - 0.5, (r() - 0.5) * 0.5, r() - 0.5).multiplyScalar(0.35))
        .normalize(),
      root = new V(d.x * 0.04 * r(), 0, d.z * 0.04 * r()),
      j = place(d, shell(d) * (0.38 + 0.16 * r())),
      m = root
        .clone()
        .lerp(j, 0.5)
        .add(new V(r() - 0.5, r() * 0.6, r() - 0.5).multiplyScalar(0.07))
    limbs.push({ d, root, m, j })
    if (o.joint) w.ribbon([root, m, j], 0.006, 0.0032, wood, deep, d, new V(r() - 0.5, r() - 0.5, r() - 0.5))
  }
  for (let i = 0; i < o.tips; i++) {
    const d = dirAt(i, o.tips, -0.02)
      .add(new V(r() - 0.5, (r() - 0.5) * 0.6, r() - 0.5).multiplyScalar(0.22))
      .normalize()
    if (d.y < 0) d.y *= -1
    const reach = shell(d) * (r() < 0.1 ? 1.02 + 0.14 * r() : 0.78 + 0.25 * r()),
      end = place(d, reach),
      out = d
        .clone()
        .setY(d.y + 0.35)
        .normalize(),
      dry = r() < sat((d.dot(gone) - 0.45) * 2.2),
      c = (dry ? bone : tips[(r() * tips.length) | 0]).clone().multiplyScalar(0.78 + 0.44 * r()),
      twist = new V(r() - 0.5, r() - 0.5, r() - 0.5)
    let from, bend
    if (o.joint) {
      let best = limbs[0],
        far = 9
      for (let k = 0; k < 5; k++) {
        const l = limbs[(r() * limbs.length) | 0],
          q = l.d.distanceToSquared(d)
        if (q < far) {
          far = q
          best = l
        }
      }
      for (const l of limbs) {
        const q = l.d.distanceToSquared(d) * (0.8 + 0.7 * r())
        if (q < far) {
          far = q
          best = l
        }
      }
      from = best.m.clone().lerp(best.j, 0.35 + 0.65 * r())
      bend = from
        .clone()
        .lerp(end, 0.55)
        .add(new V(r() - 0.5, r() - 0.2, r() - 0.5).multiplyScalar(0.1))
    } else {
      from = new V((r() - 0.5) * 0.1, 0, (r() - 0.5) * 0.1)
      bend = from
        .clone()
        .lerp(end, 0.5)
        .add(new V((r() - 0.5) * 0.03, 0.055 * r(), (r() - 0.5) * 0.03))
    }
    w.ribbon([from, bend, end], o.joint ? 0.0021 : 0.0019, 0.0009, c, deep, out, twist, TWIG, (t, q) => {
      q.lerp(wood, 0.55 * (1 - t) ** 1.5)
      q.multiplyScalar(0.86 + 0.3 * t)
    })
    const run = end.clone().sub(bend).normalize()
    for (let k = 0; k < o.shoots; k++) {
      const at = end.clone().addScaledVector(run, -0.115 * r() - 0.004),
        e = run
          .clone()
          .add(new V(r() - 0.5, r() - 0.35, r() - 0.5).multiplyScalar(o.spread))
          .normalize(),
        L = 0.03 + 0.045 * r(),
        s = new V().crossVectors(e, twist).normalize().multiplyScalar(0.0013),
        tip = at.clone().addScaledVector(e, L)
      w.tri(at.clone().sub(s), at.clone().add(s), tip, out, c, deep(at), deep(at), deep(tip) * 1.12, TWIG)
    }
    for (let k = 0; k < (dry ? 0 : o.leafy); k++) {
      const at = end
          .clone()
          .addScaledVector(run, -0.13 * r() ** 1.4)
          .add(new V(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.03)),
        e = new V(r() - 0.5, r() - 0.3, r() - 0.5).normalize(),
        s = new V().crossVectors(e, twist).normalize(),
        L = o.leaf * (0.55 + 0.65 * r()),
        q = leaf[(r() * leaf.length) | 0].clone().multiplyScalar(0.75 + 0.5 * r()),
        z = deep(at)
      w.tri(
        at.clone().addScaledVector(s, -L * 0.17),
        at.clone().addScaledVector(s, L * 0.17),
        at.clone().addScaledVector(e, L),
        out,
        q,
        z,
        z,
        z * 1.15
      )
    }
  }
  return w.geometry()
}

function tuft(seed, o) {
  const r = rng(seed * 331 + 5),
    w = loom(),
    tones = o.tones.map(col)
  for (let i = 0; i < o.blades; i++) {
    const t = r() * TAU,
      old = r() < 0.22,
      L = (old ? 0.3 : 0.42) + (old ? 0.25 : 0.55) * r() ** 1.2,
      lean = old ? 1.0 + 0.5 * r() : 0.06 + 0.62 * r() ** 1.25,
      o1 = new V(Math.cos(t), 0, Math.sin(t)),
      q = 0.075 * Math.sqrt(r()),
      t2 = r() * TAU,
      root = new V(Math.cos(t2) * q, 0, Math.sin(t2) * q),
      c = tones[(r() * tones.length) | 0].clone().multiplyScalar((old ? 0.62 : 0.82) + 0.4 * r())
    const side = new V(-o1.z, 0, o1.x),
      curl = (r() - 0.5) * 0.16,
      snap = r() < 0.15 ? 0.42 + 0.3 * r() : 2,
      at = u => {
        const a = lean * (0.35 + u * 1.0),
          v = Math.min(u, snap),
          p = root
            .clone()
            .addScaledVector(o1, L * v * Math.sin(a))
            .addScaledVector(UP, L * v * Math.cos(Math.min(1.5, a)))
            .addScaledVector(side, curl * u * u * L)
        if (u > snap) p.addScaledVector(o1, L * (u - snap) * 0.8).addScaledVector(UP, -L * (u - snap) * 0.55)
        p.y = Math.max(0.006, p.y)
        return p
      },
      shade = p => 0.2 + 0.62 * sat(p.y / 0.36)
    const out = o1.clone().multiplyScalar(0.7).add(UP).normalize()
    const husk = col(old ? 0x6d5c44 : 0x7d6038),
      pale = c.clone().lerp(col(0xe2d3ac), 0.42)
    w.ribbon(
      [at(0), at(0.2), at(0.42), at(0.66), at(0.86), at(1)],
      0.003 + 0.0018 * r(),
      0.0004,
      c,
      shade,
      out,
      new V(o1.x + 0.4 * (r() - 0.5), 0.2, o1.z + 0.4 * (r() - 0.5)),
      BLADE,
      (t, q) => {
        q.lerp(husk, 0.75 * (1 - sat(t / 0.3)) ** 1.4)
        q.lerp(pale, 0.85 * sat((t - 0.45) / 0.55) ** 1.3)
      }
    )
    if (!old && r() < o.seeds) {
      const top = at(1),
        d = top.clone().sub(at(0.86)).normalize()
      for (let k = 0; k < 6; k++) {
        const p = top.clone().addScaledVector(d, -k * 0.014),
          e = d
            .clone()
            .add(new V(r() - 0.5, r() - 0.5, r() - 0.5))
            .normalize(),
          s = new V().crossVectors(e, o1).normalize().multiplyScalar(0.0032)
        w.tri(
          p.clone().sub(s),
          p.clone().add(s),
          p.clone().addScaledVector(e, 0.022),
          out,
          c,
          1.1,
          1.1,
          1.3,
          HUSK
        )
      }
    }
  }
  return w.geometry()
}

function canes(seed, o) {
  const r = rng(seed * 613 + 3),
    w = loom(),
    wood = [0x5d5348, 0x6d6255, 0x463f38].map(col),
    leaf = o.leaves.map(col),
    low = p => 0.4 + 0.6 * sat(p.y / 0.75)
  for (let i = 0; i < o.canes; i++) {
    const a = i * GOLD + r(),
      e = mix(0.72, 1.45, r() ** 0.7),
      d = new V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)),
      L = 0.72 + 0.42 * r(),
      p = [new V(d.x * 0.06, 0, d.z * 0.06)],
      q = d.clone()
    for (let k = 1; k <= 5; k++) {
      q.add(new V(r() - 0.5, (r() - 0.35) * 0.5, r() - 0.5).multiplyScalar(0.3)).normalize()
      p.push(p[k - 1].clone().addScaledVector(q, L / 5))
    }
    const twist = new V(r() - 0.5, r() - 0.5, r() - 0.5),
      c = wood[(r() * 3) | 0],
      out = d.clone(),
      ash = col(0x8d8576)
    for (const s of [twist, twist.clone().cross(d)])
      w.ribbon(p, 0.0062, 0.0016, c, low, out, s, TWIG, (t, q) =>
        q.lerp(ash, 0.55 * Math.max(0, 1 - Math.abs(t - 0.35) * 2.4))
      )
    for (let k = 0; k < o.sprays; k++) {
      const f = (0.34 + (0.66 * (k + r())) / o.sprays) * 4.99,
        j = f | 0,
        at = p[j].clone().lerp(p[j + 1], f - j),
        s = q
          .clone()
          .add(new V(r() - 0.5, r() - 0.15, r() - 0.5).multiplyScalar(1.7))
          .normalize(),
        M = 0.12 + 0.17 * r(),
        mid = at
          .clone()
          .addScaledVector(s, M * 0.5)
          .add(new V(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.03)),
        end = at
          .clone()
          .addScaledVector(s, M)
          .add(new V(0, 0.02, 0))
      for (const z of [twist, twist.clone().cross(s)]) w.ribbon([at, mid, end], 0.0021, 0.001, c, low, out, z)
      for (let n = 0; n < o.leafs; n++) {
        const t = 0.12 + 0.88 * r(),
          b = (t < 0.5 ? at.clone().lerp(mid, t * 2) : mid.clone().lerp(end, t * 2 - 1)).add(
            new V(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.01)
          ),
          e2 = s
            .clone()
            .add(new V(r() - 0.5, r() - 0.2, r() - 0.5).multiplyScalar(1.8))
            .normalize(),
          z = new V().crossVectors(e2, twist).normalize().multiplyScalar(0.0024),
          l = 0.007 + 0.006 * r(),
          g = leaf[(r() * leaf.length) | 0].clone().multiplyScalar(0.7 + 0.6 * r()),
          nn = b
            .clone()
            .setY(b.y - 0.45)
            .normalize()
            .add(UP)
            .normalize(),
          h = low(b) * (0.55 + 0.45 * sat(Math.hypot(b.x, b.z, b.y - 0.55) * 2))
        const m = b.clone().addScaledVector(e2, l * 0.45),
          tip = b.clone().addScaledVector(e2, l),
          a0 = m.clone().sub(z),
          a1 = m.clone().add(z)
        w.tri(b, a0, tip, nn, g, h * 0.8, h * 0.92, h * 1.1, LEAF, 0, -1, 0, 0, l * 0.45, l)
        w.tri(b, tip, a1, nn, g, h * 0.8, h * 1.1, h * 1.05, LEAF, 0, 0, 1, 0, l, l * 0.45)
      }
    }
  }
  return w.geometry()
}

const GREY = [0x8f8d70, 0xa39a78, 0x7d8066, 0xb3a681],
  STRAW = [0xb89b68, 0xc9ae7c, 0xa08455, 0xd2bd90],
  RUST = [0x96764e, 0xa98a5c, 0x7e6243, 0xb59c6e]

const burro = (tones, leaves, x = {}) => ({
    joint: 1,
    high: 0.56,
    lump: 0.075,
    limbs: 30,
    tips: 900,
    shoots: 4,
    spread: 1.5,
    leafy: 4,
    leaf: 0.013,
    wood: 0x5e5042,
    tones,
    leaves,
    ...x
  }),
  snake = (tones, x = {}) => ({
    joint: 0,
    high: 0.6,
    lump: 0.06,
    limbs: 1,
    tips: 1250,
    shoots: 3,
    spread: 0.65,
    leafy: 2,
    leaf: 0.012,
    wood: 0x5e5042,
    tones,
    leaves: tones,
    ...x
  })

const LIST = [
  () => cushion(1, burro(GREY, [0x8c9474, 0x9ca083, 0x74805f])),
  () => cushion(2, burro([...GREY, ...STRAW], [0x9b9a72, 0xa9a27a, 0x838a64], { high: 0.5 })),
  () => cushion(3, burro(RUST, [0x9b8458, 0x8d7a55], { leafy: 2, high: 0.52 })),
  () => cushion(4, burro(STRAW, [0xb09c6a, 0x97895c], { lump: 0.11, high: 0.48 })),
  () => cushion(5, burro(GREY, [0x7d8662, 0x90946f], { lump: 0.12, high: 0.62 })),
  () => cushion(6, snake(STRAW)),
  () => cushion(7, snake([...STRAW, 0x9c9458], { high: 0.52 })),
  () => cushion(8, snake(RUST, { high: 0.66, lump: 0.09 })),
  () => cushion(9, snake([0xa89c70, 0x8f8a5c, 0xbba877], { high: 0.58, lump: 0.1 })),
  () => tuft(1, { blades: 330, seeds: 0.35, tones: STRAW }),
  () => tuft(2, { blades: 260, seeds: 0.15, tones: [...STRAW, ...RUST] }),
  () => tuft(3, { blades: 390, seeds: 0.5, tones: [0xc8b283, 0xb39a66, 0xd6c598] }),
  () => tuft(4, { blades: 210, seeds: 0.1, tones: RUST }),
  ...[1, 2, 3].map(
    k => () =>
      canes(k, { canes: 20 + 2 * k, sprays: 18, leafs: 26, leaves: [0x6f7440, 0x7d7c48, 0x5c6436, 0x8f8550] })
  )
]

const CUSHION = [0, 9],
  TUFT = [9, 13],
  CANES = [13, 16]

function album(r, plants, tile) {
  const make = () =>
    new T.WebGLRenderTarget(COLS * tile, ROWS * tile, {
      samples: 4,
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
      anisotropy: 4,
      colorSpace: T.NoColorSpace
    })
  const views = [0, 1].map(k => {
    const m = new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { basis: { value: new T.Matrix3() } },
      vertexShader:
        'attribute vec3 color;varying vec3 c,n;uniform mat3 basis;void main(){c=color;n=basis*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 c,n;void main(){gl_FragColor=vec4(${k ? 'normalize(n)*.5+.5' : 'sqrt(clamp(c,0.,1.))'},1.);}`
    })
    return m
  })
  const scene = new T.Scene(),
    eye = new T.OrthographicCamera(),
    mesh = new T.Mesh(plants[0].geo, views[0])
  mesh.frustumCulled = false
  scene.add(mesh)
  const saved = r.getRenderTarget(),
    auto = r.autoClear,
    color = r.getClearColor(new T.Color()),
    alpha = r.getClearAlpha()
  r.autoClear = false
  r.setClearColor(0, 0)
  const out = views.map(view => {
    const rt = make()
    mesh.material = view
    rt.scissorTest = true
    for (let e = 0; e < 3; e++)
      for (let i = 0; i < KINDS; i++) {
        const p = plants[i],
          a = (TILT[e] * Math.PI) / 180,
          f = e * KINDS + i,
          x = (f % COLS) * tile,
          y = ((f / COLS) | 0) * tile,
          F = new V(0, Math.sin(a), Math.cos(a)),
          R = new V(1, 0, 0),
          U = new V().crossVectors(F, R)
        mesh.geometry = p.geo
        eye.left = eye.bottom = -p.half
        eye.right = eye.top = p.half
        eye.near = 0.01
        eye.far = 8
        eye.updateProjectionMatrix()
        eye.position.set(0, p.mid, 0).addScaledVector(F, 4)
        eye.up.copy(U)
        eye.lookAt(0, p.mid, 0)
        eye.updateMatrixWorld()
        view.uniforms.basis.value.set(R.x, R.y, R.z, U.x, U.y, U.z, F.x, F.y, F.z)
        rt.viewport.set(x, y, tile, tile)
        rt.scissor.set(x, y, tile, tile)
        r.setRenderTarget(rt)
        r.clear()
        r.render(scene, eye)
      }
    view.dispose()
    return rt.texture
  })
  r.setRenderTarget(saved)
  r.autoClear = auto
  r.setClearColor(color, alpha)
  return out
}

export function flora(
  A,
  {
    fill = { value: 2 },
    ground,
    free,
    floor = () => false,
    high = () => true,
    centre = [0, 0],
    reach = 430,
    near = [12.5, 17.5],
    seed = 1,
    spots = []
  }
) {
  const { renderer: gl, scene, cam, small } = A,
    r = rng(seed * 7919 + 11),
    plants = LIST.map(f => {
      const geo = f()
      geo.computeBoundingBox()
      const b = geo.boundingBox,
        w = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z),
        h = b.max.y
      return { geo, wide: w, mid: h * 0.5, half: Math.max(Math.hypot(w, h * 0.5), w) * 1.03 }
    })
  const [colour, facing] = album(gl, plants, small ? 192 : 384)
  const grain = (x, z, s) => {
    const i = Math.floor(x / s),
      j = Math.floor(z / s),
      f = x / s - i,
      g = z / s - j,
      h = (a, b) => {
        const q = Math.sin(a * 127.1 + b * 311.7 + seed) * 43758.5453
        return q - Math.floor(q)
      },
      e = t => t * t * (3 - 2 * t)
    return mix(mix(h(i, j), h(i + 1, j), e(f)), mix(h(i, j + 1), h(i + 1, j + 1), e(f)), e(g))
  }
  const items = [],
    sow = (cell, r0, r1, share, margin, make) => {
      const n = Math.ceil(r1 / cell)
      for (let i = -n; i <= n; i++)
        for (let j = -n; j <= n; j++) {
          const x = centre[0] + (i + 0.5 + (r() - 0.5) * 0.92) * cell,
            z = centre[1] + (j + 0.5 + (r() - 0.5) * 0.92) * cell,
            q = Math.hypot(x - centre[0], z - centre[1]),
            keep = r()
          if (q < r0 || q >= r1 || !free(x, z, margin)) continue
          const thick = 0.6 * grain(x + 7, z, 9) + 0.4 * grain(x, z + 31, 3.4)
          if (keep > share * mix(0.62, 1.35, sat((thick - 0.28) / 0.4))) continue
          const [k, s] = make(q, thick)
          items.push({
            x,
            z,
            k,
            s,
            y: ground(x, z) - 0.015 * s,
            a: r(),
            b: r(),
            rank: r(),
            tone: mix(0.62, 1.25, r()) * mix(0.72, 1.14, grain(x, z, 22))
          })
        }
    }
  const some = ([a, b]) => a + ((r() * (b - a)) | 0),
    dome = big => (q, t) => [some(CUSHION), big * mix(0.34, 2.05, r() ** 1.9) * mix(0.8, 1.2, t)],
    blade = big => () => [some(TUFT), big * (0.55 + 0.6 * r())],
    tall = big => () => [some(CANES), big * mix(1.0, 2.05, r() ** 1.3)]
  const thin = small ? 1.45 : 1
  sow(1.12 * thin, 0, 92, 0.93, 0.45, dome(1))
  sow(1.5 * thin, 92, 175, 0.95, 0.6, dome(1.12))
  sow(2.1 * thin, 175, 290, 0.95, 1.2, dome(1.3))
  sow(3.5 * thin, 290, reach, 0.95, 1.5, dome(1.8))
  sow(1.0 * thin, 0, 58, 0.5, -1.4, blade(0.85))
  sow(1.9 * thin, 58, 115, 0.42, 0, blade(1.1))
  sow(2.7 * thin, 115, 250, 0.4, 0, blade(1.7))
  sow(0.82 * thin, 0, 46, 0.4, -1.0, () => [some(r() < 0.7 ? CUSHION : TUFT), 0.16 + 0.26 * r() ** 1.5])
  sow(6.2, 0, reach, 0.62, 1.3, tall(1))
  for (let i = items.length; i--;)
    if (items[i].k >= CANES[0] && !high(items[i].x, items[i].z)) items.splice(i, 1)
  if (spots.length)
    for (let i = items.length; i--;) {
      const p = items[i]
      if (
        spots.some(
          ([x, z, q]) =>
            Math.abs(x - p.x) < q + 1
            && Math.hypot(x - p.x, z - p.z) < q * 0.72 + plants[p.k].wide * p.s * 0.62
        )
      )
        items.splice(i, 1)
    }
  items.sort(
    (a, b) =>
      (a.x - centre[0]) ** 2 + (a.z - centre[1]) ** 2 - (b.x - centre[0]) ** 2 - (b.z - centre[1]) ** 2
  )
  const n = items.length,
    where = new Float32Array(n * 4),
    what = new Float32Array(n * 4)
  items.forEach((p, i) => {
    where.set([p.x, p.y, p.z, p.s], i * 4)
    what.set([p.k, p.a, p.tone, p.rank], i * 4)
  })
  const u = {
    amount: { value: 1 },
    dry: { value: 0.6 },
    wind: { value: 0.5 },
    clock: { value: 0 },
    span: { value: new T.Vector2(...near) },
    fill,
    skyE: { value: Array.from({ length: 4 }, () => new V()) }
  }
  const cards = new T.InstancedBufferGeometry()
  cards.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3))
  cards.setIndex([0, 1, 2, 0, 2, 3])
  cards.setAttribute('where', new T.InstancedBufferAttribute(where, 4))
  cards.setAttribute('what', new T.InstancedBufferAttribute(what, 4))
  cards.instanceCount = n
  const mat = new T.ShaderMaterial({
    alphaToCoverage: true,
    side: T.DoubleSide,
    defines: { KINDS, SMALL: small ? 1 : 0 },
    uniforms: {
      ...A.field.u,
      ...u,
      colour: { value: colour },
      facing: { value: facing },
      form: { value: plants.map(p => new T.Vector3(p.half, p.mid, p.wide)) }
    },
    vertexShader: `  ${fieldGLSL}
  attribute vec4 where,what;
  uniform float amount,wind,clock;
  uniform vec2 span;
  uniform vec3 form[KINDS],skyE[4];
  varying vec2 st;
  varying vec3 E0,Ex,Ey,Ez,lampC,lampD;
  varying vec4 info;
  void main(){
    int k=int(what.x+.5);
    vec3 f=form[k],root=where.xyz,mid=root+vec3(0.,f.y*where.w,0.);
    float s=where.w,d=distance(cameraPosition,root),big=k>=${CANES[0]}?1.5:1.;
    float show=smoothstep(span.x*big,span.x*big+1.4,d);
    vec4 seen=projectionMatrix*viewMatrix*vec4(mid,1.);
    float room=f.x*s*2.6;
    if(what.w>amount||show<=0.||seen.w<-room||abs(seen.x)>seen.w+room*projectionMatrix[0][0]||abs(seen.y)>seen.w
      +room*projectionMatrix[1][1]){
      gl_Position=vec4(2.,2.,2.,1.);
      return;
    }
    vec3 F=normalize(cameraPosition-mid),R=normalize(vec3(F.z,0.,-F.x)+vec3(1e-5,0.,0.)),U=cross(F,R);
    float lift=degrees(asin(clamp(F.y,-1.,1.)))+8.*(what.y-.5),row=lift>42.?2.:lift>16.?1.:0.,
      frame=row*float(KINDS)+what.x,flip=fract(what.y*7.)>.5?-1.:1.;
    st=(vec2(mod(frame,${COLS}.),floor(frame/${COLS}.))+vec2(position.x*flip,position.y)*.5+.5)/vec2(${COLS}.,${ROWS}.);
    float squat=mix(.62,1.22,fract(what.y*23.)),broad=mix(.74,1.62,fract(what.y*41.)*fract(what.y*41.)),
      tip=(fract(what.y*59.)-.5)*.34;
    vec3 p=mid+(R*(position.x*broad+position.y*tip*.5)+U*(position.y+position.x*tip*.35)*squat)*f.x
      *s-vec3(0.,f.y*s*(1.-squat),0.);
    float hi=max(0.,p.y-root.y);
    p+=R*wind*.045*hi*sin(clock*1.6+root.x*.31+root.z*.17+what.y*2.)*(.6+.4*sin(clock*3.7+what.y*40.));
    vec3 way=p-cameraPosition;
    float far=length(way);
    p=cameraPosition+way*max(.1,1.-f.z*s*.9/far);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    info=vec4(what.z,what.y,show,flip);
    E0=3.14159*skyE[0];
    Ex=2.0944*vec3(dot(vec3(skyE[1].x,skyE[2].x,skyE[3].x),R),dot(vec3(skyE[1].y,skyE[2].y,skyE[3].y),R),
      dot(vec3(skyE[1].z,skyE[2].z,skyE[3].z),R));
    Ey=2.0944*vec3(dot(vec3(skyE[1].x,skyE[2].x,skyE[3].x),U),dot(vec3(skyE[1].y,skyE[2].y,skyE[3].y),U),
      dot(vec3(skyE[1].z,skyE[2].z,skyE[3].z),U));
    Ez=2.0944*vec3(dot(vec3(skyE[1].x,skyE[2].x,skyE[3].x),F),dot(vec3(skyE[1].y,skyE[2].y,skyE[3].y),F),
      dot(vec3(skyE[1].z,skyE[2].z,skyE[3].z),F));
    lampC=vec3(0.);
    lampD=vec3(0.,1.,0.);
    vec3 top=root+vec3(0.,f.y*1.5*s,0.);
    if(abs(root.x)<75.&&abs(root.z)<75.){
      float w;
      aeBounce(top,vec3(0.,1.,0.),w);
      if(w>0.){
        vec3 a=aeBounce(top,U,w),b=aeBounce(top,-U,w),e=.5*(a+b);
        E0=mix(E0,e*aeVolume,w);
        Ey=mix(Ey,.5*(a-b)*aeVolume,w);
        Ex=mix(Ex,(aeBounce(top,R,w)-e)*aeVolume,w);
        Ez=mix(Ez,(aeBounce(top,F,w)-e)*aeVolume,w);
      }
      vec3 sum=vec3(0.);
      for(int j=0;j<aeCount;j++){
        int i=aeLive[j];
        vec3 q=aeLampAt[i].xyz-top;
        float d2=dot(q,q);
        if(d2>aeLampAt[i].w)continue;
        vec3 L=q*inversesqrt(d2);
        float e=aeLampLight(i,top,vec3(0.,1.,0.),L,d2);
        if(e<=0.)continue;
        vec3 c=aeLampRgb[i]*e;
        lampC+=c;
        sum+=L*dot(c,vec3(.33));
      }
      if(dot(sum,sum)>1e-9){
        sum=normalize(sum);
        lampD=vec3(dot(sum,R),dot(sum,U),dot(sum,F));
      }
    }
  }`,
    fragmentShader: `  uniform sampler2D colour,facing;
  uniform float dry,fill;
  varying vec2 st;
  varying vec3 E0,Ex,Ey,Ez,lampC,lampD;
  varying vec4 info;
  void main(){
    vec4 c=texture2D(colour,st);
    vec2 q=fwidth(st)*vec2(textureSize(colour,0));
    float lod=max(0.,log2(max(q.x,q.y)));
    float a=c.a*(1.+.30*lod);
    if(a<.06)discard;
    vec3 n=texture2D(facing,st).xyz/c.a*2.-1.;
    n.x*=info.w;
    n=normalize(n);
    n*=1.-.45*smoothstep(1.,4.,lod);
    vec3 alb=c.rgb/c.a;
    alb*=alb;
    float y=dot(alb,vec3(.3,.59,.11));
    alb=mix(alb,y*vec3(1.30,1.02,.62),dry*.55)*info.x;
    vec3 E=max(E0+Ex*n.x+Ey*n.y+Ez*n.z,E0*.15);
    E+=.30*max(E0-Ex*n.x-Ez*n.z,vec3(0.));
    E*=fill*vec3(1.30,1.04,.72);
    float face=dot(n,lampD);
    E+=lampC*(max(0.,face)*.85+.22*max(0.,.5-face));
    gl_FragColor=vec4(alb*E*.3183099,clamp((a-.38)/max(fwidth(a),.12)+.5,0.,1.)*info.z);
    if(gl_FragColor.a<.04)discard;
    if(gl_FragColor.a>.9)gl_FragColor.a=3.;
  }`
  })
  const field = new T.Mesh(cards, mat)
  field.frustumCulled = false
  field.name = 'Brush'
  field.raycast = () => {}
  field.renderOrder = 2
  scene.add(field)
  A.mirrorSkip?.(field)

  const full = std(0xffffff, 0.86, 0, {
    vertexColors: true,
    side: T.DoubleSide,
    alphaToCoverage: true,
    envMapIntensity: 1
  })
  skinned(full, 'brush', s => {
    Object.assign(s.uniforms, u)
    s.vertexShader =
      'attribute vec4 what;varying vec2 bInfo;uniform float wind,clock;uniform vec2 span;\n'
      + s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
  {
    vec3 at=instanceMatrix[3].xyz;
    float hi=transformed.y,big=what.x>${CANES[0]}.-.5?1.5:1.;
    transformed.xz+=wind*.045*hi*sin(clock*1.6+at.x*.31+at.z*.17+what.y*2.+position.x*1.5)
      *(.6+.4*sin(clock*3.7+what.y*40.+position.z*3.));
    bInfo=vec2(what.z,1.-smoothstep(span.y*big-1.4,span.y*big,distance(cameraPosition,at)));
  }`
      )
    s.fragmentShader =
      'varying vec2 bInfo;uniform float dry,fill;uniform vec3 skyE[4];\n'
      + s.fragmentShader
        .replace(
          /plantSkin\(vSkin.*;/,
          `  $& {
    float y=dot(diffuseColor.rgb,vec3(.3,.59,.11));
    diffuseColor.rgb=mix(diffuseColor.rgb,y*vec3(1.30,1.02,.62),dry*.55)*bInfo.x;
    float a=bInfo.y*smoothstep(.22,.75,length(vViewPosition));
    diffuseColor.a=a;
    if(a<.04)discard;
  }`
        )
        .replace(
          '#include <lights_fragment_maps>',
          `#include <lights_fragment_maps>
  {
    vec3 n=inverseTransformDirection(normal,viewMatrix),back=vec3(-n.x,n.y*.2,-n.z),E=3.14159*skyE[0]+2.0944
      *(skyE[1]*n.x+skyE[2]*n.y+skyE[3]*n.z),B=3.14159*skyE[0]+2.0944
      *(skyE[1]*back.x+skyE[2]*back.y+skyE[3]*back.z);
    E=max(E,skyE[0]*.47);
    float w;
    vec3 e=aeBounce(aeAt,n,w)*aeVolume;
    iblIrradiance=(mix(E,e,w)+mix(.18,.62,leafThin)*max(mix(B,e,w),vec3(0.)))*fill*vec3(1.30,1.04,.72);
    radiance*=0.;
  }`
        )
        .replace(
          '#include <dithering_fragment>',
          '#include <dithering_fragment>\n if(gl_FragColor.a>.9)gl_FragColor.a=3.;'
        )
  })
  const cells = new Map(),
    SIZE = 6,
    key = (i, j) => i * 4096 + j
  items.forEach(p => {
    const k = key(Math.floor(p.x / SIZE), Math.floor(p.z / SIZE))
    ;(cells.get(k) || cells.set(k, []).get(k)).push(p)
  })
  const CAP = small ? 40 : 260,
    close = plants.map((p, k) => {
      const geo = p.geo.clone(),
        w = new T.InstancedBufferAttribute(new Float32Array(CAP * 4), 4)
      w.setUsage(T.DynamicDrawUsage)
      geo.setAttribute('what', w)
      const m = new T.InstancedMesh(geo, full, CAP)
      m.instanceMatrix.setUsage(T.DynamicDrawUsage)
      m.count = 0
      m.frustumCulled = false
      m.castShadow = false
      m.receiveShadow = false
      m.name = 'Brush up close'
      m.raycast = () => {}
      m.renderOrder = 1
      scene.add(m)
      A.mirrorSkip?.(m)
      return { m, w }
    })
  const o = new T.Object3D(),
    last = new V(1e9, 0, 0),
    look = new V(),
    was = new V(9, 9, 9)
  function gather(p) {
    cam.getWorldDirection(look)
    if (p.distanceToSquared(last) < 0.2 && look.dot(was) > 0.985) return
    last.copy(p)
    was.copy(look)
    const far = span(1.5),
      c = Math.ceil(far / SIZE),
      ci = Math.floor(p.x / SIZE),
      cj = Math.floor(p.z / SIZE),
      wide = Math.cos(
        Math.min(3, Math.atan(Math.tan((cam.fov * Math.PI) / 360) * Math.max(1, cam.aspect) * 1.12) + 0.32)
      ),
      flat = Math.hypot(look.x, look.z),
      found = []
    for (let i = ci - c; i <= ci + c; i++)
      for (let j = cj - c; j <= cj + c; j++)
        for (const q of cells.get(key(i, j)) || []) {
          if (q.rank > u.amount.value) continue
          const dx = q.x - p.x,
            dz = q.z - p.z,
            d = Math.hypot(dx, q.y - p.y, dz),
            h = Math.hypot(dx, dz)
          if (d > span(q.k >= CANES[0] ? 1.5 : 1) + 0.5) continue
          if (flat > 0.5 && h > 2.6 && (dx * look.x + dz * look.z) / (h * flat) < wide) continue
          found.push([d, q])
        }
    found.sort((a, b) => a[0] - b[0])
    for (const { m } of close) m.count = 0
    for (const [, q] of found) {
      const { m, w } = close[q.k]
      if (m.count >= CAP) continue
      o.position.set(q.x, q.y, q.z)
      o.rotation.set((q.a - 0.5) * 0.16, q.b * TAU, (q.b - 0.5) * 0.16)
      o.scale.setScalar(q.s)
      o.updateMatrix()
      m.setMatrixAt(m.count, o.matrix)
      w.setXYZW(m.count++, q.k, q.a, q.tone, q.rank)
    }
    for (const { m, w } of close) {
      m.visible = m.count > 0
      m.instanceMatrix.needsUpdate = w.needsUpdate = true
    }
  }
  const span = k => near[1] * k
  const SPAN = 230,
    shadeGlsl = `attribute vec4 where,what;uniform vec3 form[KINDS];varying vec2 q;varying float k;`,
    shadeFrag = `  varying vec2 q;
  varying float k;
  ${noise}
  vec2 soilAt(){
    float d=length(q);
    d+=.16*(vn(q*4.+k*91.,4096.)-.5);
    return vec2(smoothstep(1.,.35,d),smoothstep(1.55,.7,d+.35*(vn(q*9.+k*37.,4096.)-.5)));
  }`
  const soil = new T.WebGLRenderTarget(small ? 1024 : 2048, small ? 1024 : 2048, {
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
    anisotropy: 8,
    depthBuffer: false
  })
  {
    const under = cards.clone(),
      also = spots.map(([x, z, q], i) => [x, 0, z, (q * 0.8) / plants[0].wide, 0, (i * 0.37) % 1, 1, 0])
    under.setAttribute(
      'where',
      new T.InstancedBufferAttribute(new Float32Array([...where, ...also.flatMap(v => v.slice(0, 4))]), 4)
    )
    under.setAttribute(
      'what',
      new T.InstancedBufferAttribute(new Float32Array([...what, ...also.flatMap(v => v.slice(4))]), 4)
    )
    under.instanceCount = n + spots.length
    const m = new T.Mesh(
      under,
      new T.ShaderMaterial({
        defines: { KINDS },
        side: T.DoubleSide,
        depthTest: false,
        depthWrite: false,
        transparent: true,
        blending: T.CustomBlending,
        blendEquation: T.MaxEquation,
        blendSrc: T.OneFactor,
        blendDst: T.OneFactor,
        uniforms: { form: mat.uniforms.form },
        vertexShader:
          shadeGlsl
          + `  void main(){
    k=what.y;
    q=position.xy*1.6;
    vec2 p=where.xz+q*form[int(what.x+.5)].z*where.w*(what.x>8.5&&what.x<12.5?.45:.95);
    gl_Position=vec4((p-vec2(${centre.map(v => v.toFixed(3))}))/${(SPAN / 2).toFixed(1)},0.,1.);
  }`,
        fragmentShader: shadeFrag + 'void main(){gl_FragColor=vec4(soilAt(),0.,1.);}'
      })
    )
    m.frustumCulled = false
    const s = new T.Scene()
    s.add(m)
    const saved = gl.getRenderTarget(),
      c = gl.getClearColor(new T.Color()),
      a = gl.getClearAlpha()
    gl.setClearColor(0, 1)
    gl.setRenderTarget(soil)
    gl.clear()
    gl.render(s, new T.OrthographicCamera())
    gl.setRenderTarget(saved)
    gl.setClearColor(c, a)
    m.material.dispose()
    under.dispose()
  }
  const on = items.filter(p => floor(p.x, p.z))
  if (on.length) {
    const g = new T.InstancedBufferGeometry()
    g.setAttribute('position', cards.attributes.position)
    g.setIndex(cards.index)
    g.setAttribute(
      'where',
      new T.InstancedBufferAttribute(new Float32Array(on.flatMap(p => [p.x, p.y, p.z, p.s])), 4)
    )
    g.setAttribute(
      'what',
      new T.InstancedBufferAttribute(new Float32Array(on.flatMap(p => [p.k, p.a, p.tone, p.rank])), 4)
    )
    g.instanceCount = on.length
    const m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        defines: { KINDS },
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.CustomBlending,
        blendSrc: T.ZeroFactor,
        blendDst: T.SrcColorFactor,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -4,
        uniforms: { form: mat.uniforms.form, amount: u.amount },
        vertexShader:
          shadeGlsl
          + `  uniform float amount;
  void main(){
    k=what.y;
    q=position.xy*1.6;
    vec2 p=where.xz+q*form[int(what.x+.5)].z*where.w*(what.x>8.5&&what.x<12.5?.45:.95);
    gl_Position=what.w>amount?vec4(2.):projectionMatrix*viewMatrix*vec4(p.x,where.y+.024,p.y,1.);
  }`,
        fragmentShader: shadeFrag + 'void main(){gl_FragColor=vec4(vec3(1.-.74*soilAt().x),1.);}'
      })
    )
    m.frustumCulled = false
    m.raycast = () => {}
    m.name = 'Brush shade'
    scene.add(m)
    A.mirrorSkip?.(m)
  }
  A.settings.push([
    'Desert plants',
    ['plants', 'Amount', 0, 1, 0.01, 1],
    ['dryness', 'Dryness', 0, 1, 0.02, 0.6],
    ['wind', 'Wind', 0, 2, 0.05, 0.5],
    ['desertLight', 'Desert light', 0.5, 5, 0.05, 2.7]
  ])
  let grown = 1
  ;(A.nearby ??= []).push(p => {
    const c = A.cfg
    if (grown !== c.plants) {
      grown = u.amount.value = c.plants
      last.x = 1e9
    }
    u.dry.value = c.dryness
    u.wind.value = c.wind
    u.fill.value = c.desertLight
    A.field.u.aeFill.value = c.desertLight
    u.clock.value = A.time
    const e = A.skySH
    if (e) for (let i = 0; i < 4; i++) u.skyE.value[i].copy(e[i]).multiplyScalar(c.skylight)
    gather(p)
  })
  return (A.flora = {
    count: n,
    items,
    field,
    close,
    soil: { map: { value: soil.texture }, span: SPAN, centre },
    uniforms: u
  })
}
