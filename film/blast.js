import * as T from 'three'
import { create } from './effects/core/effect.js'
import { batch, clamp } from '../engine/model.js'
import { FIRE } from '../engine/pipeline.js'

const UNLIT = 30,
  SOUND = 340

export function blasts(A, types) {
  const { scene, cam, renderer } = A
  const pool = new Map(),
    hidden = new T.Group()
  const fire = (A.fire = { effects: new Set(), active: false })
  A.reactors = []
  A.scorch = []
  A.timeline = { t: 0, playing: false, rate: 1 }
  A.settings.push([
    'Explosion',
    ['blastSize', 'Size', 0.5, 1.8, 0.02, 1],
    ['blastSmoke', 'Smoke', 0, 2, 0.02, 1],
    ['blastWind', 'Wind', -1, 1, 0.02, -0.16],
    ['fireLight', 'Firelight', 0, 8, 0.05, 3.4],
    ['detail', 'Fire detail', 24, 140, 2, 92]
  ])
  const stage = {
    camera: cam,
    rigs: new Set(),
    add(f) {
      fire.effects.add(f)
      for (const o of [f.volume, f.particles, f.ring, f.wave, f.shadow]) if (o) o.layers.set(FIRE)
    },
    remove(f) {
      fire.effects.delete(f)
      f.setSceneTextures()
    }
  }
  const key = new T.PointLight(0xff8a3c, 0, 0, 2),
    low = new T.PointLight(0xff6a22, 0, 0, 2)
  key.castShadow = true
  key.shadow.mapSize.set(512, 512)
  key.shadow.autoUpdate = false
  key.shadow.bias = -0.004
  key.shadow.normalBias = 0.05
  key.shadow.radius = 3
  key.shadow.camera.near = 0.4
  key.shadow.camera.far = 90
  scene.add(key, low)
  A.fireKey = key
  const at = new T.Vector3(),
    sum = new T.Vector3(),
    rgb = new T.Vector3(),
    lowest = new T.Vector3()
  const warm = new T.Color().setRGB(1, 0.47, 0.15)
  let frame = 0
  function prepare(e) {
    e.traverse(o => {
      if (o.isLight) o.layers.set(UNLIT)
      if (o.isMesh && o.material.isMeshStandardMaterial) {
        o.castShadow = o.receiveShadow = true
      }
    })
  }
  function get(type) {
    let e = pool.get(type)
    if (!e) {
      e = create(types[type].effect, { steps: 72, ...types[type].options })
      e.bind(stage)
      prepare(e)
      e.visible = false
      e.name = 'Blast ' + type
      scene.add(e)
      pool.set(type, e)
      for (const f of e.emitters) fire.effects.delete(f)
    }
    return e
  }
  A.standIn = (type, body) => {
    const e = get(type)
    e.configure({ size: types[type].size })
    e.seek(0)
    e.updateMatrixWorld(true)
    const inv = e.matrixWorld.clone().invert(),
      g = new T.Group()
    const walk = o => {
      if (!o.visible || e.emitters.includes(o)) return
      if (o.isMesh && o.material.isMeshStandardMaterial && !o.material.transparent) {
        const m = new T.Mesh(o.geometry, o.material.clone())
        m.material.userData.from = o.material.uuid
        new T.Matrix4().multiplyMatrices(inv, o.matrixWorld).decompose(m.position, m.quaternion, m.scale)
        g.add(m)
      }
      o.children.forEach(walk)
    }
    walk(e.ctx.root)
    const shared = new Map()
    g.children.forEach(m => {
      const k = m.material.userData.from
      if (shared.has(k)) m.material = shared.get(k)
      else shared.set(k, m.material)
      m.castShadow = m.receiveShadow = true
    })
    hidden.add(g)
    batch(g)
    g.removeFromParent()
    body.add(g)
    e.visible = false
    return g
  }
  let live = null
  A.live = () => live
  function aim() {
    const { e, spec, target } = live,
      s = spec.size * A.cfg.blastSize
    if (target) {
      target.updateWorldMatrix(true, false)
      target.matrixWorld.decompose(e.position, e.quaternion, e.scale)
      e.scale.setScalar(1)
      if (spec.offset) e.position.add(at.fromArray(spec.offset).applyQuaternion(e.quaternion))
    } else e.position.copy(live.point)
    e.configure({
      size: clamp(target ? spec.size * target.scale.x : s, 0.15, 3),
      smoke: A.cfg.blastSmoke,
      wind: A.cfg.blastWind,
      steps: A.cfg.detail
    })
  }
  A.detonate = (type, point, { paused = false, sound = true } = {}) => {
    A.clearBlast()
    const spec = types[type],
      e = get(type)
    live = {
      type,
      spec,
      e,
      target: spec.object ? A.props.get(spec.object) : null,
      point: (point || new T.Vector3(...(spec.at || [0, 0, 0]))).clone(),
      hit: e.definition.hit || 0
    }
    if (live.target && !live.target.visible) live.target.visible = true
    aim()
    e.updateMatrixWorld(true)
    live.origin = e.ctx.root.localToWorld(e.ctx.impact.clone())
    live.origin.y = Math.max(0.5, live.origin.y)
    for (const f of e.emitters) fire.effects.add(f)
    A.timeline.t = 0
    A.timeline.playing = !paused
    if (A.audioOn && sound && A.timeline.rate > 0.8) {
      e.enableSound(true, cam)
      e.audio.start(0)
    }
    seek(0)
    A.onBlast?.(live)
    return live
  }
  A.clearBlast = () => {
    if (!live) return
    const { e, target } = live
    e.audio.stop()
    e.visible = false
    for (const f of e.emitters) fire.effects.delete(f)
    if (target) target.body.visible = true
    live = null
    fire.active = false
    key.intensity = low.intensity = 0
    A.kick = A.glare = A.warp = 0
    A.blastPoint = null
    A.scorch.length = 0
    A.timeline.t = 0
    A.timeline.playing = false
    react(null)
    A.sunDirty = true
    A.onBlast?.(null)
  }
  const state = {
    t: 0,
    since: 0,
    origin: null,
    strength: 0,
    arrival(p) {
      return state.since - p.distanceTo(state.origin) / SOUND
    },
    push(p) {
      return state.strength / (1 + 0.014 * p.distanceToSquared(state.origin))
    }
  }
  function react(b) {
    for (const f of A.reactors) f(b)
  }
  function seek(t) {
    const { e, spec, hit } = live
    aim()
    e.visible = true
    live.over = t > e.duration - 0.03
    e.seek(Math.min(t, e.duration - 0.03))
    e.visible = true
    e.updateMatrixWorld(true)
    const c = e.ctx
    A.blastPoint = c.root.localToWorld(at.copy(c.optical)).clone()
    const near = clamp(17 / Math.max(3, cam.position.distanceTo(A.blastPoint)), 0.12, 1.7)
    A.kick = live.over ? 0 : c.shake * near
    A.glare = live.over ? 0 : c.glare * Math.min(1, near)
    A.warp = live.over ? 0 : c.warp * near
    let total = 0,
      base = 1e9
    sum.set(0, 0, 0)
    rgb.set(0, 0, 0)
    e.traverse(o => {
      if (!o.isPointLight || !o.visible || o.intensity <= 0 || live.over) return
      let p = o.parent,
        on = true
      while (p && p !== e) {
        on &&= p.visible
        p = p.parent
      }
      if (!on) return
      o.getWorldPosition(at)
      total += o.intensity
      sum.addScaledVector(at, o.intensity)
      rgb.x += o.color.r * o.intensity
      rgb.y += o.color.g * o.intensity
      rgb.z += o.color.b * o.intensity
      if (at.y < base) {
        base = at.y
        lowest.copy(at)
      }
    })
    const watts = total * A.cfg.fireLight * spec.size * spec.size * (spec.light || 1)
    if (total > 0) {
      sum.multiplyScalar(1 / total)
      rgb.multiplyScalar(1 / total)
      key.position.copy(sum)
      key.position.y = Math.max(1.6 * spec.size, sum.y)
      low.position.copy(lowest)
      low.position.y = Math.max(0.7, lowest.y)
      key.color.setRGB(rgb.x, rgb.y, rgb.z).lerp(warm, 0.75)
      low.color.copy(key.color)
    }
    key.intensity = watts * 0.8
    low.intensity = watts * 0.2
    state.t = t
    state.since = t - hit
    state.origin = live.origin
    state.strength = (spec.strength || 1) * A.cfg.blastSize
    state.type = live.type
    if (spec.scorch) {
      const grow = T.MathUtils.smoothstep(state.since, 0.02, 1.4)
      A.scorch[0] = {
        x: live.origin.x,
        z: live.origin.z,
        r: spec.scorch * A.cfg.blastSize,
        amount: state.since > 0 ? grow : 0
      }
    }
    react(state)
    fire.active = !live.over && e.visible
  }
  A.seekBlast = t => {
    if (!live) return
    A.timeline.t = clamp(t, 0, live.e.duration)
    live.e.audio.stop()
    seek(A.timeline.t)
    A.sunDirty = true
  }
  A.stepBlast = dt => {
    if (!live) return
    const L = A.timeline
    if (L.playing) {
      L.t += dt * L.rate
      if (L.t > live.e.duration + 6) L.playing = false
    }
    seek(L.t)
    if (live.e.hasAudio) live.e.audio.update(cam)
    if (key.intensity > 1 && frame++ % 3 === 0) key.shadow.needsUpdate = true
    if (state.since > -0.1 && state.since < 6 && frame % 4 === 1) A.sunDirty = true
  }
  const lighting = {
    direction: new T.Vector3(),
    sun: new T.Color(),
    sky: new T.Color(),
    ground: new T.Color()
  }
  fire.view = (depth, color) => {
    const m = A.skyMean || [0.1, 0.12, 0.2],
      k = A.cfg.skylight
    lighting.direction.copy(A.sunset.value)
    lighting.direction.y = Math.max(0.24, lighting.direction.y)
    lighting.direction.normalize()
    lighting.sun.setRGB(m[0] * 2.4 * k, m[1] * 1.5 * k, m[2] * 1.1 * k)
    lighting.sky.setRGB(m[0] * 1.5 * k, m[1] * 1.5 * k, m[2] * 1.5 * k)
    lighting.ground.setRGB(m[0] * 0.7 * k, m[1] * 0.55 * k, m[2] * 0.5 * k)
    for (const f of fire.effects) {
      f.stageLighting = lighting
      f.uniforms.steps.value = f.settings.steps
      f.setSceneTextures(depth, color)
    }
  }
  fire.mirror = () => {
    for (const f of fire.effects) {
      f.stageLighting = lighting
      f.setSceneTextures()
      f.uniforms.steps.value = 28
    }
  }
  A.warmBlast = async () => {
    for (const type of Object.keys(types)) get(type)
    const all = [...pool.values()].map(e => [e, e.visible])
    all.forEach(([e]) => (e.visible = true))
    cam.layers.set(FIRE)
    cam.layers.enable(0)
    renderer.setRenderTarget(A.hdr)
    const job = renderer.compileAsync(scene, cam)
    renderer.setRenderTarget(null)
    await job
    cam.layers.set(0)
    all.forEach(([e, v]) => (e.visible = v))
  }
  A.rehearse = async (frame, tell) => {
    for (const type of Object.keys(types)) {
      await tell(types[type].label)
      A.detonate(type, null, { paused: true, sound: false })
      const e = live.e,
        h = live.hit
      for (const t of [0, h * 0.6, h + 0.05, h + 0.45, h + 1.6, h + 3.5]) {
        A.seekBlast(Math.min(t, e.duration - 0.1))
        key.shadow.needsUpdate = true
        frame(0.016)
      }
    }
    A.clearBlast()
  }
}
