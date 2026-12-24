import * as T from 'three'
import { installUmbra } from '../engine/umbra.js'
import { field } from '../engine/field.js'
import stored from '../assets/light.json'
import { group, rng } from '../engine/model.js'
import { duskSky } from '../engine/sky.js'
import { pipeline, FIRE } from '../engine/pipeline.js'
import { finishBakes } from '../engine/surfaces.js'
import { probes } from '../engine/probes.js'
import { walking } from '../engine/walk.js'
import { station } from '../station/index.js'
import { person, warmPerson } from '../body/man.js'
import { blasts } from './blast.js'
import { reactions } from './react.js'
import { FireEffect } from './effects/fire.js'
import { pose, TIME, beat, dip } from './path.js'
import { held, view, cutAt, stand, LAST } from './shots.js'
import { story, hash } from './story.js'
import { recorder } from './camera.js'

const { smoothstep: ss, clamp, lerp } = T.MathUtils
installUmbra()

const canvas = document.getElementById('view'),
  renderer = new T.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true
  })

renderer.outputColorSpace = T.SRGBColorSpace
renderer.toneMapping = T.ACESFilmicToneMapping
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFSoftShadowMap
renderer.info.autoReset = false
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(68, 16 / 9, 0.05, 2400)
cam.rotation.order = 'YXZ'

const A = (window.Aether = {
  small: false,
  version: BUILD,
  canvas,
  renderer,
  scene,
  cam,
  cfg: {},
  settings: [],
  mirrors: [],
  covering: [],
  props: new Map(),
  places: [],
  gpuTargets: new Set(),
  time: 0,
  playing: false,
  sunDirty: false,
  panes: [],
  TIME
})

A.object = (name, type, x, y, z, ry = 0) => {
  const g = group(scene, name, x, y, z, ry)
  g.body = group(g, name)
  g.userData = { class: type }
  A.props.set(name, g)
  return g
}

const TRAIL = [
  [10.15, -1.0, 0.62],
  [8.9, -0.6, 0.3],
  [7.5, -0.8, 0.17],
  [5.8, -0.32, 0.27],
  [4.2, -0.56, 0.2],
  [2.6, -0.12, 0.26],
  [1.0, -0.36, 0.26],
  [-0.2, -0.1, 0.46],
  [-1.05, -0.05, 0.86]
]

const line = new T.CatmullRomCurve3(TRAIL.map(p => new T.Vector3(p[0], 0, p[1])))

const dots = line.getSpacedPoints(19).map((p, i) => {
  const q = (i / 19) * (TRAIL.length - 1),
    k = Math.min(TRAIL.length - 2, Math.floor(q))
  return new T.Vector3(p.x, p.z, lerp(TRAIL[k][2], TRAIL[k + 1][2], q - k))
})

A.film = {
  uniforms: {
    fuelDots: { value: dots },
    fuelHead: { value: 0 },
    scorch: { value: Array.from({ length: 4 }, () => new T.Vector4(0, 0, 1, 0)) },
    charred: { value: 0 }
  },
  glsl: `  uniform vec3 fuelDots[20];
  uniform vec4 scorch[4];
  uniform float charred,fuelHead;
  float fuelEdge=9.;
  float fuelAt(vec2 p){
    fuelEdge=9.;
    if(p.x<-2.2||p.x>11.6||p.y<-2.6||p.y>1.5)return 0.;
    p+=.16*(vec2(fb(p*1.9+3.,4096.,4),fb(p*1.9+41.,4096.,4))-.5);
    float d=9.,h=fuelHead*19.;
    for(int i=0;i<19;i++){
      float f=float(i);
      if(f>=h)break;
      vec2 a=fuelDots[i].xy,b=fuelDots[i+1].xy-a;
      float t=min(clamp(dot(p-a,b)/dot(b,b),0.,1.),h-f);
      d=min(d,length(p-a-b*t)-mix(fuelDots[i].z,fuelDots[i+1].z,t)*min(1.,.42+(h-f-t)*.30));
    }
    return smoothstep(.030,-.030,fuelEdge=d+.13*(fb(p*5.3,4096.,4)-.5));
  }`,
  ground: `
  float fuel=fuelAt(p),scald=0.;
  for(int i=0;i<4;i++){
    if(scorch[i].w<=0.)continue;
    vec2 o=p-scorch[i].xy;
    float a=atan(o.y,o.x),r=length(o)/scorch[i].z;
    float spread=r*(1.+.35*(fb(vec2(a*2.2+9.,r*1.4),4096.,4)-.5))+.55*(fb(p*.9,4096.,5)-.5);
    scald=max(scald,scorch[i].w*smoothstep(1.08,.22,spread));
  }
  scald=max(scald,charred*smoothstep(.0,.9,fuel)*.9);
  burnt=scald;
  float film2=fb(p*1.15+vec2(fb(p*.6,4096.,3)*2.),4096.,4)*2.6+fuelEdge*7.,
    sheen=exp(-pow(abs(fuelEdge+.075)/.055,2.))*.8+.16*smoothstep(.52,.66,fb(p*.8+17.,4096.,3));
  vec3 oily=.5+.5*cos(6.283*(film2+vec3(0.,.33,.67)));
  ground=mix(ground,ground*.38+oily*vec3(.075,.060,.085)*sheen,fuel*(1.-charred)*.94);
  ground=mix(ground,vec3(.010,.009,.008)*(1.+1.5*a0.a),scald*.90);
  rough0=mix(rough0,.97,scald*.8);
`,
  hose: null
}

const creep = t => clamp(0.1 + (t - 24) * 0.0262, 0.05, 1)

export const power = t => {
  if (t >= TIME.boom + 0.05) return 0
  if (t >= TIME.power)
    return t < TIME.power + 0.25
      ? hash(Math.floor(t * 30) + 5) > 0.45
        ? 1.25
        : 0.1
      : hash(Math.floor(t * 30) + 3) > 0.82
        ? 0.35
        : 1.12
  if (t >= TIME.dark) return 0
  if (t > TIME.dark - 0.9) return hash(Math.floor(t * 30) + 3) > 0.5 ? 0.1 : 1.12
  if (t > 11.6 && t < 11.78) return hash(Math.floor(t * 30)) > 0.5 ? 0.45 : 1
  if (t > 55.0 && t < 55.45) return hash(Math.floor(t * 30) + 7) > 0.45 ? 0.18 : 1
  return 1
}

const say = t => {
  document.title = t
  console.log('film: ' + t)
}

async function open() {
  say('sky')
  const light = duskSky(A)
  pipeline(A)
  field(A)
  warmPerson(renderer)
  const types = {
    tanker: {
      label: 'Fuel tanker',
      effect: 'FuelTanker',
      object: 'Fuel tanker',
      offset: [-0.75, 0, 0],
      size: 1.62,
      strength: 1.9,
      scorch: 8.5,
      light: 1
    }
  }
  blasts(A, types)
  say('station')
  station(A)
  const put = (n, x, z, ry) => {
    const g = A.props.get(n)
    g.position.set(x, g.position.y, z)
    if (ry !== undefined) g.rotation.y = ry
  }
  put('Pickup', 7.5, -6.4, Math.PI / 2)
  put('Fuel tanker', 12.2, -2.4, 1.35)
  put('Yard light', 8.7, 7.2, 1.35)
  A.scorchUniform = A.film.uniforms.scorch
  scene.updateMatrixWorld(true)
  const S = story(A)
  reactions(A)
  await finishBakes(renderer)
  await A.develop?.()
  A.settings.push(['You', ['person', 'Body', 0, 1, 1, 1]])
  for (const [, ...rows] of A.settings) for (const [key, , , , , v] of rows) A.cfg[key] = v
  Object.assign(A.cfg, {
    shake: 0,
    grain: 0,
    vignette: 0.16,
    fireLight: 3.6,
    detail: 84,
    blastWind: -0.1,
    blastSmoke: 1,
    flicker: 0,
    blur: 0.8,
    exposure: 0.92
  })
  for (const g of A.props.values())
    g.userData.home = [...g.position.toArray(), ...g.rotation.toArray().slice(0, 3), ...g.scale.toArray()]
  const flames = dots
    .filter((_, i) => i % 2 === 1 || i < 3)
    .map((p, i) => {
      const big = i < 3,
        f = new FireEffect({
          preset: 'Campfire',
          width: big ? 2.7 : 1.7 + 0.5 * hash(i),
          height: big ? 1.8 : 0.85 + 0.55 * hash(i + 9),
          seed: i * 37 + 5,
          sparks: 26,
          light: false,
          wind: -0.18,
          smoke: 0.7,
          color: '#ff5b09',
          steps: 46
        })
      f.position.set(p.x, 0.015, p.y)
      f.userData = { s: dots.indexOf(p) / 19, k: hash(i + 3) }
      f.visible = false
      for (const o of [f.volume, f.particles]) o.layers.set(FIRE)
      scene.add(f)
      A.fire.effects.add(f)
      return f
    })
  const inside = [
    [-2.0, 0.76, -11.35, 2.3, 2.0, 76.2],
    [1.9, 0.7, -11.5, 2.6, 2.3, 76.9],
    [-4.4, 0.18, -11.6, 1.5, 2.3, 78.2],
    [4.3, 0.75, -11.6, 2.1, 1.9, 78.6],
    [-0.2, 3.72, -10.6, 3.4, 1.5, 80.5],
    [11.0, 0.25, -2.2, 5.6, 4.6, 74.9],
    [13.6, 0.3, -3.2, 3.6, 3.0, 75.6],
    [-6.75, 0.95, -13.9, 1.5, 1.5, 80.2],
    [-7.98, 0.17, -14.3, 1.0, 1.5, 80.6]
  ].map(([x, y, z, w, h, t0], i) => {
    const f = new FireEffect({
      preset: 'Campfire',
      width: w,
      height: h,
      seed: 900 + i * 71,
      sparks: 30,
      light: false,
      wind: 0.12,
      smoke: 0.9,
      color: '#ff5b09',
      steps: 50
    })
    f.position.set(x, y, z)
    f.userData = { t0, k: hash(i + 40) }
    f.visible = false
    for (const o of [f.volume, f.particles]) o.layers.set(FIRE)
    scene.add(f)
    A.fire.effects.add(f)
    return f
  })
  const glow = new T.PointLight(0xff8a3c, 0, 0, 2),
    blaze = new T.PointLight(0xff7a2c, 0, 26, 2),
    arc = new T.PointLight(0xbfd8ff, 0, 18, 2)
  scene.add(glow, blaze, arc)
  blaze.position.set(-0.6, 1.7, -10.2)
  const seeds = Array.from({ length: 1500 }, (_, i) => {
      const r = rng(i * 7919 + 13)
      return [r(), r(), r(), r(), r(), r()]
    }),
    o3 = new T.Object3D(),
    e = new T.Euler(),
    hue = new T.Color()
  const ash = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1.5, 2, 1),
    new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide }),
    1500
  )
  ash.frustumCulled = false
  ash.castShadow = ash.receiveShadow = false
  scene.add(ash)
  A.mirrorSkip(ash)
  const fallAsh = t => {
    const s = t - TIME.boom - 1.1
    ash.visible = s > 0
    if (!ash.visible) return
    seeds.forEach(([a, b, c, d, h, j], i) => {
      const born = j < 0.35 ? 2.5 * a * a : 1.2 + 8 * a,
        fall = 0.42 + 0.55 * c,
        x0 = -13.5 + 17 * b,
        z0 = -11 + 9.5 * h,
        y0 = j < 0.35 ? 3.5 + 3 * d : 5.2,
        age = s - born
      if (age < 0) {
        o3.scale.setScalar(0)
      } else {
        let y = y0 - fall * age
        const down = y < 0.004
        if (down) y = 0.004
        const k = Math.min(age, (y0 - 0.004) / fall)
        o3.position.set(
          x0 + 0.3 * k + 0.26 * Math.sin(k * 1.9 + a * 9),
          y,
          z0 + 0.1 * k + 0.22 * Math.cos(k * 1.6 + b * 9)
        )
        if (down) o3.rotation.set(-1.5 + 0.2 * a, a * 6, 0)
        else {
          e.set(k * (1.2 + 3 * a), k * 2.2 * b, k * 1.5 * c + a * 6)
          o3.quaternion.setFromEuler(e)
        }
        const w = (0.003 + 0.0065 * d ** 3) * ss(o3.position.distanceTo(cam.position), 0.7, 2.2)
        o3.scale.set(w, w, w)
      }
      o3.updateMatrix()
      ash.setMatrixAt(i, o3.matrix)
      const live = j < 0.42 ? clamp(1 - Math.max(0, age) / (2 + 4 * h), 0, 1) : 0,
        g = 0.03 + 0.05 * c
      ash.setColorAt(
        i,
        hue.setRGB(g * 1.25 + 9 * live ** 1.6, g + 2.7 * live ** 2.3, g * 0.9 + 0.5 * live ** 3)
      )
    })
    ash.instanceMatrix.needsUpdate = ash.instanceColor.needsUpdate = true
  }
  const parts = A.tankerParts,
    burn = new Map(),
    home = new Map(Object.values(parts).map(p => [p, [p.position.clone(), p.quaternion.clone()]]))
  A.light = () => light(A.cfg)
  A.light()
  walking(A)
  say('reflections')
  probes(A)
  for (const p of [parts.front, parts.low])
    p.traverse(m => {
      if (!m.isMesh || !m.material.isMeshStandardMaterial) return
      let c = burn.get(m.material)
      if (!c) {
        const s = m.material
        c = s.clone()
        c.defines = { ...s.defines }
        c.onBeforeCompile = s.onBeforeCompile
        c.customProgramCacheKey = s.customProgramCacheKey
        c.envMap = s.envMap
        c.userData = { ...s.userData, base: [s.color.clone(), s.roughness, s.metalness] }
        burn.set(s, c)
      }
      m.material = c
    })
  A.joinField()
  A.loadField(stored.light)
  A.field.sky0 = stored.sky
  await person(A)
  A.joinField()
  const scorchTruck = t => {
    const k = ss(t - TIME.boom, 0.03, 1.1)
    for (const [s, c] of burn) {
      const [col, r, m] = c.userData.base
      c.envMap = s.envMap
      c.color.copy(col).multiplyScalar(1 - 0.965 * k)
      c.roughness = lerp(r, 1, k)
      c.metalness = lerp(m, 0.1, k)
      c.envMapIntensity = (s.envMapIntensity ?? 1) * (1 - 0.8 * k)
    }
  }
  const wreck = t => {
    const d = t - TIME.boom
    for (const [p, [a, b]] of home) {
      p.position.copy(a)
      p.quaternion.copy(b)
    }
    parts.tank.visible = d <= 0
    scorchTruck(t)
    if (d <= 0) {
      parts.front.position.y += 0.0011 * Math.sin(t * 62) + 0.0006 * Math.sin(t * 97)
      return
    }
    const push = 1 - Math.exp(-2.1 * d),
      rock = Math.exp(-1.9 * d) * Math.sin(5.4 * d)
    e.set(0.1 * push + 0.1 * rock, -0.2 * push, -0.03 * push - 0.2 * Math.max(0, rock))
    parts.front.position.set(1.9 * push, 0.45 * Math.max(0, rock), 0.55 * push)
    parts.front.quaternion.setFromEuler(e)
    parts.low.rotation.z = 0.03 * rock
  }
  const hot = { value: 0 },
    torn = new T.MeshStandardMaterial({
      color: 0xb9bcbd,
      roughness: 0.46,
      metalness: 0.35,
      side: T.DoubleSide
    })
  torn.defines = { ...torn.defines, USE_UV: '' }
  torn.onBeforeCompile = s => {
    s.uniforms.hot = hot
    s.fragmentShader =
      `  uniform float hot;
  float th(vec2 p){
    vec3 q=fract(vec3(p.xyx)*.1031);
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float tn(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(th(i),th(i+vec2(1,0)),f.x),mix(th(i+vec2(0,1)),th(i+vec2(1,1)),f.x),f.y);
  }
  float tf(vec2 p){
    return tn(p)*.5+tn(p*2.1+7.)*.27+tn(p*4.3+3.)*.15+tn(p*9.1)*.08;
  }
`
      + s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
  vec2 tu=min(vUv,1.-vUv);
  float rim=min(tu.x,tu.y)-.075*tf(vUv*7.)-.03*step(.62,tn(vUv*19.));
  if(rim<0.)discard;
  float soot=smoothstep(.30,.68,tf(vUv*3.3+2.)+.25*smoothstep(.16,.0,rim)),
    scrape=smoothstep(.55,.9,tn(vec2(vUv.x*5.,vUv.y*130.)));
  diffuseColor.rgb*=mix(.62+.4*scrape,.07+.10*tf(vUv*21.),gl_FrontFacing?soot:max(.75,soot));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.085,.035),.5*smoothstep(.55,.75,tf(vUv*5.+30.)));`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.95,soot);'
        )
        .replace(
          '#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(6.,1.35,.16)*hot*(exp(-rim*34.)+.30*smoothstep(.62,.80,tf(vUv*4.+11.)));'
        )
  }
  A.person.inMirror = () => 0
  A.person.offMirror = () => {}
  const panes = []
  A.props.get('Shop').traverse(o => {
    if (o.isMesh && o.material.userData?.pane) panes.push(o)
  })
  const lit = new Set()
  scene.traverse(o => {
    if (o.isMesh)
      for (const m of [o.material].flat())
        if (m.emissive && m !== A.mat.signLit && [0xff3016, 0xffe9c4].includes(m.emissive.getHex()))
          lit.add(m)
  })
  const glowing = [...lit].map(m => [m, m.emissiveIntensity])
  let live = false,
    probed = -1
  const heat = new T.Vector3(),
    old = A.lamps
  A.lamps = c => {
    old(c)
    const g = (p, col, w, s) => {
      if (w > 0.001) A.glows.push({ at: p, color: col, power: w, size: s })
    }
    g(A.fireKey.position, A.fireKey.color, Math.min(9, 0.006 * A.fireKey.intensity), 2.4)
    g(glow.position, glow.color, 0.012 * glow.intensity, 0.9)
    g(blaze.position, blaze.color, 0.006 * blaze.intensity, 1.4)
    g(arc.position, arc.color, 0.05 * arc.intensity, 0.12)
  }
  A.first = true
  A.beforeDraw = () => {
    A.lamps(A.cfg)
    if (A.first) {
      for (const f of A.nearby) f(cam.position)
      A.sideGlass?.()
      for (const m of A.mirrors) if (m.see()) m.draw()
      A.mirrorPass()
    }
    if (A.cut) A.person.seen(cam, true)
    else A.person.unseen(cam)
  }
  A.world = (t, first) => {
    A.time = t
    A.first = first
    const P = power(t),
      c = A.cfg
    c.shopLightLevel = P
    c.canopyLight = c.signLight = c.yardLight = P
    for (const [m, k] of glowing) m.emissiveIntensity = k * c.signLight
    A.film.uniforms.fuelHead.value = creep(t)
    const p = view(t, A.cut)
    cam.position.copy(p.at)
    cam.rotation.set(p.pitch, p.yaw, p.roll, 'YXZ')
    cam.fov = p.fov
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    if (first) {
      S.phone(t)
      S.steam(t, cam.position, P)
      S.keys(t)
      S.drip(t)
      S.idle(t, cam.position)
    }
    S.light(t, P)
    S.sparks(t, S.end)
    const cab = t < TIME.boom ? 1 : 0
    S.cab.v = S.work.v = cab
    S.bulb.color.setRGB(1, 0.78, 0.5).multiplyScalar(0.04 + 26 * cab)
    S.dome.color.setRGB(1, 0.8, 0.52).multiplyScalar(0.04 + 5 * cab)
    if (first) fallAsh(t)
    arc.position.copy(S.end)
    arc.position.y -= 0.05
    arc.intensity = 34 * S.sparkGlow(t)
    arc.color.setHex(0xbfd8ff)
    if (t >= TIME.last) {
      arc.position.set(cam.position.x - 0.5, 2.35, cam.position.z - 1.15)
      arc.color.setHex(0xffc391)
      arc.intensity = lerp(7, 20, ss(t, TIME.last + 6, TIME.last + 10))
    }
    const f0 = (t - TIME.ignite) / (TIME.reach - TIME.ignite),
      front = f0 <= 0 ? -1 : f0 < 1 ? 0.05 + 0.95 * f0 ** 1.25 : 1 + 0.12 * (t - TIME.reach)
    let sum = 0
    heat.set(0, 0, 0)
    for (const f of flames) {
      const { s, k } = f.userData,
        q = 1 - s,
        age =
          front < 0
            ? -1
            : front >= 1
              ? t - TIME.reach + (1 - q) * 0.9
              : (front - q) * (TIME.reach - TIME.ignite) * 0.8,
        on = ss(age, 0, 0.34) * (1 + 0.35 * Math.exp(-6 * Math.max(0, age))) * (1 - 0.6 * ss(t, 78, 88) * k)
      f.visible = age > 0
      if (!f.visible) continue
      f.scale.setScalar(Math.max(0.001, on))
      f.seek(t * 1.25 + k * 9)
      const w = on * (s < 0.12 ? 2.2 : 1)
      sum += w
      heat.addScaledVector(f.position, w)
    }
    if (sum) heat.multiplyScalar(1 / sum)
    glow.position.set(heat.x, 1.45, heat.z)
    glow.intensity = sum * 9 * (0.88 + 0.12 * Math.sin(t * 31) + 0.08 * Math.sin(t * 47 + 1))
    let burning = 0
    for (const f of inside) {
      const u = t - f.userData.t0,
        on = ss(u, 0, 2.6)
      f.visible = u > 0
      if (!f.visible) continue
      const truck = f.position.x > 9
      f.scale.setScalar(Math.max(0.001, on))
      f.seek(t * (truck ? 0.62 : 1.15) + f.userData.k * 9)
      if (!truck) burning += on
    }
    blaze.intensity =
      burning
      * lerp(34, 15, ss(t, TIME.last - 0.5, TIME.last))
      * (0.86 + 0.1 * Math.sin(t * 23) + 0.08 * Math.sin(t * 39 + 2))
    A.film.uniforms.charred.value = ss(t, TIME.reach + 0.4, TIME.reach + 2.5)
    const b = t - (TIME.boom - 1.1)
    hot.value = Math.exp(-1.1 * Math.max(0, t - TIME.boom))
    for (const o of panes) o.visible = t < TIME.boom + 0.05
    A.shards.visible = t >= TIME.boom + 0.05
    if (b >= 0) {
      if (!live) {
        A.detonate('tanker', null, { paused: true, sound: false })
        live = true
        A.live().e.traverse(o => {
          if (o.name === 'Fuel tanker' && o.isGroup) A.rig = o
        })
        A.rig.traverse(o => {
          if (o.isMesh && o.material.side === T.DoubleSide && o.material.metalness > 0.5) o.material = torn
        })
        A.live().e.emitters[2].position.y = 1.8
      }
      const long = A.live().e.duration * 0.95,
        b1 =
          b < 4
            ? b
            : Math.min(
                long,
                4
                  + ((long - 4) * (1 - Math.exp(-(b - 4) / (long - 4))))
                    / (1 - Math.exp(-(TIME.end - TIME.boom + 1.1 - 4) / (long - 4)))
              )
      A.seekBlast(b1)
      A.rig.visible = b > 1.1
      A.rig.children[0].visible = A.rig.children[1].visible = false
      A.kick = 0
      A.glare *= 0.55
    } else if (live) {
      A.clearBlast()
      live = false
    }
    wreck(t)
    A.fire.active = front >= 0 || (live && !A.live().over) || burning > 0
    if (b < 1.1 && live) A.fireKey.intensity *= 0.8
    if (first && live) A.fireKey.shadow.needsUpdate = true
    const state = t < TIME.dark ? 0 : t < TIME.power ? 1 : t < TIME.boom ? 0 : 2
    if (first && state !== probed) {
      probed = state
      const v = [
        glow.intensity,
        arc.intensity,
        A.fireKey.intensity,
        c.canopyLight,
        c.shopLightLevel,
        c.signLight,
        c.yardLight
      ]
      glow.intensity = arc.intensity = 0
      A.fireKey.intensity = state === 2 ? 900 : 0
      c.canopyLight = c.shopLightLevel = c.signLight = c.yardLight = state === 0 ? 1 : 0
      A.probe()
      ;[
        glow.intensity,
        arc.intensity,
        A.fireKey.intensity,
        c.canopyLight,
        c.shopLightLevel,
        c.signLight,
        c.yardLight
      ] = v
      A.lamps(c)
    }
  }
  A.route = { pose, power, held }
  A.body = (t, dt) => {
    const p = pose(t)
    A.time = t
    cam.position.copy(p.at)
    cam.rotation.set(p.pitch, p.yaw, p.roll, 'YXZ')
    A.playing = true
    A.cfg.person = (t < TIME.boom && dip(t) < 0.34) || t >= TIME.last ? 1 : 0
    if (t >= TIME.last) {
      A.person.S.pin = LAST.who
      A.person.rec.value = stand(t)
    } else {
      A.person.S.pin = null
      A.person.rec.value = 1
      A.person.S.beat = beat(t)
    }
    A.movePerson(dt)
  }
  await recorder(A)
  say('compiling')
  A.solids()
  A.cut = null
  A.body(1, 1 / 30)
  A.world(1, true)
  A.stepField({}, 99)
  await A.warm()
  for (let i = 0; i < 7; i++) A.draw(0.03)
  for (const t of [60, TIME.reach - 0.2, TIME.boom + 0.3, TIME.last + 9.8]) {
    A.cut = cutAt(t)
    A.body(t, 1 / 30)
    A.world(t, true)
    A.draw(0.03)
  }
  A.ready = true
  say('ready')
}

open().catch(e => {
  console.error('FAIL', e)
  document.title = 'FAIL ' + e.message
  A.failed = e.message
})
