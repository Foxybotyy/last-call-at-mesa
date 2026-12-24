import * as T from 'three'
import packed from '../assets/body.bin'
import { unpack } from './unpack.js'
import { GHOST, lookMaterial, KIND } from './look.js'
import { DIGITS, nail } from './flesh.js'
import { warmSkin, paintSkin } from './skin.js'
import { tailor } from './tailor.js'
import { weave, warmWeave } from './weave.js'
import { gear, badgeDie } from './gear.js'
import { camcorder, camcorderInk } from '../engine/camcorder.js'
import { sway, still } from './sway.js'
import { bodySolids, pickSolids, clearance } from './solids.js'
import {
  BONES,
  B,
  HIP,
  THIGH,
  ANKLE,
  SHOULDER,
  UARM,
  FARM,
  BALL,
  GAIT,
  CURL,
  EYE,
  NAPE,
  pose,
  newPose
} from './pose.js'

export const LAYER = 3
export const HEAD = 5
export const EYE_AHEAD = 0.225

const { clamp, damp, lerp } = T.MathUtils,
  ss = (x, a, b) => {
    const t = clamp((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)
  },
  V = (...a) => new T.Vector3(...a),
  WING = 0.62,
  PI = Math.PI

function bindPose() {
  const m = BONES.map(() => new T.Matrix4()),
    put = (n, p, q) => m[B[n]].compose(p, q || new T.Quaternion(), V(1, 1, 1))
  put('pelvis', V(0, 0.985, 0))
  put('chest', V(0, 1.09, 0.005))
  put('head', V(...NAPE))
  for (const [s, e] of [
    ['L', -1],
    ['R', 1]
  ]) {
    const x = e * HIP[0]
    put('thigh' + s, V(x, HIP[1], 0))
    put('shin' + s, V(x, HIP[1] - THIGH, 0))
    put('foot' + s, V(x, ANKLE, 0))
    put('toe' + s, V(x, 0, BALL[2]))
    const q = new T.Quaternion().setFromAxisAngle(V(0, 0, 1), e * WING),
      d = V(0, -1, 0).applyQuaternion(q),
      a = V(e * SHOULDER[0], SHOULDER[1], SHOULDER[2]),
      b = a.clone().addScaledVector(d, UARM)
    put('uarm' + s, a, q)
    put('farm' + s, b, q)
    put('hand' + s, b.clone().addScaledVector(d, FARM), q)
  }
  return m
}

const toHand = new T.Matrix4().set(0, 0, -0.001, 0, 0, -0.001, 0, 0, -0.001, 0, 0, 0, 0, 0, 0, 1)
const MIRROR = new T.Matrix4().makeScale(-1, 1, 1)

const FINGER = DIGITS.map(d =>
  d.b.map(b => {
    const m = new T.Matrix4().makeBasis(V(...b.x), V(...b.y), V(...b.z)).setPosition(...b.p)
    const p = V().setFromMatrixPosition(m.premultiply(toHand)),
      q = new T.Quaternion().setFromRotationMatrix(m.clone().scale(V(1000, 1000, 1000)))
    return new T.Matrix4().compose(p, q, V(1, 1, 1))
  })
)

const flip = m => MIRROR.clone().multiply(m).multiply(MIRROR)

export const warmPerson = r => {
  warmWeave(r)
  warmSkin(r)
}

export async function person(A) {
  const data = await unpack(packed),
    bind = bindPose(),
    inv = bind.map(m => m.clone().invert()),
    base = lookMaterial(A),
    root = new T.Group()
  root.name = 'You'
  root.visible = false
  root.matrixAutoUpdate = false
  const bones = BONES.map((n, i) => {
    const b = new T.Bone()
    b.name = n
    b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false
    return b
  })
  const live = newPose(),
    meshes = [],
    woven = weave(A.renderer, A.small ? 0.5 : 1)
  const add = (name, geo, inverses) => {
    const n = geo.attributes.position.count
    for (const [k, s] of [
      ['aMark2', 2],
      ['aMark', 4]
    ])
      if (!geo.attributes[k]) geo.setAttribute(k, new T.BufferAttribute(new Float32Array(n * s), s))
    const mat = base.clone()
    mat.defines = {
      ...base.defines,
      PART: /arm/.test(name)
        ? 0
        : name === 'Shirt'
          ? 1
          : name === 'Jeans'
            ? 2
            : name === 'Belt'
              ? 4
              : name === 'Camera head'
                ? 6
                : 3
    }
    mat.onBeforeCompile = base.onBeforeCompile
    mat.customProgramCacheKey = base.customProgramCacheKey
    const u = {}
    for (const k in base.userData.u)
      u[k] = {
        value: /^uCone[AB]$/.test(k)
          ? Array.from({ length: 16 }, () => new T.Vector4())
          : k === 'uLayer'
            ? new Int32Array(6)
            : k === 'uShare'
              ? new Float32Array(6)
              : base.userData.u[k].value
      }
    mat.userData = { u }
    u.uThread.value = woven[/arm|Jeans/.test(name) ? 'denim' : name === 'Shirt' ? 'jersey' : 'canvas']
    u.uKnit.value = name === 'Belt' ? woven.denim : woven.jersey
    if (name === 'Belt') u.uThread.value = badgeDie()
    if (name === 'Camera head') u.uThread.value = camcorderInk()
    u.uCrease.value = woven.crease
    const make = base.onBeforeCompile
    mat.onBeforeCompile = (s, r) => {
      make(s, r)
      Object.assign(s.uniforms, u)
    }
    const m = new T.SkinnedMesh(geo, mat)
    m.name = name
    m.frustumCulled = false
    m.castShadow = m.receiveShadow = false
    m.layers.set(LAYER)
    m.bindMode = 'detached'
    m.bind(new T.Skeleton(bones, inverses), new T.Matrix4())
    root.add(m)
    meshes.push(m)
    return m
  }
  const cloth = (name, c, kind) => {
    if (kind === KIND.denim)
      for (let t = 0; t < c.idx.length; t += 3) {
        const k = c.idx[t + 1]
        c.idx[t + 1] = c.idx[t + 2]
        c.idx[t + 2] = k
      }
    const n = c.pos.length / 3,
      order = [],
      H = Math.ceil(n / 256),
      frames = []
    let at = {}
    for (const [g, count] of Object.entries(c.frames)) {
      at[g] = frames.length
      let last = c.idle0
      for (let i = 0; i < count; i++) {
        let f = c[g + i]
        if (g !== 'idle') {
          f = f.map((v, k) => v + last[k])
          if (g !== 'raise') last = f
        }
        frames.push(f)
      }
    }
    const F = new Uint16Array(256 * H * 4 * frames.length),
      N = new Uint8Array(F.length),
      nor = new Float32Array(n * 3),
      I = c.idx,
      P = new Float32Array(n * 3),
      half = T.DataUtils.toHalfFloat
    frames.forEach((f, l) => {
      for (let k = 0; k < P.length; k++) P[k] = c.pos[k] + f[k]
      nor.fill(0)
      for (let t = 0; t < I.length; t += 3) {
        const a = I[t] * 3,
          b = I[t + 1] * 3,
          d = I[t + 2] * 3,
          ux = P[b] - P[a],
          uy = P[b + 1] - P[a + 1],
          uz = P[b + 2] - P[a + 2],
          vx = P[d] - P[a],
          vy = P[d + 1] - P[a + 1],
          vz = P[d + 2] - P[a + 2],
          x = uy * vz - uz * vy,
          y = uz * vx - ux * vz,
          z = ux * vy - uy * vx
        for (const o of [a, b, d]) {
          nor[o] += x
          nor[o + 1] += y
          nor[o + 2] += z
        }
      }
      const o = l * 256 * H * 4
      for (let i = 0; i < n; i++) {
        const x = nor[i * 3],
          y = nor[i * 3 + 1],
          z = nor[i * 3 + 2],
          k = 1 / (Math.hypot(x, y, z) || 1),
          q = o + i * 4
        F[q] = half(f[i * 3])
        F[q + 1] = half(f[i * 3 + 1])
        F[q + 2] = half(f[i * 3 + 2])
        N[q] = (x * k * 0.5 + 0.5) * 255 + 0.5
        N[q + 1] = (y * k * 0.5 + 0.5) * 255 + 0.5
        N[q + 2] = (z * k * 0.5 + 0.5) * 255 + 0.5
      }
      if (!l) order.push(nor.slice())
    })
    const tex = (d, type) => {
      const t = new T.DataArrayTexture(d, 256, H, frames.length)
      t.type = type
      t.format = T.RGBAFormat
      t.minFilter = t.magFilter = T.NearestFilter
      t.needsUpdate = true
      return t
    }
    const g = new T.BufferGeometry(),
      w = tailor(c, kind === KIND.denim, order[0], WING),
      M = w.count,
      by = (a, k, A) => {
        const o = new A(M * k)
        for (let i = 0; i < M; i++) for (let j = 0; j < k; j++) o[i * k + j] = a[w.ref[i] * k + j]
        return o
      },
      set = (k, a, s, norm) => g.setAttribute(k, new T.BufferAttribute(a, s, norm))
    const push = new Float32Array(M * 3)
    for (let i = 0; i < M; i++) {
      push[i * 3] = w.push[i * 2]
      push[i * 3 + 1] = w.push[i * 2 + 1]
      push[i * 3 + 2] = w.ref[i]
    }
    set('position', w.pos, 3)
    set('aAt', w.pos.slice(), 3)
    set('normal', by(order[0], 3, Float32Array), 3)
    set('skinIndex', by(c.si, 4, Uint8Array), 4)
    set('skinWeight', by(c.sw, 4, Uint8Array), 4, true)
    set('aKind', new Float32Array(M).fill(kind), 1)
    set('aMark', w.mark, 4)
    set('aMark2', w.aux, 2)
    set('aPush', push, 3)
    set('aOut', w.out, 3)
    const cones = pickSolids(bodySolids(bind, inv), kind === KIND.cotton).map(s => ({
        ...s,
        ra: s.ra + clearance(s, kind === KIND.cotton),
        rb: s.rb + clearance(s, kind === KIND.cotton)
      })),
      fly = sway(c, kind === KIND.denim, order[0], WING, inv)
    set('aNode', by(fly.node, 4, Uint8Array), 4)
    set('aHold', by(fly.hold, 4, Float32Array), 4)
    g.setIndex(new T.BufferAttribute(w.idx, 1))
    const m = add(name, g, inv),
      u = m.material.userData.u
    u.uFold.value = tex(F, T.HalfFloatType)
    u.uFoldN.value = tex(N, T.UnsignedByteType)
    u.uSway.value = fly.tex
    m.fly = fly
    m.cones = cones
    u.uCones.value = cones.length
    m.at = at
    m.frames = c.frames
    for (const k in c) delete c[k]
    return m
  }
  const jeans = cloth('Jeans', data.jeans, KIND.denim),
    shirt = cloth('Shirt', data.shirt, KIND.cotton)
  const fingers = n => 16 + (n === 'R' ? 15 : 0),
    H = V(0, -FARM, 0)
  {
    const a = data.arm,
      n = a.pos.length / 3,
      nails = DIGITS.map((d, i) => nail(i)),
      extra = nails.reduce((s, q) => s + q.pos.length / 3, 0),
      N = n + extra,
      pos = new Float32Array(N * 3),
      nor = new Float32Array(N * 3),
      kind = new Float32Array(N).fill(KIND.skin),
      mark = new Float32Array(N * 4),
      mix = new Float32Array(N * 2),
      hand = new Float32Array(N * 4),
      own = new Float32Array(N * 4),
      skin = paintSkin(A.renderer, a, A.small ? 0.5 : 1),
      si = new Uint8Array(N * 4),
      sw = new Uint8Array(N * 4)
    const keep = []
    for (let t = 0; t < a.idx.length; t += 3) keep.push(a.idx[t], a.idx[t + 1], a.idx[t + 2])
    pos.set(a.pos)
    nor.set(a.nor)
    si.set(a.si)
    sw.set(a.sw)
    mix.set(skin.mix)
    hand.set(skin.hand)
    own.set(skin.own)
    let o = n
    nails.forEach((q, d) => {
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(q.pos, 3))
      g.setIndex(q.idx)
      g.computeVertexNormals()
      pos.set(q.pos, o * 3)
      nor.set(g.attributes.normal.array, o * 3)
      for (let i = 0; i < q.pos.length / 3; i++) {
        kind[o + i] = KIND.nail
        mark[(o + i) * 4] = q.uv[i * 2]
        mark[(o + i) * 4 + 1] = q.uv[i * 2 + 1]
        mark[(o + i) * 4 + 2] = d ? 0 : 1
        si[(o + i) * 4] = 3 + d * 3 + 2
        sw[(o + i) * 4] = 255
      }
      for (const i of q.idx) keep.push(i + o)
      o += q.pos.length / 3
    })
    for (const s of ['L', 'R']) {
      const M = s === 'L' ? toHand : MIRROR.clone().multiply(toHand),
        g = new T.BufferGeometry(),
        p = new T.BufferAttribute(pos.slice(), 3).applyMatrix4(M),
        nn = new T.BufferAttribute(nor.slice(), 3)
      {
        const v = V()
        for (let i = 0; i < N; i++) {
          v.fromBufferAttribute(nn, i).transformDirection(M)
          nn.setXYZ(i, v.x, v.y, v.z)
        }
      }
      const map = [
          B['uarm' + s],
          B['farm' + s],
          B['hand' + s],
          ...Array.from({ length: 15 }, (_, i) => fingers(s) + i)
        ],
        S = si.map(v => map[v]),
        I =
          s === 'L'
            ? keep.slice()
            : keep.map((v, i) => (i % 3 === 1 ? keep[i + 1] : i % 3 === 2 ? keep[i - 1] : v))
      g.setAttribute('position', p)
      g.setAttribute('normal', nn)
      g.setAttribute('aAt', new T.BufferAttribute(pos, 3))
      g.setAttribute('skinIndex', new T.BufferAttribute(S, 4))
      g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4, true))
      g.setAttribute('aKind', new T.BufferAttribute(kind, 1))
      g.setAttribute('aMark', new T.BufferAttribute(mark, 4))
      g.setAttribute('aMark2', new T.BufferAttribute(mix, 2))
      g.setAttribute('aHand', new T.BufferAttribute(hand, 4))
      g.setAttribute('aOwn', new T.BufferAttribute(own, 4))
      g.setIndex(I)
      const bi = BONES.map(() => new T.Matrix4())
      bi[B['farm' + s]].makeTranslation(0, -FARM, 0)
      bi[B['uarm' + s]].makeTranslation(0, -FARM - UARM, 0)
      FINGER.forEach((f, d) =>
        f.forEach((m, k) => bi[fingers(s) + d * 3 + k].copy(s === 'L' ? m : flip(m)).invert())
      )
      const u = add(s === 'L' ? 'Left arm' : 'Right arm', g, bi).material.userData.u
      u.uRelief.value = skin.relief
      u.uColour.value = skin.colour
    }
  }
  {
    const g = gear(),
      n = g.attributes.position.count,
      si = new Uint8Array(n * 4),
      sw = new Uint8Array(n * 4)
    for (let i = 0; i < n; i++) {
      si[i * 4] = B.pelvis
      sw[i * 4] = 255
    }
    g.setAttribute('skinIndex', new T.BufferAttribute(si, 4))
    g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4, true))
    add('Belt', g, inv)
  }
  {
    const g = camcorder(),
      n = g.attributes.position.count,
      low = g.userData.low,
      p = g.attributes.position,
      si = new Uint8Array(n * 4),
      sw = new Uint8Array(n * 4)
    for (let i = 0; i < n; i++) {
      p.setY(i, p.getY(i) + EYE[1])
      si[i * 4] = B.head
      si[i * 4 + 1] = B.chest
      sw[i * 4 + 1] = Math.round(255 * low[i])
      sw[i * 4] = 255 - sw[i * 4 + 1]
    }
    g.setAttribute('skinIndex', new T.BufferAttribute(si, 4))
    g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4, true))
    add('Camera head', g, inv).layers.set(HEAD)
  }
  {
    const c = data.shoe,
      n = c.pos.length / 3,
      mark = new Float32Array(n * 4)
    for (let i = 0; i < n; i++) {
      mark[i * 4] = c.mark[i * 2]
      mark[i * 4 + 1] = c.mark[i * 2 + 1]
    }
    for (const [s, e] of [
      ['L', -1],
      ['R', 1]
    ]) {
      const g = new T.BufferGeometry(),
        p = new Float32Array(n * 3),
        q = new Float32Array(n * 3),
        si = new Uint8Array(n * 4),
        sw = new Uint8Array(n * 4)
      for (let i = 0; i < n; i++) {
        const x = c.pos[i * 3],
          y = c.pos[i * 3 + 1],
          f = c.pos[i * 3 + 2],
          t = ss(f, 104, 146)
        {
          const up = ss(y, 82, 106) * (f < 0 ? 1 : 0.35),
            k = 1 - 0.13 * up
          p.set([e * x * k * 0.001, y * 0.001 - ANKLE, -(f < 0 ? f * (1 - 0.22 * up) : f) * 0.001], i * 3)
        }
        q.set([e * c.nor[i * 3], c.nor[i * 3 + 1], -c.nor[i * 3 + 2]], i * 3)
        si[i * 4] = B['foot' + s]
        si[i * 4 + 1] = B['toe' + s]
        sw[i * 4 + 1] = Math.round(t * 255)
        sw[i * 4] = 255 - sw[i * 4 + 1]
      }
      g.setAttribute('position', new T.BufferAttribute(p, 3))
      g.setAttribute('normal', new T.BufferAttribute(q, 3))
      g.setAttribute('aAt', new T.BufferAttribute(c.pos, 3))
      g.setAttribute('skinIndex', new T.BufferAttribute(si, 4))
      g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4, true))
      g.setAttribute('aKind', new T.BufferAttribute(Float32Array.from(c.kind), 1))
      g.setAttribute('aMark', new T.BufferAttribute(mark, 4))
      g.setIndex(
        new T.BufferAttribute(
          e < 0
            ? c.idx
            : Uint32Array.from(c.idx, (v, i) =>
                i % 3 === 1 ? c.idx[i + 1] : i % 3 === 2 ? c.idx[i - 1] : v
              ),
          1
        )
      )
      const bi = BONES.map(() => new T.Matrix4())
      bi[B['toe' + s]].makeTranslation(-BALL[0], -BALL[1], -BALL[2])
      add(s === 'L' ? 'Left shoe' : 'Right shoe', g, bi)
    }
  }
  A.scene.add(root)
  const S = {
      phase: 0,
      walk: 0,
      run: 0,
      yaw: 0,
      x: 0,
      z: 0,
      y: 0,
      step: 0,
      from: 0,
      raise: 0,
      lift: [0, 0],
      steps: 0,
      last: 0,
      lx: 0,
      lz: 0
    },
    m = new T.Matrix4(),
    q = new T.Quaternion(),
    v = V(),
    Y = V(0, 1, 0),
    wrap = a => Math.atan2(Math.sin(a), Math.cos(a))
  const share = (mesh, list) => {
    const u = mesh.material.userData.u
    for (let i = 0; i < 6; i++) {
      u.uLayer.value[i] = list[i]?.[0] || 0
      u.uShare.value[i] = list[i]?.[1] || 0
    }
  }
  const curl = (s, k, w, r, raise, t) => {
    const hand = live[B['hand' + s]],
      e = s === 'L' ? 1 : -1,
      seed = s === 'L' ? 0 : 2.1
    FINGER.forEach((f, d) => {
      let up = hand
      const life = 0.05 * Math.sin(t * 0.55 + d * 1.3 + seed) + 0.03 * Math.sin(t * 1.7 + d * 2.1 + seed)
      f.forEach((rest, j) => {
        const add =
          CURL[d][j]
            * (d ? lerp(lerp(0.75, 1.02, w), 1.95, r) : lerp(0.6, 1.5, r))
            * (1
              - raise
                * lerp(
                  d ? [0, 0.62, 0.52, 0.46, 0.38][d] : 0.5,
                  d ? [0, 0.86, 0.8, 0.8, 0.74][d] : 0.8,
                  S.palm || 0
                ))
          + life * (j ? 0.8 : 1)
        const F = e > 0 ? rest : flip(rest),
          prev = j ? (e > 0 ? f[j - 1] : flip(f[j - 1])) : null,
          rel = prev ? prev.clone().invert().multiply(F) : F
        q.setFromAxisAngle(v.set(1, 0, 0), -add)
        const o = live[fingers(s) + d * 3 + j]
          .multiplyMatrices(up, rel)
          .multiply(m.makeRotationFromQuaternion(q))
        up = o
      })
    })
  }
  const place = (dt, t) => {
    const o = {
      walk: S.walk,
      run: S.run,
      phase: S.phase,
      raise: S.raise,
      palm: S.palm || 0,
      breath: Math.sin(t * 1.45) * (1 + S.run * 1.5),
      sway: Math.sin(t * 0.37),
      lift: S.lift,
      twist: S.twist,
      shuffle: S.step,
      pitch: S.pitch
    }
    pose(live, o)
    curl('L', 0, S.walk, S.run, S.raise, t)
    curl('R', 1, S.walk, S.run, S.raise, t)
    live.forEach((k, i) => bones[i].matrixWorld.copy(k))
    const idle = Math.max(0, 1 - S.walk - S.run),
      list = mesh => {
        const out = []
        if (idle > 0.001) {
          const r = mesh.frames.raise ? S.raise : 0
          out.push([mesh.at.idle, idle * (1 - r)])
          if (r > 0.001) out.push([mesh.at.raise, idle * r])
        }
        for (const g of ['walk', 'run'])
          if (S[g] > 0.001) {
            const n = mesh.frames[g],
              p = S.phase * n,
              a = Math.floor(p),
              f = p - a
            out.push([mesh.at[g] + (a % n), S[g] * (1 - f)], [mesh.at[g] + ((a + 1) % n), S[g] * f])
          }
        while (out.length > 6) out.shift()
        const sum = out.reduce((a, b) => a + b[1], 0)
        return out.map(([a, b]) => [a, b / sum])
      }
    share(jeans, list(jeans))
    share(shirt, list(shirt))
    const calm = still(S),
      g =
        (A.indoors?.(A.cam.position) ? 0.08 : 1)
        * (0.55 + 0.45 * Math.sin(t * 0.61) + 0.3 * Math.sin(t * 1.73 + 1)),
      wind = [g * 0.75, 0.05 * g, g * 0.42, t]
    S.gust = g
    for (const m of [jeans, shirt]) {
      m.fly.step(Math.min(dt, 0.06), calm, root.matrix, wind)
      const u = m.material.userData.u
      m.cones.forEach((c, i) => {
        v.copy(c.a).applyMatrix4(live[c.bone])
        u.uConeA.value[i].set(v.x, v.y, v.z, c.ra)
        v.copy(c.b).applyMatrix4(live[c.bone])
        u.uConeB.value[i].set(v.x, v.y, v.z, c.rb)
      })
    }
  }
  const fu = A.field?.u,
    cones = [
      ['pelvis', [0, -0.04, 0], 'chest', [0, 0.12, 0], 0.15, 0.15],
      ['chest', [0, 0.05, 0], 'chest', [0, 0.3, 0.005], 0.15, 0.165],
      ['head', [0, 0.105, 0.1], 'head', [0, 0.105, -0.13], 0.092, 0.078],
      ['thighL', [0, 0, 0], 'shinL', [0, 0, 0], 0.092, 0.066],
      ['thighR', [0, 0, 0], 'shinR', [0, 0, 0], 0.092, 0.066],
      ['shinL', [0, 0, 0], 'footL', [0, 0, 0], 0.064, 0.05],
      ['shinR', [0, 0, 0], 'footR', [0, 0, 0], 0.064, 0.05],
      ['uarmL', [0, 0, 0], 'farmL', [0, 0, 0], 0.064, 0.046],
      ['uarmR', [0, 0, 0], 'farmR', [0, 0, 0], 0.064, 0.046],
      null
    ],
    fore = [
      ['farmL', [0, 0, 0], 'handL', [0, -0.12, 0], 0.044, 0.032],
      ['farmR', [0, 0, 0], 'handR', [0, -0.12, 0], 0.044, 0.032]
    ]
  let beat = 0
  const shade = () => {
    if (!fu) return
    beat ^= 1
    cones[9] = fore[S.farSide ? 1 : 0]
    cones.forEach((c, i) => {
      v.set(...c[1])
        .applyMatrix4(live[B[c[0]]])
        .applyMatrix4(root.matrix)
      fu.aeManA.value[i].set(v.x, v.y, v.z, c[4])
      v.set(...c[3])
        .applyMatrix4(live[B[c[2]]])
        .applyMatrix4(root.matrix)
      fu.aeManB.value[i].set(v.x, v.y, v.z, c[5])
    })
    v.set(0, 0.9, 0).applyMatrix4(root.matrix)
    fu.aeMan.value.set(v.x, v.y, v.z, 1)
  }
  A.person = {
    root,
    meshes,
    S,
    bones,
    live,
    jeans,
    shirt,
    get raised() {
      return S.want || false
    },
    set raised(k) {
      S.want = k
    }
  }
  A.standHere = () => {
    const c = A.cam
    S.yaw = c.rotation.y
    S.x = c.position.x + Math.sin(S.yaw) * EYE_AHEAD
    S.z = c.position.z + Math.cos(S.yaw) * EYE_AHEAD
    S.lx = c.position.x
    S.lz = c.position.z
    S.y = A.floor(S.x, S.z)
    S.walk = S.run = S.step = S.speed = 0
    S.lift = [0, 0]
    jeans.fly.reset()
    shirt.fly.reset()
  }
  const cut = new T.Frustum(),
    pv = new T.Matrix4(),
    ball = new T.Sphere(),
    reachOf = {
      Belt: [['pelvis', 0.22]],
      'Camera head': [['head', 0.36]],
      Jeans: [
        ['pelvis', 0.3],
        ['thighL', 0.26],
        ['thighR', 0.26],
        ['shinL', 0.26],
        ['shinR', 0.26],
        ['footL', 0.22],
        ['footR', 0.22]
      ],
      Shirt: [
        ['pelvis', 0.34],
        ['chest', 0.4],
        ['uarmL', 0.34],
        ['uarmR', 0.34]
      ],
      ...Object.fromEntries(
        ['L', 'R'].flatMap(k => [
          [
            k === 'L' ? 'Left arm' : 'Right arm',
            [
              ['uarm' + k, 0.34],
              ['farm' + k, 0.3],
              ['hand' + k, 0.26]
            ]
          ],
          [k === 'L' ? 'Left shoe' : 'Right shoe', [['foot' + k, 0.3]]]
        ])
      )
    }
  const cull = (c = A.cam) => {
    let any = 0
    c.updateMatrixWorld()
    cut.setFromProjectionMatrix(pv.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse))
    for (const m of meshes)
      m.visible = reachOf[m.name].some(([b, r]) => {
        ball.center.setFromMatrixPosition(live[B[b]]).applyMatrix4(root.matrix)
        ball.radius = r
        return cut.intersectsSphere(ball)
      })
    for (const m of meshes) any += m.visible
    return any
  }
  A.person.inMirror = eye => {
    if (!root.visible) return 0
    const n = cull(eye)
    if (n) {
      GHOST.value = -3
      eye.layers.enable(LAYER)
      eye.layers.enable(HEAD)
    }
    return n
  }
  A.person.offMirror = () => {
    GHOST.value = 1
    if (root.visible) cull()
  }
  A.person.seen = (eye, head) => {
    if (!root.visible) return
    cull(eye)
    GHOST.value = -3
    eye.layers[head ? 'enable' : 'disable'](HEAD)
  }
  A.person.headLayer = HEAD
  A.person.unseen = eye => {
    GHOST.value = 1
    eye.layers.disable(HEAD)
  }
  const face = meshes.find(m => m.name === 'Camera head')
  A.person.rec = face.material.userData.u.uRec
  A.person.tally = o => {
    const p = face.geometry.attributes.position,
      k = face.geometry.attributes.aKind
    let n = 0,
      mid = 0,
      c = 0
    for (let i = 0; i < p.count; i++)
      if (Math.round(k.getX(i)) === 22) {
        mid += p.getX(i)
        c++
      }
    mid /= c
    o.set(0, 0, 0)
    for (let i = 0; i < p.count; i++)
      if (Math.round(k.getX(i)) === 22 && p.getX(i) < mid) {
        o.x += p.getX(i)
        o.y += p.getY(i)
        o.z += p.getZ(i)
        n++
      }
    return o
      .multiplyScalar(1 / n)
      .applyMatrix4(inv[B.head])
      .applyMatrix4(live[B.head])
      .applyMatrix4(root.matrix)
  }
  const headed = on => face.layers.set(on ? LAYER : HEAD)
  A.movePerson = dt => {
    if (S.pin) {
      const p = S.pin
      root.visible = true
      if (p !== S.pinned) {
        S.pinned = p
        headed(true)
        jeans.fly.reset()
        shirt.fly.reset()
      }
      Object.assign(S, {
        x: p.x,
        z: p.z,
        yaw: p.yaw || 0,
        walk: p.walk || 0,
        run: p.run || 0,
        phase: p.phase || 0,
        raise: p.raise || 0,
        palm: p.palm || 0,
        twist: p.twist || 0,
        pitch: p.pitch || 0,
        step: 0,
        lift: [0, 0],
        fresh: true,
        y: A.floor(p.x, p.z)
      })
      root.matrix.compose(v.set(S.x, S.y, S.z), q.setFromAxisAngle(Y, S.yaw), V(1, 1, 1))
      root.matrixWorld.copy(root.matrix)
      place(dt, A.time)
      shade()
      cull()
      return
    }
    const on =
      A.playing && A.cfg.person > 0.5 && A.cam.position.y - A.floor(A.cam.position.x, A.cam.position.z) < 2.7
    root.visible = on
    if (!on) {
      if (fu) fu.aeMan.value.w = 0
      S.fresh = true
      return
    }
    headed(false)
    S.pitch = clamp(A.cam.rotation.x, -1.1, 0.9)
    const c = A.cam,
      yaw = c.rotation.y
    const leap = Math.hypot(c.position.x - S.lx, c.position.z - S.lz)
    if (S.fresh || leap > 1.2 || (leap > 0.12 && leap > 12 * dt)) {
      S.fresh = false
      A.standHere()
    }
    const dx = c.position.x - S.lx,
      dz = c.position.z - S.lz,
      went = Math.hypot(dx, dz),
      speed = dt > 0 ? went / dt : 0
    S.lx = c.position.x
    S.lz = c.position.z
    S.speed = damp(S.speed || 0, speed, 14, dt)
    const go = ss(S.speed, 0.1, 1.1),
      r = ss(S.speed, 2.2, 4.0)
    S.walk = damp(S.walk, go * (1 - r), 10, dt)
    S.run = damp(S.run, go * r, 10, dt)
    const moving = S.walk + S.run
    if (moving < 0.004) S.walk = S.run = 0
    const ahead = -(dx * Math.sin(yaw) + dz * Math.cos(yaw)),
      aside = dx * Math.cos(yaw) - dz * Math.sin(yaw),
      back = ahead < -0.3 * went && went > 1e-5
    const len =
      (GAIT.walk.length * S.walk + GAIT.run.length * S.run) / Math.max(0.001, moving) || GAIT.walk.length
    S.phase += ((back ? -1 : 1) * went) / len
    S.phase -= Math.floor(S.phase)
    if (S.beat !== undefined) S.phase = S.beat
    let face = yaw
    if (went > 1e-5 && moving > 0.2) {
      const a = Math.atan2(aside, Math.abs(ahead)) * (back ? -1 : 1)
      face = yaw - clamp(a, -0.85, 0.85)
    }
    const off = wrap(face - S.yaw)
    if (moving > 0.15) {
      S.yaw += off * (1 - Math.exp(-9 * dt))
      S.step = 0
      S.stepping = false
    } else {
      if (!S.stepping && Math.abs(off) > 0.62) {
        S.stepping = true
        S.step = 0
        S.from = S.yaw
        S.goal = off
      }
      if (S.stepping) {
        S.step += dt / 0.52
        const k = ss(S.step, 0.05, 0.95)
        S.yaw = S.from + S.goal * k
        if (Math.abs(wrap(yaw - S.yaw)) > 1.0 && S.step < 1) S.goal += wrap(yaw - S.yaw) * (1 - k) * 0.2
        if (S.step >= 1) {
          S.stepping = false
          S.step = 0
        }
      }
    }
    const over = wrap(yaw - S.yaw)
    if (Math.abs(over) > 1.15) S.yaw += over - Math.sign(over) * 1.15
    S.twist = clamp(wrap(yaw - S.yaw), -1.15, 1.15)
    const tx = c.position.x + Math.sin(yaw) * EYE_AHEAD,
      tz = c.position.z + Math.cos(yaw) * EYE_AHEAD,
      hold = moving > 0.05 || S.stepping,
      k = 1 - Math.exp(-(hold ? 22 : 0) * dt),
      ox = tx - S.x,
      oz = tz - S.z
    S.x += ox * k + (went > 1e-5 ? dx * (1 - k) : 0)
    S.z += oz * k + (went > 1e-5 ? dz * (1 - k) : 0)
    {
      const x = tx - S.x,
        z = tz - S.z,
        l = Math.hypot(x, z)
      if (l > 0.17) {
        S.x += x * (1 - 0.17 / l)
        S.z += z * (1 - 0.17 / l)
      }
    }
    S.y = damp(S.y, A.floor(c.position.x, c.position.z), 12, dt)
    S.raise = damp(S.raise, S.want ? 1 : 0, 4.5, dt)
    if (S.raise < 0.002) S.raise = 0
    S.held = S.want ? (S.held || 0) + dt : 0
    {
      const c = S.held % 6.4
      S.palm = ss(c, 2.3, 3.2) * (1 - ss(c, 5.4, 6.3))
    }
    root.matrix.compose(v.set(S.x, S.y, S.z), q.setFromAxisAngle(Y, S.yaw), V(1, 1, 1))
    root.matrixWorld.copy(root.matrix)
    for (const [i, s] of [
      [0, 'L'],
      [1, 'R']
    ]) {
      v.set(BALL[0], BALL[1], BALL[2])
        .applyMatrix4(live[B['foot' + s]])
        .applyMatrix4(root.matrix)
      S.lift[i] = damp(S.lift[i], clamp(A.floor(v.x, v.z) - S.y, -0.2, 0.2), 16, dt)
    }
    place(dt, A.time)
    shade()
    cull()
    const half = Math.floor(S.phase * 2)
    if (half !== S.last) {
      S.last = half
      if (moving > 0.3) S.steps++
    }
  }
  A.movePerson(0)
  return root
}
