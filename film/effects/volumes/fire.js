import * as T from 'three'
import { takeNoise, dropNoise, takeCells, dropCells } from './noise.js'
import { vertexShader, fragmentShader } from './volume.js'
import { embers, pressure, shockwave, groundShadow } from './particles.js'
import { LightVolume, lightUniforms, readLights } from './lightVolume.js'

export { readLights }
export { vertexShader, fragmentShader }

export const presets = Object.freeze({
  Campfire: {
    width: 1.72,
    height: 1.96,
    wind: 0.11,
    turbulence: 1.04,
    speed: 1,
    smoke: 0.35,
    sparks: 164,
    color: '#ff5b09'
  },
  Explosion: {
    width: 4.55,
    height: 3.03,
    wind: 0.12,
    turbulence: 1,
    speed: 1,
    smoke: 1,
    sparks: 370,
    color: '#ff5606'
  },
  Candle: {
    width: 0.5,
    height: 0.88,
    wind: 0,
    turbulence: 0.17,
    speed: 0.74,
    smoke: 0,
    sparks: 0,
    color: '#ff982e'
  },
  Afterburner: {
    width: 1.11,
    height: 4.05,
    wind: 0,
    turbulence: 0.94,
    speed: 1.31,
    smoke: 0.08,
    sparks: 0,
    color: '#175aff'
  },
  Spectral: {
    width: 1.69,
    height: 2.2,
    wind: -0.08,
    turbulence: 1.35,
    speed: 0.72,
    smoke: 0.23,
    sparks: 146,
    color: '#02e9be'
  },
  Wildfire: {
    width: 5.45,
    height: 1.94,
    wind: 0.47,
    turbulence: 1.16,
    speed: 1.14,
    smoke: 1.3,
    sparks: 420,
    color: '#ff5909'
  },
  Nuclear: {
    width: 7.25,
    height: 5.23,
    wind: 0.113,
    turbulence: 1,
    speed: 1,
    smoke: 1,
    sparks: 0,
    color: '#ff670f',
    capWidth: 1,
    stemWidth: 1,
    lift: 1,
    flash: 1,
    condensation: true
  }
})

for (const config of Object.values(presets)) Object.freeze(config)
export const burstDuration = 7
export const blastStyles = Object.freeze(['fuel', 'impact', 'charge', 'tank'])
export const nuclearDuration = 10
export function effectDuration(preset) {
  return preset === 'Explosion' ? burstDuration : preset === 'Nuclear' ? nuclearDuration : Infinity
}

const limits = {
  width: [0.001, 1e4],
  height: [0.001, 1e4],
  wind: [-1, 1],
  turbulence: [0, 2],
  speed: [0, 10],
  smoke: [0, 4],
  power: [0, 10],
  sparks: [0, 768],
  steps: [12, 160],
  seed: [0, 65535],
  life: [1, 60],
  dust: [0, 2],
  haze: [0, 3],
  capWidth: [0.6, 1.28],
  stemWidth: [0.55, 1.65],
  lift: [0.6, 1.21],
  flash: [0, 1]
}

const flashColor = new T.Color(1, 0.84, 0.57)
const flags = ['light', 'loop', 'shockwave', 'condensation', 'shadow']

function settings(input) {
  const clean = {}
  for (const key of Object.keys(limits)) {
    const val = input[key]
    if (val === undefined) continue
    if (!Number.isFinite(val)) throw new TypeError('Invalid Cinder parameter ' + key)
    const x = T.MathUtils.clamp(val, ...limits[key])
    clean[key] = ['steps', 'sparks', 'seed'].includes(key) ? Math.round(x) : x
  }
  if (input.color !== undefined) {
    if (typeof input.color !== 'string' || !/^#[\da-f]{6}$/i.test(input.color))
      throw new TypeError('Expected a #rrggbb flame color')
    clean.color = input.color
  }
  for (const key of flags)
    if (input[key] !== undefined) {
      if (typeof input[key] !== 'boolean') throw new TypeError('Expected a boolean for ' + key)
      clean[key] = input[key]
    }
  return clean
}

export class FireEffect extends T.Group {
  constructor({ preset = 'Campfire', style = 'fuel', ...options } = {}) {
    super()
    if (typeof preset !== 'string' || !Object.hasOwn(presets, preset))
      throw new RangeError('Unknown Cinder preset ' + preset)
    if (!blastStyles.includes(style)) throw new RangeError('Unknown blast style ' + style)
    this.preset = preset
    this.style = style
    this.duration =
      preset === 'Explosion' ? (settings(options).life ?? burstDuration) : effectDuration(preset)
    const nuclear = preset === 'Nuclear'
    this.name = 'Cinder / ' + preset
    this.time = 0
    this.disposed = false
    this.settings = {
      ...presets[preset],
      power: 1,
      steps: nuclear ? 108 : 72,
      light: true,
      loop: false,
      seed: 0,
      haze: 1,
      shockwave: true,
      shadow: true,
      ...settings(options)
    }
    const mode = Object.keys(presets).indexOf(preset)
    const u = (this.uniforms = {
      flow: { value: takeNoise() },
      cells: { value: Number.isFinite(this.duration) ? takeCells() : null },
      tint: { value: new T.Color() },
      viewport: { value: new T.Vector2() },
      cloud: { value: new T.Vector4() },
      cloudShape: { value: new T.Vector4() },
      halfBox: {
        value: nuclear
          ? new T.Vector3(2.1, 0.94, 1.75)
          : preset === 'Explosion'
            ? new T.Vector3(1.95, 1.12, 1.72)
            : new T.Vector3(1.65, 0.9, 1.28)
      },
      useDepth: { value: false },
      useColor: { value: false },
      sceneDepth: { value: null },
      sceneColor: { value: null },
      directDisplay: { value: false },
      zNear: { value: 0.01 },
      zFar: { value: 100 }
    })
    for (const key of ['t', 'power', 'rough', 'wind', 'smoke', 'steps', 'seed', 'haze']) u[key] = { value: 0 }
    this.lit = Number.isFinite(this.duration)
    if (this.lit)
      Object.assign(u, lightUniforms(), {
        life: { value: burstDuration },
        dustAmount: { value: 1 },
        heading: { value: new T.Vector2() },
        waveGain: { value: style === 'charge' ? 2.6 : style === 'impact' ? 1.7 : 1 },
        shade: { value: 1 }
      })
    const shader = new T.ShaderMaterial({
      name: 'Cinder ' + preset,
      defines: { MODE: mode, STYLE: blastStyles.indexOf(style) },
      uniforms: u,
      vertexShader,
      fragmentShader,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false
    })
    const half = u.halfBox.value
    this.volume = new T.Mesh(
      new T.BoxGeometry(2 * half.x, 2 * half.y, 2 * half.z).translate(0, half.y, 0),
      shader
    )
    this.volume.name = 'Cinder / volume'
    this.particles = embers(u, mode)
    this.light = new T.PointLight()
    this.add(this.volume, this.particles, this.light)
    if (Number.isFinite(this.duration)) {
      this.ring = pressure(u, mode)
      this.wave = shockwave(u, mode)
      this.shadow = groundShadow(u, half)
      this.add(this.ring, this.wave, this.shadow)
      this.lightVolume = new LightVolume(u, shader, half)
      this.lighting = null
    }
    const eye = new T.Vector3(),
      viewport = new T.Vector4()
    this.volume.onBeforeRender = (renderer, scene, camera) => {
      const material = this.volume.material
      this.volume.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld))
      const inside = Math.abs(eye.x) < half.x && Math.abs(eye.z) < half.z && eye.y >= 0 && eye.y < 2 * half.y
      material.side = u.useDepth.value || inside ? T.BackSide : T.FrontSide
      u.directDisplay.value = renderer.getRenderTarget() === null
      u.zNear.value = camera.near
      u.zFar.value = camera.far
      if (this.lit) this.illuminate(renderer, scene)
    }
    this.particles.onBeforeRender = (renderer, scene, camera) => {
      renderer.getCurrentViewport(viewport)
      u.viewport.value.set(viewport.z, viewport.w)
      u.zNear.value = camera.near
      u.zFar.value = camera.far
    }
    for (const o of [this.ring, this.wave, this.shadow])
      if (o)
        o.onBeforeRender = (renderer, scene, camera) => {
          u.zNear.value = camera.near
          u.zFar.value = camera.far
          if (o === this.shadow) this.illuminate(renderer, scene)
        }
    this.configure()
  }
  illuminate(renderer, scene) {
    this.lightVolume.aim(this.lighting || this.stageLighting || readLights(scene), this.volume.matrixWorld)
    this.lightVolume.update(renderer)
  }
  setLighting(lighting = null) {
    this.lighting = lighting
    return this
  }
  setSceneTextures(depth = null, color = null) {
    const u = this.uniforms
    u.useDepth.value = !!depth
    u.useColor.value = !!color
    u.sceneDepth.value = depth
    u.sceneColor.value = color
    this.volume.material.depthTest = !depth
    this.particles.material.depthTest = !depth
    for (const o of [this.ring, this.wave, this.shadow]) if (o) o.material.depthTest = !depth
    return this
  }
  configure(patch = {}) {
    const s = Object.assign(this.settings, settings(patch)),
      u = this.uniforms
    u.tint.value.set(s.color)
    this.light.color.copy(u.tint.value)
    u.rough.value = s.turbulence
    for (const key of ['wind', 'power', 'smoke', 'steps', 'haze', 'seed']) u[key].value = s[key]
    this.volume.scale.set(
      s.width * 0.5,
      s.height,
      this.preset === 'Wildfire' ? s.width * 0.386 : s.width * 0.5
    )
    this.particles.scale.copy(this.volume.scale)
    this.particles.geometry.instanceCount = s.sparks
    this.particles.visible = s.sparks > 0
    this.light.visible = s.light
    if (this.lit) {
      if (this.preset === 'Explosion') this.duration = u.life.value = s.life ?? burstDuration
      u.dustAmount.value = s.dust ?? 1
      const base = u.halfBox.value
      this.shadow.scale.set(this.volume.scale.x * base.x * 2.4, 1, this.volume.scale.z * base.z * 2.4)
    }
    return this.seek(this.time)
  }
  seek(seconds) {
    if (!Number.isFinite(seconds)) throw new TypeError('Expected a finite time')
    const s = this.settings,
      blast = Number.isFinite(this.duration)
    const age = Math.max(0, seconds)
    const t = (this.time = this.uniforms.t.value = blast && s.loop ? age % this.duration : age)
    if (blast) this.visible = t < this.duration
    const a = t + s.seed
    const flutter = 0.97 + 0.072 * Math.sin(17 * a) + 0.073 * Math.sin(8.43 * a) + 0.06 * Math.cos(23.36 * a)
    this.light.position.set(
      s.wind * s.width * 0.09,
      s.height * (blast ? 0.16 + 0.34 * (1 - Math.exp(-1.6 * t)) : 0.245),
      0
    )
    let scale = flutter
    if (this.preset === 'Nuclear') {
      const k = Math.min(t, this.duration)
      const rise = (0.32 * (1 - Math.exp(-1.55 * k)) + 0.63 * (1 - Math.exp(-0.584 * k))) * s.lift
      const y = 0.028 + rise
      const radius = 0.046 + 0.434 * (1 - Math.exp(-2.7 * k)) + 0.504 * (1 - Math.exp(-0.49 * k))
      const roll = T.MathUtils.smoothstep(k, 0.29, 2.78)
      const fade = 1 - T.MathUtils.smoothstep(k, 7.18, this.duration)
      const u = this.uniforms
      u.cloud.value.set(y, radius, roll, fade)
      u.cloudShape.value.set(s.capWidth, s.stemWidth, s.condensation ? 1 : 0, s.flash)
      this.light.position.set(s.wind * s.width * 0.3 * y, s.height * y * 0.86, 0)
      const flare = Math.exp(-6.7 * k)
      const entry = s.flash + (1 - s.flash) * T.MathUtils.smoothstep(k, 0, 0.81)
      this.light.color.copy(u.tint.value).lerp(flashColor, 0.86 * flare * s.flash)
      scale =
        fade
        * entry
        * (s.flash * (28 * flare + 8.7 * Math.exp(-1.57 * k))
          + 3.3 * Math.exp(-0.24 * k) * (1 - T.MathUtils.smoothstep(k, 3.41, 6.9)))
      this.ring.visible = s.shockwave && k < 3.3
      this.ring.scale.setScalar(s.width * (0.013 + 1.85 * (1 - Math.exp(-0.82 * k))))
      this.wave.visible = s.shockwave && k < 2.6
      this.wave.scale.setScalar(s.width * (0.02 + 2.3 * (1 - Math.exp(-0.74 * k))))
      this.shadow.visible = s.shadow
      u.shade.value = T.MathUtils.smoothstep(k, 1.2, 4.2)
    } else if (blast) {
      scale = (6.2 * Math.exp(-1.45 * t) + 15 * Math.exp(-22 * t)) * (1 - T.MathUtils.smoothstep(t, 1.1, 2.9))
      this.ring.visible = s.shockwave && t < 0.94
      this.ring.scale.setScalar(s.width * (0.01 + 1.61 * (1 - Math.exp(-3.62 * t))))
      const detonation = this.style === 'charge'
      this.wave.visible = s.shockwave && t < (detonation ? 0.36 : 0.62)
      this.wave.scale.setScalar(s.width * (detonation ? 0.05 + 7.4 * t : 0.03 + 3.9 * t))
      if (detonation) scale = 52 * Math.exp(-27 * t) + 5 * Math.exp(-8.5 * t)
      if (this.style === 'tank')
        scale =
          (6.4 * Math.exp(-0.52 * t) + 9 * Math.exp(-12 * t)) * (1 - T.MathUtils.smoothstep(t, 3.1, 5.6))
      this.shadow.visible = s.shadow
      this.uniforms.shade.value = T.MathUtils.smoothstep(t, 0.35, 1.5)
    } else if (this.preset === 'Candle') {
      scale = 0.38 + 0.03 * (flutter - 1)
    } else if (this.preset === 'Afterburner') {
      scale = 0.64 + 0.28 * (flutter - 1)
    }
    this.light.intensity = scale * s.power * s.width * s.height
    return this
  }
  update(dt) {
    return this.seek(this.time + dt * this.settings.speed)
  }
  trigger() {
    return this.seek(0)
  }
  exportPreset() {
    return { preset: this.preset, ...(this.style === 'fuel' ? {} : { style: this.style }), ...this.settings }
  }
  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.dispatchEvent({ type: 'dispose' })
    this.removeFromParent()
    this.lightVolume?.dispose()
    for (const o of [this.volume, this.particles, this.ring, this.wave, this.shadow]) {
      if (o) {
        o.geometry.dispose()
        o.material.dispose()
      }
    }
    this.light.dispose()
    this.setSceneTextures()
    if (Number.isFinite(this.duration)) dropCells()
    dropNoise()
  }
}
