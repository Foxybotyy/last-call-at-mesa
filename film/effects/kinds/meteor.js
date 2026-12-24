import * as T from 'three'
import {
  V,
  tau,
  smooth,
  group,
  mesh,
  lamp,
  glow,
  rocks,
  streaks,
  uniforms,
  drive,
  glslNoise,
  finish
} from './earthCommon.js'
import { medium } from './earthVolumes.js'
import { crater } from './earthEvents.js'

const { sin, cos, exp, max, min, sqrt } = Math

const speed = 112
const contact = 0.72
const stretch = 25
const path = V(-0.57, 0.45, -0.69).normalize()

const wake = `
uniform float travel;
Medium earthMedium(vec3 p){
  float back=p.y*${stretch.toFixed(1)}-1.1;
  vec2 c=p.xz*1.7;
  float age=max(0.,back)/${speed.toFixed(1)}+progress;
  float s=back+travel;
  if(s<-.6)return Medium(vec3(0.),0.);
  vec4 bend=field(vec3(.7,s*.16,1.9+seed*.1));
  c+=age*(1.9*bend.xz+vec2(.35*wind,0.));
  float r=length(c);
  float width=.33+.24*exp(-1.1*max(0.,back))+.24*sqrt(max(0.,back)*.12)+1.05*(1.-exp(-1.5*age));
  width*=ss(-.70,.0,back);
  if(r>width*1.9)return Medium(vec3(0.),0.);
  float loose=ss(.02,.5,age);
  vec3 q=vec3(c.x*2.1,s*mix(.42,1.05,loose),c.y*2.1);
  q.xz*=mix(1.5,.95,loose);
  vec4 a=field(q);
  vec4 b=field(twist*q*2.2+.9*a.xyz);
  vec4 d=field(q*5.1+1.2*b.xyz);
  float n=.50*a.w+.31*b.w+.17*d.w;
  float f=width-r+rough*width*mix(.9,1.75,loose)*n;
  float body=ss(-.02,mix(.16,.42,loose),f);
  float knots=.45+1.1*sat(.5+a.w+.8*b.w+.5*d.w);
  float glowing=exp(-7.5*age)*knots;
  float temp=1.02-2.6*age-.30*r/width+.5*b.w+.3*d.w;
  float plasma=exp(-.30*max(0.,back))*fall(.05,.95,r/width)*step(progress,0.)*ss(-.7,.1,back);
  float shell=length(vec3(c,back*1.05))-.585-.05*b.w;
  float cap=exp2(-sq(shell*13.))*ss(.34,-.42,back)*step(progress,0.);
  float ends=fall(24.,37.,back)*fall(.6,2.9,progress);
  ends*=mix(1.,ss(2.5+3.*a.w,10.,s),ss(.02,.40,progress));
  vec3 emit=power*(radiation(sat(temp))*glowing*3.6+vec3(1.,.84,.62)*plasma*5.5);
  float train=body*smoke*ss(.05,.42,age)*exp(-.62*age)*(.55+.9*ss(-.2,.25,n));
  vec3 grey=vec3(.066,.062,.062)*(.45+1.1*ss(-.25,.3,a.w+.5*b.w))+base*power*.8*exp(-9.*age);
  float k=body*(1.1*glowing+1.2*plasma);
  vec3 bow=power*mix(sqrt(base),vec3(1.,.86,.66),.45)*cap*4.6;
  return Medium((emit*body+bow+grey*train*2.1)*ends,(k+train*2.1+cap*.5)*ends);
}
`

function stone(parent) {
  const g = new T.IcosahedronGeometry(1, 14),
    p = g.attributes.position,
    v = new T.Vector3()
  const pits = []
  for (let i = 0; i < 34; i++) {
    const y = 1 - (2 * (i + 0.5)) / 34,
      a = i * 2.39996,
      r = sqrt(1 - y * y)
    pits.push([
      V(r * cos(a), y, r * sin(a)).normalize(),
      0.24 + (0.2 * ((i * 7) % 11)) / 11,
      0.055 + (0.06 * ((i * 5) % 7)) / 7
    ])
  }
  const cuts = [
    V(0.8, 0.3, 0.5),
    V(-0.6, 0.7, 0.2),
    V(0.1, -0.8, 0.6),
    V(-0.5, -0.3, -0.8),
    V(0.4, 0.5, -0.8)
  ].map(n => n.normalize())
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize()
    let r = 1 + 0.1 * sin(2.3 * v.x + 1.1) * cos(2.7 * v.z) + 0.07 * sin(3.9 * v.y + 2 * v.x)
    for (const n of cuts) {
      const d = v.dot(n)
      if (d * r > 0.8) r = 0.8 / d + 0.12 * (r - 0.8 / d)
    }
    for (const [n, size, depth] of pits) {
      const d = v.distanceTo(n) / size
      if (d < 1) r -= depth * (1 - d * d) * (1 - d * d)
    }
    p.setXYZ(i, v.x * r * 1.28, v.y * r * 0.86, v.z * r)
  }
  g.computeVertexNormals()
  const u = { ...uniforms(), course: { value: path.clone().negate() } }
  const m = mesh(
    parent,
    g,
    new T.ShaderMaterial({
      uniforms: u,
      vertexShader: `varying vec3 p,n;varying vec3 view;
      void main(){p=position;n=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);
      view=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `varying vec3 p,n,view;
      uniform vec3 tint,course;uniform float time,energy;
      ${glslNoise}
      void main(){
        vec3 N=normalize(n);
        float grain=fbm(p.xy*5.+p.z*vec2(3.1,2.3)),fine=fbm(p.yz*17.+p.x*4.);
        float face=dot(N,course);
        vec3 c=vec3(.020,.017,.016)*(.4+1.3*grain)*(.45+.75*max(0.,N.y));
        float heat=smoothstep(-.05,1.05,face+.60*(grain-.5)+.45*(fine-.5));
        float rim=pow(1.-abs(dot(N,normalize(view))),2.5);
        c+=energy*(molten(heat*.7,tint)*heat*heat*.42+tint*rim*.16);
        gl_FragColor=vec4(c,1.);
        ${finish}
      }`
    })
  )
  m.name = 'Meteorite'
  return { mesh: m, u }
}

export const meteor = {
  duration: 6.8,
  at: 1.12,
  eye: [2.2, 2.2, 13.6],
  aim: [0, 2.45, 0],
  color: '#ff6108',
  hit: contact,
  build(ctx) {
    const R = ctx.random,
      mark = crater(ctx)
    const trail = medium(ctx, wake, {
      width: 3.4,
      height: stretch,
      color: '#ff640c',
      smoke: 1,
      haze: 0,
      name: 'Meteor wake'
    })
    trail.uniforms.travel = { value: 0 }
    trail.volume.renderOrder = 2
    trail.quaternion.setFromUnitVectors(V(0, 1, 0), path)
    const rock = stone(ctx.root),
      axis = V(0.5, 0.35, 0.79).normalize()
    const radiance = group(ctx.root)
    const halo = glow(radiance, V(0, 0, 0), 2.6),
      hot = lamp(radiance, 0, 0.2, 0.3)
    const chips = rocks(ctx.root, R, 9, 1)
    const broken = Array.from({ length: 9 }, (_, i) => ({
      back: 1.6 + i * 0.9 + R() * 1.3,
      x: 0.4 * (R() - 0.5),
      y: 0.4 * (R() - 0.5),
      size: 0.05 + 0.1 * R() * R(),
      wait: R() * 0.3
    }))
    const impact = ctx.fire({
      preset: 'Explosion',
      style: 'impact',
      life: 5.9,
      width: 8.2,
      height: 4.1,
      color: '#ff5e0c',
      sparks: 0,
      smoke: 1.1,
      light: false
    })
    impact.uniforms.heading.value.set(-path.x, -path.z).normalize()
    const splash = glow(ctx.root, V(0, 0.55, 0), 6.4, true),
      burst = lamp(ctx.root, 0.2, 0.8, 0.4)
    const headX = impact.uniforms.heading.value.x,
      headZ = impact.uniforms.heading.value.y
    const clods = rocks(ctx.debris, R, 420)
    const flights = Array.from({ length: 420 }, () => {
      let a = R() * tau
      if (R() < 0.42) a = Math.atan2(headZ, headX) + (R() - 0.5) * 2.1
      const v = 2.6 + R() ** 1.7 * 11.5,
        steep = 0.72 + R() * 0.42
      return {
        c: cos(a),
        s: sin(a),
        out: v * cos(steep),
        up: v * sin(steep),
        size: 0.01 + R() ** 7 * 0.12,
        flat: 0.5 + 0.4 * R(),
        spin: R() * 7,
        heat: R() ** 7,
        start: 0.12 + R() * 0.45
      }
    })
    const molten = streaks(
      ctx.debris,
      R,
      460,
      `
      vec3 flight(float t,out float bright,out float w){
        float a=rand.x*6.283+seed;
        float age=t-rand.y*.05;
        float steep=.35+.75*rand.w;
        float push=(5.+24.*rand.z*rand.z)*(1.-exp(-1.5*age))/1.5;
        float h=.1+sin(steep)*push-4.9*age*age;
        bright=smoothstep(0.,.03,age)*step(0.,h)*(1.-smoothstep(.10,.30+.95*rand.y*rand.y,age));
        w=.006+.017*rand.y*rand.y;
        return vec3(cos(a)*cos(steep)*push+.31*wind*age*age,h,sin(a)*cos(steep)*push);
      }`
    )
    const ablation = streaks(
      ctx.debris,
      R,
      420,
      `
      vec3 flight(float t,out float bright,out float w){
        float born=${contact.toFixed(2)}*(1.-.75*rand.x);
        float age=t-born;
        float slow=(1.-exp(-9.*age))/9.;
        float a=rand.y*6.283,side=(.5+5.5*rand.z*rand.z)*slow;
        vec3 way=vec3(${path
          .toArray()
          .map(v => v.toFixed(5))
          .join(',')});
        vec3 u=normalize(cross(way,vec3(0.,1.,0.))),v=cross(u,way);
        float along=(${contact.toFixed(2)}-born)*${speed.toFixed(1)}-slow*(22.+46.*rand.w);
        vec3 q=way*max(along,.1)+(u*cos(a)+v*sin(a))*(.28+side);
        q.y-=2.2*age*age;
        bright=smoothstep(0.,.008,age)*(1.-smoothstep(.06,.18+.5*rand.w*rand.w,age))*step(0.,q.y)*1.2;
        w=.007+.020*rand.w*rand.w*rand.w;
        return q;
      }`
    )
    const at = V(0, 0, 0),
      side = new T.Vector3().crossVectors(path, V(0, 1, 0)).normalize()
    return (t, s) => {
      const dt = t - contact,
        flying = dt < 0,
        far = max(0, -dt) * speed
      at.copy(path).multiplyScalar(far + 0.35)
      trail.position.copy(path).multiplyScalar(far - 0.75)
      trail.uniforms.travel.value = far
      trail.uniforms.progress.value = max(0, dt)
      trail.seek(t)
      trail.visible = dt < 2.9
      rock.mesh.visible = flying
      rock.mesh.position.copy(at)
      rock.mesh.scale.setScalar(0.5)
      rock.mesh.quaternion.setFromAxisAngle(axis, t * 3.4 + 0.6)
      drive(rock.u, t, s, 0.55)
      chips.mesh.visible = flying
      if (flying) {
        for (let i = 0; i < broken.length; i++) {
          const b = broken[i],
            age = max(0, t - b.wait),
            k = b.size * smooth(0, 0.05, age),
            drop = b.back * min(1, age * 3.2)
          const x = at.x + path.x * drop + side.x * b.x * age * 2.6,
            y = at.y + path.y * drop + b.y * age * 1.5,
            z = at.z + path.z * drop + side.z * b.x * age * 2.6
          chips.set(i, x, y, z, k, k * 0.7, k * 0.8, t * (9 + i), 1)
        }
        chips.flush(t, s)
      }
      radiance.position.copy(at)
      radiance.visible = flying
      const near = 1 / (1 + far * 0.05)
      halo(s, flying ? 1.15 : 0, 2.0 + far * 0.03)
      hot(s, flying ? 150 * near + 30 : 0)
      ablation(t, s, 1 - smooth(0.1, 0.5, dt))
      impact.settings.shockwave = s.shockwave !== false
      impact.seek(max(0, dt))
      impact.visible = dt >= 0 && dt < 5.9
      const flash = dt >= 0 ? exp(-19 * dt) : 0,
        ember = dt >= 0 ? exp(-3.1 * dt) : 0
      splash(s, flash * 22 + ember * 0.45)
      burst(s, flash * 620 + ember * 95)
      mark(dt, s)
      molten(dt, s, dt > 0 && dt < 1.6 ? 1 : 0)
      clods.mesh.visible = dt > 0
      if (dt > 0) {
        for (let i = 0; i < flights.length; i++) {
          const f = flights[i],
            land = (f.up + sqrt(f.up * f.up + 19.6 * 0.1)) / 9.8
          const u = min(dt, land),
            slide = max(0, dt - land)
          const h =
            max(0, 0.1 + f.up * u - 4.9 * u * u)
            + 0.05 * f.up * Math.abs(sin(slide * 12)) * exp(-6 * slide) * min(1, slide * 20)
          const r = f.start + f.out * (u + 0.09 * (1 - exp(-6 * slide)))
          const k = f.size * smooth(0, 0.05, dt)
          clods.set(
            i,
            f.c * r,
            h + 0.35 * f.size,
            f.s * r,
            k,
            k * f.flat,
            k * 0.8,
            (u + 0.12 * (1 - exp(-6 * slide))) * (5 + 2 * f.spin),
            f.heat * exp(-2.6 * dt) * 0.5
          )
        }
        clods.flush(dt, s)
      }
      ctx.shake = dt >= 0 ? exp(-2.7 * dt) : 0.1 * smooth(-0.3, 0, dt)
      ctx.warp = dt >= 0 ? 0.8 * exp(-7.5 * dt) : 0
      ctx.impact.set(0, 0, 0)
    }
  }
}
