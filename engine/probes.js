import * as T from 'three'

const chunk = T.ShaderChunk

chunk.envmap_physical_pars_fragment = chunk.envmap_physical_pars_fragment
  .replace(
    'vec3 getIBLIrradiance(',
    `#ifdef AE_ZONE
  uniform vec3 aeBoxLo,aeBoxHi,aeBoxAt;
  vec3 roomRay(vec3 d){
   vec3 p=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz;
   p=clamp(p,aeBoxLo+.01,aeBoxHi-.01);vec3 a=(aeBoxHi-p)/d,b=(aeBoxLo-p)/d,m=max(a,b);
   return p+d*max(min(min(m.x,m.y),m.z),.05)-aeBoxAt;
  }
 #endif
 vec3 getIBLIrradiance(`
  )
  .replace(
    'reflectVec = inverseTransformDirection( reflectVec, viewMatrix );',
    `reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
  #ifdef AE_ZONE
   reflectVec=roomRay(reflectVec);
  #endif`
  )

chunk.lights_fragment_begin = chunk.lights_fragment_begin.replace(
  '#if ( NUM_HEMI_LIGHTS > 0 )',
  '#if ( NUM_HEMI_LIGHTS > 0 ) && ! defined( AE_ROOM )'
)

if (!chunk.envmap_physical_pars_fragment.includes('roomRay(reflectVec)'))
  console.warn('Room reflections do not match this Three.js revision.')

export function probes(A) {
  const { renderer: r, scene } = A,
    filter = new T.PMREMGenerator(r),
    glsl = v => `vec3(${v.map(n => n.toFixed(3)).join()})`
  const zones = [
    {
      name: 'pad',
      at: [-7, 1.75, 0.2],
      own: /^Pump|^Canopy|^Oil rack|^Service|^Trash can [12]$|^Traffic|^Litter/,
      box: [
        [-16, 0, -11.2],
        [2, 4.72, 7]
      ],
      size: 512
    },
    {
      name: 'shop',
      at: [-1.0, 1.85, -14.1],
      own: /^Shop$/,
      room: [
        [-8.3, 0.16, -18.0],
        [5.9, 3.25, -11.1]
      ],
      size: 512
    },
    {
      name: 'truck',
      follow: 'Fuel tanker',
      up: 1.75,
      own: /^Fuel tanker$/,
      box: [
        [1.2, 0, -12],
        [40, 70, 16]
      ],
      size: 512
    },
    {
      name: 'pickup',
      follow: 'Pickup',
      up: 1.05,
      own: /^Pickup$/,
      box: [
        [-6, 0, -14],
        [30, 70, 14]
      ],
      size: 512
    },
    {
      name: 'pickup2',
      follow: 'Pickup 2',
      up: 1.05,
      own: /^Pickup 2$/,
      box: [
        [-50, 0, -45],
        [-8.6, 70, 22]
      ],
      size: 512
    },
    {
      name: 'yard',
      at: [7.4, 1.7, -3.2],
      own: /^Yard|^Bench|^Ice box|^Trash can 3|^Oil drum|^Tyre|^Crate|^Mop/,
      box: [
        [-45, 0, -45],
        [45, 70, 45]
      ],
      size: 256
    }
  ]
  for (const z of zones) {
    z.node = z.follow && A.props.get(z.follow)
    const h = z.node?.userData.home
    if (z.node) z.at = [h[0], h[1] + z.up, h[2]]
    const [lo, hi] = z.box || z.room
    z.lo = lo
    z.hi = hi
    z.u = {
      aeBoxLo: { value: new T.Vector3(...lo) },
      aeBoxHi: { value: new T.Vector3(...hi) },
      aeBoxAt: { value: new T.Vector3(...z.at) }
    }
    if (A.small) z.size = 256
    z.place = () => {
      if (!z.node) return
      const p = z.node.position
      z.at = [p.x, p.y + z.up, p.z]
      z.u.aeBoxAt.value.set(...z.at)
      z.u.aeBoxLo.value.set(lo[0] + p.x - h[0], lo[1], lo[2] + p.z - h[2])
      z.u.aeBoxHi.value.set(hi[0] + p.x - h[0], hi[1], hi[2] + p.z - h[2])
    }
  }
  const copies = new Map()
  for (const z of zones) {
    z.list = []
    for (const [n, g] of A.props)
      if (z.own.test(n))
        g.traverse(o => {
          if (!o.isMesh || !o.material.isMeshStandardMaterial) return
          const k = z.name + o.material.uuid
          let m = copies.get(k)
          if (!m) {
            const from = o.material
            m = from.clone()
            m.defines = { ...from.defines, AE_ZONE: 1 }
            m.onBeforeCompile = function (c, q) {
              from.onBeforeCompile.call(m, c, q)
              Object.assign(c.uniforms, m.userData.view || z.u)
            }
            const key = from.customProgramCacheKey
            m.customProgramCacheKey = () => key.call(from) + (z.room ? '-room' : '')
            if (z.room)
              m.defines = { ...m.defines, AE_ROOM: 1, AE_LO: glsl(z.room[0]), AE_HI: glsl(z.room[1]) }
            copies.set(k, m)
            z.list.push(m)
          }
          o.material = m
        })
  }
  const shop = zones[1],
    yard = zones.at(-1),
    side = copies.get('shop' + A.mat.glass.uuid)
  if (side) {
    delete side.defines.AE_ROOM
    side.userData.view = {
      aeBoxLo: { value: shop.u.aeBoxLo.value },
      aeBoxHi: { value: shop.u.aeBoxHi.value },
      aeBoxAt: { value: shop.u.aeBoxAt.value }
    }
    A.sideGlass = () => {
      const z = A.indoors(A.cam.position) ? shop : yard,
        v = side.userData.view
      if (side.envMap !== z.old.texture) side.envMap = z.old.texture
      for (const k in v) v[k].value = z.u[k].value
    }
  }
  const leaf = copies.get('shop' + A.mat.doorGlass.uuid)
  if (leaf) {
    delete leaf.defines.AE_ROOM
    leaf.userData.view = yard.u
    shop.list.splice(shop.list.indexOf(leaf), 1)
    yard.list.push(leaf)
  }
  const blank = new T.Scene()
  for (const z of zones) {
    z.old = filter.fromScene(blank, 0, 0.1, 10, { size: z.size })
    for (const m of z.list) m.envMap = z.old.texture
  }
  A.probe = () => {
    const saved = r.toneMapping,
      sh = r.shadowMap.autoUpdate,
      wet = A.cfg.puddles,
      ref = A.cfg.reflection
    A.lamps(A.cfg)
    A.floorWater?.(false)
    scene.updateMatrixWorld()
    const env = scene.environmentIntensity
    try {
      for (const z of zones) {
        z.place()
        const seen = z.node?.visible
        if (z.node) z.node.visible = false
        let next
        try {
          next = filter.fromScene(scene, 0, 0.12, 400, { size: z.size, position: new T.Vector3(...z.at) })
        } finally {
          if (z.node) z.node.visible = seen
        }
        for (const m of z.list) {
          m.envMap = next.texture
          m.envMapIntensity = m.userData.env ?? 1
        }
        z.old?.dispose()
        z.old = next
      }
    } finally {
      A.floorWater?.(true)
      r.toneMapping = saved
      r.shadowMap.autoUpdate = sh
      A.cfg.puddles = wet
      A.cfg.reflection = ref
      scene.environmentIntensity = env
    }
  }
  A.probeSoon = () => {
    clearTimeout(A.probeTimer)
    A.probeTimer = setTimeout(() => {
      A.probe()
      setTimeout(() => A.probe(), 60)
    }, 350)
  }
}
