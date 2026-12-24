import * as T from 'three'
import { B, HIP, ANKLE, UARM, FARM } from './pose.js'

const V = (...a) => new T.Vector3(...a),
  ankleY = ANKLE

export function bodySolids(bind, bindInv) {
  const solids = [],
    cone = (bone, a, b, ra, rb = ra, tag = '') => {
      solids.push({
        bone: B[bone],
        a: V(...a).applyMatrix4(bindInv[B[bone]]),
        b: V(...b).applyMatrix4(bindInv[B[bone]]),
        ra,
        rb,
        tag
      })
    }
  cone('pelvis', [-0.062, 0.965, 0.008], [0.062, 0.965, 0.008], 0.114)
  cone('pelvis', [-0.045, 1.045, -0.008], [0.045, 1.045, -0.008], 0.116)
  for (const e of [-1, 1]) {
    const s = e < 0 ? 'L' : 'R',
      x = e * HIP[0]
    cone('pelvis', [e * 0.066, 0.925, 0.05], [e * 0.07, 0.885, 0.052], 0.092)
    cone('thigh' + s, [x, 0.905, 0], [x, 0.51, 0], 0.084, 0.056, s)
    cone('thigh' + s, [x + e * 0.006, 0.8, -0.014], [x, 0.6, -0.014], 0.078, 0.06, s)
    cone('shin' + s, [x, 0.495, -0.004], [x, 0.12, 0.004], 0.055, 0.041, s)
    cone('shin' + s, [x, 0.4, 0.022], [x, 0.27, 0.014], 0.056, 0.045, s)
    cone('foot' + s, [x, ankleY + 0.085, 0.014], [x, ankleY - 0.02, 0.016], 0.05, 0.047, s)
    cone('foot' + s, [x, ankleY + 0.022, -0.01], [x, 0.04, -0.118], 0.047, 0.04, s)
    cone('foot' + s, [x, 0.045, 0.048], [x, 0.045, 0.03], 0.04, 0.044, s)
    cone('chest', [e * 0.07, 1.345, -0.04], [e * 0.062, 1.28, -0.036], 0.074, 0.07)
    cone('chest', [e * 0.05, 1.4, 0.035], [e * 0.06, 1.22, 0.03], 0.078, 0.08)
    const m = bind[B['uarm' + s]],
      p = y => V(0, y, 0).applyMatrix4(m).toArray()
    cone('uarm' + s, p(-0.012), p(-UARM), 0.0555, 0.045, 'a' + s)
    cone('farm' + s, p(-UARM), p(-UARM - FARM), 0.045, 0.03, 'a' + s)
    cone('hand' + s, p(-UARM - FARM), p(-UARM - FARM - 0.13), 0.034, 0.03, 'a' + s)
  }
  cone('chest', [-0.082, 1.315, 0.0], [0.082, 1.315, 0.0], 0.106)
  cone('chest', [-0.056, 1.17, 0.0], [0.056, 1.17, 0.0], 0.108)
  cone('chest', [0, 1.1, -0.03], [0, 1.06, -0.03], 0.11)
  cone('chest', [-0.115, 1.432, 0.012], [0.115, 1.432, 0.012], 0.056)
  cone('chest', [0, 1.44, 0.01], [0, 1.6, -0.012], 0.062, 0.056)
  for (const e of [-1, 1]) cone('chest', [e * 0.035, 1.462, 0.014], [e * 0.16, 1.43, 0.013], 0.05, 0.047)
  return solids
}

export const WAIST = 1.015,
  TUCK = 1.024,
  EXIT = 0.86

export const front = (x, z) => {
  const a = Math.atan2(Math.abs(x), -z),
    t = Math.min(1, Math.max(0, (EXIT + 0.34 - a) / 0.34))
  return t * t * (3 - 2 * t)
}

export const ring = (a, grow = 0, y = WAIST) => {
  const t = Math.min(1, Math.max(0, (y - 0.8) / 0.215)),
    k = t * t * (3 - 2 * t),
    m = (p, q) => p + (q - p) * k
  return [
    (m(0.19, 0.17) + grow) * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.9,
    m(0.01, -0.006) - (m(0.146, 0.127) + grow) * Math.cos(a)
  ]
}

export const clearance = (s, shirt) =>
  shirt ? 0.0035 + (s.bone === B.chest || /^a/.test(s.tag) ? 0 : s.bone === B.pelvis ? 0.013 : 0.024) : 0.0045

export const pickSolids = (all, shirt) =>
  shirt
    ? all
        .filter(
          s =>
            s.bone === B.pelvis
            || (/^a/.test(s.tag) && s.ra > 0.05)
            || (/^(L|R)$/.test(s.tag) && s.ra > 0.07)
            || (s.bone === B.chest && s.a.y < 0.2 && s.ra > 0.07)
        )
        .slice(0, 16)
    : ['L', 'R'].flatMap(k =>
        all.filter(s => s.tag === k && (s.bone === B['thigh' + k] || s.bone === B['shin' + k])).slice(0, 4)
      )
