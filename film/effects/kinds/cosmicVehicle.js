import { vehicleRig } from './vehicleRig.js'
import * as T from 'three'
import { finish, lit, body } from './cosmicMetal.js'
import { group, lamp, shine, pi, tau, smooth, fall, streaks, hotTrail } from './cosmicKernel.js'

function lacquer(damage) {
  const m = finish(0x397087, 0.24, 0.31)
  m.onBeforeCompile = shader => {
    shader.uniforms.cinderBurn = damage
    shader.vertexShader =
      'varying vec3 carPosition;\n'
      + shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ncarPosition=position;'
      )
    shader.fragmentShader =
      `
      varying vec3 carPosition;
      uniform float cinderBurn;
      float carhash(vec2 p){
        vec3 p3=fract(p.xyx*.1031);
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float grit(vec2 p){
        vec2 i=floor(p),v=fract(p);v=v*v*(3.-2.*v);
        return mix(mix(carhash(i),carhash(i+vec2(1,0)),v.x),mix(carhash(i+vec2(0,1)),carhash(i+1.),v.x),v.y);
      }
    `
      + shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      vec3 car=carPosition;
      vec2 uvCar=car.xy+car.z*vec2(.31,.57);
      float patina=grit(uvCar*4.71)+.41*grit(uvCar*15.)+.216*grit(uvCar*51.)+.142*grit(uvCar*134.);
      float front=length((car-vec3(1.23,.86,-.18))*vec3(.83,1.51,.81))-.46*patina-cinderBurn;
      float burn=1.-smoothstep(-.03,.61,front);
      float flank=smoothstep(.72,.86,abs(car.z));
      float pinstripe=(1.-smoothstep(.001,.006,abs(car.y-.599)))*flank;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.94,.41,.036),pinstripe);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.017,.019,.021)*(.1+1.44*patina),burn);
    `
        )
        .replace(
          '#include <emissivemap_fragment>',
          `
      #include <emissivemap_fragment>
      vec3 refl=reflect(-normalize(vViewPosition),normal);
      float band=exp2(-abs(refl.y-.22)*5.)+.66*exp2(-abs(refl.y-.27)*67.);
      totalEmissiveRadiance+=vec3(.19,.24,.34)*band*(.39+.61*abs(refl.x))*(1.-burn);
      totalEmissiveRadiance+=vec3(1.,.123,.013)*exp2(-abs(front)*39.)*smoothstep(.59,.97,patina)*smoothstep(.0,.41,cinderBurn);
    `
        )
  }
  m.customProgramCacheKey = () => 'cinder-vehicle-lacquer'
  return m
}

function coupe(ctx) {
  const car = group(ctx.props)
  const damage = { value: -1 }
  const paint = lacquer(damage)
  const tyre = finish(0x101116, 0.12, 0.89),
    rubber = finish(0x101417, 0.14, 0.57)
  const carbon = finish(0x151a22, 0.4, 0.39),
    black = finish(0x070709, 0.02, 0.8)
  const chrome = finish(0xa5a9a9, 0.69, 0.23),
    wheel = finish(0x5e6367, 0.47, 0.26)
  const metal = finish(0x313439, 0.43, 0.44),
    red = finish(0xbf2b14)
  const glass = finish(0x112334, 0.43, 0.19)
  glass.emissive.setRGB(0.006, 0.017, 0.034)
  const amber = lit(0xff8b2e, 2.46),
    headlamp = lit(0xffebcb, 2.81),
    brake = lit(0xfd2103, 2.1)
  const rig = vehicleRig(car, ctx.random),
    part = rig.part
  let m
  const half = x =>
    0.952 - 0.094 * smooth(1.58, 2.34, Math.abs(x)) + 0.045 * Math.exp(-((Math.abs(x) - 1.423) ** 2) * 7)
  const height = x => 0.979 - 0.104 * smooth(1.51, 2.33, Math.abs(x)) - 0.024 * x
  const lower = x => {
    const d = Math.abs(Math.abs(x) - 1.426)
    return d < 0.454 ? 0.389 + Math.sqrt(0.454 ** 2 - d * d) : 0.243
  }
  for (const k of [-1, 1]) {
    const rows = []
    for (let i = 0; i <= 200; i++) {
      const x = -2.262 + (4.524 * i) / 200,
        w = half(x),
        h = height(x),
        low = lower(x)
      rows.push([
        [x, low, k * (w - 0.056)],
        [x, low + 0.033, k * w],
        [x, 0.69 * h + 0.31 * low, k * (w - 0.013)],
        [x, h - 0.051, k * w],
        [x, h, k * (w - 0.05)],
        [x, h + 0.008, k * 0.761]
      ])
    }
    for (const [start, end, id] of [
      [0, 31, 'Quarter'],
      [31, 66, 'Arch'],
      [66, 136, 'Door'],
      [136, 169, 'Arch'],
      [169, 200, 'Wing']
    ]) {
      m = part(id)
      m.surface(paint, rows.slice(start, end + 1))
      if (id === 'Door') {
        m.box(metal, 0.014, 0.593, 0.866 * k, 1.46, 0.625, 0.052, 0.014)
        m.box(chrome, -0.541, 0.868, k * 0.972, 0.213, 0.042, 0.036, 0.011)
        m.box(black, -0.544, 0.849, k * 0.963, 0.207, 0.055, 0.034, 0.011)
      }
    }
    m = part('Sill')
    m.path(
      chrome,
      0.008,
      rows.filter((_, i) => i % 10 === 0).map(row => row[3]),
      24
    )
    m.box(rubber, 0, 0.256, 0.937 * k, 1.939, 0.081, 0.063, 0.018)
    m.box(metal, 0, 0.202, 0.935 * k, 1.994, 0.051, 0.085, 0.014)
    for (const dx of [-0.768, 0.811])
      m.path(
        rubber,
        0.006,
        [
          [dx, 0.302, k * 0.954],
          [dx, 0.578, k * 0.947],
          [dx, 0.903, k * 0.973]
        ],
        8
      )
    for (const front of [-1, 1]) {
      const x = front * 1.426
      const points = []
      for (let j = 0; j < 17; j++) {
        const a = (pi * j) / 16,
          px = x + 0.463 * Math.cos(a)
        points.push([px, 0.394 + 0.463 * Math.sin(a), k * (half(px) + 0.007)])
      }
      m = part('Wheel arch')
      m.path(carbon, 0.022, points, 36)
      m.path(
        chrome,
        0.008,
        points.map(([u, v, w]) => [u, v + 0.021, w]),
        36
      )
      m = part('Wheel')
      m.tube(rubber, x, 0.388, k * 0.844, 0.389, 0.389, 0.31, 48, pi / 2)
      const tyreShape = new T.TorusGeometry(0.286, 0.103, 14, 48)
      m.add(tyreShape, tyre, x, 0.388, k * 0.916)
      m.add(new T.TorusGeometry(0.274, 0.018, 10, 42), chrome, x, 0.388, k * 1.012)
      m.tube(carbon, x, 0.388, k * 0.995, 0.26, 0.26, 0.051, 36, pi / 2)
      m.tube(wheel, x, 0.388, k * 1.024, 0.217, 0.217, 0.013, 36, pi / 2)
      m.tube(metal, x, 0.388, k * 1.041, 0.119, 0.119, 0.044, 24, pi / 2)
      m.tube(chrome, x, 0.388, k * 1.071, 0.075, 0.075, 0.022, 24, pi / 2)
      m.box(red, x - 0.153, 0.453, k * 1.034, 0.057, 0.103, 0.024, 0.006)
      for (let j = 0; j < 10; j++) {
        const a = (tau * j) / 10
        m.box(
          j % 2 ? metal : wheel,
          x + 0.172 * Math.cos(a),
          0.388 + 0.172 * Math.sin(a),
          k * 1.043,
          0.192,
          0.039,
          0.021,
          0.003,
          0,
          0,
          a + 0.078
        )
        if (j % 2 === 0)
          m.tube(
            chrome,
            x + 0.097 * Math.cos(a),
            0.388 + 0.097 * Math.sin(a),
            k * 1.076,
            0.013,
            0.013,
            0.015,
            6,
            pi / 2
          )
      }
      for (let j = 0; j < 30; j++) {
        const a = (tau * j) / 30
        m.box(
          tyre,
          x + 0.389 * Math.cos(a),
          0.388 + 0.389 * Math.sin(a),
          k * 0.887,
          0.013,
          0.033,
          0.184,
          0,
          0,
          0,
          a
        )
      }
    }
    m = part('Mirror')
    m.link(carbon, 0.032, [0.59, 1.01, 0.856 * k], [0.55, 1.082, 1.024 * k])
    m.box(paint, 0.548, 1.104, 1.057 * k, 0.117, 0.114, 0.207, 0.034)
    m.box(chrome, 0.486, 1.111, 1.067 * k, 0.009, 0.074, 0.169, 0.004)
    for (let j = 0; j < 4; j++)
      m.box(carbon, -1.12 + j * 0.061, 0.996, k * 0.826, 0.036, 0.116, 0.033, 0, 0.55 * k, 0, -0.39)
  }
  for (let k = -1; k <= 1; k++) {
    m = part('Frame')
    m.box(black, 1.476 * k, 0.419, 0, 1.476, 0.262, 1.341, 0.049)
    for (const z of [-0.51, 0.51]) m.box(metal, 1.476 * k, 0.268, z, 1.47, 0.12, 0.16, 0.026)
  }
  m = part('Engine')
  m.box(metal, 1.33, 0.692, 0, 1.38, 0.289, 0.68, 0.046)
  for (const k of [-1, 1]) {
    m.box(carbon, 1.31, 0.686, k * 0.408, 1.13, 0.31, 0.182, 0.037, k * 0.243)
    m.box(metal, 1.36, 0.778, k * 0.482, 1.01, 0.081, 0.181, 0.026, k * 0.243)
    for (let j = 0; j < 5; j++) {
      const x = 0.909 + j * 0.211
      m.tube(chrome, x, 0.806, k * 0.504, 0.036, 0.032, 0.084, 6)
      m.path(
        j % 2 ? metal : chrome,
        0.038,
        [
          [x, 0.741, k * 0.41],
          [x, 0.699, k * 0.62],
          [x - 0.031, 0.576, k * 0.648],
          [x - 0.18, 0.522, k * 0.56],
          [0.61, 0.513, k * 0.51]
        ],
        13
      )
    }
    m.link(carbon, 0.039, [1.983, 0.547, k * 0.358], [2.113, 0.678, k * 0.51])
    for (let j = 0; j < 6; j++) m.box(metal, 0.87 + 0.154 * j, 0.525, k * 0.146, 0.077, 0.092, 0.35, 0.008)
  }
  m.tube(black, 2.02, 0.681, 0, 0.159, 0.159, 0.071, 32, 0, pi / 2)
  m.tube(chrome, 2.061, 0.681, 0, 0.087, 0.087, 0.031, 13, 0, pi / 2)
  for (let i = 0; i < 9; i++)
    m.box(i % 2 ? chrome : metal, 1.164 + 0.064 * i, 0.873, 0, 0.041, 0.128, 0.752, 0.018)
  m = part('Dashboard')
  m.box(black, 0.317, 0.875, 0, 1.198, 0.216, 1.604, 0.016)
  m = part('Trunk')
  m.box(paint, -1.522, 0.904, 0, 1.384, 0.166, 1.648, 0.036)
  m = part('Grille')
  m.box(paint, 2.197, 0.543, 0, 0.223, 0.556, 1.763, 0.085)
  m.box(carbon, 2.322, 0.623, 0, 0.043, 0.287, 1.631, 0.019)
  m.box(black, 2.337, 0.623, 0, 0.034, 0.247, 0.823, 0.012)
  for (let j = 0; j < 12; j++) m.box(metal, 2.359, 0.619, -0.381 + 0.068 * j, 0.021, 0.191, 0.015)
  for (const k of [-1, 1]) {
    m = part('Lights')
    for (const z of [0.49, 0.692]) {
      m.tube(metal, 2.366, 0.639, k * z, 0.093, 0.093, 0.053, 27, 0, pi / 2)
      m.tube(headlamp, 2.395, 0.639, k * z, 0.076, 0.076, 0.015, 27, 0, pi / 2)
      m.tube(chrome, 2.406, 0.639, k * z, 0.052, 0.052, 0.009, 27, 0, pi / 2)
    }
    m.box(amber, 2.304, 0.491, k * 0.783, 0.047, 0.034, 0.126, 0.009)
    m.box(black, 2.305, 0.339, k * 0.493, 0.041, 0.074, 0.352, 0.007)
    m = part('Tail light')
    m.box(brake, -2.276, 0.742, k * 0.561, 0.033, 0.104, 0.495, 0.016)
    m.tube(metal, -2.307, 0.263, k * 0.471, 0.071, 0.071, 0.138, 18, 0, pi / 2)
  }
  m = part('Splitter')
  m.box(carbon, 2.245, 0.203, 0, 0.291, 0.079, 1.833, 0.021)
  m.box(chrome, 2.348, 0.452, 0, 0.043, 0.027, 1.782, 0.007)
  m = part('Bumper')
  m.box(paint, -2.191, 0.553, 0, 0.158, 0.541, 1.725, 0.048)
  m.box(rubber, -2.19, 0.276, 0, 0.213, 0.13, 1.784, 0.02)
  m.box(carbon, -2.079, 1.042, 0.0, 0.247, 0.047, 1.786, 0.009)
  m = part('Roof')
  m.box(paint, -0.296, 1.474, 0, 1.098, 0.077, 1.478, 0.038)
  m.box(carbon, -0.217, 1.515, 0.0, 0.737, 0.016, 1.059, 0.008)
  const canopy = group(car)
  const windows = vehicleRig(canopy, ctx.random)
  for (const k of [-1, 1]) {
    m = part('Pillars')
    m.link(paint, 0.051, [0.188, 1.467, k * 0.708], [0.871, 0.947, k * 0.828])
    m.link(paint, 0.094, [-0.793, 1.414, k * 0.664], [-1.375, 0.98, k * 0.798])
    m.link(rubber, 0.029, [-0.601, 1.464, k * 0.703], [-0.655, 0.952, k * 0.865])
    m.link(chrome, 0.012, [0.879, 0.958, k * 0.844], [-1.34, 0.997, k * 0.865])
    windows.pane(glass, [
      [
        [-1.29, 1.0, 0.847 * k],
        [0.81, 0.978, 0.833 * k]
      ],
      [
        [-0.775, 1.43, 0.711 * k],
        [0.191, 1.438, 0.701 * k]
      ]
    ])
    m.surface(paint, [
      [
        [-1.54, 1.01, 0.841 * k],
        [-1.26, 0.991, 0.843 * k]
      ],
      [
        [-0.831, 1.481, 0.71 * k],
        [-0.761, 1.472, 0.71 * k]
      ]
    ])
    m = part('Seat')
    m.box(rubber, -0.383, 1.11, 0.391 * k, 0.19, 0.531, 0.387, 0.079, 0, 0, 0.18)
    m.box(carbon, -0.394, 1.371, 0.391 * k, 0.162, 0.151, 0.289, 0.044)
  }
  windows.pane(glass, [
    [
      [0.191, 1.458, -0.704],
      [0.221, 1.461, 0],
      [0.191, 1.458, 0.704]
    ],
    [
      [0.877, 0.953, -0.816],
      [0.943, 0.98, 0],
      [0.877, 0.953, 0.816]
    ]
  ])
  windows.pane(glass, [
    [
      [-0.791, 1.44, -0.71],
      [-0.791, 1.44, 0.71]
    ],
    [
      [-1.39, 0.98, -0.81],
      [-1.39, 0.98, 0.81]
    ]
  ])
  const scatter = rig.bake(),
    shatter = windows.bake()
  const panel = group(ctx.props)
  const skin = body(panel)
  const hoodBurn = { value: -1 }
  const panelPaint = lacquer(hoodBurn)
  const rows = []
  for (let j = 0; j <= 28; j++) {
    const x = -0.691 + (1.383 * j) / 28
    const w = 0.784 - 0.051 * smooth(0.45, 0.7, x) - 0.037 * smooth(0.5, 0.7, -x)
    const h = 0.025 - 0.016 * x * x
    rows.push([
      [x, -0.019, -w],
      [x, 0.009, -w + 0.021],
      [x, h, -0.53],
      [x, h + 0.017, -0.46],
      [x, h + 0.017, 0.46],
      [x, h, 0.53],
      [x, 0.009, w - 0.021],
      [x, -0.019, w]
    ])
  }
  skin.surface(panelPaint, rows)
  skin.surface(
    metal,
    rows.map(r => r.map(([x, y, z]) => [x, y - 0.026, z]))
  )
  for (const k of [-1, 1]) {
    skin.box(metal, 0, -0.032, 0.59 * k, 1.253, 0.03, 0.079, 0.015)
    skin.link(carbon, 0.034, [-0.63, -0.057, k * 0.58], [0.591, -0.057, -k * 0.58])
    skin.path(
      chrome,
      0.011,
      rows.map(r => r[k === 1 ? 3 : 4]),
      26
    )
    skin.box(metal, 0.51, -0.035, 0.39 * k, 0.239, 0.04, 0.083, 0.02)
    skin.box(metal, -0.49, -0.035, 0.39 * k, 0.251, 0.04, 0.078, 0.02)
    skin.box(carbon, -0.585, 0.049, 0.531 * k, 0.079, 0.012, 0.106, 0.005)
    skin.tube(chrome, 0.587, 0.036, 0.618 * k, 0.029, 0.029, 0.017, 16)
  }
  skin.box(carbon, -0.133, 0.046, 0, 0.521, 0.047, 0.641, 0.019)
  for (let i = 0; i < 7; i++)
    skin.box(metal, -0.32 + i * 0.061, 0.077, 0, 0.026, 0.018, 0.584, 0.003, 0, 0, -0.32)
  skin.end()
  const folded = panel.children.map(part => {
    const p = part.geometry.getAttribute('position')
    p.setUsage(T.DynamicDrawUsage)
    return { p, src: p.array.slice() }
  })
  let fold = -1
  function buckle(amount) {
    if (amount === fold) return
    fold = amount
    for (const { p, src } of folded) {
      const v = p.array
      for (let i = 0; i < src.length; i += 3) {
        const x = src[i],
          z = src[i + 2]
        const a = Math.max(0.0, x - 0.197 + 0.29 * z)
        const b = Math.max(0.0, -x - 0.306 - 0.35 * z)
        const c = Math.max(0.0, Math.abs(z) - 0.46 + 0.17 * x)
        v[i] = x + fold * (-0.42 * a + 0.23 * b)
        v[i + 1] = src[i + 1] + fold * (-0.72 * a - 0.46 * b - 0.26 * c + 0.022 * Math.cos(29 * z))
        v[i + 2] = z - fold * (0.15 * a - 0.082 * b + 0.17 * c * Math.sign(z))
      }
      p.needsUpdate = true
    }
  }
  const animation = (t, s) => {
    const age = Math.max(0.0, t)
    scatter(t, s.debris)
    shatter(t, s.debris)
    damage.value = -1.22 + 5.34 * smooth(-0.02, 1.41, t)
    brake.color.set(0xfd2103).multiplyScalar(2.1 * fall(0.16, 0.51, t))
    headlamp.color.set(0xffebcb).multiplyScalar(2.81 * fall(0.0, 0.134, t))
    amber.color.set(0xff8b2e).multiplyScalar(2.46 * fall(0.32, 0.84, t))
    const u = Math.min(1.31, age)
    hoodBurn.value = -1.2 + 3.71 * smooth(0.0, 0.48, t)
    buckle(smooth(0.0, 0.27, age))
    panel.position.set(1.537 + 2.99 * u, Math.max(0.086, 0.92 + 4.61 * u - 4.57 * u * u), -0.82 * u)
    panel.rotation.set(-3.46 * u, 1.19 * u, -0.095 + 6.25 * u)
    if (t > 1.17) {
      const k = smooth(1.17, 1.31, t)
      panel.rotation.x = T.MathUtils.lerp(panel.rotation.x, -pi, k)
      panel.rotation.z = T.MathUtils.lerp(panel.rotation.z, tau, k)
      panel.position.y =
        0.087
        + Math.max(0.0, 1.15 * t - 0.094)
          * Math.abs(Math.sin((age - 1.17) * 14))
          * 0.14
          * Math.exp(-4 * (age - 1.17))
    }
    panel.visible = t < 0 || s.debris
  }
  return animation
}

function pieces(ctx) {
  const g = new T.IcosahedronGeometry(1, 0),
    m = finish(0x323e45, 0.47, 0.39)
  const total = 258
  const fragments = new T.InstancedMesh(g, m, total)
  fragments.frustumCulled = false
  ctx.debris.add(fragments)
  const tmp = new T.Object3D(),
    R = ctx.random
  const bag = Array.from({ length: total }, () => {
    const a = tau * R(),
      speed = 2.13 + R() * 9.63,
      size = 0.019 + 0.181 * R() ** 4
    return { a, speed, size, lift: 1.26 + R() * 6.89, wait: 0.38 * R() ** 2, k: R() }
  })
  return t => {
    fragments.visible = t > 0
    if (t <= 0) return
    for (let i = 0; i < total; i++) {
      const { a, speed, size, lift, wait, k } = bag[i]
      const u = Math.max(0, t - wait)
      const fly = speed * (1 - Math.exp(-u * 1.54))
      const contact = (lift + Math.sqrt(lift ** 2 + 19.6)) / 9.8
      const air =
        u < contact
          ? 1 + u * lift - 4.9 * u * u
          : 0.44 * lift * Math.abs(Math.sin((u - contact) * 7.4)) * Math.exp(-4.11 * (u - contact))
      tmp.position.set(0.695 + Math.sin(a) * fly, 0.031 + air, Math.cos(a) * fly)
      const rot = Math.min(contact + 0.66, u)
      tmp.rotation.set(rot * 7 * k, rot * 5.8, rot * 8.7)
      tmp.scale.set(size, size * 0.24, size * (0.19 + 0.61 * k)).multiplyScalar(smooth(0.0, 0.017, u))
      tmp.updateMatrix()
      fragments.setMatrixAt(i, tmp.matrix)
    }
    fragments.instanceMatrix.needsUpdate = true
  }
}

export function vehicle(ctx) {
  const animate = coupe(ctx),
    eject = pieces(ctx)
  const tint = '#ff640c'
  const flare = lamp(ctx.root, tint, 1.24, 0.86, 1.14)
  const flash = ctx.fire({
    preset: 'Explosion',
    width: 4.33,
    height: 3.62,
    sparks: 277,
    seed: 213,
    light: false,
    shockwave: false,
    color: tint,
    life: 4.6,
    smoke: 0.85,
    dust: 0
  })
  const burst = ctx.fire({
    preset: 'Explosion',
    width: 5.39,
    height: 4.57,
    seed: 73,
    sparks: 258,
    light: false,
    shockwave: false,
    color: tint,
    life: 5.8,
    dust: 0
  })
  const bonnet = ctx.fire({
    preset: 'Campfire',
    width: 2.75,
    height: 3.21,
    seed: 67,
    sparks: 91,
    light: false,
    color: tint,
    wind: 0.139,
    smoke: 1.84
  })
  const cabin = ctx.fire({
    preset: 'Campfire',
    width: 3.35,
    height: 3.05,
    sparks: 172,
    seed: 322,
    light: false,
    wind: 0.16,
    smoke: 1.9,
    color: tint
  })
  const seats = ctx.fire({
    preset: 'Campfire',
    width: 2.1,
    height: 2.2,
    sparks: 60,
    seed: 41,
    light: false,
    wind: 0.2,
    smoke: 1.6,
    color: tint
  })
  for (const f of [burst, cabin, seats, bonnet]) f.configure({ haze: 0 })
  flash.configure({ haze: 0.31 })
  flash.shadow.position.y = 0.014 - 0.67
  burst.shadow.position.y = 0.014 - 0.36
  const embers = [
    [-2.47, 1.1],
    [-1.35, -1.8],
    [2.73, 1.37],
    [0.31, 2.16]
  ].map(([x, z], i) => {
    const f = ctx.fire({
      preset: 'Campfire',
      width: 1.49 - i * 0.14,
      height: 1.8 - i * 0.18,
      seed: 113 + 31 * i,
      sparks: 55,
      light: false,
      wind: 0.23,
      smoke: 1.41,
      haze: 0,
      color: tint
    })
    f.position.set(x, 0.036, z)
    return f
  })
  const trails = streaks(
    ctx,
    ctx.debris,
    1970,
    `
    float age=max(.0,clock-ran.z*.44);
    float a=tau*ran.x;
    float speed=(1.7+6.7*ran.w)*(1.-exp(-age*2.11));
    vec3 ray=vec3(sin(a),0.,cos(a));
    head=vec3(1.1-2.1*ran.z,1.08+(ran.y*9.21-1.87)*age-4.14*age*age,.0)+speed*ray;
    tail=head-(ray+vec3(.0,.74*ran.y-1.7*age,.0))*(.076+.331*ran.w*ran.w);
    width=.004+.009*ran.y;
    alpha=smoothstep(.0,.1,age)*fall(.39,1.37,age)*smoothstep(.0,.12,head.y);
  `,
    hotTrail
  )
  return (t, s) => {
    const d = t - 0.96
    animate(d, s)
    eject(d)
    trails(d, s)
    const rise = smooth(-0.96, -0.29, d)
    const heat = Math.max(0, 1 - (s.wet ?? 0))
    const scale = (0.11 + 0.157 * rise + 0.74 * smooth(-0.1, 0.37, d)) * heat
    bonnet.position.set(1.328, 0.871 - 0.82 * smooth(0, 0.31, d), 0.14)
    bonnet.scale.set(Math.max(0.01, scale), Math.max(0.01, scale), Math.max(0.01, scale))
    bonnet.visible = scale > 0.02
    bonnet.seek(t * 1.14)
    flash.position.set(1.09, 0.67, -0.21)
    flash.seek(Math.max(0.0, d))
    flash.visible = d >= 0.0 && d < 4.6
    burst.position.set(-0.717, 0.36, -0.36)
    burst.seek(Math.max(0.0, d - 0.39))
    burst.visible = d >= 0.39 && d < 6.19
    cabin.position.set(-0.67, 0.05, 0.31)
    const front = (0.1 + 0.9 * smooth(0.46, 1.29, d)) * heat
    cabin.scale.setScalar(Math.max(0.001, front))
    cabin.visible = d > 0.39 && front > 0.02
    cabin.seek(t)
    seats.position.set(-1.72, 0.05, -0.35)
    seats.scale.setScalar(Math.max(0.001, front * 0.95))
    seats.visible = cabin.visible
    seats.seek(t * 1.07 + 0.6)
    for (let i = 0; i < embers.length; i++) {
      const f = embers[i],
        a = d - 0.67 - i * 0.12
      f.visible = a > 0 && heat > 0.02 && s.debris
      f.scale.setScalar(Math.max(0.001, smooth(0.0, 0.41, a) * heat))
      f.seek(t + i * 0.68)
    }
    const pulse = (d >= 0 ? Math.exp(-2.93 * d) : 0) + (d >= 0.39 ? 1.32 * Math.exp(-3.48 * (d - 0.39)) : 0)
    flare.position.x = 1.22 - 1.76 * smooth(0.12, 0.63, d) + 0.48 * smooth(0.83, 1.51, d)
    shine(flare, s, (0.161 + 26.84 * scale + 104 * pulse) * (0.94 + 0.073 * Math.sin(31 * t)))
    ctx.shake = Math.min(1, pulse * 0.68)
    ctx.warp = pulse * 0.35
  }
}
