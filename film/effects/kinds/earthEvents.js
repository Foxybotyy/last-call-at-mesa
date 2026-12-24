import {
  V,
  tau,
  smooth,
  windowed,
  group,
  lamp,
  glow,
  scorch,
  relief,
  rocks,
  streaks,
  uniforms,
  drive
} from './earthCommon.js'
import { medium, eruption } from './earthVolumes.js'

const { sin, cos, exp, max, min, pow } = Math

export function crater(ctx) {
  const u = uniforms()
  const base = group(ctx.root)
  relief(
    base,
    2.52,
    (x, z, r, a, f) => {
      const radius = r + 0.076 * sin(9 * a) + 0.047 * sin(16 * a) + 0.103 * cos(5 * a)
      const ribs = 0.2 + 0.05 * sin(7 * a) + 0.038 * sin(13 * a) + 0.022 * cos(29 * a)
      const chips = 0.027 * cos(28 * x + sin(z * 16)) + 0.019 * sin(35 * z + 3 * x)
      return (
        0.03
        + (0.057 + chips) * smooth(0.04, 0.87, r) * (1 - smooth(1.25, 2.5, r))
        + ribs * exp(-((radius - 1.31) ** 2) * 9.21)
        - 0.1 * smooth(0.82, 1, f)
      )
    },
    `
    float r=length(p.xz);
    vec2 dir=p.xz/max(.01,r);
    float f=fbm(dir*6.4+p.xz*1.5+rough*.68+seed*.13);
    float seams=exp2(-abs(f-.49)*95.)+.56*exp2(-abs(f-.68)*82.);
    float vein=exp2(-abs(fbm(p.xz*6.21+grain*.34)-.5)*77.);
    float cooling=exp(-.395*time);
    float magma=(1.-smoothstep(.55,1.23,r+.39*(rough-.5)))*(.22+grain*1.2);
    float heat=cooling*(magma+.18*rough)+.67*seams+.71*vein;
    vec3 colorOut=basalt*(.38+.56*rough);
    colorOut+=energy*molten(heat*.84,tint)*heat*cooling*(1.-smoothstep(.92,2.31,r+rough*.48));
    colorOut+=energy*tint*exp2(-abs(r-1.07)*4.)*cooling*.3;
  `,
    u
  )
  const scorchMark = scorch(ctx.root, 3.91)
  const ring = rocks(base, ctx.random, 162, 1)
  const R = ctx.random
  for (let i = 0; i < 162; i++) {
    const a = tau * R(),
      r = 1.18 + R() ** 2 * 1.23
    const s = 0.051 + 0.31 * R() ** 3
    const x = r * cos(a),
      z = r * sin(a)
    ring.set(
      i,
      x,
      0.057 + 0.147 * exp(-((r - 1.31) ** 2) * 15),
      z,
      s,
      s * (0.49 + 0.65 * R()),
      s * 0.83,
      a * 11,
      R() ** 3 * 0.3
    )
  }
  return (t, s) => {
    base.visible = t > 0
    scorchMark(t, s)
    if (t < 0) return
    const x = 0.18 + 0.82 * smooth(0, 0.38, t)
    const cooled = { ...s, power: s.power * (0.22 + 0.78 * exp(-1.1 * t)) }
    base.scale.set(x, 0.11 + 0.89 * smooth(0.04, 0.54, t), x)
    drive(u, t, cooled)
    ring.flush(t, cooled)
    ring.mesh.material.uniforms.energy.value *= exp(-0.54 * t)
  }
}

function volcanoHeight(x, z, r, a, f) {
  const side = r + 0.17 * sin(5 * a) + 0.119 * sin(11 * a) + 0.054 * sin(27 * a)
  const ridge =
    0.91
    + 0.056 * sin(24 * a + r * 0.41)
    + 0.079 * sin(5 * a)
    + 0.04 * cos(16 * a)
    + 0.041 * sin(42 * a + 0.71 * r)
  const slope = pow(max(0, 1 - (side - 0.79) / 6.91), 1.85)
  const warp =
    sin(x * 5.6 + z * 1.31) * cos(z * 4.95 - x) * 0.115 + sin(x * 19.2 + z * 9.3) * sin(z * 28.6) * 0.055
  const h =
    (2.91 * slope * ridge + warp * (1 - smooth(0.42, 0.79, f))) * smooth(0.01, 0.68, side)
    + 2.06 * (1 - smooth(0.11, 0.77, side))
  const fringe = 0.52 + 0.062 * sin(7 * a) + 0.034 * sin(15 * a) + 0.026 * cos(26 * a) + 0.033 * warp
  return h + 0.016 + 0.057 * warp * smooth(0.43, 0.78, f) - 0.047 * smooth(fringe, 0.98, f)
}

export const volcano = {
  duration: 9.5,
  at: 3.55,
  eye: [3, 4.1, 17.2],
  aim: [0, 4.23, 0],
  color: '#ff5008',
  hit: 0.9,
  build(ctx) {
    const u = uniforms(),
      R = ctx.random
    const cone = relief(
      ctx.props,
      8.91,
      volcanoHeight,
      `
      float r=length(p.xz);
      vec2 dir=p.xz/max(.001,r);
      float shift=fbm(1.67*p.xz+seed*.07);
      vec2 channel=dir*6.47+p.xz*.461+vec2(.71,-.85)*shift+.14*(rough-.5);
      float channelNoise=fbm(channel);
      float cracks=abs(channelNoise-.465);
      float fine=abs(fbm(channel*2.27+rough*.21)-.519);
      float current=fbm(vec2(7.5*channelNoise,2.51*r-.98*time)+2.*p.xz+noise(q*3.25));
      float moltenFront=1.-smoothstep(.25+time*.77,1.67+time*.77,r+.82*shift);
      float vein=(1.-smoothstep(.009,.097,cracks))+.49*(1.-smoothstep(.0,.022,fine));
      float fresnel=sat(dot(normalize(vec3(-dir.x,1.,-dir.y)),N));
      float heat=(.19+.89*vein)*(.51+.27*grain+.43*current);
      float k=(1.-smoothstep(.35,7.46,r))*(.82+.32*fbm(p.xz));
      float hot=(vein*vein+exp2(-cracks*16.)*.51)*k*moltenFront;
      hot+=.41*(1.-smoothstep(.0,.078,cracks))*moltenFront*smoothstep(.48,.75,current);
      hot+=1.-smoothstep(.74,1.67,r);
      float skirt=smoothstep(2.42,6.32,r+.78*shift+.23*rough);
      vec3 earth=vec3(.064,.014,.009)*(.37+.57*rough+.24*grain+.21*shift);
      vec3 rock=basalt*(.36+1.02*shift)*vec3(1.45,.71,.52);
      vec3 colorOut=mix(rock,rock*.29+earth*.61,skirt);
      coverage=1.-smoothstep(4.52,7.04,r+1.33*(shift-.5)+.77*(rough-.51)+.11*grain);
      if(coverage<.001)discard;
      colorOut+=energy*molten(heat,tint)*hot;
      colorOut+=energy*tint*(.042+1.57*hot)*fresnel*sat((6.-r)/5.);
    `,
      u,
      250,
      true
    )
    cone.renderOrder = -4
    cone.name = 'Cinder / volcanic cone'
    const shadow = scorch(ctx.props, 9.46)
    const cloud = medium(
      ctx,
      eruption,
      { width: 7.8, height: 4.55, smoke: 1.46, color: '#ff5309', name: 'Convective ash' },
      true
    )
    cloud.position.set(0, 2.13, 0)
    const radiance = glow(ctx.root, V(0, 3.21, 0), 4.17)
    const light = lamp(ctx.root, 0, 3.55, 1.1)
    const ejecta = rocks(ctx.debris, R, 568)
    const paths = Array.from({ length: 568 }, () => {
      const theta = R() * tau
      return [
        cos(theta),
        sin(theta),
        0.42 + R() ** 1.38 * 3.91,
        2.92 + 5.77 * R(),
        0.013 + R() ** 3 * 0.091,
        R(),
        R() * 0.77 + 0.21
      ]
    })
    const spray = streaks(
      ctx.debris,
      R,
      1280,
      `
      vec3 flight(float t,out float bright,out float size){
        float angle=rand.x*6.283+seed*.031;
        float u=fract(t*.427+rand.y)*2.34;
        float r=.13+rand.w*(.37+3.5*u);
        float h=2.71+u*(3.48+6.24*rand.z-4.72*u);
        bright=step(.03,h)*smoothstep(.0,.079,u)*(1.-smoothstep(1.13,2.33,u));
        bright*=smoothstep(-.04,.13,t-u);
        size=.008+.038*rand.z*rand.z;
        return vec3(r*cos(angle)+wind*u*u*.11,h,r*sin(angle));
      }`
    )
    return (t, s) => {
      const age = t - 0.9
      shadow(24, s)
      const intensity =
        (0.81 + 0.14 * sin(t * 6.19) + 0.066 * sin(t * 13.8)) * windowed(t, 0.36, 1.16, 6.71, 8.12)
      const cooling = 1 - smooth(6.4, 9.5, t)
      drive(u, t, s, (0.087 + 0.96 * smooth(0.49, 1.85, t)) * (0.17 + 0.83 * cooling))
      cloud.seek(t)
      cloud.uniforms.progress.value = 0.035 + 1.58 * (1 - exp(-0.88 * max(0, t - 0.48)))
      const g = windowed(t, 0.49, 1.22, 6.35, 8.89)
      cloud.configure({
        power: g * (1 + 0.154 * sin(5.3 * t)),
        smoke: 1.46 * (1 - 0.87 * smooth(7.3, 9.5, t))
      })
      cloud.visible = t > 0.44
      radiance(s, 0.39 + intensity * 2.52)
      light(s, 23 + intensity * 153)
      spray(age, s, 1 - smooth(7.05, 8.59, age))
      ejecta.mesh.visible = age > 0
      if (age > 0) {
        for (let i = 0; i < paths.length; i++) {
          const [ca, sa, v, up, r, phase, heat] = paths[i]
          const q = (age + phase * 2.42) % 2.42
          const launch = age - q
          const range = 0.183 + v * (0.145 + q)
          const x = range * ca + s.wind * q * q * 0.096,
            z = range * sa
          const h = 2.68 + q * (up - 4.73 * q)
          const k =
            r
            * smooth(0.0, 0.17, h)
            * windowed(q, 0.0, 0.07, 2.04, 2.42)
            * windowed(launch, -0.11, 0.19, 5.31, 6.28)
          ejecta.set(i, x, h, z, k, k * 0.73, k * 0.82, q * 9 + phase * 4, heat * (1 - 0.18 * q))
        }
        ejecta.flush(t, s)
      }
      ctx.shake = age > 0 ? 0.47 * exp(-2.83 * age) + intensity * 0.185 : 0
    }
  }
}
