import { createRocketEngine } from '../kinds/nozzle.js'
import * as T from 'three'
import { FireEffect, presets as classic, effectDuration } from '../fire.js'
import { seeded } from '../volumes/noise.js'
import { earth } from '../kinds/earth.js'
import { cosmic } from '../kinds/cosmic.js'
import { installGraph, compileGraph, keyValue } from './graph.js'
import { SpatialCue } from './audio.js'

const old = Object.fromEntries(
  Object.entries(classic).map(([name, p]) => [
    name,
    {
      classic: true,
      duration: Number.isFinite(effectDuration(name)) ? effectDuration(name) : 8,
      at: {
        Explosion: 0.545,
        Campfire: 1.31,
        Nuclear: 2.74,
        Candle: 3.16,
        Spectral: 2.64,
        Afterburner: 1.35,
        Wildfire: 1.46
      }[name],
      hit: 0,
      color: p.color,
      build: ctx => {
        const f = ctx.fire({ preset: name })
        if (name === 'Afterburner') {
          f.rotation.z = Math.PI / 2
          ctx.props.add(createRocketEngine())
        }
        return t => f.seek(t)
      }
    }
  ])
)

export const catalog = Object.freeze({ ...earth, ...cosmic, ...old })
export const qualities = { draft: 32, balanced: 64, high: 104, cinematic: 156, auto: 72 }

export const limits = {
  power: [0, 4],
  smoke: [0, 3],
  wind: [-1, 1],
  rain: [0, 1],
  speed: [0, 3],
  sparks: [0, 2],
  turbulence: [0, 2],
  size: [0.15, 3],
  height: [0.2, 3],
  temperature: [0, 1],
  ramp: [0, 1],
  shade: [0, 1],
  shake: [0, 2],
  distortion: [0, 2],
  exposure: [0.18, 3],
  blur: [0, 0.85],
  haze: [0, 3],
  capWidth: [0.6, 1.28],
  stemWidth: [0.55, 1.65],
  lift: [0.6, 1.21],
  flash: [0, 1],
  seed: [0, 65535],
  steps: [12, 160]
}

function validate(key, value) {
  if (Object.hasOwn(limits, key)) {
    if (!Number.isFinite(value)) throw TypeError('Invalid ' + key)
    const n = T.MathUtils.clamp(value, ...limits[key])
    return ['seed', 'steps'].includes(key) ? Math.round(n) : n
  }
  if (['color', 'low', 'high'].includes(key) && typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value))
    return value
  if (
    ['light', 'debris', 'loop', 'condensation', 'shockwave', 'autoExposure'].includes(key)
    && typeof value === 'boolean'
  )
    return value
  throw TypeError('Invalid setting ' + key)
}

export function defaults(name) {
  if (typeof name !== 'string' || !Object.hasOwn(catalog, name)) throw RangeError('Unknown effect ' + name)
  return {
    power: 1,
    smoke: 1,
    wind: 0,
    rain: 0,
    speed: 1,
    sparks: 1,
    turbulence: 1,
    size: 1,
    height: 1,
    temperature: 0.5,
    ramp: 0,
    shade: 0.58,
    shake: name === 'VehicleExplosion' ? 1.18 : 0.76,
    distortion: 0.78,
    exposure: 1,
    blur: 0.13,
    haze: 1,
    capWidth: 1,
    stemWidth: 1,
    lift: 1,
    flash: 1,
    seed: 0,
    steps: name === 'Nuclear' ? 108 : 72,
    color: catalog[name].color,
    low: '#9d2811',
    high: '#fff6d5',
    light: true,
    debris: true,
    loop: false,
    condensation: true,
    shockwave: true,
    autoExposure: true
  }
}

function removeObjects(root) {
  const assets = new Set()
  root.traverse(o => {
    if (o.geometry) assets.add(o.geometry)
    if (o.isLight || o.isInstancedMesh) assets.add(o)
    for (const m of [].concat(o.material || [])) {
      for (const x of Object.values(m)) if (x?.isTexture) assets.add(x)
      for (const u of Object.values(m.uniforms || {})) if (u.value?.isTexture) assets.add(u.value)
      assets.add(m)
    }
  })
  for (const obj of assets) obj.dispose?.()
  root.clear()
  root.removeFromParent()
}

export class Effect extends T.Group {
  constructor(name, options = {}) {
    super()
    this.preset = name
    this.name = 'Cinder / ' + name
    this.settings = defaults(name)
    this.definition = catalog[name]
    this.duration = this.definition.duration
    this.tracks = {}
    this.graph = null
    this.compiled = ''
    this.disposed = false
    this.playing = false
    this.time = 0
    this.quality = 'auto'
    this.audio = new SpatialCue(this)
    this.hasAudio = false
    this._camera = null
    this.configure(options)
    this._build()
    this.seek(0)
  }
  _build() {
    const stage = this.stage
    if (this.ctx) {
      this.unbind()
      this._release()
    }
    const root = new T.Group(),
      debris = new T.Group(),
      props = new T.Group()
    root.add(props, debris)
    this.add(root)
    this.emitters = []
    const fire = options => {
      const f = new FireEffect(options)
      this.emitters.push(f)
      root.add(f)
      return f
    }
    this.ctx = {
      fire,
      root,
      debris,
      props,
      impact: new T.Vector3(),
      optical: new T.Vector3(),
      random: seeded(78117 + this.settings.seed),
      shake: 0,
      warp: 0
    }
    this.tick = this.definition.build(this.ctx)

    for (const f of this.emitters) installGraph(f, this.compiled)
    if (this.lighting) this.setLighting(this.lighting)
    if (stage) this.bind(stage)
  }
  _release() {
    for (const f of this.emitters) f.dispose()
    removeObjects(this.ctx.root)
    this.ctx.dispose?.()
  }
  bind(stage) {
    if (stage === this.stage) return this
    this.unbind()
    this.stage = stage
    for (const f of this.emitters) stage.add(f)
    stage.rigs?.add(this)
    this._camera = stage.camera
    return this
  }
  unbind() {
    if (this.stage) {
      for (const f of this.emitters) this.stage.remove(f)
      this.stage.rigs?.delete(this)
      this.stage = null
      this._camera = null
    }
    return this
  }
  configure(patch = {}) {
    const next = {}
    for (const [key, v] of Object.entries(patch)) next[key] = validate(key, v)
    const rebuild = next.seed !== undefined && next.seed !== this.settings.seed
    Object.assign(this.settings, next)
    if (this.ctx) {
      if (rebuild && !this.definition.classic) this._build()
      this._sample(this.time)
    }
    return this
  }
  setGraph(graph) {
    const src = graph === null ? '' : compileGraph(graph)
    this.graph = structuredClone(graph)
    if (src !== this.compiled) for (const f of this.emitters) installGraph(f, src)
    this.compiled = src
    return this
  }
  keyframe(key, time, value, ease = 'smooth') {
    if (
      !Number.isFinite(time)
      || time < 0
      || time > this.duration
      || !['smooth', 'linear', 'hold'].includes(ease)
    )
      throw RangeError('Invalid key time or interpolation')
    if (
      !Object.hasOwn(this.settings, key)
      || ['seed', 'loop', 'steps'].includes(key)
      || typeof this.settings[key] === 'boolean'
    )
      throw Error('Choose an animatable channel.')
    const frame = { time, value: validate(key, value), ease }
    const track = (this.tracks[key] ??= [])
    const i = track.findIndex(f => Math.abs(f.time - time) < 0.0001)
    if (i >= 0) track.splice(i, 1)
    track.push(frame)
    track.sort((a, b) => a.time - b.time)
    return this
  }
  _sample(t) {
    const c = this.ctx,
      s = { ...this.settings }
    for (const [key, frames] of Object.entries(this.tracks)) s[key] = keyValue(frames, t, s[key])
    s.wet = s.rain * (1 - Math.exp(-1.47 * t))
    this.current = s
    c.root.scale.set(s.size, s.size * s.height, s.size)
    c.debris.visible = s.debris
    c.shake = c.warp = 0
    for (let i = 0; i < this.emitters.length; i++) {
      const f = this.emitters[i]
      if (f._before) {
        const saved = f._before
        f.settings.steps = saved.steps
        f.particles.geometry.instanceCount = saved.count
        for (const [k, v] of Object.entries(saved.values)) f.uniforms[k].value = v
        f.uniforms.tint.value.copy(saved.color)
        f.light.intensity = saved.intensity
        f.light.visible = saved.lit
        f.light.color.copy(saved.lightColor)
        f.particles.visible = saved.particles
      }
      if (this.preset === 'Nuclear')
        f.configure({
          flash: s.flash,
          capWidth: s.capWidth,
          stemWidth: s.stemWidth,
          lift: s.lift,
          condensation: s.condensation,
          shockwave: s.shockwave
        })
      if (this.preset === 'Explosion') f.settings.shockwave = s.shockwave
    }
    this.tick(t, s)
    const cfg = this.definition
    const custom = s.color !== cfg.color
    const wet = /Campfire|Wildfire|Candle|FireTornado|VehicleExplosion|FuelTanker/.test(this.preset)
      ? 1 - T.MathUtils.smoothstep(s.wet, 0.12, 0.9)
      : 1
    for (let i = 0; i < this.emitters.length; i++) {
      const f = this.emitters[i],
        u = f.uniforms
      const saved = (f._before ??= { values: {}, color: new T.Color(), lightColor: new T.Color() })
      saved.count = f.particles.geometry.instanceCount
      saved.steps = f.settings.steps
      saved.color.copy(u.tint.value)
      saved.lightColor.copy(f.light.color)
      saved.intensity = f.light.intensity
      saved.lit = f.light.visible
      saved.particles = f.particles.visible
      for (const k of ['power', 'rough', 'wind', 'smoke', 'seed', 'haze', 'steps'])
        saved.values[k] = u[k].value
      if (custom) {
        u.tint.value.set(s.color)
        f.light.color.copy(u.tint.value)
      }
      u.power.value *= s.power * wet
      u.rough.value *= s.turbulence
      u.wind.value += s.wind
      u.smoke.value *= s.smoke * (0.24 + 0.76 * wet)
      u.haze.value *= s.haze
      u.seed.value += s.seed
      u.steps.value = f.settings.steps = Math.max(12, Math.round(s.steps))
      f.particles.geometry.instanceCount = Math.min(768, Math.round(saved.count * s.sparks * wet))
      f.particles.visible = saved.particles && f.particles.geometry.instanceCount > 0
      f.light.intensity *= s.power * wet
      f.light.visible = s.light && saved.lit
      u.cxLow.value.set(s.low)
      u.cxMid.value.set(s.color)
      u.cxHigh.value.set(s.high)
      u.cxRamp.value = s.ramp
      u.cxTemperature.value = (s.temperature - 0.5) * 2
      u.cxShade.value = s.shade
      if (u.selfShadow) u.selfShadow.value = s.shade / 0.58
    }
    if (!s.debris) c.debris.visible = false
    if (cfg.classic && !s.debris) this.emitters[0].particles.visible = false
    const at = t - (cfg.hit ?? 0)
    if (!c.shake && !cfg.classic && at >= 0) c.shake = 0.5 * Math.exp(-3.4 * at)
    const kick = (start, decay) => (at < start ? 0 : Math.exp(-(at - start) * decay))
    c.optical.copy(c.impact)
    c.glare = 0
    if (this.preset === 'VehicleExplosion') {
      c.shake = 1.55 * kick(0, 5.3) + 2.02 * kick(0.39, 4.35) + 0.34 * kick(0.57, 2.75)
      c.glare = 0.86 * kick(0, 18) + 1.05 * kick(0.39, 13)
      c.optical.set(at < 0.39 ? 1.08 : -0.62, 0.84, 0)
    } else if (['MeteorImpact', 'Explosion', 'Nuclear'].includes(this.preset)) {
      const big = this.preset === 'Nuclear',
        meteor = this.preset === 'MeteorImpact'
      c.shake = (meteor ? 2.23 : 1.51) * kick(0, 4.1) + kick(big ? 0.64 : 0.17, 3.7) * (big ? 1.31 : 0.52)
      c.glare = (big ? s.flash * 0.64 : 1.07) * kick(0, big ? 7.1 : 13.5)
      c.warp += 0.62 * kick(0.04, 5)
      c.optical.y = big ? 1.42 : 0.56
    } else if (this.preset === 'FuelTanker') {
      c.shake += 2.1 * kick(0, 2.9) + 0.5 * kick(0.25, 1.1)
      c.glare = 1.05 * kick(0, 8.5)
      c.warp += 0.4 * kick(0.05, 4)
      c.optical.set(-0.7, 1.6, 0)
    } else if (this.preset === 'HighExplosive') {
      c.shake = 3.1 * kick(0, 6.4) + 0.35 * kick(0.06, 2.2)
      c.glare = 1.9 * kick(0, 25)
      c.optical.y = 0.5
    } else if (this.preset === 'VolcanicEruption') {
      c.shake += 0.89 * kick(0, 3.8) + 0.14 * kick(0.39, 0.49)
      c.glare = 0.27 * kick(0, 7)
    }
    c.glare *= s.flash * s.power
    return this
  }
  seek(t) {
    if (!Number.isFinite(t)) throw TypeError('Expected finite time.')
    this.time = T.MathUtils.clamp(t, 0, this.duration)
    this.visible = this.time < this.duration
    this._sample(this.time)
    if (this.playing && this.hasAudio && this.visible) this.audio.start(this.time)
    if (!this.visible) this.pause()
    return this
  }
  _cue() {
    this.dispatchEvent({ type: 'impact', point: this.ctx.root.localToWorld(this.ctx.impact.clone()) })
  }
  play() {
    this.playing = true
    this.seek(0)
    if (!this.definition.hit) this._cue()
    return this
  }
  resume() {
    if (this.time >= this.duration) return this.play()
    this.visible = true
    this.playing = true
    if (this.hasAudio) this.audio.start(this.time)
    return this
  }
  pause() {
    this.playing = false
    this.audio.stop()
    return this
  }
  stop() {
    this.pause()
    this.visible = false
    return this
  }
  update(dt, camera = this._camera) {
    if (!Number.isFinite(dt) || dt < 0) throw RangeError('Expected elapsed seconds.')
    if (this.playing) {
      let t = this.time + dt * this.current.speed
      const hit = this.definition.hit || 0
      const crossed = this.time < hit && t >= hit
      const wrap = t >= this.duration
      if (wrap) {
        if (!this.settings.loop) {
          this.seek(this.duration)
          if (crossed) this._cue()
          return this
        }
        t %= this.duration
        if (this.hasAudio) this.audio.start(t)
      }
      this.time = t
      this._sample(t)
      if (crossed || (wrap && t >= hit)) this._cue()
    }
    if (this.hasAudio) this.audio.update(camera || undefined)
    return this
  }
  setLighting(lighting = null) {
    this.lighting = lighting
    for (const f of this.emitters) if (f.lit) f.setLighting(lighting)
    return this
  }
  setQuality(label) {
    if (!Object.hasOwn(qualities, label)) throw Error('Unknown quality ' + label)
    this.quality = label
    return this.configure({ steps: qualities[label] })
  }
  enableDebris(value = true) {
    return this.configure({ debris: value })
  }
  enableSound(value = true, camera = this._camera, context) {
    if (value) {
      this.audio.connect(camera, context)
      if (this.playing) this.audio.start(this.time)
    } else this.audio.stop()
    this.hasAudio = value
    return this
  }
  exportPreset() {
    return structuredClone({
      version: 1,
      preset: this.preset,
      quality: this.quality,
      settings: this.settings,
      tracks: this.tracks,
      graph: this.graph
    })
  }
  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.stop()
    this.audio.dispose()
    this.unbind()
    this._release()
    this.removeFromParent()
    this.dispatchEvent({ type: 'dispose' })
  }
}

export function create(name, settings) {
  return new Effect(name, settings)
}

export function restore(data) {
  if (!data || typeof data.preset !== 'string' || !Object.hasOwn(catalog, data.preset))
    throw Error('Unknown effect file.')
  let patch = data.settings
  if (!patch && classic[data.preset]) {
    const f = new FireEffect(data)
    const original = classic[data.preset],
      v = f.settings
    patch = {
      power: v.power,
      seed: v.seed,
      color: v.color,
      steps: v.steps,
      light: v.light,
      loop: v.loop,
      haze: v.haze,
      size: v.width / original.width,
      height: v.height / original.height / (v.width / original.width),
      wind: v.wind - original.wind,
      smoke: v.smoke / (original.smoke || 1),
      sparks: v.sparks / (original.sparks || 1),
      turbulence: v.turbulence / (original.turbulence || 1),
      speed: v.speed,
      shockwave: v.shockwave
    }
    for (const k of ['capWidth', 'stemWidth', 'condensation', 'lift', 'flash'])
      if (v[k] != null) patch[k] = v[k]
    f.dispose()
  }
  const e = create(data.preset, patch)
  try {
    if (data.graph) e.setGraph(data.graph)
    if (data.quality && Object.hasOwn(qualities, data.quality)) e.quality = data.quality
    for (const [key, list] of Object.entries(data.tracks ?? {})) {
      if (!Array.isArray(list) || list.length > 1000) throw Error('Invalid animation.')
      for (const row of list) e.keyframe(key, row.time, row.value, row.ease)
    }
    return e.seek(0)
  } catch (err) {
    e.dispose()
    throw err
  }
}

export const Cinder = { create, restore, catalog, qualities }
