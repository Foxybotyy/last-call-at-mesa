import * as T from 'three'

export function walking(A) {
  const v = new T.Vector3(),
    dir = new T.Vector3(),
    q = new T.Vector3(),
    solids = [],
    floors = []
  let stride = 0
  const solid = /^Pump|^Pickup|^Fuel tanker|^Ice box|^Oil |^Service|^Bench|^Trash|^Joshua|^Power|^Roadside/
  const add = (m, x0, x1, z0, z1) => solids.push({ m: m.clone(), i: m.clone().invert(), x0, x1, z0, z1 })
  function bounds(g) {
    const inv = g.matrixWorld.clone().invert(),
      b = new T.Box3(),
      one = new T.Box3(),
      m = new T.Matrix4()
    g.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh) return
      o.geometry.boundingBox ?? o.geometry.computeBoundingBox()
      one.copy(o.geometry.boundingBox).applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld))
      if (one.min.y < 1.8) b.union(one)
    })
    return b
  }
  A.solids = () => {
    solids.length = floors.length = 0
    A.scene.updateMatrixWorld()
    for (const [n, g] of A.props) {
      if (!g.visible || !solid.test(n)) continue
      if (/^Joshua|^Power/.test(n)) {
        add(g.matrixWorld, -0.24, 0.24, -0.24, 0.24)
        continue
      }
      if (/^Roadside/.test(n)) {
        for (const x of [-1.3, 1.3]) add(g.matrixWorld, x - 0.3, x + 0.3, -0.3, 0.3)
        continue
      }
      const b = bounds(g)
      if (!b.isEmpty()) add(g.matrixWorld, b.min.x, b.max.x, b.min.z, b.max.z)
    }
    const shop = A.props.get('Shop'),
      canopy = A.props.get('Canopy')
    if (shop?.visible) {
      const m = shop.matrixWorld,
        at = new T.Matrix4(),
        y = new T.Vector3(0, 1, 0)
      for (const [x, z, w, d] of [
        [0, -3.6, 14.6, 0.2],
        [-7.2, 0, 0.2, 7.4],
        [-5.55, 3.6, 3.3, 0.2],
        [2.4, 3.6, 9.98, 0.2],
        [7.2, 0, 0.2, 7.4]
      ])
        add(m, x - w / 2, x + w / 2, z - d / 2, z + d / 2)
      for (const [x, z, w, d, r] of A.shopWalls || [])
        add(
          at
            .makeRotationAxis(y, r || 0)
            .setPosition(x, 0, z)
            .premultiply(m),
          -w / 2,
          w / 2,
          -d / 2,
          d / 2
        )
      floors.push({ i: m.clone().invert(), x0: -7.6, x1: 7.6, z0: -4.3, z1: 5.5, y: 0.155 })
    }
    if (canopy?.visible) {
      const m = canopy.matrixWorld
      for (const x of [-3.45, 3.45])
        for (const z of [-2.3, 2.3]) add(m, x - 0.18, x + 0.18, z - 0.18, z + 0.18)
      for (const z of [-2.3, 2.3]) {
        floors.push({ i: m.clone().invert(), x0: -5.1, x1: 5.1, z0: z - 0.68, z1: z + 0.68, y: 0.19 })
        for (const x of [-4.72, 4.72]) add(m, x - 0.1, x + 0.1, z - 0.42, z + 0.42)
      }
    }
  }
  A.floor = (x, z) => {
    let y = A.ground(x, z)
    for (const f of floors) {
      q.set(x, 0, z).applyMatrix4(f.i)
      if (q.x > f.x0 && q.x < f.x1 && q.z > f.z0 && q.z < f.z1) y = Math.max(y, f.y)
    }
    return y
  }
  const R = 0.27
  A.clear = p => {
    for (let k = 0; k < 3; k++) {
      let moved = false
      for (const s of solids) {
        q.set(p.x, 0, p.z).applyMatrix4(s.i)
        const a = q.x - (s.x0 - R),
          b = s.x1 + R - q.x,
          c = q.z - (s.z0 - R),
          d = s.z1 + R - q.z
        if (a <= 0 || b <= 0 || c <= 0 || d <= 0) continue
        const n = Math.min(a, b, c, d)
        if (n === a) q.x -= a
        else if (n === b) q.x += b
        else if (n === c) q.z -= c
        else q.z += d
        q.applyMatrix4(s.m)
        p.x = q.x
        p.z = q.z
        moved = true
      }
      if (!moved) break
    }
    return p
  }
  A.reach = 160
  A.walk = (dt, dx, dz, fast) => {
    const p = A.cam.position,
      yaw = A.cam.rotation.y,
      c = Math.cos(yaw),
      s = Math.sin(yaw),
      l = Math.max(1, Math.hypot(dx, dz))
    dir.set((dx * c + dz * s) / l, 0, (dz * c - dx * s) / l).multiplyScalar(fast ? 4.6 : 1.9)
    v.lerp(dir, 1 - Math.exp(-9 * dt))
    const x = p.x,
      z = p.z,
      n = Math.max(1, Math.ceil((v.length() * dt) / 0.12))
    for (let i = 0; i < n; i++) {
      p.x += (v.x * dt) / n
      p.z += (v.z * dt) / n
      A.clear(p)
    }
    const r = Math.hypot(p.x, p.z)
    if (r > A.reach) {
      p.x *= A.reach / r
      p.z *= A.reach / r
    }
    const went = Math.hypot(p.x - x, p.z - z)
    stride += went
    A.stride = stride
    p.y = T.MathUtils.damp(
      p.y,
      A.floor(p.x, p.z) + 1.64 + (went > 1e-4 ? 0.016 : 0.004) * Math.sin(stride * 4.4),
      12,
      dt
    )
  }
  A.stopWalk = () => v.set(0, 0, 0)
}
