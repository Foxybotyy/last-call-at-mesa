import * as T from 'three'
import { rng } from '../engine/model.js'
import { patch } from '../engine/surfaces.js'

const { PI, sin, cos, abs, sqrt, min, max, hypot } = Math,
  TAU = PI * 2

const hsh = (x, y) => {
  const s = sin(x * 127.1 + y * 311.7) * 43758.5453
  return s - Math.floor(s)
}

const vn = (x, y) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    f = x - i,
    g = y - j,
    u = f * f * (3 - 2 * f),
    v = g * g * (3 - 2 * g)
  return (
    (hsh(i, j) * (1 - u) + hsh(i + 1, j) * u) * (1 - v)
    + (hsh(i, j + 1) * (1 - u) + hsh(i + 1, j + 1) * u) * v
  )
}

const fb = (x, y) => vn(x, y) * 0.55 + vn(x * 2.1 + 7, y * 2.1) * 0.3 + vn(x * 4.3, y * 4.3 + 3) * 0.15

function food(
  color,
  rough = 0.6,
  { mottle = 0.25, freq = 1.6, bump = 0.05, glow = 0.1, vertex = false, side = T.DoubleSide } = {}
) {
  const m = new T.MeshStandardMaterial({ color, roughness: rough, metalness: 0, side, vertexColors: vertex })
  return patch(m, 'food', s => {
    s.uniforms.fd = { value: new T.Vector4(mottle, freq, bump, glow) }
    s.vertexShader =
      'varying vec3 fdP;\n'
      + s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
   fdP=position;
   #ifdef USE_INSTANCING
    fdP+=instanceMatrix[3].xyz*1.7;
   #endif`
      )
    s.fragmentShader =
      `  varying vec3 fdP;
  uniform vec4 fd;
  float fh(vec3 p){
    p=fract(p*.3183099+.1);
    p*=17.;
    return fract(p.x*p.y*p.z*(p.x+p.y+p.z));
  }
  float fn(vec3 p){
    vec3 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(mix(fh(i),fh(i+vec3(1,0,0)),f.x),mix(fh(i+vec3(0,1,0)),fh(i+vec3(1,1,0)),f.x),f.y),
      mix(mix(fh(i+vec3(0,0,1)),fh(i+vec3(1,0,1)),f.x),mix(fh(i+vec3(0,1,1)),fh(i+vec3(1,1,1)),f.x),f.y),f.z);
  }
  float ff(vec3 p){
    return .5*fn(p)+.3*fn(p*2.3+3.)+.2*fn(p*5.1+9.);
  }
`
      + s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
   float fdH=ff(fdP*fd.y);diffuseColor.rgb*=1.+fd.x*(fdH-.5)*2.4;`
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
   {vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition),r1=cross(b,normal),r2=cross(normal,a);float d=dot(a,r1);
    vec3 q=sign(d)*(dFdx(fdH)*r1+dFdy(fdH)*r2);normal=normalize(abs(d)*normal-fd.z*q);}`
        )
        .replace(
          '#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*fd.w;'
        )
  })
}

function skin(nu, nv, at, paint) {
  const P = [],
    C = [],
    I = []
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const u = i / nu,
        v = j / nv
      P.push(...at(u, v))
      if (paint) C.push(...paint(u, v))
    }
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i,
        b = a + nu + 1
      I.push(a, a + 1, b, b, a + 1, b + 1)
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3))
  if (paint) g.setAttribute('color', new T.Float32BufferAttribute(C, 3))
  g.setIndex(I)
  g.computeVertexNormals()
  return g
}

const turned = (p, n = 64) =>
  new T.LatheGeometry(
    p.map(q => new T.Vector2(...q)),
    n
  )

const slab = (w, h, t, high, brown, n = 44) =>
  skin(
    n,
    n,
    (u, v) => {
      const a = u * 2 - 1,
        b = v * 2 - 1,
        e = max(abs(a), abs(b)),
        k = e > 0.93 ? 1 : 0,
        lip = sqrt(max(0, 1 - ((max(e, 0.86) - 0.86) / 0.14) ** 2))
      return [(a * w) / 2, k && e > 0.985 ? 0 : t * lip + high(a, b) * (1 - k), (b * h) / 2]
    },
    (u, v) => {
      const a = u * 2 - 1,
        b = v * 2 - 1,
        q = brown(a, b)
      return [1 - 0.3 * q, 1 - 0.55 * q, 1 - 0.8 * q]
    }
  )

function build(kind, r) {
  const g = new T.Group(),
    c = new T.Color(),
    d = new T.Object3D()
  const add = (geo, mat, x = 0, y = 0, z = 0) => {
    const o = new T.Mesh(geo, mat)
    o.position.set(x, y, z)
    o.castShadow = o.receiveShadow = true
    g.add(o)
    return o
  }
  const many = (geo, mat, n, place) => {
    const o = new T.InstancedMesh(geo, mat, n)
    for (let i = 0; i < n; i++) {
      const p = place(i)
      d.position.set(p[0], p[1], p[2])
      d.rotation.set(p[3] || 0, p[4] || 0, p[5] || 0)
      Array.isArray(p[6]) ? d.scale.set(...p[6]) : d.scale.setScalar(p[6] ?? 1)
      d.updateMatrix()
      o.setMatrixAt(i, d.matrix)
      o.setColorAt(i, c.set(p[7] ?? 0xffffff))
    }
    o.castShadow = o.receiveShadow = true
    g.add(o)
    return o
  }
  const disc = R => {
      const a = r() * TAU,
        q = sqrt(r()) * R
      return [q * cos(a), q * sin(a), q / R]
    },
    pick = l => l[(r() * l.length) | 0],
    tilt = k => (r() - 0.5) * k
  const china = food(0xf1ece0, 0.16, { mottle: 0.02, bump: 0, glow: 0.05 })
  const bowl = (line = 0xb5402a, R = 8) => {
    const k = R / 8
    add(
      turned(
        [
          [0, 0.5],
          [3.2, 0.3],
          [3.4, 0],
          [3.9, 0],
          [4.0, 0.6],
          [6.2, 2.2],
          [7.5, 4.2],
          [8, 6.0],
          [8.12, 6.2],
          [7.95, 6.32],
          [7.7, 6.1],
          [7.2, 4.5],
          [5.8, 2.6],
          [3.6, 1.3],
          [0, 1.0]
        ].map(p => [p[0] * k, p[1] * k])
      ),
      china
    )
    const o = add(
      new T.TorusGeometry(7.92 * k, 0.1 * k, 8, 80).rotateX(PI / 2),
      food(line, 0.3, { mottle: 0, bump: 0 }),
      0,
      5.6 * k,
      0
    )
    o.castShadow = false
  }
  const plate = (R = 9.5) =>
    add(
      turned([
        [0, 0.35],
        [R * 0.6, 0.3],
        [R * 0.66, 0.5],
        [R * 0.95, 1.25],
        [R, 1.35],
        [R * 1.005, 1.22],
        [R * 0.7, 0.2],
        [R * 0.6, 0],
        [0, 0]
      ]),
      china
    )
  const pool = (R, y, color, rough = 0.12, wave = 0.1, o = {}) =>
    add(
      skin(72, 22, (u, v) => {
        const a = u * TAU,
          q = R * (1 - v)
        return [
          q * cos(a),
          y + wave * (fb(q * cos(a) * 0.7 + 9, q * sin(a) * 0.7 + 9) - 0.5) * 2 * min(1, v * 4),
          -q * sin(a)
        ]
      }),
      food(color, rough, { mottle: 0.18, freq: 0.8, bump: 0.03, ...o })
    )
  const spoon = (x, z, ry) => {
    const s = new T.Group(),
      m = new T.MeshStandardMaterial({
        color: 0xc9c5bd,
        roughness: 0.22,
        metalness: 0.25,
        side: T.DoubleSide
      })
    const a = new T.Mesh(
        skin(24, 12, (u, v) => {
          const w = u * TAU,
            q = v
          return [1.9 * q * cos(w), -0.7 * (1 - q * q), 1.25 * q * sin(w)]
        }),
        m
      ),
      b = new T.Mesh(
        skin(4, 30, (u, v) => [
          -1.7 - 9 * v,
          0.15 + 1.6 * sin(v * PI * 0.5),
          (u - 0.5) * (0.45 + 0.9 * v ** 3)
        ]),
        m
      )
    for (const o of [a, b]) {
      o.castShadow = o.receiveShadow = true
      s.add(o)
    }
    s.position.set(x, 6.0, z)
    s.rotation.y = ry
    g.add(s)
  }
  const leaf = (L, W, color) => [
    skin(8, 18, (u, v) => {
      const a = u * 2 - 1,
        w = W * sin(PI * min(1, v * 1.02)) ** 0.8
      return [a * w, 0.25 * L * sin(v * PI * 0.8) - 0.25 * a * a * W, v * L]
    }),
    food(color, 0.45, { mottle: 0.25, freq: 1, bump: 0.04 })
  ]
  const flakeGeo = k =>
    skin(
      26,
      7,
      (u, v) => {
        const a = u * TAU,
          q = v * (1 + 0.22 * (vn(cos(a) * 1.8 + k * 9 + 5, sin(a) * 1.8 + 5) - 0.5)),
          x = q * cos(a),
          z = q * sin(a) * 0.72
        return [x, 0.34 * x * x - 0.2 * z * z + 0.16 * (fb(x * 2.4 + k * 5 + 9, z * 2.4 + 9) - 0.5), z]
      },
      (u, v) => {
        const b = 0.55 * v ** 5 + 0.35 * fb(cos(u * TAU) * v * 3 + k * 7 + 9, sin(u * TAU) * v * 3 + 9)
        return [1 - 0.18 * b, 1 - 0.45 * b, 1 - 0.6 * b]
      }
    )
  const heap = (R, H) => {
    const [x, z, q] = disc(R)
    return [x, H * (1 - q * q), z, q]
  }
  switch (kind) {
    case 'flakes': {
      bowl(0x2f5d92)
      pool(7.3, 5.1, 0xf7f2e6, 0.18, 0.04, { mottle: 0.02, glow: 0.15 })
      const m = food(0xffffff, 0.55, { vertex: true, mottle: 0.25, freq: 2.2, bump: 0.1, glow: 0.12 })
      for (const k of [0, 1, 2])
        many(flakeGeo(k), m, 46, () => {
          const [x, y, z] = heap(6.5, 2.3)
          return [
            x,
            5.15 + y + 0.5 * r(),
            z,
            tilt(1.5),
            r() * 7,
            tilt(1.5),
            0.95 + 0.5 * r(),
            pick([0xe59a2e, 0xeeb04a, 0xdb8a22, 0xf0ba5c])
          ]
        })
      spoon(5.4, 3.6, -0.7)
      break
    }
    case 'loops': {
      bowl(0xb5402a)
      pool(7.3, 5.1, 0xf7f2e6, 0.18, 0.04, { mottle: 0.02, glow: 0.15 })
      many(
        new T.TorusGeometry(0.62, 0.3, 12, 22),
        food(0xffffff, 0.8, { mottle: 0.4, freq: 3.2, bump: 0.16, glow: 0.08 }),
        190,
        () => {
          const [x, y, z] = heap(6.7, 1.9)
          return [
            x,
            5.2 + y + 0.4 * r(),
            z,
            PI / 2 + tilt(1.9),
            tilt(1.9),
            r() * 7,
            0.95 + 0.2 * r(),
            pick([0xc98d4a, 0xd59c58, 0xbd7f3e])
          ]
        }
      )
      spoon(-5.6, 3.4, 3.9)
      break
    }
    case 'chili':
    case 'porkbeans': {
      const chili = kind === 'chili'
      bowl(chili ? 0x3a6a3c : 0xd08a28)
      pool(7.3, 5.2, chili ? 0x8c2a0e : 0xb8561a, 0.14, 0.34, { mottle: 0.35, freq: 1.3, bump: 0.1 })
      const bean = skin(22, 14, (u, v) => {
        const a = u * TAU,
          b = v * PI,
          x = cos(b) * 1.0,
          q = sin(b) * 0.56
        return [x, q * cos(a) * 0.9, q * sin(a) + 0.24 * x * x]
      })
      many(bean, food(0xffffff, 0.18, { mottle: 0.22, freq: 1.4, bump: 0.03 }), chili ? 62 : 105, () => {
        const [x, y, z] = heap(6.6, 0.9)
        return [
          x,
          5.2 + y + 0.2 * r(),
          z,
          r() * 7,
          r() * 7,
          tilt(1),
          chili ? 0.92 + 0.2 * r() : 0.7 + 0.12 * r(),
          chili ? pick([0x5c150c, 0x6d1c10, 0x7c2816]) : pick([0xd08d4c, 0xdba05e, 0xc47c3a])
        ]
      })
      many(
        new T.IcosahedronGeometry(0.8, 2),
        food(chili ? 0x5b2a16 : 0xd8a58c, 0.5, { mottle: 0.5, freq: 2, bump: 0.35 }),
        chili ? 34 : 3,
        () => {
          const [x, y, z] = heap(6.3, 0.8)
          return [x, 5.2 + y, z, r() * 7, r() * 7, 0, [0.7 + 0.5 * r(), 0.6, 0.7 + 0.4 * r()]]
        }
      )
      if (chili)
        many(new T.BoxGeometry(0.5, 0.08, 0.5), food(0x4f8a35, 0.6), 16, () => {
          const [x, y, z] = heap(3.4, 0.6)
          return [x, 5.75 + y, z, tilt(0.6), r() * 7, tilt(0.6), 0.7 + 0.6 * r()]
        })
      break
    }
    case 'saltines':
    case 'cheese':
    case 'graham': {
      const holes = n => (a, b) => {
        let k = 0
        for (let i = 0; i < n; i++)
          for (let j = 0; j < n; j++) {
            const p = ((i + 0.5) / n) * 2 - 1,
              q = ((j + 0.5) / n) * 2 - 1
            k = max(k, 1 - min(1, hypot(a - p, b - q) / 0.075))
          }
        return k
      }
      if (kind === 'saltines') {
        const h = holes(4),
          geo = slab(
            7.6,
            7.6,
            0.55,
            (a, b) =>
              0.3 * sin((a + 1) * PI * 2) ** 2 * sin((b + 1) * PI * 2) ** 2
              - 0.34 * h(a, b)
              + 0.1 * fb(a * 5 + 9, b * 5 + 9),
            (a, b) =>
              (0.55 * max(0, max(abs(a), abs(b)) - 0.82)) / 0.18
              + 0.5 * max(0, fb(a * 4 + 3, b * 4 + 8) - 0.45)
              + 0.5 * h(a, b)
          ),
          m = food(0xf3dcae, 0.7, { vertex: true, mottle: 0.12, freq: 1.4, bump: 0.05, glow: 0.12 })
        for (let i = 0; i < 7; i++) {
          const o = add(geo, m, 1.2 + tilt(0.7), 0.1 + i * 0.62, -1.6 + tilt(0.7))
          o.rotation.y = 0.3 + tilt(0.35)
        }
        for (const [x, z, ry, rx] of [
          [-5.2, 3.2, 0.5, 0.1],
          [4.2, 5.0, -0.35, 0.05]
        ]) {
          const o = add(geo, m, x, 0.3, z)
          o.rotation.set(rx, ry, 0)
        }
        const lean = add(geo, m, -3.6, 3.6, -0.6)
        lean.rotation.set(1.05, 0.35, 0, 'YXZ')
        many(new T.BoxGeometry(0.13, 0.13, 0.13), food(0xffffff, 0.3, { mottle: 0 }), 110, () => [
          tilt(16),
          0.1,
          tilt(13) + 2,
          0,
          r() * 7,
          0,
          0.6 + 0.8 * r()
        ])
      }
      if (kind === 'cheese') {
        const geo = slab(
            2.9,
            2.9,
            0.5,
            (a, b) =>
              0.32 * (1 - a * a) * (1 - b * b)
              - 0.4 * max(0, 1 - hypot(a, b) / 0.13)
              + 0.1 * fb(a * 4 + 9, b * 4 + 2),
            (a, b) =>
              (0.5 * max(0, max(abs(a), abs(b)) - 0.8)) / 0.2 + 0.55 * max(0, fb(a * 3 + 2, b * 3 + 5) - 0.4)
          ),
          m = food(0xffffff, 0.6, { vertex: true, mottle: 0.2, freq: 2, bump: 0.08, glow: 0.12 })
        const under = add(
          new T.SphereGeometry(5.6, 40, 20),
          food(0xd98620, 0.7, { mottle: 0.3, freq: 1.2, bump: 0.2 })
        )
        under.scale.y = 0.62
        many(geo, m, 112, i => {
          const a = r() * TAU,
            q = r() ** 0.62,
            x = 7.4 * q * cos(a),
            z = 7.4 * q * sin(a)
          return [
            x,
            0.3 + 4.0 * (1 - q ** 1.7) + 0.3 * r(),
            z,
            tilt(1.5 * (1 - q) + 0.5),
            r() * 7,
            tilt(1.5 * (1 - q) + 0.5),
            1,
            pick([0xee9a2c, 0xf0a63c, 0xe58d20])
          ]
        })
      }
      if (kind === 'graham') {
        const pr = holes(6),
          geo = slab(
            11,
            5.6,
            0.6,
            (a, b) =>
              -0.28 * max(0, 1 - abs(a) / 0.03)
              - 0.16 * max(0, 1 - abs(b) / 0.05)
              - 0.25 * pr(a, b)
              + 0.06 * fb(a * 9, b * 5 + 3),
            (a, b) =>
              (0.6 * max(0, max(abs(a), abs(b)) - 0.86)) / 0.14
              + 0.45 * fb(a * 5 + 1, b * 3 + 4)
              + 0.3 * pr(a, b),
            64
          ),
          m = food(0xd29a56, 0.75, { vertex: true, mottle: 0.22, freq: 2.4, bump: 0.08, glow: 0.08 })
        for (let i = 0; i < 6; i++) {
          const o = add(geo, m, tilt(1), 0.1 + i * 0.68, -1.5 + tilt(0.8))
          o.rotation.y = tilt(0.3)
        }
        const a = add(geo, m, -1.5, 0.2, 5)
        a.rotation.y = 0.25
        const b = add(geo, m, 3.2, 4.6, 2.0)
        b.rotation.set(0.75, -0.5, 0.12, 'YXZ')
      }
      break
    }
    case 'coffee':
    case 'tea': {
      const tea = kind === 'tea'
      plate(8.2)
      add(
        turned([
          [0, 1.0],
          [2.8, 0.8],
          [3, 0.5],
          [3.2, 1.2],
          [4.6, 3.2],
          [5.3, 6.2],
          [5.5, 8],
          [5.35, 8.08],
          [5.2, 7.9],
          [4.9, 5.8],
          [4.3, 3.4],
          [0, 1.8]
        ]),
        china,
        0,
        0.2,
        0
      )
      const h = add(new T.TorusGeometry(2.0, 0.42, 14, 40, PI * 1.25), china, 5.5, 5.2, 0)
      h.rotation.z = -PI * 0.62
      pool(5.15, 7.3, tea ? 0x9c4210 : 0x241008, 0.05, 0.02, {
        mottle: 0.05,
        bump: 0,
        glow: tea ? 0.22 : 0.03
      })
      const ring = add(
        new T.TorusGeometry(5.0, 0.1, 8, 70).rotateX(PI / 2),
        food(tea ? 0xc97a2c : 0x7a4a22, 0.3),
        0,
        7.32,
        0
      )
      ring.castShadow = false
      if (!tea)
        many(
          skin(18, 12, (u, v) => {
            const a = u * TAU,
              b = v * PI,
              y = sin(b) * cos(a),
              z = sin(b) * sin(a)
            return [
              cos(b) * 1.0,
              y > 0 ? y * 0.62 - 0.22 * max(0, 1 - abs(z) / 0.14) * (1 - cos(b) ** 2) : y * 0.42,
              z * 0.7
            ]
          }),
          food(0xffffff, 0.28, { mottle: 0.3, freq: 1.6, bump: 0.05, glow: 0.03 }),
          54,
          i => {
            const a = r() * TAU,
              q = 8.4 + 3.2 * r()
            return [
              q * cos(a),
              0.45,
              q * sin(a) * 0.9 + 0.8,
              tilt(0.7),
              r() * 7,
              tilt(0.7),
              0.92 + 0.16 * r(),
              pick([0x3c1c0c, 0x4a2510, 0x321608])
            ]
          }
        )
      else {
        const l = add(
          skin(
            60,
            10,
            (u, v) => {
              const a = u * TAU,
                q = 3 * v
              return [q * cos(a), 0.5 - (v > 0.99 ? 0.5 : 0), q * sin(a)]
            },
            (u, v) => {
              const w = abs(((u * 9) % 1) - 0.5) * 2,
                s =
                  v > 0.88
                    ? [1, 0.8, 0.12]
                    : v > 0.8 || w > 0.86 || v < 0.1
                      ? [1, 0.96, 0.78]
                      : [0.98, 0.86, 0.36]
              return s
            }
          ),
          food(0xffffff, 0.25, { vertex: true, mottle: 0.08, bump: 0.05, glow: 0.15 }),
          -6.2,
          0.9,
          5.2
        )
        l.rotation.z = 0.18
        const s = add(
          new T.TubeGeometry(
            new T.CatmullRomCurve3(
              [
                [1.5, 7.3, 3],
                [2, 8.2, 5.0],
                [2.6, 6, 5.8],
                [3.6, 2.6, 7.0]
              ].map(p => new T.Vector3(...p))
            ),
            24,
            0.06,
            5
          ),
          food(0xf2ead8, 0.8)
        )
        s.receiveShadow = false
        const t = add(new T.BoxGeometry(2.3, 0.1, 2.0), food(0x2c7a58, 0.6, { mottle: 0 }), 4.0, 1.4, 7.6)
        t.rotation.set(0.3, 0.3, 0)
        const [G, m] = leaf(3.4, 1.0, 0x3f7a34)
        for (const [x, z, a] of [
          [6.8, 5.6, 0.6],
          [7.4, 4.6, 1.4]
        ]) {
          const o = add(G, m, x, 0.4, z)
          o.rotation.y = a
        }
      }
      break
    }
    case 'peanuts': {
      const shell = skin(26, 24, (u, v) => {
        const a = u * TAU,
          x = (v - 0.5) * 2,
          q =
            (1 - x ** 4) ** 0.5
            * (0.86 - 0.24 * Math.exp(-((x / 0.34) ** 2)))
            * (1 + 0.05 * sin(a * 7) * sin(v * 34) + 0.03 * fb(a * 2, v * 8))
        return [x * 2.0, q * cos(a), q * sin(a)]
      })
      many(shell, food(0xffffff, 0.8, { mottle: 0.3, freq: 2.2, bump: 0.16, glow: 0.08 }), 26, () => {
        const [x, z, q] = disc(7)
        return [
          x,
          0.8 + 4 * (1 - q),
          z,
          r() * 7,
          r() * 7,
          tilt(0.8),
          0.92 + 0.2 * r(),
          pick([0xd9a867, 0xcf9a56, 0xe0b478])
        ]
      })
      const k = new T.SphereGeometry(0.72, 16, 12)
      many(k, food(0xffffff, 0.32, { mottle: 0.3, freq: 2, bump: 0.05, glow: 0.08 }), 62, () => {
        const a = r() * TAU,
          q = 4 + 6 * r()
        return [
          q * cos(a),
          0.5 + max(0, (7 - q) * 0.55),
          q * sin(a) * 0.85 + 1.5,
          tilt(1),
          r() * 7,
          0,
          [1.25, 0.86, 0.86],
          pick([0xb5622e, 0xa95526, 0xe2b272, 0xd9a45f])
        ]
      })
      break
    }
    case 'tortilla':
    case 'potato': {
      const tri = kind === 'tortilla',
        geo = [0, 1, 2].map(k =>
          skin(
            42,
            9,
            (u, v) => {
              const a = u * TAU,
                R = tri ? (1 / max(cos(((a + PI / 3) % (TAU / 3)) - PI / 3), 0.5)) * 0.6 : 1,
                q = v * 3.3 * min(R, 1.12) * (1 + 0.05 * vn(cos(a) * 4 + k * 3 + 5, sin(a) * 4 + 5)),
                x = q * cos(a),
                z = q * sin(a) * (tri ? 1 : 0.76)
              return [
                x,
                (tri ? 0.03 : 0.075) * x * x
                  - (tri ? 0.05 : 0.03) * z * z
                  + 0.35 * (fb(x * 0.9 + k * 9 + 9, z * 0.9 + 9) - 0.5),
                z
              ]
            },
            (u, v) => {
              const a = u * TAU,
                s = max(0, fb(cos(a) * v * 4 + k * 5 + 9, sin(a) * v * 4 + 9) - 0.52) * 2.4,
                b = min(1, (tri ? 0.2 : 0.7) * v ** 6 + s)
              return [1 - 0.3 * b, 1 - 0.5 * b, 1 - 0.6 * b]
            }
          )
        ),
        m = food(0xffffff, 0.5, { vertex: true, mottle: 0.18, freq: 2.6, bump: 0.08, glow: 0.15 })
      geo.forEach(G =>
        many(G, m, 14, () => {
          const [x, z, q] = disc(6.6)
          return [
            x,
            0.8 + 5.2 * (1 - q) + 0.5 * r(),
            z,
            tilt(1.4),
            r() * 7,
            tilt(1.4),
            0.95 + 0.25 * r(),
            tri ? pick([0xeeb248, 0xe8a63a, 0xf2bf5e]) : pick([0xf4cf72, 0xf0c25e, 0xf7d888])
          ]
        })
      )
      if (tri) {
        const s = new T.Group()
        s.position.set(7.2, 0, 5.2)
        s.scale.setScalar(0.48)
        g.add(s)
        const hold = g.children.length
        bowl(0x3a6a3c)
        pool(7.3, 5.4, 0xb02a12, 0.12, 0.5, { mottle: 0.5, freq: 1.2, bump: 0.2 })
        for (const o of g.children.splice(hold)) s.add(o)
      }
      break
    }
    case 'pancakes': {
      plate(10)
      for (let i = 0; i < 5; i++) {
        const R = 6.7 + tilt(0.5)
        const o = add(
          skin(
            72,
            18,
            (u, v) => {
              const a = u * TAU,
                k = R * (1 + 0.025 * (fb(cos(a) * 2 + i * 5 + 9, sin(a) * 2 + 9) - 0.5) * 2)
              if (v < 0.72) {
                const q = ((k * v) / 0.72) * 0.965
                return [q * cos(a), 1.05 + 0.1 * fb(q * cos(a) * 0.6 + 9, q * sin(a) * 0.6 + i), -q * sin(a)]
              }
              const w = ((v - 0.72) / 0.28) * PI
              return [
                k * (0.965 + 0.035 * sin(w) * 1.6) * cos(a),
                0.55 + 0.5 * cos(w),
                -k * (0.965 + 0.035 * sin(w) * 1.6) * sin(a)
              ]
            },
            (u, v) => {
              const a = u * TAU,
                q = v / 0.72
              if (v > 0.76) return [1.15, 1.1, 1.0]
              const b =
                0.75
                + 0.5 * (fb(cos(a) * q * 3 + i * 3 + 9, sin(a) * q * 3 + 9) - 0.5)
                - 0.4 * max(0, q - 0.9) * 8
              return [1 - 0.36 * b, 1 - 0.56 * b, 1 - 0.72 * b]
            }
          ),
          food(0xf0c680, 0.62, { vertex: true, mottle: 0.12, freq: 1.6, bump: 0.05, glow: 0.1 }),
          tilt(0.5),
          0.45 + i * 1.12,
          tilt(0.5)
        )
        o.rotation.y = r() * 7
      }
      const syrup = food(0x7a2c06, 0.05, { mottle: 0.05, bump: 0, glow: 0.12 })
      add(
        skin(90, 26, (u, v) => {
          const a = u * TAU,
            L = 4.4 + 2.0 * sin(a * 3 + 1) + 1.4 * sin(a * 5 + 0.4),
            drop = v * (L + 3.2),
            R = 6.75,
            top = 6.18
          const q = min(drop, R + 0.18),
            y = drop > R ? top - 0.1 - (drop - R) * 1.5 : top + 0.1 * (1 - v ** 8)
          return [q * cos(a), y, -q * sin(a)]
        }),
        syrup
      )
      const b = add(
        new T.BoxGeometry(2.7, 1.0, 2.7, 6, 3, 6),
        food(0xf8dc7c, 0.28, { mottle: 0.05, glow: 0.2 }),
        0.2,
        6.7,
        0.2
      )
      b.rotation.y = 0.5
      break
    }
    case 'milk': {
      const G = turned([
        [0, 0.5],
        [2.9, 0.4],
        [3.3, 0],
        [3.5, 0.4],
        [3.9, 8],
        [4.15, 13],
        [4.05, 13.1],
        [3.95, 12.9]
      ])
      const m = new T.MeshStandardMaterial({
        color: 0xdde8ea,
        roughness: 0.05,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        side: T.DoubleSide
      })
      const milk = food(0xfaf6ec, 0.22, { mottle: 0.02, bump: 0, glow: 0.22 })
      add(
        turned([
          [0, 0.7],
          [3.1, 0.7],
          [3.72, 8],
          [3.92, 11],
          [3.8, 11.15],
          [0, 11.05]
        ]),
        milk,
        -2.8,
        0,
        0
      )
      const o = add(G, m, -2.8, 0, 0)
      o.castShadow = false
      add(
        turned([
          [0, 0],
          [3.6, 0],
          [4.4, 1.4],
          [4.8, 4],
          [4.3, 7],
          [3.0, 9.4],
          [3.1, 11],
          [3.7, 12],
          [3.5, 12.1],
          [2.8, 10.8]
        ]),
        china,
        5.0,
        0,
        -2.6
      )
      const h = add(new T.TorusGeometry(2.4, 0.5, 12, 36, PI * 1.1), china, 8.9, 6.4, -2.6)
      h.rotation.z = -PI * 0.55
      const ck = slab(
        1,
        1,
        0.1,
        () => 0,
        () => 0,
        6
      )
      void ck
      many(
        new T.SphereGeometry(1.9, 26, 14),
        food(0xc68a44, 0.75, { mottle: 0.35, freq: 1.6, bump: 0.18 }),
        4,
        i => [-5.6 + i * 2.9, 0.55, 5.6 + tilt(1), 0, r() * 7, 0, [1, 0.3, 1]]
      )
      many(new T.IcosahedronGeometry(0.32, 1), food(0x2c140a, 0.35), 26, i => {
        const a = r() * TAU,
          q = 1.4 * sqrt(r())
        return [-5.6 + (i % 4) * 2.9 + q * cos(a), 1.0, 5.6 + q * sin(a), 0, r() * 7, 0, 0.8]
      })
      break
    }
    case 'rice': {
      bowl(0xc8952c)
      many(
        new T.CapsuleGeometry(0.17, 0.62, 4, 8),
        food(0xffffff, 0.5, { mottle: 0.06, bump: 0.02, glow: 0.16 }),
        900,
        () => {
          const [x, y, z] = heap(7.0, 2.6)
          return [
            x,
            4.9 + y + 0.35 * r(),
            z,
            r() * 7,
            r() * 7,
            tilt(1.4),
            0.95 + 0.2 * r(),
            pick([0xfbf4e2, 0xf4e9cc, 0xf8eed8])
          ]
        }
      )
      many(new T.SphereGeometry(0.55, 14, 10), food(0x5b9a34, 0.3, { mottle: 0.15 }), 34, () => {
        const [x, y, z] = heap(6.2, 2.6)
        return [x, 5.3 + y, z]
      })
      many(new T.BoxGeometry(0.8, 0.8, 0.8, 2, 2, 2), food(0xe67a22, 0.4, { mottle: 0.2 }), 30, () => {
        const [x, y, z] = heap(6.2, 2.6)
        return [x, 5.3 + y, z, r() * 7, r() * 7, 0, 0.8 + 0.3 * r()]
      })
      many(new T.IcosahedronGeometry(0.5, 1), food(0xb52a1c, 0.35), 14, () => {
        const [x, y, z] = heap(5.8, 2.6)
        return [x, 5.35 + y, z, r() * 7, r() * 7, 0, [1, 0.5, 0.8]]
      })
      break
    }
    case 'wafers': {
      const w = (a, b) =>
          0.2
          * max(
            max(0, 1 - abs(((a * 4 + 9) % 1) - 0.5) / 0.1),
            max(0, 1 - abs(((b * 1.6 + 9) % 1) - 0.5) / 0.22)
          ),
        geo = slab(
          9.2,
          3.2,
          0.34,
          w,
          (a, b) => 0.25 * fb(a * 4 + 1, b * 2 + 3) + 0.3 * max(0, max(abs(a), abs(b)) - 0.9) * 10,
          54
        ),
        m = food(0xffffff, 0.72, { vertex: true, mottle: 0.12, freq: 2, bump: 0.05, glow: 0.12 }),
        cream = food(0xfff2e2, 0.5, { mottle: 0.05, bump: 0.05, glow: 0.15 }),
        cg = new T.BoxGeometry(8.8, 0.42, 2.95)
      const bar = (x, y, z, ry, rx, color) => {
        const s = new T.Group()
        s.position.set(x, y, z)
        s.rotation.set(rx, ry, 0, 'YXZ')
        g.add(s)
        const n = g.children.length,
          mm = m.clone()
        mm.onBeforeCompile = m.onBeforeCompile
        mm.customProgramCacheKey = m.customProgramCacheKey
        mm.color.set(color)
        for (let i = 0; i < 4; i++) {
          add(geo, mm, 0, i * 0.8, 0)
          if (i < 3) add(cg, cream, 0, i * 0.8 + 0.55, 0)
        }
        for (const o of g.children.splice(n)) s.add(o)
      }
      bar(-0.6, 0.1, -2.4, 0.12, 0, 0xf0a0ae)
      bar(0.8, 3.2, -2.2, -0.16, 0, 0xe9b96c)
      bar(-0.2, 6.3, -2.3, 0.08, 0, 0xf0a0ae)
      bar(-3.4, 0.1, 4.0, 0.45, 0, 0xe9b96c)
      bar(5.4, 0.1, 4.2, -0.5, 0, 0xf0a0ae)
      break
    }
    case 'tomatoes':
    case 'soup': {
      if (kind === 'soup') {
        bowl(0x2f5d92)
        pool(7.35, 5.3, 0xc23210, 0.1, 0.05, { mottle: 0.08, freq: 0.7, bump: 0.01, glow: 0.14 })
        const cr = food(0xf8e4c4, 0.2, { mottle: 0.03, glow: 0.2 })
        add(
          skin(80, 3, (u, v) => {
            const a = u * TAU * 1.7,
              q = 0.6 + 3.4 * u
            return [
              (q + (v - 0.5) * 0.55 * sin(PI * u) ** 0.5) * cos(a),
              5.42,
              (q + (v - 0.5) * 0.55 * sin(PI * u) ** 0.5) * sin(a)
            ]
          }),
          cr
        )
        many(leaf(1.1, 0.34, 0x3f7a34)[0], food(0x3f7a34, 0.5), 9, () => {
          const [x, z] = disc(2)
          return [x, 5.45, z, 0, r() * 7, 0, 0.9]
        })
      }
      const T1 = skin(46, 24, (u, v) => {
          const a = u * TAU,
            b = v * PI,
            q = sin(b) * (1 + 0.045 * cos(a * 5) * sin(b)),
            y = cos(b) * 0.8 - 0.24 * Math.exp(-((b / 0.34) ** 2))
          return [q * cos(a), y, q * sin(a)]
        }),
        m = food(0xc4200c, 0.12, { mottle: 0.14, freq: 0.5, bump: 0.004, glow: 0.12 }),
        st =
          kind === 'soup'
            ? [
                [8.4, 2.2, -5.5, 2.8],
                [-9, 2, -5, 2.6]
              ]
            : [
                [-4.2, 3.3, -1.2, 4.1],
                [4.4, 3.1, -0.6, 3.9],
                [0.4, 2.8, 4.2, 3.5]
              ]
      const [L] = leaf(1.0, 0.17, 0)
      for (const [x, y, z, s] of st) {
        const o = add(T1, m, x, y, z)
        o.scale.setScalar(s)
        o.rotation.set(0.35, r() * 7, tilt(0.3))
        const top = new T.Vector3(0, 0.56, 0).applyEuler(o.rotation).multiplyScalar(s).add(o.position)
        for (let i = 0; i < 6; i++) {
          const p = add(L, food(0x3c6f28, 0.55), top.x, top.y, top.z)
          p.scale.setScalar(s * 0.62)
          p.rotation.set(0.1, (i / 6) * TAU + 0.3, 0, 'YXZ')
        }
        add(new T.CylinderGeometry(0.16, 0.24, 1.2, 8), food(0x4a6a2a, 0.7), top.x, top.y + 0.5, top.z)
      }
      break
    }
    case 'peas': {
      const m = food(0xffffff, 0.25, { mottle: 0.14, freq: 1.4, bump: 0.02, glow: 0.12 })
      const under = add(new T.SphereGeometry(6.2, 40, 20), food(0x3f7420, 0.6))
      under.scale.set(1, 0.6, 0.85)
      many(new T.SphereGeometry(0.92, 20, 14), m, 230, () => {
        const a = r() * TAU,
          q = r() ** 0.6,
          x = 7.4 * q * cos(a),
          z = 7.4 * q * sin(a)
        return [
          x,
          0.8 + 3.7 * (1 - q * q) + 0.35 * r(),
          z * 0.85,
          r() * 3,
          r() * 3,
          0,
          0.9 + 0.18 * r(),
          pick([0x5f9c2c, 0x6dab36, 0x548e26])
        ]
      })
      const pod = skin(14, 30, (u, v) => {
        const a = (u - 0.5) * PI * 1.25,
          q = 1.25 * sin(PI * min(1, v * 0.98 + 0.01)) ** 0.6
        return [(v - 0.5) * 13, -q * cos(a) + 0.6 * (v - 0.5) ** 2 * 6, q * sin(a) * 1.0]
      })
      const o = add(pod, food(0x4c8a26, 0.4, { mottle: 0.15 }), 1.0, 1.5, 6.6)
      o.rotation.set(0.45, 0.18, 0)
      many(new T.SphereGeometry(0.85, 20, 14), m, 7, i => [
        1.0 + (i - 3) * 1.55 * cos(0.18),
        1.75 + abs(i - 3) ** 2 * 0.06,
        6.75 - (i - 3) * 1.55 * sin(0.18),
        0,
        0,
        0,
        1 - 0.05 * abs(i - 3),
        0x74b43c
      ])
      break
    }
    case 'corn':
    case 'creamcorn': {
      const kern = skin(14, 10, (u, v) => {
          const a = u * TAU,
            b = v * PI,
            e = 0.55,
            s = q => Math.sign(q) * abs(q) ** e
          return [0.5 * s(cos(a)) * sin(b) ** 0.7, 0.62 * cos(b), 0.42 * s(sin(a)) * sin(b) ** 0.7]
        }),
        km = food(0xffffff, 0.22, { mottle: 0.12, freq: 1.2, bump: 0.02, glow: 0.16 })
      if (kind === 'creamcorn') {
        bowl(0x3a6a3c)
        pool(7.3, 5.3, 0xf2cf6a, 0.14, 0.4, { mottle: 0.08, freq: 1.4, bump: 0.08, glow: 0.16 })
        many(kern, km, 130, () => {
          const [x, y, z] = heap(6.7, 0.9)
          return [
            x,
            5.35 + y + 0.1 * r(),
            z,
            r() * 7,
            r() * 7,
            r() * 7,
            1.25,
            pick([0xf5c838, 0xf0bb28, 0xf8d552])
          ]
        })
        break
      }
      for (const [x, z, ry, y] of [
        [-1.5, -1.8, 0.35, 2.6],
        [1.6, 3.4, -0.22, 2.5]
      ]) {
        const s = new T.Group()
        s.position.set(x, y, z)
        s.rotation.y = ry
        g.add(s)
        const n = g.children.length,
          rad = t => 2.45 * (1 - 0.55 * max(0, t) ** 3) * (1 - 0.12 * max(0, -t) ** 3)
        many(kern, km, 16 * 30, i => {
          const row = i % 16,
            k = ((i / 16) | 0) / 29,
            t = k * 2 - 1,
            a = (row / 16) * TAU,
            q = rad(t)
          return [
            t * 8,
            q * cos(a),
            q * sin(a),
            a,
            0,
            tilt(0.08),
            [1.05, 0.9, (1.12 * q) / 2.45],
            pick([0xf5c334, 0xf0b826, 0xf8cf4c])
          ]
        })
        add(new T.CylinderGeometry(1.0, 2.2, 16.4, 20).rotateZ(-PI / 2), food(0xe8b83c, 0.5))
        for (let i = 0; i < 5; i++) {
          const a = -0.6 + i * 0.75 + PI * 0.55,
            h = add(
              skin(10, 24, (u, v) => {
                const w = (u - 0.5) * 2.1 * sin(PI * min(1, v * 0.85 + 0.12)),
                  q = 2.7 + v * v * 2.4
                return [-8.4 + v * (10 + (i % 2) * 2), q * cos(a + w / 2.7), q * sin(a + w / 2.7)]
              }),
              food(i % 2 ? 0x7fa443 : 0x93b556, 0.6, { mottle: 0.2, freq: 0.9 })
            )
        }
        for (const o of g.children.splice(n)) s.add(o)
      }
      break
    }
    case 'peaches': {
      const G = skin(
          48,
          28,
          (u, v) => {
            const a = u * TAU,
              b = v * PI,
              k = 1 - 0.13 * Math.exp(-((sin(a / 2) / 0.16) ** 2)) * sin(b) ** 0.6,
              q = sin(b) * k
            return [q * cos(a), cos(b) * 0.94 - 0.16 * Math.exp(-((b / 0.26) ** 2)), q * sin(a)]
          },
          (u, v) => {
            const a = u * TAU,
              k = min(1, max(0, 0.5 + 0.55 * cos(a - 2.2) + 0.7 * (fb(cos(a) * 2 + 9, v * 5) - 0.5)))
            return [1, 1 - 0.52 * k, 1 - 0.55 * k]
          }
        ),
        m = food(0xf4a53c, 0.55, { vertex: true, mottle: 0.1, freq: 1.2, bump: 0.01, glow: 0.14 })
      for (const [x, y, z, s, ry] of [
        [-4.2, 3.9, -1.6, 4.2, 0.8],
        [3.9, 3.7, -2.2, 4.0, 2.4]
      ]) {
        const o = add(G, m, x, y, z)
        o.scale.setScalar(s)
        o.rotation.set(0.3, ry, 0.1)
      }
      const half = add(
        skin(
          56,
          20,
          (u, v) => {
            const a = u * TAU
            if (v < 0.5) {
              const q = v * 2 * 3.5,
                d = q < 1.5 ? -1.0 * sqrt(max(0, 1 - (q / 1.5) ** 2)) : 0
              return [q * cos(a), d, -q * sin(a)]
            }
            const b = (v - 0.5) * PI
            return [3.5 * cos(b) * cos(a), -3.2 * sin(b), -3.5 * cos(b) * sin(a)]
          },
          (u, v) =>
            v < 0.21
              ? [0.8, 0.22, 0.12]
              : v < 0.27
                ? [0.95, 0.42, 0.2]
                : v < 0.5
                  ? [1, 0.8, 0.42]
                  : [1, 0.62, 0.3]
        ),
        food(0xffc64e, 0.22, { vertex: true, mottle: 0.08, freq: 1.6, bump: 0.03, glow: 0.18 }),
        0.2,
        2.4,
        4.6
      )
      half.rotation.set(0.85, 0, 0)
      const [L, lm] = leaf(5, 1.3, 0x3f7a34)
      for (const [x, y, z, a] of [
        [-3.5, 7.2, -1.6, 1.9],
        [3.0, 6.8, -2.4, -1.3],
        [4.6, 0.6, 3.6, 1.2]
      ]) {
        const o = add(L, lm, x, y, z)
        o.rotation.y = a
      }
      break
    }
  }
  return g
}

export const DISHES = [
  'flakes',
  'loops',
  'chili',
  'porkbeans',
  'saltines',
  'cheese',
  'graham',
  'coffee',
  'tea',
  'peanuts',
  'tortilla',
  'potato',
  'pancakes',
  'milk',
  'rice',
  'wafers',
  'tomatoes',
  'soup',
  'peas',
  'corn',
  'creamcorn',
  'peaches'
]

export function photoTable(renderer, small) {
  const S = small ? 384 : 704,
    scene = new T.Scene(),
    cam = new T.PerspectiveCamera(28.5, 1, 5, 120)
  cam.position.set(0, 24, 42)
  cam.lookAt(0, 3.1, 0.6)
  const key = new T.DirectionalLight(0xfff0dc, 3.3)
  key.position.set(-16, 30, 12)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  Object.assign(key.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 5, far: 70 })
  key.shadow.bias = -0.0006
  key.shadow.normalBias = 0.04
  const rim = new T.DirectionalLight(0xffe2bc, 1.7)
  rim.position.set(14, 16, -22)
  const fill = new T.DirectionalLight(0xdfe8ff, 0.55)
  fill.position.set(18, 8, 22)
  scene.add(key, rim, fill, new T.HemisphereLight(0xfff6ea, 0xb89878, 1.25))
  const floor = new T.Mesh(
    new T.PlaneGeometry(80, 80).rotateX(-PI / 2),
    new T.ShadowMaterial({ opacity: 0.42 })
  )
  floor.receiveShadow = true
  scene.add(floor)
  const sets = DISHES.map((k, i) => {
    const g = build(k, rng(i * 97 + 13))
    scene.add(g)
    return g
  })
  const rt = new T.WebGLRenderTarget(S, S, { type: T.HalfFloatType, samples: 4 }),
    before = renderer.getRenderTarget()
  renderer.setRenderTarget(rt)
  const ready = renderer.compileAsync(scene, cam)
  renderer.setRenderTarget(before)
  return async () => {
    await ready
    const out = {},
      raw = new Uint16Array(S * S * 4),
      half = new Float32Array(65536)
    for (let i = 0; i < 65536; i++) half[i] = T.DataUtils.fromHalfFloat(i)
    const keep = {
      tone: renderer.toneMapping,
      color: new T.Color(),
      alpha: renderer.getClearAlpha(),
      auto: renderer.shadowMap.autoUpdate
    }
    renderer.getClearColor(keep.color)
    renderer.toneMapping = T.NoToneMapping
    renderer.setClearColor(0, 0)
    renderer.shadowMap.autoUpdate = true
    const film = new Uint8ClampedArray(4097)
    for (let i = 0; i <= 4096; i++) {
      let x = (i / 4096) * 4 * 0.6
      x = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)
      film[i] = 255 * min(1, x) ** (1 / 2.2)
    }
    sets.forEach((g, n) => {
      sets.forEach(o => (o.visible = o === g))
      renderer.setRenderTarget(rt)
      renderer.clear()
      renderer.render(scene, cam)
      renderer.readRenderTargetPixels(rt, 0, 0, S, S, raw)
      const c = document.createElement('canvas')
      c.width = c.height = S
      const x = c.getContext('2d'),
        im = x.createImageData(S, S),
        D = im.data
      for (let j = 0; j < S; j++)
        for (let i = 0; i < S; i++) {
          const a = ((S - 1 - j) * S + i) * 4,
            b = (j * S + i) * 4,
            A = half[raw[a + 3]]
          if (A <= 0.002) continue
          const edge = min(1, min(i, j, S - 1 - i, S - 1 - j) / (S * 0.05))
          for (let k = 0; k < 3; k++) D[b + k] = film[min(4096, max(0, (half[raw[a + k]] / A) * 1024)) | 0]
          D[b + 3] = A * 255 * edge
        }
      x.putImageData(im, 0, 0)
      out[DISHES[n]] = c
    })
    renderer.setRenderTarget(before)
    renderer.toneMapping = keep.tone
    renderer.setClearColor(keep.color, keep.alpha)
    renderer.shadowMap.autoUpdate = keep.auto
    key.shadow.map?.dispose()
    rt.dispose()
    scene.traverse(o => {
      o.geometry?.dispose()
      o.material?.dispose?.()
    })
    return out
  }
}
