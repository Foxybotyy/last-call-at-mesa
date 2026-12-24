import * as T from 'three'
import { rng, clamp } from '../engine/model.js'
import { patch } from '../engine/surfaces.js'

const hash = n => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return s - Math.floor(s)
}

export function glass(A) {
  const shop = A.props.get('Shop'),
    r = rng(5150),
    pos = [],
    nor = [],
    mid = [],
    seed = []
  for (const p of A.panes) {
    const nx = Math.max(3, Math.round(p.w / 0.15)),
      ny = Math.max(3, Math.round(p.h / 0.17)),
      pts = [],
      c = Math.cos(p.ry),
      s = Math.sin(p.ry)
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const u = (i / nx - 0.5) * p.w + (i && i < nx ? (r() - 0.5) * 0.12 : 0),
          v = (j / ny - 0.5) * p.h + (j && j < ny ? (r() - 0.5) * 0.13 : 0)
        pts.push([p.x + c * u, p.y + v, p.z - s * u])
      }
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const a = j * (nx + 1) + i,
          b = a + 1,
          d = a + nx + 1,
          e = d + 1
        for (const t of r() > 0.5
          ? [
              [a, b, e],
              [a, e, d]
            ]
          : [
              [a, b, d],
              [b, e, d]
            ]) {
          const m = [0, 1, 2].map(k => (pts[t[0]][k] + pts[t[1]][k] + pts[t[2]][k]) / 3),
            q = [r(), r(), r(), r()]
          for (const k of t) {
            pos.push(...pts[k])
            nor.push(s, 0, c)
            mid.push(...m)
            seed.push(...q)
          }
        }
      }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3))
  g.setAttribute('centre', new T.Float32BufferAttribute(mid, 3))
  g.setAttribute('seed', new T.Float32BufferAttribute(seed, 4))
  const u = { boom: { value: new T.Vector4(0, 0, 0, -1) }, strength: { value: 0 } }
  const m = new T.MeshStandardMaterial({
    color: 0x9fb6b0,
    roughness: 0.03,
    metalness: 0,
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    envMapIntensity: 1.5
  })
  patch(m, 'shards', s => {
    Object.assign(s.uniforms, u)
    s.vertexShader =
      `  attribute vec3 centre;
  attribute vec4 seed;
  uniform vec4 boom;
  uniform float strength;
  varying float loose;
  mat3 spin(vec3 a,float t){
    float c=cos(t),s=sin(t),k=1.-c;
    return mat3(c+a.x*a.x*k,a.x*a.y*k+a.z*s,a.x*a.z*k-a.y*s,a.y*a.x*k-a.z*s,c+a.y*a.y*k,a.y*a.z*k+a.x*s,
      a.z*a.x*k+a.y*s,a.z*a.y*k-a.x*s,c+a.z*a.z*k);
  }
`
      + s.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
  vec3 wc=(modelMatrix*vec4(centre,1.)).xyz,away=wc-boom.xyz;
  float far=length(away);
  away/=max(far,.01);
  float push=strength/(1.+.014*far*far),age=boom.w-far/340.-seed.w*.07;
  mat3 turn=mat3(1.);
  vec3 place=centre;
  loose=0.;
  if(age>0.&&push>.10+.13*seed.x){
    loose=1.;
    vec3 v=(away*(1.5+13.*seed.y*seed.y)*min(1.5,push*1.4)+vec3(0.,1.1+2.6*seed.z,0.)
      +(vec3(seed.x,seed.y,seed.w)-.5)*2.6)*mat3(modelMatrix);
    float drop=wc.y-.19,land=(v.y+sqrt(v.y*v.y+19.62*max(0.,drop)))/9.81,t=min(age,land);
    place+=vec3(v.x,0.,v.z)*(1.-exp(-.5*t))/.5;
    place.y+=v.y*t-4.905*t*t;
    vec3 axis=normalize(seed.xyz-.48);
    turn=spin(axis,t*(5.+15.*seed.z));
    if(age>=land){
      turn=mat3(1.,0.,0.,0.,0.,1.,0.,-1.,0.)*spin(vec3(0.,0.,1.),seed.x*6.3);
      place.y+=.004+.012*seed.y;
    }
  }
  objectNormal=turn*objectNormal;`
        )
        .replace('#include <begin_vertex>', 'vec3 transformed=place+turn*(position-centre);')
    s.fragmentShader =
      'varying float loose;\n'
      + s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
  float face=abs(dot(normalize(vViewPosition),normal)),film=.06+.94*pow(1.-face,5.);
  diffuseColor.a=mix(.13,.42,loose)+(1.-.13)*film;
  outgoingLight=mix(outgoingLight,totalSpecular*1.6+totalDiffuse*mix(.25,1.,loose),.8);
#include <opaque_fragment>`
      )
  })
  const shards = new T.Mesh(g, m)
  shards.name = 'Shop glass'
  shards.frustumCulled = false
  shards.renderOrder = 3
  shop.body.add(shards)
  A.shards = shards
  A.mirrorSkip(shards)
  return b => {
    if (!b) {
      u.boom.value.w = -1
      u.strength.value = 0
      return
    }
    u.boom.value.set(b.origin.x, b.origin.y, b.origin.z, b.since)
    u.strength.value = b.strength
  }
}

export function reactions(A) {
  const breakGlass = glass(A),
    p = new T.Vector3(),
    d = new T.Vector3(),
    q = new T.Quaternion(),
    axis = new T.Vector3(),
    up = new T.Vector3(0, 1, 0)
  const list = []
  const add = (match, kind, mass, h = 0.5) => {
    for (const [n, g] of A.props)
      if (match.test(n))
        list.push({
          g,
          kind,
          mass,
          h,
          k: hash(n.length * 7 + n.charCodeAt(n.length - 1) * 3 + n.charCodeAt(0))
        })
  }
  add(/^Pickup|^Coupe$/, 'car', 1.35, 0.7)
  add(/^Ice box/, 'car', 2.4, 0.8)
  add(/^Trash can|^Bench/, 'fly', 0.42, 0.43)
  add(/^Oil drum/, 'fly', 0.62, 0.44)
  add(/^Pump/, 'topple', 1.25, 0.9)
  add(/^Roadside sign|^Joshua|^Power pole/, 'sway', 1)
  add(/^Canopy$/, 'shudder', 1)
  function still(o) {
    o.g.body.position.set(0, 0, 0)
    o.g.body.quaternion.identity()
  }
  function move(o, b) {
    const { g, kind, mass, k, h } = o,
      body = g.body
    p.copy(g.position)
    p.y += h
    const t = b ? b.arrival(p) : -1
    if (t <= 0 || A.live()?.target === g) {
      still(o)
      return
    }
    const far = Math.max(0.5, p.distanceTo(b.origin)),
      push = b.push(p) / mass
    d.copy(p).sub(b.origin)
    d.y = 0
    if (d.lengthSq() < 0.01) d.set(1, 0, 0)
    d.normalize().applyAxisAngle(up, -g.rotation.y)
    axis.set(d.z, 0, -d.x)
    body.position.set(0, 0, 0)
    body.quaternion.identity()
    if (kind === 'car') {
      const j = Math.min(2.2, push * 1.5),
        lean = 0.17 * j * Math.exp(-2.1 * t) * Math.sin(8.6 * t)
      body.quaternion.setFromAxisAngle(axis, lean)
      body.position.addScaledVector(d, 0.55 * Math.max(0, j - 0.25) * (1 - Math.exp(-4.5 * t)))
      body.position.y = Math.abs(lean) * 0.42
      q.setFromAxisAngle(up, (k - 0.5) * 0.22 * Math.max(0, j - 0.3) * (1 - Math.exp(-4 * t)))
      body.quaternion.premultiply(q)
    } else if (kind === 'sway' || kind === 'shudder') {
      const a = kind === 'sway' ? 0.034 : 0.004
      body.quaternion.setFromAxisAngle(
        axis,
        a * Math.min(2, push * 2.2 + 0.15) * Math.exp(-0.75 * t) * Math.sin((kind === 'sway' ? 4.6 : 21) * t)
      )
    } else {
      if (push < (kind === 'fly' ? 0.16 : 0.3)) {
        body.quaternion.setFromAxisAngle(axis, 0.12 * push * Math.exp(-3 * t) * Math.sin(13 * t))
        return
      }
      const v = kind === 'fly' ? Math.min(17, 9 * push + 1.5) : Math.min(2.4, 1.2 * push),
        vy = kind === 'fly' ? Math.min(9, 5.5 * push + 1) : Math.min(3.4, 1.5 * push)
      const land = (2 * vy) / 9.81,
        air = Math.min(t, land),
        roll = Math.max(0, t - land),
        slide = 0.42 * (1 - Math.exp(-2.4 * roll))
      body.position
        .addScaledVector(d, v * (air * 0.78 + slide))
        .add(axis.clone().multiplyScalar((k - 0.5) * v * 0.35 * (air + slide)))
      const turns = kind === 'fly' ? Math.PI / 2 + Math.PI * Math.round(1 + v * 0.16) : Math.PI / 2,
        s = clamp(t / (land + 0.32), 0, 1),
        ease = s * s * (3 - 2 * s)
      const angle = turns * ease,
        settle = 0.11 * Math.exp(-5 * roll) * Math.sin(16 * roll) * (roll > 0 ? 1 : 0)
      q.setFromAxisAngle(axis, angle + settle)
      body.quaternion.setFromAxisAngle(up, (k - 0.5) * 2.2 * ease).premultiply(q)
      const lying = Math.abs(Math.sin(angle)),
        off = kind === 'fly' ? 0.29 : 0.25
      body.position.y =
        Math.max(vy * air - 4.905 * air * air, 0)
        + lying * off
        + (Math.cos(angle) < 0 ? -Math.cos(angle) * 2 * h : 0)
    }
  }
  A.reactors.push(b => {
    breakGlass(b)
    for (const o of list) move(o, b)
    let alarm = 0
    if (b) {
      const t = b.since - 0.7
      if (t > 0 && b.strength > 0.35) alarm = t % 0.74 < 0.37 ? 1 : 0
    }
    A.scorchUniform.value.forEach((v, i) => {
      const s = A.scorch[i]
      s ? v.set(s.x, s.z, s.r, s.amount) : v.set(0, 0, 1, 0)
    })
    const sc = b && b.since > 0 ? b : null
    if (sc) A.ripple(b.origin, b.since)
    else A.ripple(new T.Vector3(), -1)
  })
  A.reactors[A.reactors.length - 1](null)
}
