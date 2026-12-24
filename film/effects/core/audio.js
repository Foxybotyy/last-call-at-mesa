import { Vector3 } from 'three'
import { seeded } from '../volumes/noise.js'

let shared
const cache = new WeakMap()
const TAU = 2 * Math.PI

export function synthesize(name, duration, hit = 0, rate = 24000) {
  const buf = new Float32Array(Math.ceil(rate * duration)),
    random = seeded(91 + name.charCodeAt(2) * 19)
  const thunder = name === 'Lightning',
    cosmic = name === 'Spectral'
  const steady = /Campfire|Wildfire|Candle|Afterburner|FireTornado/.test(name)
  const launch = /Afterburner/.test(name)
  const start = hit + (thunder ? 0.16 : 0)
  let low = 0,
    mid = 0,
    top = 0,
    wind = 0,
    grain = 0
  for (let i = 0; i < buf.length; i++) {
    const time = i / rate,
      n = random() * 2 - 1,
      t = time - start
    low += 0.014 * (n - low)
    mid += 0.056 * (n - mid)
    top += 0.36 * (n - top)
    wind += 0.00087 * (n - wind)
    const air = low * 1.34 + 0.64 * mid + 0.075 * top
    let sound = 0.046 * air
    if (t < 0 && /Meteor/.test(name)) {
      const lift = Math.exp(5.6 * t)
      sound += lift * (0.57 * air + 0.072 * Math.sin(TAU * (74 * t + 96 * lift)) + 0.052 * top)
    }
    if (t >= 0 && !steady) {
      const a = Math.exp(-t * (thunder ? 0.91 : 1.17))
      const rattle = thunder ? 0.85 + 0.45 * Math.sin(7 * t) + 0.35 * Math.sin(13 * t) : 1
      sound +=
        Math.min(1, t * 290)
        * rattle
        * ((3.28 * low + mid * 0.83) * a
          + 0.72 * top * Math.exp(-13 * t)
          + 0.32 * Math.sin(TAU * (39 * t + 1.6 * (1 - Math.exp(-44 * t)))) * Math.exp(-3.7 * t))
      sound += 0.92 * low * Math.exp(-t * 0.48) * (1 + 0.54 * Math.tanh(48 * wind))
    }
    if (steady || name === 'VehicleExplosion') {
      const e =
        name === 'VehicleExplosion' ? Math.min(1, Math.max(0, t - 0.1)) : launch ? Math.min(1, time * 1.6) : 1
      if (random() < 0.0006) grain = random() * 0.52
      grain *= 0.986
      sound +=
        e
        * ((launch ? 1.32 : 0.67) * air * (0.71 + 0.44 * Math.tanh(49 * wind))
          + (launch ? 0.04 : grain) * (n - top))
      if (launch) sound += 0.041 * e * Math.sin(TAU * (64 * time - 3 * Math.sin(1.7 * time)))
    }
    if (cosmic)
      sound +=
        0.055
        * (Math.sin(time * TAU * 98) + Math.sin(time * TAU * 147.7) + 0.5 * Math.sin(time * TAU * 293.5))
        * (0.78 + 0.21 * Math.sin(5 * time))
    if (name === 'VehicleExplosion' && t > 0.39) {
      const d = t - 0.39
      sound +=
        Math.min(1, d * 540)
        * ((3.87 * low + 1.35 * mid) * Math.exp(-1.68 * d)
          + 0.42 * Math.sin(TAU * (34 * d + 1.62 * (1 - Math.exp(-43 * d)))) * Math.exp(-3.8 * d)
          + 0.52 * top * Math.exp(-7 * d))
    }
    if (name === 'FuelTanker') {
      if (t < 0)
        sound +=
          (0.3 * top + 0.1 * n + 0.05 * Math.sin(TAU * (410 * time + 90 * time * time)))
            * Math.min(1, time * 1.6)
            * (0.35 + 0.65 * Math.exp(2.4 * t))
          + 0.5 * air * Math.min(1, time)
      else {
        sound +=
          Math.min(1, t * 60) * (3.1 * low + 0.9 * mid) * Math.exp(-0.62 * t)
          + 0.46 * Math.sin(TAU * (26 * t + 2.6 * (1 - Math.exp(-21 * t)))) * Math.exp(-1.9 * t)
        if (random() < 0.0007) grain = random() * 0.5
        grain *= 0.984
        sound +=
          Math.min(1, t * 0.9)
          * (1.25 * air * (0.72 + 0.42 * Math.tanh(49 * wind)) + grain * (n - top))
          * Math.exp(-0.12 * Math.max(0, t - 5))
      }
    }
    if (name === 'HighExplosive' && t >= 0) {
      sound +=
        Math.min(1, t * 2400)
        * (1.9 * (n - 0.4 * top) * Math.exp(-46 * t)
          + 1.5 * top * Math.exp(-15 * t)
          + 0.62 * Math.sin(TAU * (31 * t + 2.1 * (1 - Math.exp(-38 * t)))) * Math.exp(-4.6 * t))
      if (random() < 0.0011) grain = random() * 0.5
      grain *= 0.975
      sound +=
        grain * (n - top) * Math.min(1, Math.max(0, t - 0.7) * 1.6) * Math.exp(-0.8 * Math.max(0, t - 1.6))
    }
    if (name === 'Candle') sound *= 0.14
    if (name === 'FireTornado') sound *= 1 + 0.51 * Math.sin(time * 5)
    if (name === 'VolcanicEruption') sound += 0.49 * air
    const echo = i > rate * 0.23 ? buf[i - Math.round(rate * 0.23)] * 0.27 : 0
    buf[i] = Math.tanh(sound * 1.25 + echo) * 0.86 * Math.min(1, time * 28, (duration - time) * 3.1)
  }
  return buf
}

export class SpatialCue {
  constructor(owner) {
    this.owner = owner
    this.point = new Vector3()
    this.volume = 0.62
  }
  connect(camera, context) {
    if (camera) this.camera = camera
    if (!this.ctx) {
      this.ctx = context ?? (shared ??= new AudioContext())
      const p = (this.panner = this.ctx.createPanner())
      p.panningModel = 'HRTF'
      p.distanceModel = 'inverse'
      p.refDistance = 8
      p.maxDistance = 120
      p.rolloffFactor = 0.78
      this.gain = this.ctx.createGain()
      this.gain.gain.value = this.volume
      p.connect(this.gain)
      this.gain.connect(this.ctx.destination)
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
    return this
  }
  update(camera = this.camera) {
    if (!this.panner) return
    if (camera) this.camera = camera
    this.point.copy(this.owner.ctx.impact)
    this.owner.ctx.root.localToWorld(this.point)
    if (camera) camera.worldToLocal(this.point)
    for (const key of ['x', 'y', 'z'])
      this.panner['position' + key.toUpperCase()].setTargetAtTime(
        this.point[key],
        this.ctx.currentTime,
        0.022
      )
    if (this.source) this.source.playbackRate.value = this.owner.current.speed
  }
  start(offset = 0) {
    if (!this.ctx) return
    this.stop()
    this.update()
    const c = this.ctx,
      e = this.owner
    if (!cache.has(c)) cache.set(c, new Map())
    const bank = cache.get(c)
    if (!bank.has(e.preset)) {
      const samples = synthesize(e.preset, e.duration, e.definition.hit || 0)
      const b = c.createBuffer(1, samples.length, 24000)
      b.copyToChannel(samples, 0)
      bank.set(e.preset, b)
    }
    const src = (this.source = c.createBufferSource())
    src.buffer = bank.get(e.preset)
    src.connect(this.panner)
    src.playbackRate.value = e.current.speed
    src.start(0, offset)
  }
  stop() {
    this.source?.stop()
    this.source?.disconnect()
    this.source = null
  }
  dispose() {
    this.stop()
    this.gain?.disconnect()
    this.panner?.disconnect()
  }
}
