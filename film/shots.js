import * as T from 'three'
import { pose, zoom, TIME } from './path.js'

const { smoothstep: ss, lerp, clamp } = T.MathUtils,
  NONE = { at: 0, open: 0 }
export const LAST = { him: 2, who: { x: -10.45, z: -7.05, yaw: 0.42, twist: -1.1, pitch: -0.42 } }
export const cutAt = t => (t >= TIME.last - 1e-6 ? LAST : null)

export function stand(t) {
  const w = LAST.who,
    k = ss(t, TIME.last + 6.2, TIME.last + 9.3)
  w.twist = lerp(-1.12, 1.12, k) + 0.012 * Math.sin(t * 0.9)
  w.pitch = lerp(-0.44, 0.035, ss(t, TIME.last + 5.2, TIME.last + 8.6)) + 0.008 * Math.sin(t * 1.45)
  w.phase = 0
  const on = t - (TIME.last + 10.2)
  return on < 0 ? 0 : on < 0.08 ? 0.6 : on < 0.16 ? 0.05 : 0.5
}

export const held = {}

export function view(t, s = cutAt(t)) {
  const h = held[Math.round(t * 30 - 0.2)]
  if (h) return h
  if (!s) {
    const p = pose(t)
    return { at: p.at, yaw: p.yaw, pitch: p.pitch, roll: p.roll, fov: zoom(t), pull: NONE }
  }
  const u = t - TIME.last,
    up = ss(u, 0.5, 6.6),
    k = ss(u, 5.6, 12.9),
    w = s.who,
    far = lerp(lerp(2.75, 2.45, up), 1.16, k)
  const at = new T.Vector3(w.x - far, lerp(lerp(0.16, 1.2, up), 1.64, k), w.z - 0.1 - 0.35 * (1 - up)),
    d = new T.Vector3(w.x + 0.05, lerp(lerp(0.3, 1.6, up), 1.735, k), w.z - 0.02).sub(at)
  return {
    at,
    yaw: Math.atan2(-d.x, -d.z) + 0.0016 * Math.sin(t * 0.7),
    pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) + 0.0014 * Math.sin(t * 0.9 + 1),
    roll: 0.002 * Math.sin(t * 0.5),
    fov: lerp(33, 31, k),
    pull: { at: 1 / Math.max(0.9, far - 0.12), open: lerp(0.014, 0.01, k) }
  }
}
