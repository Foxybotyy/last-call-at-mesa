import * as T from 'three'
import {
  V,
  smooth,
  windowed,
  mesh,
  lamp,
  glow,
  scorch,
  streaks,
  uniforms,
  drive,
  finish
} from './earthCommon.js'

function tree(parent, R, top, base, branchBias, scale) {
  const points = [],
    after = [],
    before = [],
    energy = [],
    indices = []
  let endTime = 0
  const line = (start, end, steps, amp) => {
    const out = [start]
    function split(a, b, n, w) {
      if (n === 0) {
        out.push(b)
        return
      }
      const p = a.clone().lerp(b, 0.43 + 0.14 * R())
      p.x += (R() - 0.5) * w
      p.y += (R() - 0.5) * w * 0.64
      p.z += (R() - 0.5) * w * 0.71
      split(a, p, n - 1, w * 0.534)
      split(p, b, n - 1, w * 0.534)
    }
    split(start, end, steps, amp)
    return out
  }
  function branch(a, b, width, depth, start, reach, side) {
    const len = a.distanceTo(b)
    const segment = line(a, b, [3, 4, 5, 7][depth], len * (depth === 3 ? 0.332 : 0.486))
    let time = start
    const delays = [time]
    for (let i = 1; i < segment.length; i++) {
      time += segment[i].distanceTo(segment[i - 1])
      delays.push(time)
    }
    if (depth === 3) endTime = time
    const first = points.length / 3
    const branchSeed = R()
    for (let j = 0; j < segment.length; j++) {
      const u = j / (segment.length - 1)
      const taper = depth === 3 ? 1 - 0.28 * u : 0.96 - 0.894 * u
      const w = width * taper * (0.83 + 0.32 * R())
      for (const sign of [-1, 1]) {
        points.push(...segment[j].toArray())
        before.push(...segment[Math.max(0, j - 1)].toArray())
        after.push(...segment[Math.min(segment.length - 1, j + 1)].toArray())
        energy.push(sign, w, delays[j], branchSeed)
      }
      if (j) {
        const i = first + 2 * j
        indices.push(i - 2, i - 1, i, i, i - 1, i + 1)
      }
    }
    if (!depth || len < 0.54) return
    const count = depth === 3 ? 14 : depth === 2 ? 2 + Math.floor(R() * 4) : 1 + Math.floor(R() * 2)
    for (let j = 0; j < count; j++) {
      const index = 1 + Math.floor((segment.length - 2) * (0.02 + (0.89 * (j + R())) / count))
      const p = segment[index]
      const d = depth === 3 ? (j % 2 === 0 ? 1 : -1) : side
      const length = depth === 3 ? reach * (0.23 + 0.89 * R()) : len * (0.22 + 0.47 * R())
      const spread = depth === 3 ? 1 : 0.82
      const q = p
        .clone()
        .add(
          V(d * length * spread * (0.52 + 0.47 * R()), -length * (0.13 + R() * 0.83), length * (R() - 0.5))
        )
      if (depth === 3 && j < 6) {
        q.x += d * branchBias * (0.5 + R())
        q.y += 0.61
      }
      if (depth === 2 && R() < 0.31) q.y = 2 * p.y - q.y
      q.y = Math.max(0.14 + R() * 0.89, q.y)
      if (p.y < 2.9) {
        q.x = (p.x + q.x) * 0.5
        q.z = (p.z + q.z) * 0.5
      }
      branch(p, q, width * (0.34 + 0.21 * R()), depth - 1, delays[index], length, d)
    }
  }
  branch(top, base, 1, 3, 0, 4.58 * scale, 1)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setAttribute('after', new T.Float32BufferAttribute(after, 3))
  geo.setAttribute('before', new T.Float32BufferAttribute(before, 3))
  geo.setAttribute('meta', new T.Float32BufferAttribute(energy, 4))
  geo.setIndex(indices)
  const u = uniforms()
  u.phase = { value: 0 }
  u.total = { value: endTime }
  const mat = new T.ShaderMaterial({
    uniforms: u,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `
      attribute vec3 before,after;
      attribute vec4 meta;
      uniform float wind,time,seed,total;
      varying vec4 info;
      varying float cut;
      vec3 projectNode(vec3 p){
        float x=p.y;
        p.x+=wind*x*.135+.35*x*.067*sin(x*.96+seed)*sin(.42*seed);
        p.z+=.074*cos(x*1.12+seed);
        p.x+=.015*sin(x*5.41+time*5.62);
        return (modelViewMatrix*vec4(p,1.)).xyz;
      }
      void main(){
        vec3 center=projectNode(position);
        vec2 a=center.xy-projectNode(before).xy;
        vec2 b=projectNode(after).xy-center.xy;
        if(length(a)<.0001)a=b;if(length(b)<.0001)b=a;
        vec2 tangent=normalize(normalize(a)+normalize(b)+vec2(.00001,.00001));
        vec2 ortho=vec2(-tangent.y,tangent.x);
        float wide=(.042+.278*meta.y)*length(modelMatrix[0].xyz);
        center.xy+=meta.x*wide*ortho;
        info=vec4(meta.x,meta.y,meta.z/total,meta.w);
        cut=position.y;
        gl_Position=projectionMatrix*vec4(center,1.);
      }`,
    fragmentShader: `
      varying vec4 info;
      varying float cut;
      uniform float time,energy,phase;
      uniform vec3 tint;
      void main(){
        float k=info.y;
        float d=abs(info.x);
        float extent=smoothstep(-.084,.018,phase-info.z);
        float strength=min(1.,k*2.33);
        float radius=.018+.023*strength;
        float aa=clamp(fwidth(info.x),.001,.91);
        float channel=1.-smoothstep(radius-aa*.53,radius+aa*.53,d);
        channel*=min(1.,radius*2.28/aa);
        float flux=exp2(-14.24*d)*.82+exp2(-4.91*d)*.242;
        float corona=flux*(1.-smoothstep(.67,1.,d));
        float amp=(.78+.22*cos(time*26.+info.w*6.23))*pow(k,.57);
        vec3 core=(vec3(1.)+tint*.31)*channel*(1.97+5.41*k);
        vec3 col=energy*(core+tint*corona*1.97)*amp;
        gl_FragColor=vec4(col,extent*smoothstep(.0,.087,cut));
        ${finish}
      }`
  })
  const m = mesh(parent, geo, mat)
  m.name = 'Cinder / lightning channel'
  m.frustumCulled = false
  m.renderOrder = 1
  return (t, s, advance, intensity) => {
    m.visible = intensity > 0.001
    u.phase.value = advance
    drive(u, t, s, intensity)
  }
}

export const lightning = {
  duration: 4.5,
  hit: 0.85,
  at: 0.986,
  eye: [0, 2, 13.7],
  aim: [0, 4, 0],
  color: '#8cb6ff',
  build(ctx) {
    const R = ctx.random
    const main = tree(ctx.root, R, V(-1.61, 10.5, -1.38), V(0, 0.015, 0), 1.47, 1)
    const echo = tree(ctx.root, R, V(2.86, 10.51, -2.1), V(0, 0.027, 0), 0.5, 0.87)
    const cloud = glow(ctx.root, V(-0.68, 8.14, 0.3), 5.59)
    const echoCloud = glow(ctx.root, V(2.21, 8.38, -1.1), 4.39)
    const foot = glow(ctx.root, V(0, 0.13, 0.25), 2.65)
    const upper = lamp(ctx.root, -0.84, 6.91, -0.82)
    const earth = lamp(ctx.root, 0, 0.68, 0.07)
    const scar = scorch(ctx.root, 1.15)
    const splinters = streaks(
      ctx.debris,
      R,
      302,
      `
      vec3 flight(float t,out float intensity,out float width){
        float a=rand.z*6.283;
        float dt=t-.085*rand.x;
        float v=dt*(.21+rand.w*6.51);
        float h=dt*(.28+rand.y*6.4-9.3*dt);
        intensity=smoothstep(0.,.024,dt)*(1.-smoothstep(.19,.92,dt))*smoothstep(.0,.047,h);
        width=.005+rand.w*.022;
        return vec3(cos(a)*v,h,sin(a)*v);
      }`
    )
    const vapor = ctx.fire({
      preset: 'Campfire',
      width: 1.58,
      height: 1.07,
      power: 0.34,
      sparks: 0,
      color: '#92bcff',
      light: false,
      turbulence: 1.31,
      smoke: 1.63
    })
    return (t, s) => {
      const dt = t - 0.85
      const advance = smooth(-0.243, 0.004, dt) * 1.05 + smooth(0.0, 0.06, dt) * 0.64
      const after = dt - 1.26
      const a = windowed(dt, -0.248, -0.191, 0.67, 1.17)
      const b = windowed(after, -0.12, 0.071, 0.42, 0.78)
      const peak = smooth(-0.046, 0.031, dt) * Math.exp(-Math.max(0, dt) * 3.28)
      const energy = a * (0.071 + 1.45 * peak + 0.42 * windowed(dt, 0.15, 0.23, 0.26, 0.57))
      const secondary = b * (0.94 * Math.exp(-Math.max(0, after) * 4.08) + 0.13)
      const flash = peak + 0.42 * secondary
      main(t, s, advance, energy)
      echo(t, s, smooth(-0.12, 0.027, after) * 1.56, secondary)
      cloud(s, energy * 0.68)
      foot(s, flash * 4.05)
      echoCloud(s, secondary * 0.71)
      earth(s, flash * 81)
      upper(s, energy * 144 + secondary * 95)
      scar(dt, s)
      splinters(after > 0 ? after : dt, s, dt > 0 ? (after > 0 ? 0.69 : 1) : 0)
      vapor.seek(Math.max(0.0, dt) * 1.24)
      vapor.configure({ power: 0.49 * flash, smoke: windowed(dt, 0.03, 0.29, 2.09, 3.62) * 1.35 })
      vapor.visible = dt > 0
      ctx.shake = flash * 0.26
    }
  }
}
