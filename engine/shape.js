import * as T from 'three'
import { FontLoader } from 'three/addons/loaders/FontLoader.js'
import bold from 'three/examples/fonts/helvetiker_bold.typeface.json'
import { mesh, box, V } from './model.js'

export function sheet(g, m, us, vs, at, { uv, closed = false } = {}) {
  const list = n => (Array.isArray(n) ? n : Array.from({ length: n + 1 }, (_, i) => i / n)),
    a = list(us),
    b = list(vs),
    pos = [],
    st = [],
    idx = []
  for (const v of b)
    for (const u of a) {
      pos.push(...at(u, v))
      st.push(...(uv ? uv(u, v) : [u, v]))
    }
  const n = a.length
  for (let j = 0; j < b.length - 1; j++)
    for (let i = 0; i < n - 1; i++) {
      const p = j * n + i,
        q = p + n
      idx.push(p, p + 1, q, q, p + 1, q + 1)
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(st, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  if (closed) {
    const N = geo.attributes.normal,
      p = new V(),
      q = new V()
    for (let j = 0; j < b.length; j++) {
      const i = j * n,
        k = i + n - 1
      p.fromBufferAttribute(N, i).add(q.fromBufferAttribute(N, k)).normalize()
      N.setXYZ(i, p.x, p.y, p.z)
      N.setXYZ(k, p.x, p.y, p.z)
    }
  }
  return mesh(g, geo, m)
}

export function rounded(w, h, r, x = 0, y = 0, P = T.Shape) {
  const s = new P(),
    a = x - w / 2,
    b = x + w / 2,
    c = y - h / 2,
    d = y + h / 2
  r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4)
  s.moveTo(a + r, c)
  s.lineTo(b - r, c)
  s.absarc(b - r, c + r, r, -Math.PI / 2, 0)
  s.lineTo(b, d - r)
  s.absarc(b - r, d - r, r, 0, Math.PI / 2)
  s.lineTo(a + r, d)
  s.absarc(a + r, d - r, r, Math.PI / 2, Math.PI)
  s.lineTo(a, c + r)
  s.absarc(a + r, c + r, r, Math.PI, Math.PI * 1.5)
  return s
}

export function plate(
  g,
  m,
  x,
  y,
  z,
  w,
  h,
  d,
  { r = 0.01, edge = 0.003, holes = [], ry = 0, rx = 0, steps = 5 } = {}
) {
  const c = edge * 1.8
  const s = rounded(w, h, Math.max(r, c))
  for (const [hx, hy, hw, hh, hr = 0.006] of holes)
    s.holes.push(rounded(hw, hh, Math.max(hr, c), hx, hy, T.Path))
  return solid(g, m, s, x, y, z, d, { edge, ry, rx, steps })
}

export function solid(g, m, s, x, y, z, d, { edge = 0.003, ry = 0, rx = 0, steps = 6 } = {}) {
  const e = Math.min(edge, d / 2 - 1e-4),
    geo = new T.ExtrudeGeometry(s, {
      depth: d - 2 * e,
      bevelEnabled: e > 0,
      bevelSize: e,
      bevelThickness: e,
      bevelOffset: -e,
      bevelSegments: 2,
      curveSegments: steps
    }).translate(0, 0, -d / 2 + e)
  const o = mesh(g, geo, m, x, y, z, ry)
  o.rotation.order = 'YXZ'
  o.rotation.x = rx
  return o
}

export function rolled(g, m, points, length, x, y, z, axis = 'x') {
  const s = new T.Shape(points.map(p => new T.Vector2(...p))),
    geo = new T.ExtrudeGeometry(s, { depth: length, bevelEnabled: false }).translate(0, 0, -length / 2)
  if (axis === 'x') geo.rotateY(Math.PI / 2)
  if (axis === 'y') geo.rotateX(-Math.PI / 2)
  return mesh(g, geo, m, x, y, z)
}

export const beamSection = (h, w, t = 0.012, f = 0.016) => [
  [-w / 2, -h / 2],
  [w / 2, -h / 2],
  [w / 2, -h / 2 + f],
  [t / 2, -h / 2 + f],
  [t / 2, h / 2 - f],
  [w / 2, h / 2 - f],
  [w / 2, h / 2],
  [-w / 2, h / 2],
  [-w / 2, h / 2 - f],
  [-t / 2, h / 2 - f],
  [-t / 2, -h / 2 + f],
  [-w / 2, -h / 2 + f]
]

export function strut(g, m, a, b, w, d = w) {
  const p = new V(...a),
    q = new V(...b),
    o = box(g, m, 0, 0, 0, w, p.distanceTo(q), d)
  o.position.copy(p).lerp(q, 0.5)
  o.quaternion.setFromUnitVectors(new V(0, 1, 0), q.sub(p).normalize())
  return o
}

export function lathe(g, m, points, x, y, z, n = 36, axis = 'y') {
  const geo = new T.LatheGeometry(
    points.map(p => new T.Vector2(...p)),
    n
  )
  if (axis === 'z') geo.rotateX(Math.PI / 2)
  if (axis === 'x') geo.rotateZ(-Math.PI / 2)
  return mesh(g, geo, m, x, y, z)
}

export function bolt(g, m, x, y, z, r = 0.011, axis = 'y', h = r * 0.9) {
  const geo = new T.CylinderGeometry(r, r * 1.04, h, 6)
  if (axis === 'z') geo.rotateX(Math.PI / 2)
  if (axis === 'x') geo.rotateZ(Math.PI / 2)
  return mesh(g, geo, m, x, y, z)
}

const font = new FontLoader().parse(bold)

export function letters(g, m, text, x, y, z, size, depth, { ry = 0, space = 0, edge = 0.004 } = {}) {
  let w = 0
  const parts = []
  for (const c of text) {
    const s = font.generateShapes(c, size)
    const adv = (font.data.glyphs[c].ha * size) / font.data.resolution
    parts.push([s, w])
    w += adv + space
  }
  const row = new T.Group()
  row.position.set(x, y, z)
  row.rotation.y = ry
  g.add(row)
  for (const [s, at] of parts)
    if (s.length)
      mesh(
        row,
        new T.ExtrudeGeometry(s, {
          depth,
          bevelEnabled: edge > 0,
          bevelSize: edge,
          bevelThickness: edge,
          bevelSegments: 2,
          curveSegments: 8
        }),
        m,
        at - (w - space) / 2,
        -size * 0.36,
        0
      )
  return row
}
