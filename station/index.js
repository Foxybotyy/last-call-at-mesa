import { motes } from '../engine/motes.js'
import * as T from 'three'
import { dress, startBakes } from '../engine/surfaces.js'
import { std } from '../engine/model.js'
import { finishes } from './finishes.js'
import { ground } from './ground.js'
import { canopy } from './canopy.js'
import { pump } from './pumps.js'
import { shop } from './shop.js'
import { props, roadside, yardLight } from './props.js'
import { pickup } from './pickup.js'
import { tanker } from './tanker.js'
import { life } from './life.js'
import { desert } from './desert.js'
import { print, centred } from './print.js'

const PI = Math.PI

export const places = [
  ['Arriving at dusk', -1.5, 1.05, 14.5, -5.6, 2.75, 0, 58],
  ['At the pump', -10.1, 1.5, 4.9, -8.4, 1.15, 2.2, 48],
  ['Under the canopy', -13.6, 1.62, 6.3, 2, 1.7, -5, 56],
  ['The dials', -8.55, 1.52, 3.75, -8.55, 1.4, 2.3, 42],
  ['Inside the shop', -4.35, 1.75, -11.9, 1.5, 1.2, -15.6, 62],
  ['The pickup', 3.7, 1.55, -2.9, 6.8, 0.85, -7.5, 46],
  ['The tanker', 17.6, 1.6, 7.0, 11.6, 1.5, 1.7, 56],
  ['Shop window', 3.4, 1.6, -5.6, 0.2, 1.7, -14, 58],
  ['Roof and lights', -12.6, 1.4, 3.6, -4, 5.2, -1.5, 60],
  ['Across the highway', -20, 1.55, 41, 2, 4.2, 0, 34],
  ['Drone', 27, 17, 31, 0, 1, -3, 44]
]

export function station(A) {
  const { renderer, scene } = A
  A.tubes = []
  const tex = ground(A),
    fault = { map: tex.map.texture, metres: 6, layer: 5 }
  A.mat = finishes(renderer, A.small, fault)
  A.mat.concrete = dress(std(0xffffff, 1), tex.concrete, {
    grit: 0.8,
    crack: { ...fault, wide: 0.8, deep: 0.014 }
  })
  startBakes(renderer)
  A.pumpSign = ['REGULAR', 'PREMIUM'].map((t, i) =>
    print(
      1024,
      196,
      (c, w, h) => {
        const g = c.createLinearGradient(0, 0, w, 0)
        for (const [a, b] of [
          [0, '#d9c8a0'],
          [0.25, '#fff3d6'],
          [0.5, '#e8d8b2'],
          [0.75, '#fff3d6'],
          [1, '#d9c8a0']
        ])
          g.addColorStop(a, b)
        c.fillStyle = g
        c.fillRect(0, 0, w, h)
        c.fillStyle = i ? '#1f5f5a' : '#a02a18'
        c.fillRect(0, h - 34, w, 34)
        c.fillRect(0, 0, w, 12)
        centred(c, 'Mesa', 210, h * 0.45, 'italic bold 124px Georgia', i ? '#1f5f5a' : '#a02a18')
        centred(c, t, 660, h * 0.46, 'bold 96px Arial', '#2a2722', '10px')
      },
      { lit: 1, seed: 20 + i, age: 0.5 }
    )
  )
  A.mat.signRed = std(0x7a2417, 0.42)
  A.mat.signLit = std(0xa8301c, 0.42, 0, { emissive: 0xff3016 })
  canopy(A)
  for (const [i, [x, z, red]] of [
    [-8.55, 2.3, 1],
    [-5.45, 2.3, 0],
    [-8.55, -2.3, 1],
    [-5.45, -2.3, 0]
  ].entries())
    pump(A, 'Pump ' + (i + 1), x, z, {
      red,
      grade: red ? 'REGULAR' : 'PREMIUM',
      octane: red ? '89' : '94',
      side: x < -7 ? -1 : 1,
      seed: i + 1
    })
  A.indoors = p => p.x > -8.4 && p.x < 6 && p.z > -18.1 && p.z < -11.1 && p.y < 3.3
  A.ticks = []
  shop(A)
  props(A)
  life(A)
  motes(A)
  pickup(A, 'Pickup', 6.9, -7.4, -PI / 2 + 0.05, { body: 0x36757a, band: 0xe4dfd0, seed: 3 })
  pickup(A, 'Pickup 2', -17.2, -10.6, 0.42, { body: 0x8a4a26, seed: 8 })
  tanker(A, 'Fuel tanker', 11.6, 2.2, 0.42)
  yardLight(A)
  roadside(A)
  desert(A)
  A.settings.push([
    'Station lights',
    ['canopyLight', 'Canopy tubes', 0, 3, 0.02, 1],
    ['shopLightLevel', 'Shop', 0, 3, 0.02, 1],
    ['signLight', 'Signs', 0, 3, 0.02, 1],
    ['yardLight', 'Yard light', 0, 3, 0.02, 1],
    ['flicker', 'Failing tube', 0, 1, 0.02, 0.7]
  ])
  const colour = new T.Color(),
    COOL = new T.Color(0.8, 1, 0.94),
    at = new T.Vector3(),
    glowPool = [],
    airs = [
      { at: new T.Vector3(), size: new T.Vector3(9.5, 2.7, 7), color: new T.Color(0.8, 1, 0.94), power: 0 },
      { at: new T.Vector3(), size: new T.Vector3(3.4, 3.4, 3.4), color: new T.Color(1, 0.62, 0.27), power: 0 }
    ]
  const gain = {}
  A.lamps = c => {
    A.glows.length = 0
    let n = 0
    const glow = (p, color, power, size) => {
      if (power > 0.001) {
        const g = (glowPool[n] ??= { at: new T.Vector3(), color: new T.Color() })
        n++
        g.at.copy(p)
        g.color.copy(color)
        g.power = power
        g.size = size
        A.glows.push(g)
      }
    }
    const t = A.time,
      f =
        Math.sin(t * 1.7) + Math.sin(t * 0.61 + 2) > 1.25
          ? Math.sin(t * 71) * Math.sin(t * 37) > 0.05
            ? 1
            : 0.12
          : 1
    A.canopyTubes.level[7] = 1 - c.flicker * (1 - f)
    A.mat.signLit.emissiveIntensity = 0.42 * c.signLight
    for (const f of A.ticks) f(t)
    for (const L of A.tubes) {
      const k = L === A.canopyTubes ? c.canopyLight : c.shopLightLevel
      L.level.forEach((v, i) => {
        for (const j of [0, 1])
          L.mesh.setColorAt(i * 2 + j, colour.copy(COOL).multiplyScalar(0.035 + L.power * k * v))
      })
      L.mesh.instanceColor.needsUpdate = true
    }
    for (let j = 0; j < 3; j++)
      glow(
        at.set(0, 4.62, (j - 1) * 3.55).applyMatrix4(A.canopyTubes.group.matrixWorld),
        COOL,
        0.42 * c.canopyLight,
        0.5
      )
    A.yardBulb.color.setRGB(1, 0.62, 0.27).multiplyScalar(22 * c.yardLight)
    A.mat.lampInner.emissiveIntensity = 1.1 * c.yardLight
    const yard = A.props.get('Yard light')
    if (yard.visible)
      glow(
        at.set(1.42, 6.24, 0).applyMatrix4(yard.body.matrixWorld),
        colour.setRGB(1, 0.78, 0.5),
        0.5 * c.yardLight,
        0.6
      )
    A.shopLamps?.(c, glow, at, COOL)
    A.airs = airs
    airs[0].at.set(0, 2.5, 0).applyMatrix4(A.canopyTubes.group.matrixWorld)
    airs[0].power = 0.0032 * c.canopyLight * (A.props.get('Canopy').visible ? 1 : 0)
    airs[1].at.set(1.42, 3.3, 0).applyMatrix4(yard.body.matrixWorld)
    airs[1].power = 0.0085 * c.yardLight * (yard.visible ? 1 : 0)
    A.signFace.color.setScalar(1.15 * c.signLight)
    A.priceFace.color.setScalar(1.05 * c.signLight)
    for (const m of A.pumpSign) m.color.setScalar(1.25 * c.signLight)
    const sign = A.props.get('Roadside sign')
    if (sign.visible)
      glow(
        at.set(0, 6.4, 0).applyMatrix4(sign.matrixWorld),
        colour.setRGB(1, 0.86, 0.62),
        0.35 * c.signLight,
        1.2
      )
    const on = n => (A.props.get(n).visible ? 1 : 0)
    Object.assign(gain, {
      sky: c.skylight,
      canopy: c.canopyLight * on('Canopy'),
      shop: c.shopLightLevel * on('Shop'),
      yard: c.yardLight * on('Yard light'),
      signs: c.signLight
    })
    A.stepField(gain, 8)
    const m = A.skyMean,
      b = A.field.sky0
    A.mixField(gain, b ? m.map((v, i) => v / b[i]) : undefined)
  }
}
