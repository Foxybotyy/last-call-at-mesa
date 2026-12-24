import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export const V = T.Vector3,
  pi = Math.PI,
  tau = 2 * pi,
  up = new V(0, 1, 0),
  clamp = T.MathUtils.clamp

export function rng(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}

export function canvas(w, h, draw, repeat = false, read = false) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d', read ? { willReadFrequently: true } : undefined), w, h)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  if (repeat) tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.anisotropy = 8
  return tex
}

export function std(color, roughness = 0.62, metalness = 0, settings = {}) {
  return new T.MeshStandardMaterial({ color, metalness, roughness, ...settings })
}
export function basic(color, settings = {}) {
  return new T.MeshBasicMaterial({ color, ...settings })
}

export function group(parent, name, x = 0, y = 0, z = 0, ry = 0) {
  const g = new T.Group()
  g.name = name
  g.position.set(x, y, z)
  g.rotation.y = ry
  parent.add(g)
  return g
}

export function mesh(parent, geo, mat, x = 0, y = 0, z = 0, ry = 0) {
  const o = new T.Mesh(geo, mat)
  o.position.set(x, y, z)
  o.rotation.y = ry
  parent.add(o)
  o.castShadow = !mat.transparent && !mat.isMeshBasicMaterial && !mat.userData.noShadow
  o.receiveShadow = true
  return o
}

const geoCache = new Map()

const use = (s, f) => {
  if (!geoCache.has(s)) geoCache.set(s, f())
  return geoCache.get(s)
}

export function box(g, m, x, y, z, w, h, d, r = 0) {
  const o = mesh(
    g,
    use('cube', () => new T.BoxGeometry()),
    m,
    x,
    y,
    z,
    r
  )
  o.scale.set(w, h, d)
  return o
}

export function soft(g, m, x, y, z, w, h, d, e = 0.025, r = 0) {
  return mesh(
    g,
    use('s' + [w, h, d, e], () => new RoundedBoxGeometry(w, h, d, 2, e)),
    m,
    x,
    y,
    z,
    r
  )
}

export function ball(g, m, x, y, z, w, h = w, d = w, n = 18) {
  const o = mesh(
    g,
    use('e' + n, () => new T.SphereGeometry(1, n, Math.max(6, (n * 0.6) | 0))),
    m,
    x,
    y,
    z
  )
  o.scale.set(w, h, d)
  return o
}

export function cyl(g, m, x, y, z, r, h, b = r, n = 18) {
  const o = mesh(
    g,
    use('c' + [n, b / r], () => new T.CylinderGeometry(1, b / r, 1, n)),
    m,
    x,
    y,
    z
  )
  o.scale.set(r, h, r)
  return o
}

export function rod(g, m, a, b, r = 0.04, n = 8, r2 = r) {
  const p = new V(...a),
    q = new V(...b),
    l = q.distanceTo(p),
    mid = p.clone().lerp(q, 0.5)
  const o = cyl(g, m, mid.x, mid.y, mid.z, r, l, r2, n)
  o.quaternion.setFromUnitVectors(up, q.sub(p).normalize())
  return o
}

export function curve(g, m, points, r, n = 32, sides = 12) {
  const c = new T.CatmullRomCurve3(points.map(p => new V(...p)))
  return mesh(g, new T.TubeGeometry(c, n, r, sides, false), m)
}

export function hoop(g, m, x, y, z, r, t = 0.02, n = 40) {
  const o = mesh(
    g,
    use('r' + [r, t, n], () => new T.TorusGeometry(r, t, 8, n)),
    m,
    x,
    y,
    z
  )
  o.rotation.x = pi / 2
  return o
}

export function panel(g, m, x, y, z, w, h, ry = 0, rx = 0) {
  const o = mesh(
    g,
    use('p', () => new T.PlaneGeometry()),
    m,
    x,
    y,
    z,
    ry
  )
  o.rotation.order = 'YXZ'
  o.rotation.x = rx
  o.scale.set(w, h, 1)
  o.castShadow = false
  return o
}

export function surface(g, m, a, triangles, uv) {
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(a, 3))
  geo.setIndex(triangles)
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv || new Float32Array((a.length * 2) / 3), 2))
  geo.computeVertexNormals()
  return mesh(g, geo, m)
}

export function batch(g, seed = g.name.split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7)) {
  const at = rng(seed),
    su = at(),
    sv = at()
  const buckets = new Map()
  g.updateWorldMatrix(true, true)
  const inv = g.matrixWorld.clone().invert(),
    mat = new T.Matrix4()
  g.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh) return
    for (let p = o.parent; p && p !== g; p = p.parent) if (p.userData.articulated) return
    const key = o.material.uuid + o.castShadow + o.renderOrder + !!o.geometry.attributes.color
    if (!buckets.has(key)) buckets.set(key, [])
    buckets.get(key).push(o)
  })
  for (const items of buckets.values()) {
    const boxed = items[0].material.userData.box
    if (items.length < 2 && !boxed) continue
    const gs = items.map(o => {
      const geom = new T.BufferGeometry().copy(o.geometry)
      if (!geom.index) {
        const len = geom.attributes.position.count,
          index = len < 65535 ? new Uint16Array(len) : new Uint32Array(len)
        for (let i = 0; i < len; i++) index[i] = i
        geom.setIndex(new T.BufferAttribute(index, 1))
      }
      geom.applyMatrix4(mat.multiplyMatrices(inv, o.matrixWorld))
      o.removeFromParent()
      return geom
    })
    if (boxed)
      for (const v of gs) {
        const n = v.attributes.position.count,
          a = new Float32Array(n * 2)
        for (let i = 0; i < n; i++) {
          a[i * 2] = su
          a[i * 2 + 1] = sv
        }
        v.setAttribute('uv', new T.BufferAttribute(a, 2))
      }
    const att = mergeGeometries(gs, false)
    if (!att) throw Error('Could not batch ' + g.name)
    const o = mesh(g, att, items[0].material)
    o.castShadow = items[0].castShadow
    o.renderOrder = items[0].renderOrder
    o.name = g.name
    gs.forEach(v => v.dispose())
  }
  return g
}

export function canvasLabel(
  text,
  color = '#fff2d9',
  bg = '',
  ratio = 5,
  font = 'bold italic',
  fontName = 'Georgia'
) {
  const h = 192,
    w = Math.round(h * ratio)
  const map = canvas(w, h, c => {
    if (bg) {
      c.fillStyle = bg
      c.fillRect(0, 0, w, h)
    }
    c.fillStyle = color
    c.textBaseline = 'middle'
    c.textAlign = 'center'
    c.font = font + ' 140px ' + fontName
    c.fillText(text, w / 2, h * 0.51, w * 0.94)
  })
  return std(0xffffff, 0.65, 0, { map, transparent: !bg, alphaTest: 0.22, side: T.DoubleSide })
}
