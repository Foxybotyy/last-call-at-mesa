import * as T from 'three'
import { body } from './cosmicMetal.js'

export function vehicleRig(parent, random) {
  const parts = []
  const up = new T.Vector3(0, 1, 0)
  let builder, piece
  const clamp = T.MathUtils.clamp
  function finish() {
    if (!piece) return
    builder.end()
    const box = new T.Box3().setFromObject(piece)
    if (box.isEmpty()) {
      parent.remove(piece)
      return
    }
    const rest = box.getCenter(new T.Vector3())
    const size = box.getSize(new T.Vector3())
    const type = piece.name
    const window = type === 'Glass',
      wheel = type === 'Wheel',
      heavy = type === 'Frame'
    const roof = type === 'Roof',
      door = type === 'Door',
      r = random
    const phase = rest.x < -0.54 ? 0.39 : 0
    const delay = phase + 0.012 + r() * (window ? 0.074 : 0.108)
    const a = Math.atan2(rest.z, rest.x - (phase ? -0.55 : 0.58)) + (r() - 0.5) * 0.92
    const lateral = heavy
      ? 1.62 + r() * 2.37
      : wheel
        ? 5.33 + r() * 3.2
        : window
          ? 6 + r() * 12
          : door
            ? 6.2
            : 3.85 + r() * 5
    const velocity = new T.Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(lateral)
    const lift = heavy
      ? 1.7 + 2 * r()
      : roof
        ? 9.75
        : wheel
          ? 4.8 + r() * 3.1
          : window
            ? 1.45 + r() * 9.11
            : 3.1 + r() * 5.9
    const spin = (window ? 20 : wheel ? 14 : 7) * (r() + 0.56) * (r() < 0.5 ? 1 : -1)
    const axis = new T.Vector3(2 * r() - 1, 2 * r() - 1, 2 * r() - 1).normalize()
    if (wheel) axis.set(0.12, 2 * r() - 0.8, 1).normalize()
    const land = (lift + Math.sqrt(lift * lift + 19.62 * Math.max(0.02, rest.y))) / 9.81
    const min = Math.min(size.x, size.y, size.z)
    const thin = size.x === min ? new T.Vector3(1, 0, 0) : size.z === min ? new T.Vector3(0, 0, 1) : up
    const settle = new T.Quaternion()
      .setFromAxisAngle(up, r() * 6.28)
      .multiply(new T.Quaternion().setFromUnitVectors(thin, up))
    for (const mesh of piece.children) mesh.position.copy(rest).negate()
    piece.position.copy(rest)
    parts.push({
      piece,
      rest,
      size,
      velocity,
      lift,
      delay,
      spin,
      axis,
      land,
      settle,
      drag: heavy ? 1.72 : window ? 1.09 : wheel ? 0.75 : 1.22,
      bounce: wheel ? 0.41 : window ? 0.14 : 0.24
    })
  }
  function part(type) {
    finish()
    piece = new T.Group()
    piece.name = type
    parent.add(piece)
    builder = body(piece)
    return builder
  }
  function pane(material, rows) {
    const vec = p => new T.Vector3(...p)
    for (let k = 0; k < rows[0].length - 1; k++) {
      const nx = rows[0].length === 2 ? 5 : 3,
        ny = 2
      const points = Array.from({ length: ny + 1 }, (_, j) =>
        Array.from({ length: nx + 1 }, (_, i) => {
          const u = (i + (i && i < nx ? 0.67 * (random() - 0.5) : 0)) / nx
          const v = (j + (j && j < ny ? 0.72 * (random() - 0.5) : 0)) / ny
          const row = q => vec(q[k]).lerp(vec(q[k + 1]), u)
          return row(rows[0]).lerp(row(rows[1]), v).toArray()
        })
      )
      for (let j = 0; j < ny; j++)
        for (let i = 0; i < nx; i++)
          part('Glass').surface(material, [points[j].slice(i, i + 2), points[j + 1].slice(i, i + 2)])
    }
  }
  const matrix = new T.Matrix4()
  function bake() {
    finish()
    return (age, enabled) => {
      for (const p of parts) {
        const { piece, rest, velocity, lift, delay, spin, axis, land, settle, drag, bounce, size } = p
        const t = age - delay
        piece.visible = t <= 0 || enabled
        if (t <= 0) {
          piece.position.copy(rest)
          piece.quaternion.identity()
          continue
        }
        const after = Math.max(0, t - land),
          hop = (2 * bounce * lift) / 9.81
        const roll = Math.min(t, land + hop + 0.38)
        piece.quaternion.setFromAxisAngle(axis, spin * roll)
        piece.quaternion.slerp(settle, T.MathUtils.smoothstep(after, 0, hop + 0.36))
        const e = matrix.makeRotationFromQuaternion(piece.quaternion).elements
        const floor = (Math.abs(e[1]) * size.x + Math.abs(e[5]) * size.y + Math.abs(e[9]) * size.z) * 0.5
        const rebound =
          after < hop
            ? 4.905 * after * (hop - after)
            : 0.06 * lift * bounce * Math.abs(Math.sin((after - hop) * 16)) * Math.exp(-7 * (after - hop))
        piece.position.copy(rest).addScaledVector(velocity, (1 - Math.exp(-drag * roll)) / drag)
        piece.position.y = 0.003 + Math.max(floor, rest.y + t * (lift - 4.905 * t)) + rebound
      }
    }
  }
  return { part, pane, bake }
}
