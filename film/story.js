import * as T from 'three'
import { box, soft, cyl, rod, curve, panel, mesh, batch, group, rng, basic, std } from '../engine/model.js'
import { sheet, plate, lathe, strut, bolt } from '../engine/shape.js'
import { print, centred } from '../station/print.js'
import { TIME } from './path.js'

const { smoothstep: ss, clamp, lerp } = T.MathUtils,
  PI = Math.PI,
  TAU = PI * 2

export const hash = n => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return s - Math.floor(s)
}

const noise3 = `
  float h3(vec3 p){
    p=fract(p*.1031);
    p+=dot(p,p.zyx+31.32);
    return fract((p.x+p.y)*p.z);
  }
  float n3(vec3 p){
    vec3 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
      mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);
  }`

function vapour(parent, x, y, z, w, h, { speed = 0.16, scale = 1, seed = 0, lean = 0 } = {}) {
  const u = { clock: { value: 0 }, rgb: { value: new T.Color() }, gain: { value: 1 } }
  const m = new T.ShaderMaterial({
    uniforms: u,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.CustomBlending,
    blendSrc: T.SrcAlphaFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    blendSrcAlpha: T.ZeroFactor,
    blendDstAlpha: T.OneFactor,
    vertexShader:
      'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;uniform float clock,gain;uniform vec3 rgb;${noise3}
  void main(){float y=v.y,x=(v.x-.5)*2.;x-=${lean.toFixed(2)}*y*y;float t=clock*${speed.toFixed(3)};
   vec2 q=vec2(x*${(w / h).toFixed(3)},y)*${(4.2 * scale).toFixed(2)};q.y-=t*${((4.2 * scale) / h).toFixed(3)};float warp=n3(vec3(q*.8,clock*.22+${seed}.))-.5;
   x+=warp*1.3*y+.35*sin(y*5.-clock*1.1+${seed}.)*y;float body=exp(-x*x/(.05+.55*y*y));
   float curl=n3(vec3(q.x*2.2+warp*2.6,q.y*1.25,clock*.35+${seed}.)),fine=n3(vec3(q.x*5.+warp*5.,q.y*2.6,clock*.5));
   float a=body*smoothstep(.28,.78,curl*.72+fine*.34)*smoothstep(0.,.10,y)*pow(1.-y,1.35);gl_FragColor=vec4(rgb,a*gain);}`
  })
  const o = mesh(parent, new T.PlaneGeometry(w, h).translate(0, h / 2, 0), m, x, y, z)
  o.castShadow = o.receiveShadow = false
  o.renderOrder = 4
  o.frustumCulled = false
  const p = new T.Vector3()
  o.face = c => {
    o.parent.updateWorldMatrix(true, false)
    p.copy(c).applyMatrix4(o.parent.matrixWorld.clone().invert())
    o.rotation.y = Math.atan2(p.x - o.position.x, p.z - o.position.z)
  }
  o.u = u
  return o
}

export function story(A) {
  const M = A.mat,
    { scene } = A,
    shop = A.props.get('Shop').body,
    truck = A.props.get('Fuel tanker').body,
    pick = A.props.get('Pickup').body,
    out = {}
  M.glassFront.userData.pane = M.glass.userData.pane = true
  {
    const p = group(shop, 'Telephone', -7.045, 1.52, 2.72, PI / 2),
      ivory = std(0xb9a988, 0.34),
      dark = std(0x16130f, 0.3)
    p.userData.articulated = true
    plate(p, M.oak, 0, -0.01, 0.008, 0.27, 0.38, 0.016, { r: 0.012, edge: 0.004 })
    const shape = [
      [-0.105, -0.135],
      [-0.112, 0.05],
      [-0.092, 0.128],
      [0.092, 0.128],
      [0.112, 0.05],
      [0.105, -0.135]
    ]
    sheet(
      p,
      ivory,
      [0, 0.03, 0.1, 0.2, 0.35, 0.5, 0.65, 0.8, 0.9, 0.97, 1],
      [0, 0.04, 0.12, 0.25, 0.45, 0.65, 0.82, 0.94, 1],
      (u, v) => {
        const a = (u - 0.5) * 2,
          b = v * 2 - 1,
          w = 0.106 - 0.012 * Math.max(0, b) ** 3,
          k = (1 - Math.abs(a) ** 7) ** 0.35 * (1 - Math.abs(b) ** 7) ** 0.35
        return [a * w, -0.005 + b * 0.135, 0.016 + k * (0.074 - 0.02 * Math.max(0, b) - 0.012 * Math.abs(a))]
      }
    )
    const d = group(p, '', 0, -0.028, 0.0885)
    d.rotation.x = -0.05
    mesh(
      d,
      new T.CircleGeometry(0.06, 56),
      print(
        512,
        512,
        (c, w) => {
          c.fillStyle = '#e9e2cc'
          c.fillRect(0, 0, w, w)
          for (let i = 0; i < 10; i++) {
            const a = PI * 0.32 - i * 0.5 - PI / 2 + PI * 0.1,
              x = w / 2 + w * 0.355 * Math.cos(a),
              y = w / 2 + w * 0.355 * Math.sin(a)
            centred(c, '' + ((i + 1) % 10), x, y + 4, 'bold 46px Arial', '#1b1816')
          }
        },
        { seed: 301, age: 0.3, rough: 0.35 }
      ),
      0,
      0,
      0.001
    ).castShadow = false
    const wheel = new T.Shape()
    wheel.absarc(0, 0, 0.0565, 0, TAU)
    for (let i = 0; i < 10; i++) {
      const a = PI * 0.5 - (PI * 0.32 - i * 0.5 + PI * 0.1) + PI,
        h = new T.Path(),
        x = 0.0398 * Math.cos(-(PI * 0.32 - i * 0.5 - PI / 2 + PI * 0.1)),
        y = 0.0398 * Math.sin(-(PI * 0.32 - i * 0.5 - PI / 2 + PI * 0.1))
      h.absarc(x, y, 0.0088, 0, TAU, true)
      wheel.holes.push(h)
    }
    const g = new T.ExtrudeGeometry(wheel, {
      depth: 0.0022,
      bevelEnabled: true,
      bevelSize: 0.0008,
      bevelThickness: 0.0008,
      bevelSegments: 2,
      curveSegments: 40
    })
    mesh(d, g, dark, 0, 0, 0.0045)
    lathe(
      d,
      M.chrome,
      [
        [0.06, 0.0],
        [0.0635, 0.002],
        [0.0635, 0.006],
        [0.0605, 0.008]
      ],
      0,
      0,
      0,
      56,
      'z'
    )
    mesh(
      d,
      new T.CircleGeometry(0.0215, 36),
      print(
        256,
        256,
        (c, w) => {
          c.fillStyle = '#efe7d2'
          c.fillRect(0, 0, w, w)
          centred(c, 'MESA', w / 2, 82, 'bold 42px Arial', '#1b1816')
          centred(c, '417', w / 2, 150, 'bold 66px Arial', '#a02a18')
          centred(c, 'EMERGENCY 911', w / 2, 206, 'bold 22px Arial', '#1b1816')
        },
        { seed: 302, age: 0.2 }
      ),
      0,
      0,
      0.0082
    ).castShadow = false
    strut(d, M.chrome, [0.046, -0.036, 0.009], [0.06, -0.044, 0.004], 0.006, 0.003)
    for (const e of [-1, 1]) {
      soft(p, ivory, e * 0.066, 0.122, 0.06, 0.03, 0.03, 0.06, 0.008)
      soft(p, dark, e * 0.066, 0.137, 0.08, 0.022, 0.01, 0.03, 0.004)
    }
    strut(p, M.chrome, [-0.02, 0.116, 0.062], [-0.02, 0.15, 0.082], 0.01, 0.004)
    strut(p, M.chrome, [0.02, 0.116, 0.062], [0.02, 0.15, 0.082], 0.01, 0.004)
    soft(p, ivory, 0, -0.15, 0.03, 0.045, 0.022, 0.03, 0.006)
    const swing = group(p, '', -0.055, -0.142, 0.045)
    swing.userData.articulated = true
    const len = 0.6,
      turns = 64,
      pts = []
    for (let i = 0; i <= turns * 10; i++) {
      const k = i / (turns * 10),
        a = k * turns * TAU,
        q = 0.0085 + 0.0012 * Math.sin(k * 9),
        y = -len * k ** 1.12,
        bow = 0.012 * Math.sin(k * PI)
      pts.push(new T.Vector3(q * Math.cos(a) + bow, y, q * Math.sin(a)))
    }
    mesh(swing, new T.TubeGeometry(new T.CatmullRomCurve3(pts), turns * 12, 0.0021, 6), dark).castShadow =
      false
    const hs = group(swing, '', 0, -len, 0)
    hs.rotation.order = 'YXZ'
    const grip = sheet(
      hs,
      ivory,
      20,
      18,
      (u, v) => {
        const a = u * TAU,
          y = -0.012 - 0.196 * v,
          b = Math.sin(v * PI),
          w = 0.0165 - 0.0035 * b,
          q = 0.0135 - 0.002 * b
        return [w * Math.cos(a), y, q * Math.sin(a) - 0.03 * b]
      },
      { closed: true }
    )
    for (const y of [-0.018, -0.202]) {
      const c = group(hs, '', 0, y, 0)
      c.rotation.x = y < -0.1 ? -0.3 : 0.3
      lathe(
        c,
        ivory,
        [
          [0, -0.02],
          [0.018, -0.019],
          [0.0265, -0.012],
          [0.03, 0.004],
          [0.0305, 0.02],
          [0.029, 0.027],
          [0.024, 0.029],
          [0, 0.0265]
        ],
        0,
        0,
        0,
        36,
        'z'
      )
      for (let i = 0; i < 13; i++) {
        const a = i * 2.4,
          q = 0.0052 * Math.sqrt(i)
        cyl(c, M.black, q * Math.cos(a), q * Math.sin(a), 0.0283, 0.0013, 0.001, 0.0013, 8).rotation.x =
          PI / 2
      }
    }
    lathe(
      hs,
      dark,
      [
        [0.004, 0.012],
        [0.006, -0.004],
        [0.01, -0.014]
      ],
      0,
      0,
      0,
      14
    )
    batch(p)
    batch(swing)
    out.phone = t => {
      const w = Math.max(0, t - 43),
        a = 0.3 * Math.exp(-w * 0.05) + (t > TIME.boom ? 0.34 * Math.exp(-(t - TIME.boom) * 0.09) : 0)
      swing.rotation.set(0.05 * Math.sin(t * 2.7 + 1) * Math.exp(-w * 0.05), 0, a * Math.sin(t * 3.45))
      hs.rotation.set(0.04 * Math.sin(t * 4.1), 0.9 * Math.sin(t * 0.83) + 0.4, 0.1 * a * Math.cos(t * 3.45))
    }
    const pad = group(p, '', 0.215, -0.02, 0.006)
    plate(pad, M.oak, 0, 0, 0, 0.13, 0.19, 0.01, { r: 0.006, edge: 0.002 })
    panel(
      pad,
      print(
        256,
        384,
        (c, w, h) => {
          c.fillStyle = '#eee7cf'
          c.fillRect(0, 0, w, h)
          c.fillStyle = '#9fb3bd'
          for (let i = 0; i < 11; i++) c.fillRect(14, 54 + i * 29, w - 28, 2)
          c.font = 'italic 30px Georgia'
          c.fillStyle = '#23303c'
          ;['tanker 5:30', '4200 gal', 'light # 8 - fix!', 'call Ray'].forEach((s, i) =>
            c.fillText(s, 20, 48 + i * 58)
          )
        },
        { seed: 303, age: 0.25 }
      ),
      0,
      -0.004,
      0.0066,
      0.108,
      0.158
    ).castShadow = false
  }
  {
    const c = group(shop, 'Coffee', -5.86, 1.123, 1.79),
      cup = std(0xe6dfcc, 0.2)
    c.userData.articulated = true
    c.rotation.y = 0.8
    lathe(
      c,
      cup,
      [
        [0, 0.004],
        [0.03, 0.003],
        [0.034, 0.0],
        [0.036, 0.004],
        [0.0385, 0.02],
        [0.0405, 0.05],
        [0.041, 0.08],
        [0.0425, 0.092],
        [0.0418, 0.0945],
        [0.0396, 0.092],
        [0.038, 0.08],
        [0.0372, 0.05],
        [0.035, 0.02],
        [0.03, 0.01],
        [0, 0.009]
      ],
      0,
      0,
      0,
      56
    )
    curve(
      c,
      cup,
      [
        [0.0395, 0.078, 0],
        [0.058, 0.08, 0],
        [0.069, 0.064, 0],
        [0.066, 0.04, 0],
        [0.052, 0.026, 0],
        [0.038, 0.026, 0]
      ],
      0.0052,
      40,
      12
    )
    for (const y of [0.066, 0.071])
      lathe(
        c,
        M.shellTeal,
        [
          [0.0409, y - 0.0012],
          [0.0413, y],
          [0.0409, y + 0.0012]
        ],
        0,
        0,
        0,
        48
      ).castShadow = false
    const brew = mesh(c, new T.CircleGeometry(0.0378, 40).rotateX(-PI / 2), std(0x140a05, 0.06), 0, 0.078, 0)
    brew.castShadow = false
    const ring = panel(
      c,
      print(
        256,
        256,
        (k, w) => {
          k.strokeStyle = 'rgba(74,42,18,.55)'
          k.lineWidth = 7
          k.beginPath()
          k.arc(w / 2, w / 2, 88, 0.4, 5.6)
          k.stroke()
          k.lineWidth = 3
          k.beginPath()
          k.arc(w / 2 + 3, w / 2 + 2, 95, 2, 4.2)
          k.stroke()
        },
        { clear: true, age: 0 }
      ),
      -0.085,
      0.0012,
      0.035,
      0.11,
      0.11,
      0,
      -PI / 2
    )
    ring.renderOrder = 2
    soft(c, M.chrome, -0.01, 0.0045, 0.078, 0.095, 0.003, 0.007, 0.0014, 0.35)
    const bowl = mesh(c, new T.SphereGeometry(0.013, 18, 10), M.chrome, 0.04, 0.0058, 0.062)
    bowl.scale.set(1.35, 0.32, 0.92)
    for (const [x, z, r] of [
      [0.095, 0.05, 0.4],
      [0.115, -0.02, 1.7]
    ])
      soft(c, M.paper, x, 0.0022, z, 0.062, 0.0036, 0.036, 0.0012, r).castShadow = false
    batch(c)
    const s1 = vapour(c, 0, 0.08, 0, 0.13, 0.3, { speed: 0.085, scale: 1.1, seed: 3, lean: 0.25 }),
      s2 = vapour(c, 0.004, 0.082, 0.004, 0.1, 0.22, { speed: 0.11, scale: 1.5, seed: 11, lean: -0.2 })
    out.steam = (t, cam, shopLight) => {
      for (const [s, g] of [
        [s1, 0.62],
        [s2, 0.5]
      ]) {
        s.face(cam)
        s.u.clock.value = t + 40
        s.u.rgb.value.setRGB(0.92, 0.89, 0.8).multiplyScalar(0.05 + 0.95 * shopLight)
        s.u.gain.value = g
      }
    }
  }
  {
    A.pickupDoor.rotation.y = -1.08
    const k = group(pick, 'Keys', 0.638, 0.968, -0.638)
    k.userData.articulated = true
    cyl(k, M.chrome, 0, 0, 0, 0.014, 0.016, 0.014, 20).rotation.z = PI / 2 + 0.5
    soft(k, M.chrome, -0.018, -0.004, 0, 0.026, 0.02, 0.0024, 0.0008)
    const f = group(k, '', -0.03, -0.008, 0)
    mesh(f, new T.TorusGeometry(0.0125, 0.0011, 8, 30), M.chrome, 0, -0.011, 0).rotation.y = 0.5
    for (const [a, l] of [
      [0.32, 0.046],
      [-0.12, 0.042]
    ]) {
      const q = group(f, '', 0, -0.022, 0)
      q.rotation.set(a * 0.5, a * 2, a)
      soft(q, M.brass, 0, -0.01, 0, 0.02, 0.02, 0.0022, 0.0008)
      soft(q, M.brass, 0, -0.02 - l / 2, 0, 0.0085, l, 0.002, 0.0006)
    }
    const tag = group(f, '', 0, -0.022, 0.004)
    tag.rotation.set(0.1, 0.7, -0.05)
    soft(
      tag,
      std(0xc42a1a, 0.5, 0, { emissive: 0xc42a1a, emissiveIntensity: 0.05 }),
      0,
      -0.036,
      0,
      0.028,
      0.05,
      0.004,
      0.0015
    )
    const face = panel(
      tag,
      print(
        128,
        224,
        (c, w, h) => {
          c.fillStyle = '#9c2618'
          c.fillRect(0, 0, w, h)
          centred(c, 'RAY', w / 2, h * 0.4, 'bold 46px Arial', '#f2ead6')
          centred(c, 'MESA', w / 2, h * 0.68, 'bold 26px Arial', '#f2ead6')
        },
        { seed: 305, age: 0.6 }
      ),
      0,
      -0.036,
      0.0024,
      0.025,
      0.045
    )
    face.castShadow = false
    Object.assign(face.material, { emissiveMap: face.material.map, emissiveIntensity: 0.05 }).emissive.set(
      0xffffff
    )
    out.keys = t => {
      f.rotation.set(0.1 * Math.sin(t * 3.1), 0, 0.13 * Math.sin(t * 2.6 + 0.4) + 0.05 * Math.sin(t * 6.1))
    }
    const dome = basic(0xffffff),
      lens = soft(pick, dome, -0.05, 1.688, 0, 0.1, 0.012, 0.07, 0.005)
    lens.castShadow = false
    soft(pick, M.chrome, -0.05, 1.695, 0, 0.118, 0.01, 0.086, 0.004)
    out.dome = dome
    const lit = { v: 1 }
    out.cab = lit
    A.lamp(pick, 'cab', -0.05, 1.6, 0, {
      rgb: [1, 0.8, 0.52],
      power: 4.2,
      reach: 5,
      near: 0.03,
      wide: 80,
      level: () => lit.v
    })
  }
  {
    const h = group(truck, 'Hose')
    h.userData.articulated = true
    const line = std(0x15130f, 0.62),
      Q = -1.23
    const pts = [
        [Q, 0.655, -0.955],
        [Q, 0.65, -1.05],
        [Q - 0.01, 0.56, -1.17],
        [Q - 0.03, 0.3, -1.25],
        [Q - 0.06, 0.1, -1.36],
        [Q - 0.16, 0.056, -1.56],
        [Q - 0.42, 0.054, -1.78],
        [Q - 0.74, 0.054, -1.74],
        [Q - 0.86, 0.054, -1.48],
        [Q - 0.66, 0.056, -1.28],
        [Q - 0.34, 0.058, -1.4],
        [Q - 0.2, 0.06, -1.72],
        [Q - 0.36, 0.058, -2.05],
        [Q - 0.62, 0.056, -2.22]
      ],
      c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))),
      N = 420,
      fr = c.computeFrenetFrames(N, false)
    sheet(
      h,
      line,
      N,
      14,
      (u, v) => {
        const i = Math.min(N, Math.round(u * N)),
          p = c.getPointAt(u),
          a = v * TAU,
          r = 0.046 + 0.0028 * Math.sin(u * c.getLength() * 310)
        return [
          p.x + r * (fr.normals[i].x * Math.cos(a) + fr.binormals[i].x * Math.sin(a)),
          p.y + r * (fr.normals[i].y * Math.cos(a) + fr.binormals[i].y * Math.sin(a)),
          p.z + r * (fr.normals[i].z * Math.cos(a) + fr.binormals[i].z * Math.sin(a))
        ]
      },
      { closed: true }
    )
    const end = group(h, '', Q - 0.66, 0.062, -2.245)
    end.rotation.y = Math.atan2(-0.26, -0.17)
    lathe(
      end,
      M.brass,
      [
        [0.044, -0.1],
        [0.055, -0.095],
        [0.055, -0.02],
        [0.066, -0.016],
        [0.066, 0.03],
        [0.06, 0.04],
        [0.052, 0.04],
        [0.048, 0.0]
      ],
      0,
      0,
      0,
      32,
      'z'
    )
    for (const e of [-1, 1]) strut(end, M.brass, [e * 0.066, 0, 0.01], [e * 0.105, 0, -0.05], 0.016, 0.01)
    lathe(
      h,
      M.brass,
      [
        [0.05, -0.06],
        [0.066, -0.055],
        [0.068, 0.035],
        [0.058, 0.045]
      ],
      Q,
      0.655,
      -1.0,
      32,
      'z'
    )
    batch(h)
    const wet = std(0xb8b09a, 0.05, 0, { transparent: true, opacity: 0.62, depthWrite: false }),
      n = 150,
      drops = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), wet, n)
    drops.frustumCulled = false
    drops.castShadow = false
    h.add(drops)
    const o = new T.Object3D()
    out.drip = t => {
      for (let i = 0; i < n; i++) {
        const k = hash(i + 1),
          fall = 0.355,
          main = i < 110,
          age = ((((i / 110 + t * (main ? 2.8 : 1.3 + k)) % 1) + 1) % 1) * fall,
          vx = main ? 0.02 * Math.sin(i * 2.1 + Math.floor(t * 2.8 + i / 110)) : (k - 0.5) * 0.9,
          vz = main ? -0.05 : -0.25 - 0.5 * hash(i + 50)
        o.position.set(Q + 0.012 + vx * age, 0.592 - 4.9 * age * age, -1.0 + vz * age)
        const w = main ? 0.0042 * (0.75 + 0.5 * k) : 0.0026
        o.scale.set(w, w * (1.2 + age * 16), w)
        if (o.position.y < 0.004) o.scale.setScalar(0)
        o.updateMatrix()
        drops.setMatrixAt(i, o.matrix)
      }
      drops.instanceMatrix.needsUpdate = true
    }
    {
      const w = group(truck, 'Work lamp', -1.02, 1.62, -1.32)
      w.userData.articulated = true
      w.rotation.set(-0.25, 0.3, 0.12)
      const bulb = basic(0xffffff),
        B = mesh(w, new T.SphereGeometry(0.026, 20, 14), bulb, 0, -0.045, 0)
      B.scale.y = 1.5
      B.castShadow = false
      lathe(
        w,
        M.black,
        [
          [0, 0.135],
          [0.013, 0.132],
          [0.017, 0.1],
          [0.016, 0.04],
          [0.026, 0.03],
          [0.028, 0.008],
          [0.02, 0]
        ],
        0,
        0,
        0,
        22
      )
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU,
          p = r => [0.044 * Math.cos(a) * r, 0, 0.044 * Math.sin(a) * r]
        curve(
          w,
          M.chrome,
          [
            [p(0.6)[0], 0.005, p(0.6)[2]],
            [p(1)[0], -0.03, p(1)[2]],
            [p(1)[0], -0.085, p(1)[2]],
            [p(0.45)[0], -0.118, p(0.45)[2]],
            [0, -0.124, 0]
          ],
          0.0016,
          18,
          6
        ).castShadow = false
      }
      for (const y of [-0.03, -0.075])
        mesh(w, new T.TorusGeometry(0.0445, 0.0014, 6, 30).rotateX(PI / 2), M.chrome, 0, y, 0).castShadow =
          false
      curve(
        w,
        M.chrome,
        [
          [0, 0.13, 0],
          [0, 0.165, 0],
          [0.01, 0.185, 0.02],
          [0.004, 0.17, 0.045]
        ],
        0.0024,
        18,
        7
      ).castShadow = false
      curve(
        truck,
        M.black,
        [
          [-1.02, 1.75, -1.35],
          [-0.9, 1.58, -1.31],
          [-0.62, 1.3, -1.22],
          [-0.25, 1.42, -1.12],
          [0.1, 1.3, -1.02]
        ],
        0.0055,
        50,
        8
      ).castShadow = false
      const on = { v: 1 }
      out.work = on
      out.bulb = bulb
      A.lamp(w, 'cab', 0, -0.05, 0, {
        dir: [0, -1, 0],
        rgb: [1, 0.78, 0.5],
        power: 7.5,
        reach: 9,
        near: 0.06,
        wide: 82,
        level: () => on.v
      })
    }
    const puffs = [-1, 1].map((s, i) =>
      vapour(truck, 0.62, 3.22, s * 0.985, 0.9, 2.2, { speed: 0.75, scale: 0.8, seed: 20 + i, lean: -0.5 })
    )
    out.idle = (t, cam) => {
      const on = t < TIME.boom
      h.visible = on
      puffs.forEach(p => {
        p.visible = on
        p.face(cam)
        p.u.clock.value = t
        p.u.rgb.value.setRGB(0.055, 0.052, 0.055)
        p.u.gain.value = 0.42
      })
    }
  }
  {
    const { hang, body, bulbs } = A.looseLight,
      can = A.props.get('Canopy').body,
      at = new T.Vector3(),
      COOL = new T.Color(0.8, 1, 0.94)
    const mine = A.field.lamps.filter(
      l => l.group === 'canopy' && Math.abs(l.p.z) < 0.1 && Math.abs(l.p.x - 5.67) < 0.5
    )
    if (mine.length !== 2) throw Error('loose lamps ' + mine.length)
    for (const l of mine) {
      l.p.x -= 5.673
      l.p.y -= 4.78
      l.node = body
    }
    let level = 1
    Object.defineProperty(A.canopyTubes.level, 7, { get: () => level, set() {} })
    const X = hang.position.x + 1.26,
      Y = hang.position.y + 0.05,
      cable = new T.Mesh(new T.BufferGeometry(), M.black),
      stub = new T.Mesh(new T.BufferGeometry(), M.black)
    can.add(cable, stub)
    const end = new T.Vector3()
    for (const [dx, dz] of [
      [0, -0.05],
      [0, 0.05]
    ])
      curve(
        can,
        M.black,
        [
          [X + dx, Y + 0.01, dz],
          [X + dx + 0.01, Y - 0.05, dz * 1.2],
          [X + dx - 0.03, Y - 0.11, dz * 1.9]
        ],
        0.003,
        10,
        6
      )
    out.end = at
    out.light = (t, power) => {
      const w = t - TIME.spark - 0.06,
        b = t - TIME.boom - 0.03
      let a = -0.56 - 0.022 * Math.sin(t * 1.9) - 0.01 * Math.sin(t * 4.3)
      if (w > 0) {
        const s = Math.min(1, w / 0.2)
        a =
          lerp(a, -1.38, s * s) - (w > 0.2 ? 0.3 * Math.exp(-1.7 * (w - 0.2)) * Math.sin((w - 0.2) * 6.2) : 0)
      }
      if (b > 0) a += 0.55 * Math.exp(-0.9 * b) * Math.sin(b * 5.1)
      hang.rotation.set(b > 0 ? 0.35 * Math.exp(-0.8 * b) * Math.sin(b * 4) : 0, 0, a)
      hang.updateMatrixWorld(true)
      const f = Math.floor(t * 30),
        slow = Math.sin(t * 2.3) + Math.sin(t * 3.7 + 1) + Math.sin(t * 0.9 + 2)
      level =
        slow > 1.1 ? 0.05 : hash(f * 3 + 1) > 0.24 ? 0.92 + 0.14 * hash(f) : hash(f + 9) > 0.5 ? 0.1 : 0.45
      if (t > 11.55 && t < 11.75) level = f % 2 ? 1.6 : 0.03
      if (w > -0.05) level = w < 0.35 ? (hash(f + 77) > 0.5 ? 1.9 : 0) : 0
      for (const m of bulbs)
        m.material.color.copy(COOL).multiplyScalar(0.035 + 16 * A.cfg.canopyLight * level)
      for (const l of mine) l.dirty = true
      end
        .set(1.25, -0.02, 0)
        .applyMatrix4(body.matrixWorld.clone().multiply(new T.Matrix4().makeTranslation(-0.62, 0.05, 0)))
      at.copy(end)
      const L = can.worldToLocal(end.clone())
      const snapped = w > 0,
        p = snapped
          ? [
              [X, Y, 0],
              [X + 0.03, Y - 0.14, 0.02],
              [X + 0.01 + 0.06 * Math.sin(t * 7) * Math.exp(-w), Y - 0.34, 0.03]
            ]
          : [
              [X, Y, 0],
              [X + 0.05, Y - 0.12, 0.01],
              [lerp(X, L.x, 0.6) + 0.06, lerp(Y, L.y, 0.62), 0.02],
              [L.x + 0.02, L.y + 0.03, 0]
            ]
      cable.geometry.dispose()
      cable.geometry = new T.TubeGeometry(
        new T.CatmullRomCurve3(p.map(q => new T.Vector3(...q))),
        20,
        0.0052,
        7
      )
    }
    stub.visible = false
  }
  {
    const n = 520,
      m = basic(0xffffff, { toneMapped: true }),
      s = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), m, n)
    s.frustumCulled = false
    s.castShadow = s.receiveShadow = false
    scene.add(s)
    const o = new T.Object3D(),
      v = new T.Vector3(),
      z = new T.Vector3(0, 0, 1),
      hue = new T.Color()
    const bursts = [
        [11.62, 40, 0.7],
        [TIME.spark, 150, 1],
        [TIME.spark + 0.16, 120, 1.15],
        [TIME.spark + 0.42, 130, 1.2],
        [TIME.spark + 0.66, 80, 1]
      ],
      src = bursts.map(() => null)
    A.mirrorSkip(s)
    out.sparks = (t, from) => {
      let i = 0
      bursts.forEach(([t0, c, k], b) => {
        for (let j = 0; j < c; j++, i++) {
          const r = q => hash(i * 7.3 + q * 31.7),
            age = t - t0 - 0.1 * r(1),
            life = 0.45 + 0.85 * r(2)
          if (age < 0 || age > life) {
            o.scale.setScalar(0)
            o.updateMatrix()
            s.setMatrixAt(i, o.matrix)
            continue
          }
          const p0 = src[b] || (src[b] = from.clone()),
            a = r(3) * TAU,
            sp = (1 + 3.4 * r(4) ** 2) * k,
            vx = Math.cos(a) * sp * 0.8,
            vz = Math.sin(a) * sp * 0.8,
            vy = 1.6 * r(5) * k - 0.3,
            H = p0.y - 0.01,
            g = 9.81,
            land = (vy + Math.sqrt(vy * vy + 2 * g * H)) / g
          let y,
            vyy,
            x = age
          if (age < land) {
            y = H + vy * age - (g / 2) * age * age
            vyy = vy - g * age
          } else {
            const w = age - land,
              vb = (g * land - vy) * 0.32
            y = Math.max(0.004, vb * w - (g / 2) * w * w)
            vyy = vb - g * w
            x = land + w * 0.5
          }
          o.position.set(p0.x + vx * x, y + 0.01, p0.z + vz * x)
          v.set(vx, vyy, vz)
          const fast = v.length()
          o.quaternion.setFromUnitVectors(z, v.normalize())
          const w = 0.0022 + 0.0022 * r(6)
          o.scale.set(w, w, Math.max(w, fast * 0.014))
          o.updateMatrix()
          s.setMatrixAt(i, o.matrix)
          const h = 1 - age / life
          s.setColorAt(i, hue.setRGB(26 * h ** 1.2, 9.5 * h ** 2, 2.6 * h ** 3.2))
        }
      })
      s.visible = i > 0 && bursts.some(([t0]) => t >= t0 && t < t0 + 1.5)
      s.instanceMatrix.needsUpdate = true
      if (s.instanceColor) s.instanceColor.needsUpdate = true
    }
    out.sparkGlow = t => {
      let g = 0
      for (const [t0, , k] of bursts) {
        const u = t - t0
        if (u >= 0) g += k * Math.exp(-9 * u)
      }
      return g * (0.6 + 0.4 * hash(Math.floor(t * 60)))
    }
  }
  return out
}
