import * as T from 'three'
import { patch, noise, worldPoint } from './surfaces.js'

const TAU = Math.PI * 2,
  mix = (a, b, t) => a + (b - a) * t,
  sat = t => Math.min(1, Math.max(0, t)),
  ease = (a, b, x) => {
    const t = sat((x - a) / (b - a))
    return t * t * (3 - 2 * t)
  }

export function range(
  A,
  { fill = { value: 2 }, seed = 1, inner = 440, outer = 1720, buttes = [], high = 1, name = 'Range' } = {}
) {
  const small = A.small,
    hash = (i, j) => {
      let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(seed, 1442695041)
      h = Math.imul(h ^ (h >>> 13), 1274126177)
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296
    }
  const out = [0, 0, 0],
    vn = (x, z) => {
      const i = Math.floor(x),
        j = Math.floor(z),
        f = x - i,
        g = z - j,
        u = f * f * f * (f * (f * 6 - 15) + 10),
        v = g * g * g * (g * (g * 6 - 15) + 10),
        du = 30 * f * f * (f * (f - 2) + 1),
        dv = 30 * g * g * (g * (g - 2) + 1),
        a = hash(i, j),
        b = hash(i + 1, j),
        c = hash(i, j + 1),
        d = hash(i + 1, j + 1),
        k1 = b - a,
        k2 = c - a,
        k3 = a - b - c + d
      out[0] = a + k1 * u + k2 * v + k3 * u * v
      out[1] = du * (k1 + k3 * v)
      out[2] = dv * (k2 + k3 * u)
      return out[0]
    }
  const soft = (x, z, n) => {
    let s = 0,
      a = 0.5,
      w = 0
    for (let i = 0; i < n; i++) {
      s += a * vn(x, z)
      w += a
      ;[x, z] = [1.6 * x - 1.2 * z + 7.3, 1.2 * x + 1.6 * z + 3.1]
      a *= 0.5
    }
    return s / w
  }
  const worn = (x, z, n) => {
    let s = 0,
      a = 1,
      w = 0,
      dx = 0,
      dz = 0
    for (let i = 0; i < n; i++) {
      vn(x, z)
      const r = 1 - Math.abs(2 * out[0] - 1),
        sg = out[0] > 0.5 ? -2 : 2
      dx += out[1] * sg * 0.55
      dz += out[2] * sg * 0.55
      s += (a * (i ? r * r : r * (1.6 - 0.6 * r))) / (1 + 0.16 * (dx * dx + dz * dz))
      w += a
      a *= 0.43
      ;[x, z] = [1.6 * x - 1.2 * z + 11.7, 1.2 * x + 1.6 * z + 5.9]
    }
    return s / w
  }
  const height = (x, z) => {
    const r = Math.hypot(x, z),
      a = Math.atan2(z, x),
      lane = soft(Math.cos(a) * 2.3 + 9, Math.sin(a) * 2.3 + 4, 3),
      gap = ease(0.36, 0.62, lane),
      lane2 = ease(0.3, 0.66, soft(Math.cos(a) * 3.1 + 31, Math.sin(a) * 3.1 + 17, 3))
    const wx = x + 70 * (soft(x / 210 + 3, z / 210, 3) - 0.5),
      wz = z + 70 * (soft(x / 210 + 40, z / 210, 3) - 0.5),
      e = worn(wx / 300, wz / 300, small ? 6 : 8),
      e2 = worn(wx / 560 + 9, wz / 560 + 2, small ? 6 : 8)
    const front = ease(540, 730, r) * (1 - 0.75 * ease(820, 1010, r)),
      back = ease(930, 1230, r)
    let h =
      -7
      + front * (4 + 58 * Math.pow(e * 1.25, 1.5) * (0.1 + 1.05 * gap))
      + back * (8 + 150 * Math.pow(e2 * 1.25, 1.5) * (0.28 + 0.9 * lane2))
    for (const [bx, bz, R, H] of buttes) {
      const q = Math.hypot(x - bx, z - bz)
      if (q > R * 3.4) continue
      const rib = 0.24 * (soft(x / 34 + bx, z / 34, 4) - 0.5) + 0.09 * (soft(x / 9, z / 9 + bz, 3) - 0.5),
        k = (q / R) * (1 + 0.35 * (soft(x / 90 + bx, z / 90, 2) - 0.5)) + rib,
        cap = 1 - ease(0.9, 1.03, k),
        step = 1 - ease(1.05, 1.12, k),
        talus = Math.pow(sat(1 - (k - 0.95) / 2.1), 2.1)
      h = Math.max(
        h,
        -6
          + H * (0.5 * talus * (1 - 0.18 * worn(x / 60, z / 60, 4)) + 0.12 * step + 0.38 * cap)
          + cap * H * 0.05 * (soft(x / 50, z / 50, 3) - 0.5)
      )
    }
    return h * (h > 0 ? high : 1)
  }
  const M = small ? 620 : 1080,
    N = small ? 46 : 84,
    pos = new Float32Array((M + 1) * (N + 1) * 3),
    hush = new Float32Array((M + 1) * (N + 1)),
    idx = [],
    H = new Float32Array((M + 1) * (N + 1))
  const at = j => {
    const t = j / N
    return inner + (outer - inner) * (0.3 * t + 0.7 * t * t)
  }
  for (let j = 0; j <= N; j++)
    for (let i = 0; i <= M; i++) {
      const k = j * (M + 1) + i,
        q = at(j),
        a = ((i % M) / M) * TAU,
        x = q * Math.cos(a),
        z = q * Math.sin(a),
        y = height(x, z) * ease(inner, inner + 60, q) - 8 * (1 - ease(inner, inner + 60, q))
      H[k] = y
      pos.set([x, y, z], k * 3)
    }
  for (let j = 0; j <= N; j++)
    for (let i = 0; i <= M; i++) {
      let s = 0,
        w = 0
      for (const [n, q] of [
        [2, 1],
        [5, 0.7],
        [11, 0.4]
      ])
        for (const [dx, dz] of [
          [n, 0],
          [-n, 0],
          [0, Math.max(1, n >> 1)],
          [0, -Math.max(1, n >> 1)]
        ]) {
          const jj = Math.min(N, Math.max(0, j + dz)),
            ii = (i + dx + M) % M
          s += (q * (H[jj * (M + 1) + ii] - H[j * (M + 1) + i])) / (((at(j) * TAU) / M) * n)
          w += q
        }
      hush[j * (M + 1) + i] = 1 - 0.8 * sat(0.1 + (1.5 * s) / w)
    }
  for (let j = 0; j < N; j++)
    for (let i = 0; i < M; i++) {
      const a = j * (M + 1) + i,
        b = a + M + 1
      idx.push(a, a + 1, b, b, a + 1, b + 1)
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(pos, 3))
  g.setAttribute('hush', new T.BufferAttribute(hush, 1))
  g.setIndex(idx)
  g.computeVertexNormals()
  const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, envMapIntensity: 1 }),
    glow = (A.sunset ??= { value: new T.Vector3(0, 0.2, -1) })
  patch(m, 'range', s => {
    Object.assign(s.uniforms, { fill, glow })
    s.vertexShader =
      'attribute float hush;varying float open;varying vec3 aeWorld,up3;\n'
      + s.vertexShader.replace('#include <project_vertex>', worldPoint + '\n open=hush;up3=normal;')
    s.fragmentShader =
      'varying float open;varying vec3 aeWorld,up3;uniform float fill;uniform vec3 glow;vec3 rockLean;\n'
      + noise
      + s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
  vec3 w=aeWorld,n0=normalize(up3);
  float px=length(fwidth(w)),flat1=smoothstep(.62,.90,n0.y);
  float wide=fb(w.xz*.011,4096.,4),mid=fb(w.xz*.07+w.y*.05,4096.,4),
    fine=fb(vec2(w.x+w.z*.7,w.y*1.7)*.33,4096.,4)*(1.-smoothstep(1.2,5.,px))+.5*smoothstep(1.2,5.,px);
  float bed=w.y*.17+2.2*fb(w.xz*.006+4.,4096.,3),band=vn(vec2(bed,1.5),4096.)*.6+vn(vec2(bed*3.1,7.5),4096.)*.4;
  vec3 rock=mix(vec3(.150,.092,.066),vec3(.300,.205,.145),smoothstep(.30,.72,band*.75+fine*.25));
  rock=mix(rock,vec3(.105,.070,.056),smoothstep(.50,.70,fb(vec2((w.x-w.z)*.10,w.y*.018),4096.,4))*.55);
  vec3 scree=mix(vec3(.215,.150,.105),vec3(.300,.228,.165),wide)*(.72+.56*fine);
  vec3 c=mix(rock*(.70+.6*mid),scree,smoothstep(.50,.80,n0.y+.18*(mid-.5)));
  vec3 b1=cells(w.xz*.36,4096.);
  float grow=smoothstep(.70,.88,n0.y+.12*(mid-.5))*smoothstep(75.,14.,w.y+40.*(wide-.5)),
    dot1=mix(smoothstep(.50,.18,b1.x)*step(.25,b1.z),.38,smoothstep(.5,2.6,px));
  c=mix(c,vec3(.120,.102,.062)*(.7+.6*b1.z),grow*dot1*.80);
  diffuseColor.rgb=c;
  float ruff=fb(w.xz*.12+w.y*.09,4096.,5),k0=(1.-smoothstep(3.,9.,px));
  rockLean=vec3(fb(w.zy*.16+3.,4096.,4)-.5,0.,fb(w.xy*.16+9.,4096.,4)-.5)*1.5*k0*(1.-.6*flat1)
    +vec3(0.,(band-.5)*.9*(1.-flat1),0.);`
        )
        .replace(
          '#include <normal_fragment_maps>',
          'normal=normalize(normal+(viewMatrix*vec4(rockLean,0.)).xyz*.8);'
        )
        .replace(
          '#include <lights_fragment_maps>',
          `#include <lights_fragment_maps>
   {vec3 nw=normalize(n0+rockLean*.8);float toward=max(0.,dot(nw,normalize(glow+vec3(0.,.16,0.))));
    iblIrradiance*=fill*vec3(2.0,1.62,1.20)*open;iblIrradiance+=fill*vec3(.255,.092,.050)*toward*toward*(.35+.65*open);}`
        )
  })
  const o = new T.Mesh(g, m)
  o.name = name
  o.frustumCulled = false
  A.scene.add(o)
  return o
}
