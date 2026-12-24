import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mesh, V } from './cosmicKernel.js'

export function finish(color, metalness = 0.32, roughness = 0.49) {
  return new T.MeshStandardMaterial({ color, metalness, roughness, side: T.DoubleSide })
}
export const lit = (color, strength = 1) =>
  new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(strength) })

export function body(parent) {
  const groups = new Map(),
    up = V(0, 1, 0)
  function add(g, m, x = 0, y = 0, z = 0) {
    if (!groups.has(m)) groups.set(m, [])
    g.translate(x, y, z)
    groups.get(m).push(g)
    return g
  }
  function box(m, x, y, z, a, b, c, round = 0, rx = 0, ry = 0, rz = 0) {
    const g = round ? new RoundedBoxGeometry(a, b, c, 2, round) : new T.BoxGeometry(a, b, c)
    return add(g.rotateX(rx).rotateY(ry).rotateZ(rz), m, x, y, z)
  }
  function tube(m, x, y, z, rt, rb, h, segments = 32, rx = 0, rz = 0) {
    return add(new T.CylinderGeometry(rt, rb, h, segments).rotateX(rx).rotateZ(rz), m, x, y, z)
  }
  function link(m, r, a, b, segments = 8) {
    const A = V(...a),
      B = V(...b)
    const v = B.clone().sub(A)
    const g = new T.CylinderGeometry(r, r, v.length(), segments, 1, true)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, v.normalize()))
    const mid = A.add(B).multiplyScalar(0.5)
    return add(g, m, mid.x, mid.y, mid.z)
  }
  function path(m, r, points, segments = 12) {
    return add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p => V(...p))), segments, r, 6, false), m)
  }
  function surface(m, rows, close = false) {
    const vert = [],
      uv = [],
      ix = []
    const n = rows.length,
      l = rows[0].length
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < l; i++) {
        vert.push(...rows[j][i])
        uv.push(i / (l - 1), j / (n - 1))
        if (j === n - 1 || (i === l - 1 && !close)) continue
        const a = j * l + i,
          b = j * l + ((i + 1) % l)
        ix.push(a, b, a + l, a + l, b, b + l)
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(vert, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(ix)
    g.computeVertexNormals()
    return add(g, m)
  }
  function end() {
    for (const [m, list] of groups) {
      const packed = list.map(g => (g.index ? g.toNonIndexed() : g))
      const geo = mergeGeometries(packed)
      const part = mesh(parent, geo, m)
      part.castShadow = part.receiveShadow = true
      for (const g of new Set([...list, ...packed])) g.dispose()
    }
    groups.clear()
  }
  return { box, tube, add, link, path, surface, end }
}
