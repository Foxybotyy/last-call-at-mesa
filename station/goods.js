import * as T from 'three'
import { canvas, rng, std } from '../engine/model.js'
import { patch, noise } from '../engine/surfaces.js'
import { centred } from './print.js'
import { photoTable } from './foodphotos.js'
import { drawPacks, drawTins, drawBags, drawJars, drawPosters, PACK } from './packaging.js'

const TAU = Math.PI * 2

const shade = (hex, k) => {
  const c = new T.Color(hex)
  k > 0 ? c.lerp(new T.Color(1, 1, 1), k) : c.multiplyScalar(1 + k)
  return '#' + c.getHexString()
}

const drinks = [
  ['RED ROCK', 'COLA', '#a01c12', '#fff3dc'],
  ['Mesa', 'LAGER BEER', '#e9d9ae', '#8c1d10'],
  ['LIMÓN', 'LEMON-LIME SODA', '#e8edc8', '#1f6a3a'],
  ['Old Butte', 'ROOT BEER', '#3a2012', '#f0c878']
]

function drinkSheet(small) {
  const S = small ? 1024 : 2048,
    k = S / 2048
  return canvas(S, S, c => {
    c.scale(k, k)
    drinks.forEach(([a, b, bg, ink], i) => {
      const r = rng(i * 53 + 11),
        gold = ['#e3b75a', '#b98a2c', '#2f7d49', '#c79a4a'][i]
      c.save()
      c.translate(0, i * 512)
      c.beginPath()
      c.rect(0, 0, 2048, 512)
      c.clip()
      const G = c.createLinearGradient(0, 0, 0, 512)
      G.addColorStop(0, shade(bg, 0.08))
      G.addColorStop(1, shade(bg, -0.1))
      c.fillStyle = G
      c.fillRect(0, 0, 2048, 512)
      for (const x of [512, 1536]) {
        c.save()
        c.translate(x, 250)
        c.globalAlpha = 0.1
        c.fillStyle = ink
        for (let q = 0; q < 40; q++) {
          c.rotate(TAU / 40)
          if (q % 2) {
            c.beginPath()
            c.moveTo(0, 0)
            c.lineTo(-40, -560)
            c.lineTo(40, -560)
            c.fill()
          }
        }
        c.restore()
        c.fillStyle = gold
        c.beginPath()
        c.ellipse(x, 236, 392, 168, 0, 0, 7)
        c.fill()
        c.fillStyle = ink
        c.beginPath()
        c.ellipse(x, 236, 380, 156, 0, 0, 7)
        c.fill()
        c.strokeStyle = shade(bg, 0.25)
        c.lineWidth = 3
        c.beginPath()
        c.ellipse(x, 236, 364, 141, 0, 0, 7)
        c.stroke()
        c.save()
        c.translate(x, 130)
        for (let q = -2; q < 3; q++) {
          c.save()
          c.translate(q * 46, Math.abs(q) * 9)
          c.rotate(q * 0.12)
          c.fillStyle = gold
          c.beginPath()
          for (let z = 0; z < 10; z++) {
            const w = (z / 10) * TAU - PI2,
              d = z % 2 ? 6 : 15
            c.lineTo(d * Math.cos(w), d * Math.sin(w))
          }
          c.fill()
          c.restore()
        }
        c.restore()
        c.save()
        c.translate(x, 246)
        c.rotate(-0.05)
        const font = 'italic bold ' + Math.min(168, 1000 / a.length) + 'px Georgia'
        c.lineJoin = 'round'
        c.font = font
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.strokeStyle = 'rgba(0,0,0,.22)'
        c.lineWidth = 7
        c.strokeText(a, 4, 6)
        centred(c, a, 0, 0, font, bg)
        c.strokeStyle = bg
        c.lineWidth = 8
        c.beginPath()
        c.moveTo(-210, 78)
        c.quadraticCurveTo(40, 46, 250, 66)
        c.stroke()
        c.restore()
        c.fillStyle = gold
        c.fillRect(x - 300, 392, 600, 64)
        c.fillStyle = shade(bg, -0.05)
        c.fillRect(x - 294, 397, 588, 54)
        centred(c, b, x, 426, 'bold 40px Arial', ink, '5px')
      }
      for (const x of [0, 1024, 2048]) {
        c.fillStyle = 'rgba(255,250,236,.92)'
        c.fillRect(x - 86, 58, 172, 396)
        c.strokeStyle = ink
        c.lineWidth = 3
        c.strokeRect(x - 80, 64, 160, 384)
        centred(c, '12 FL. OZ.', x, 96, 'bold 24px Arial', '#2a251e')
        c.fillStyle = '#2a251e'
        for (let q = 0; q < 19; q++) c.fillRect(x - 66, 122 + q * 12, 80 + r() * 52, 3.4)
        for (let q = 0; q < 26; q++) c.fillRect(x - 62 + q * 4.9, 364, 1 + r() * 3.2, 64)
      }
      for (const [y, h] of [
        [10, 9],
        [25, 3],
        [484, 3],
        [493, 9]
      ]) {
        c.fillStyle = gold
        c.fillRect(0, y, 2048, h)
      }
      for (let q = 0; q < 1500; q++) {
        c.globalAlpha = 0.03 + 0.05 * r()
        c.fillStyle = r() > 0.5 ? '#fff' : '#3b2c18'
        c.fillRect(r() * 2048, r() * 512, 1 + r() * 9, 1.4)
      }
      for (let q = 0; q < 240; q++) {
        c.globalAlpha = 0.15 + 0.4 * r()
        c.fillStyle = '#efe8d6'
        const t = r() > 0.5
        c.fillRect(r() * 2048, t ? r() * 5 : 512 - r() * 5, 2 + r() * 18, 1 + r() * 4)
      }
      c.globalAlpha = 1
      c.restore()
    })
  })
}

const PI2 = Math.PI / 2

function many(g, geo, mat, list, { cols = 0, rows = 0, name = 'Goods', tint = true } = {}) {
  if (!list.length) return
  const o = new T.InstancedMesh(geo, mat, list.length),
    d = new T.Object3D(),
    c = new T.Color()
  let cell
  if (cols) {
    geo = o.geometry = geo.clone()
    cell = new Float32Array(list.length * 2)
    if (!mat.userData.cells) {
      mat.userData.cells = 1
      patch(mat, 'cells' + cols + 'x' + rows, s => {
        s.vertexShader =
          'attribute vec2 cell;\n'
          + s.vertexShader.replace(
            '#include <uv_vertex>',
            `#include <uv_vertex>\n vMapUv=(uv+cell)/vec2(${cols}.,${rows}.);`
          )
      })
    }
  }
  list.forEach((p, i) => {
    d.position.set(p[0], p[1], p[2])
    d.scale.set(p[3], p[4], p[5])
    d.rotation.set(p[9] || 0, p[6], p[10] || 0)
    d.updateMatrix()
    o.setMatrixAt(i, d.matrix)
    if (cols) {
      cell[i * 2] = p[7] % cols
      cell[i * 2 + 1] = rows - 1 - Math.floor(p[7] / cols)
    }
    if (tint) o.setColorAt(i, c.setScalar(p[8] ?? 1))
  })
  if (cols) geo.setAttribute('cell', new T.InstancedBufferAttribute(cell, 2))
  o.castShadow = o.receiveShadow = true
  o.name = name
  g.add(o)
  return o
}

const turned = (pts, n = 28) =>
  new T.LatheGeometry(
    pts.map(p => new T.Vector2(...p)),
    n
  )

function carton(dent = 0) {
  const P = [],
    U = [],
    I = [],
    n = 8,
    e = 0.016,
    put = (o, a, b, uv) => {
      const k = P.length / 3
      for (let j = 0; j <= n; j++)
        for (let i = 0; i <= n; i++) {
          const q = t => (t === 0 ? -0.5 : t === n ? 0.5 : -0.5 + e + ((1 - 2 * e) * (t - 1)) / (n - 2)),
            x = q(i),
            y = q(j),
            rim = (i === 0 || i === n ? 1 : 0) + (j === 0 || j === n ? 1 : 0),
            puff = 0.03 * (1 - (2 * x) ** 2) * (1 - (2 * y) ** 2)
          let d = 0.5 - (rim ? e * 0.62 * rim : 0) + (o[1] ? puff * 0.25 : o[2] ? puff * 1.2 : puff * 0.55)
          const p = [0, 1, 2].map(
            m =>
              o[m] * d
              + a[m] * x * (rim && (i === 0 || i === n) ? 1 - e * 0.6 : 1)
              + b[m] * y * (rim && (j === 0 || j === n) ? 1 - e * 0.6 : 1)
          )
          if (dent) {
            const f = Math.exp(-((p[0] - 0.5) ** 2 + (p[1] - 0.5) ** 2 + 0.4 * (p[2] - 0.5) ** 2) / 0.035)
            p[0] -= 0.1 * dent * f
            p[1] -= 0.075 * dent * f
            p[2] -= 0.05 * f
          }
          if (o[1] > 0 && y < -0.16 && y > -0.3) p[1] += 0.0035
          P.push(...p)
          U.push(...uv(x + 0.5, y + 0.5))
        }
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const p = k + j * (n + 1) + i,
            q = p + n + 1
          I.push(p, p + 1, q, q, p + 1, q + 1)
        }
    }
  const F = PACK.front,
    S = 1 - F,
    t = 0.0025,
    V = 1 - PACK.top
  const front = (u, v) => [t + (F - 2 * t) * u, t + (1 - 2 * t) * v],
    side = (u, v) => [F + t + (S - 2 * t) * u, V + t + (1 - V - 2 * t) * v],
    lid = (u, v) => [F + t + (S - 2 * t) * u, t + (V - 2 * t) * v]
  put([0, 0, 1], [1, 0, 0], [0, 1, 0], front)
  put([0, 0, -1], [-1, 0, 0], [0, 1, 0], front)
  put([1, 0, 0], [0, 0, -1], [0, 1, 0], side)
  put([-1, 0, 0], [0, 0, 1], [0, 1, 0], side)
  put([0, 1, 0], [1, 0, 0], [0, 0, -1], lid)
  put([0, -1, 0], [1, 0, 0], [0, 0, 1], lid)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(U, 2))
  g.setIndex(I)
  g.computeVertexNormals()
  const N = g.attributes.normal,
    at = new Map(),
    K = i => [0, 1, 2].map(m => Math.round(P[i * 3 + m] * 90)).join()
  for (let i = 0; i < N.count; i++) {
    const k = K(i),
      q = at.get(k) || at.set(k, [0, 0, 0]).get(k)
    q[0] += N.getX(i)
    q[1] += N.getY(i)
    q[2] += N.getZ(i)
  }
  for (let i = 0; i < N.count; i++) {
    const q = at.get(K(i)),
      l = Math.hypot(...q) || 1
    N.setXYZ(i, q[0] / l, q[1] / l, q[2] / l)
  }
  return g
}

const web = (nu, nv, at, uv) => {
  const P = [],
    U = [],
    I = []
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      P.push(...at(i / nu, j / nv))
      U.push(...uv(i / nu, j / nv))
    }
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i,
        b = a + nu + 1
      I.push(a, a + 1, b, b, a + 1, b + 1)
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(U, 2))
  g.setIndex(I)
  g.computeVertexNormals()
  return g
}

const merged = l => {
  const P = [],
    U = [],
    N = [],
    I = []
  for (const g of l) {
    const k = P.length / 3
    P.push(...g.attributes.position.array)
    U.push(...g.attributes.uv.array)
    N.push(...g.attributes.normal.array)
    for (const i of g.index.array) I.push(i + k)
  }
  const o = new T.BufferGeometry()
  o.setAttribute('position', new T.Float32BufferAttribute(P, 3))
  o.setAttribute('normal', new T.Float32BufferAttribute(N, 3))
  o.setAttribute('uv', new T.Float32BufferAttribute(U, 2))
  o.setIndex(I)
  return o
}

function pillow(seed) {
  const w = x => Math.sin(x * TAU)
  const face = s =>
    web(
      36,
      32,
      (u, v) => {
        const a = u * 2 - 1,
          b = v * 2 - 1,
          t = Math.max(0, 1 - abs(b) ** 5) ** 0.62 * Math.max(0, 1 - abs(a) ** 2.6) ** 0.62,
          end = Math.max(0, abs(b) - 0.45) / 0.55,
          crease =
            (w(u * 5.3 + seed * 0.3) * 0.5 + w(u * 11.7 + seed) * 0.32 + w(u * 19.1 + seed * 2) * 0.18)
            * end
            * Math.min(1, (1 - abs(b)) * 14),
          side = w(v * 9.3 + seed) * 0.5 * Math.max(0, abs(a) - 0.55) * Math.min(1, (1 - abs(a)) * 8),
          seal = abs(b) > 0.955 ? 0.006 * w(v * 110) : 0,
          tooth = v > 0.999 || v < 0.001 ? 0.01 * (i => i % 2)(Math.round(u * 36)) : 0
        return [
          a * 0.5 * (1 - 0.055 * t),
          v + (v > 0.5 ? -tooth : tooth),
          s * (0.5 * t + 0.085 * crease + 0.05 * side + seal + 0.004 + 0.03 * w(u * 2.1 + v * 1.7 + seed) * t)
        ]
      },
      (u, v) => [s > 0 ? u : 1 - u, 0.004 + 0.992 * v]
    )
  const b = face(-1)
  const i = b.index.array
  for (let k = 0; k < i.length; k += 3) {
    const t = i[k]
    i[k] = i[k + 1]
    i[k + 1] = t
  }
  b.computeVertexNormals()
  return merged([face(1), b])
}

function sack() {
  const N = 400,
    ease = t => {
      const s = 2 * t - 1,
        h = abs(s)
      return 0.5 + 0.5 * Math.sign(s) * h * h * h * (10 - 15 * h + 6 * h * h)
    },
    rows = new Map(),
    bend = v => 2 / (7 - 4 * Math.min(1, v * 1.2)),
    thin = v => 1 - 0.93 * Math.min(1, Math.max(0, (v - 0.78) / 0.14)) ** 0.8
  const even = (u, v) => {
    let run = rows.get(v)
    if (!run) {
      run = [0]
      const e = bend(v),
        d = 0.044 * thin(v),
        pt = i => {
          const a = Math.PI * (1 - ease(i / N)),
            c = Math.cos(a)
          return [Math.sign(c) * abs(c) ** e * 0.064, Math.max(0, Math.sin(a)) ** e * d]
        }
      let p = pt(0)
      for (let i = 1; i <= N; i++) {
        const q = pt(i)
        run.push(run[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1]))
        p = q
      }
      rows.set(v, run)
    }
    if (u >= 1) return 1
    let i = 0
    while (i < N - 1 && run[i + 1] < u * run[N]) i++
    return ease((i + (u * run[N] - run[i]) / (run[i + 1] - run[i])) / N)
  }
  const half = h =>
    web(
      56,
      34,
      (u, v) => {
        const a = (h ? 0 : Math.PI) - even(u, v) * Math.PI,
          top = Math.max(0, (v - 0.78) / 0.14),
          q = 2 / (7 - 4 * Math.min(1, v * 1.2)),
          s = z => Math.sign(z) * abs(z) ** q,
          flat = 1 - 0.93 * Math.min(1, top) ** 0.8,
          belly = 1 + 0.06 * Math.sin(Math.PI * Math.min(1, v / 0.8))
        let y = v,
          z = 0
        if (v > 0.92) {
          y = 0.92 - (v - 0.92) * 0.9
          z = 0.09
        }
        const r = 0.012 * (Math.sin(a * 5 + v * 9) + 0.6 * Math.sin(a * 11 - v * 17)) * (0.3 + v)
        return v <= 0
          ? [0.47 * s(Math.cos(a)), 0, 0.47 * s(Math.sin(a))]
          : [
              0.5 * s(Math.cos(a)) * (belly * 0.98 + 0.03 * Math.min(1, top)) + r * 0.4,
              y + 0.01 * Math.sin(a * 2) * top,
              0.5 * s(Math.sin(a)) * belly * flat + r + z
            ]
      },
      (u, v) => [u, 0.01 + 0.98 * v]
    )
  return merged([half(0), half(1)])
}

function loaf() {
  const S = [
      [-0.5, 0],
      [0.5, 0],
      [0.5, 0.3],
      [0.47, 0.56],
      [0.545, 0.68],
      [0.5, 0.86],
      [0.3, 0.985],
      [0, 1.0],
      [-0.3, 0.985],
      [-0.5, 0.86],
      [-0.545, 0.68],
      [-0.47, 0.56],
      [-0.5, 0.3]
    ],
    c = new T.CatmullRomCurve3(
      S.map(p => new T.Vector3(p[0], p[1], 0)),
      true,
      'catmullrom',
      0.35
    )
  const pt = Array.from({ length: 49 }, (_, i) => c.getPoint(i / 48))
  return web(
    60,
    48,
    (u, v) => {
      const p = pt[Math.round(v * 48)],
        x = u * 1.22 - 0.5,
        tail = Math.max(0, x - 0.5) / 0.22,
        near = Math.max(0, 1 - abs(x - 0.5) / 0.05),
        end = x < -0.485 ? Math.max(0, (-0.485 - x) / 0.015) : 0
      let k = 1
      if (tail > 0)
        k = tail < 0.35 ? 0.98 - 0.86 * (tail / 0.35) ** 0.7 : 0.12 + (0.36 * (tail - 0.35)) / 0.65
      if (end) k = 1 - end * 0.985
      const rib = 0.008 * Math.sin(x * 62 * Math.PI) * (tail ? 0 : 1),
        pl = tail * 0.12 * Math.sin(v * TAU * 9) * (1 - abs(tail - 0.35))
      const cy = 0.5 - 0.18 * tail
      return [
        Math.min(x, 0.5) + Math.max(0, x - 0.5) * 0.85,
        cy + (p.y - cy) * (k + rib + pl) + (tail > 0.5 ? (tail - 0.5) * 0.1 : 0),
        p.x * (k + rib + pl) - 0.0 * near
      ]
    },
    (u, v) => [u, ((v * 2 + 0.25) % 1) * 0.98 + 0.01]
  )
}

const { abs } = Math

export function stock(A, g, boxes, cans, jars = [], bags = [], posters = []) {
  const M = A.mat,
    small = A.small,
    sheets = [],
    sheet = (w, h, draw) => {
      const c = document.createElement('canvas')
      c.width = w
      c.height = h
      const t = new T.CanvasTexture(c)
      t.colorSpace = T.SRGBColorSpace
      t.anisotropy = 8
      sheets.push(P => {
        draw(c.getContext('2d'), w, P)
        t.needsUpdate = true
      })
      return t
    }
  const shoot = photoTable(A.renderer, small)
  A.develop = async () => {
    const P = await shoot()
    for (const s of sheets) s(P)
    A.develop = null
  }
  const S = small ? 2048 : 4096
  const card = (m, amp, freq, tag) =>
    patch(m, tag, s => {
      const box = tag === 'card'
      s.uniforms.aeWarp = { value: new T.Vector2(amp, freq) }
      s.vertexShader =
        'varying vec3 aeOwn,aeTip,aeUnit;varying vec3 aeUp;\n'
        + s.vertexShader
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
  aeUnit=position;
  vec3 aeH=fract(sin(vec3(dot(instanceMatrix[3].xyz,vec3(127.1,311.7,74.7)),
    dot(instanceMatrix[3].xyz,vec3(269.5,183.3,246.1)),dot(instanceMatrix[3].xyz,vec3(113.5,271.9,124.6))))
    *43758.5);
  ${
    box
      ? `  transformed.xz+=(aeH.xy-.5)*vec2(.030,.055)*(position.y+.5);
  {
    vec3 c=vec3(aeH.x>.5?.5:-.5,aeH.y>.35?.5:-.5,.5),d=(position-c)*vec3(1.,1.,.6);
    float k=exp(-dot(d,d)/.030)*smoothstep(.45,1.,aeH.z);
    transformed-=c*vec3(.20,.16,.34)*k;
  }`
      : 'transformed.z+=(aeH.x-.5)*.10*position.y;'
  }`
          )
          .replace(
            '#include <project_vertex>',
            '#include <project_vertex>\n aeOwn=(instanceMatrix*vec4(transformed,0.)).xyz;aeTip=instanceMatrix[3].xyz;aeUp=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));'
          )
      s.fragmentShader =
        'varying vec3 aeOwn,aeTip,aeUnit;varying vec3 aeUp;uniform vec2 aeWarp;\n'
        + noise
        + s.fragmentShader
          .replace(
            '#include <map_fragment>',
            `#include <map_fragment>
  float aeWear=0.,aeDusty=0.,aeNear=1.-smoothstep(.0008,.0018,length(fwidth(aeOwn)));
  {
    vec2 id=fract(aeTip.xz*3.71+aeTip.y)*60.;
    vec3 q=aeOwn*1000.;
    vec2 p=q.xy+q.z*vec2(.7,.3);
    if(aeNear>0.){
      ${
        box
          ? `  vec3 e=(.5-abs(aeUnit))*aeUp;
  float lo=min(e.x,min(e.y,e.z)),hi=max(e.x,max(e.y,e.z)),fold=e.x+e.y+e.z-lo-hi,n=vn(p*.16+id,4096.)*.6
    +vn(p*.55+id,4096.)*.4;
  float own=fract(id.x*7.3);
  aeWear=smoothstep(.0009+.0032*own*own,.0002,fold-.0045*max(0.,n-.62+.18*own))*smoothstep(.30,.52,n+.25*own);
`
          : ''
      }
      float sl=fract(id.y*5.7)*3.1;
      vec2 sp=mat2(cos(sl),sin(sl),-sin(sl),cos(sl))*p;
      float hair=smoothstep(.86,.95,vn(vec2(sp.x*.8,sp.y*.05)+id,4096.))
        *smoothstep(.55,.75,vn(p*.045+id*2.,4096.));
      aeWear=max(aeWear,hair*.22)*aeNear;
    }
    aeDusty=${box ? '.5*smoothstep(.485,.497,aeUnit.y)' : '.06'};
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.60,.565,.49),aeWear*.88);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.265,.21),aeDusty*.55);
    float pale=.30*smoothstep(.55,1.,fract(id.y*3.1));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11)))*.8+.10,pale);
  }`
          )
          .replace(
            '#include <roughnessmap_fragment>',
            '#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.85,max(aeWear,aeDusty));'
          )
          .replace(
            '#include <normal_fragment_maps>',
            `#include <normal_fragment_maps>
  {
    vec3 q=aeOwn*aeWarp.y+fract(aeTip*7.13)*40.;
    vec3 w=vec3(sin(q.y+1.7*sin(q.x*.7+q.z)),sin(q.x*1.3+1.4*sin(q.y*.8)),sin(q.z+q.y*1.1))+.35
      *vec3(sin(q.y*3.1+q.x),sin(q.x*2.7-q.y*2.),0.);
    normal=normalize(normal+aeWarp.x*w);
  }`
          )
          .replace(
            '#include <opaque_fragment>',
            `outgoingLight*=mix(.62,1.,smoothstep(-.02,.05,aeOwn.y+.045));\n#include <opaque_fragment>`
          )
    })
  const label = m =>
    patch(m, 'label', s => {
      s.vertexShader =
        'varying vec3 aeOwn,aeTip;\n'
        + s.vertexShader.replace(
          '#include <project_vertex>',
          '#include <project_vertex>\n aeOwn=(instanceMatrix*vec4(transformed,0.)).xyz;aeTip=instanceMatrix[3].xyz;'
        )
      s.fragmentShader =
        'varying vec3 aeOwn,aeTip;\n'
        + noise
        + s.fragmentShader
          .replace(
            '#include <map_fragment>',
            `#include <map_fragment>
  float aeWear=0.,aeNear=1.-smoothstep(.0008,.0018,length(fwidth(aeOwn)));
  if(aeNear>0.){
    vec2 id=fract(aeTip.xz*3.71+aeTip.y)*60.,p=vec2(atan(aeOwn.z,aeOwn.x)*37.,aeOwn.y*1000.);
    float own=fract(id.x*7.3),n=vn(p*.22+id,4096.)*.55+vn(p*.7+id,4096.)*.45;
    aeWear=smoothstep(.74-.16*own*own,.80-.16*own*own,n)*smoothstep(.35,.7,vn(p*.06+id,4096.))+.3
      *smoothstep(.82,.90,vn(vec2(p.x*.05,p.y*1.1)+id,4096.));
    aeWear=min(aeWear,1.)*aeNear;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.52,.44),aeWear*.8);
    diffuseColor.rgb*=1.-.28*smoothstep(.58,.80,vn(p*.035+id,4096.))*own*aeNear;
  }`
          )
          .replace(
            '#include <roughnessmap_fragment>',
            '#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.8,aeWear);'
          )
    })
  const m = card(std(0xffffff, 0.34, 0, { map: sheet(S, S, drawPacks) }), 0.045, 46, 'card'),
    t = label(std(0xffffff, 0.32, 0, { map: sheet(small ? 1024 : 2048 * 1, small ? 1024 : 2048, drawTins) }))
  const kinds = [[], [], []]
  boxes.forEach((b, i) => kinds[i % 11 === 4 ? 2 : i % 5 === 2 ? 1 : 0].push(b))
  kinds.forEach((l, i) => many(g, carton([0, 0.35, 1][i]), m, l, { cols: 4, rows: 4 }))
  const rib = y =>
    0.4885 + 0.0045 * (y > 0.24 && y < 0.76 ? 0.5 + 0.5 * Math.cos(((y - 0.5) / 0.0866) * TAU) : 0)
  const wrapper = (n, rows) => {
    const g = turned(
        Array.from({ length: rows + 1 }, (_, i) => {
          const y = 0.055 + (0.89 * i) / rows
          return [rows > 8 ? rib(y) : 0.4905, y]
        }),
        n
      ),
      u = g.attributes.uv,
      p = g.attributes.position
    for (let i = 0; i < u.count; i++) u.setY(i, (p.getY(i) - 0.055) / 0.89)
    return g
  }
  const front = cans.filter(p => !p.back),
    back = cans.filter(p => p.back)
  for (const p of cans) p[6] -= Math.PI / 2
  many(g, wrapper(36, 32), t, front, { cols: 2, rows: 4 })
  many(g, wrapper(20, 2), t, back, { cols: 2, rows: 4 })
  const steel = std(0xd2cfc6, 0.27, 0.88, { side: T.DoubleSide, envMapIntensity: 1.5 })
  many(
    g,
    turned(
      [
        [0.468, 0.004],
        [0.494, 0],
        [0.502, 0.012],
        [0.5, 0.036],
        [0.486, 0.056],
        [0.484, 0.058],
        [0.484, 0.942],
        [0.486, 0.944],
        [0.5, 0.964],
        [0.503, 0.98],
        [0.5, 0.994],
        [0.492, 1],
        [0.48, 0.997],
        [0.47, 0.985],
        [0.464, 0.96],
        [0.445, 0.955],
        [0.425, 0.957],
        [0.412, 0.966],
        [0.398, 0.966],
        [0.385, 0.957],
        [0.345, 0.957],
        [0.332, 0.965],
        [0.318, 0.965],
        [0.305, 0.957],
        [0, 0.957]
      ],
      36
    ),
    steel,
    front,
    { tint: false, name: 'Tins' }
  ).castShadow = false
  many(
    g,
    turned(
      [
        [0.494, 0],
        [0.502, 0.012],
        [0.486, 0.056],
        [0.484, 0.942],
        [0.5, 0.964],
        [0.502, 0.99],
        [0.486, 1],
        [0.468, 0.98],
        [0.445, 0.955],
        [0.405, 0.966],
        [0.365, 0.957],
        [0.325, 0.965],
        [0.3, 0.957],
        [0, 0.957]
      ],
      20
    ),
    steel,
    back,
    { tint: false, name: 'Tins' }
  )
  const tag = std(0xffffff, 0.6, 0, {
      map: sheet(256, 128, c => {
        ;['29¢', '43¢', '35¢', '57¢'].forEach((q, i) => {
          c.save()
          c.translate((i % 2) * 128, (i >> 1) * 64)
          c.fillStyle = i % 2 ? '#f4efe2' : '#f3a63a'
          c.fillRect(0, 0, 128, 64)
          centred(c, q, 64, 36, 'bold 40px "Courier New", monospace', '#4a2a7a')
          centred(c, 'MESA', 64, 10, 'bold 11px Arial', '#4a2a7a')
          c.restore()
        })
      })
    }),
    r = rng(77),
    at = new T.CircleGeometry(0.0105, 18).scale(1.25, 0.85, 1).rotateX(-Math.PI / 2)
  many(
    g,
    at,
    tag,
    cans
      .filter(() => r() < 0.55)
      .map(p => [
        p[0] + 0.01 * (r() - 0.5),
        p[1] + p[4] * 0.9575 + 0.0004,
        p[2] + 0.01 * (r() - 0.5),
        1,
        1,
        1,
        r() * 6,
        (r() * 4) | 0,
        1
      ]),
    { cols: 2, rows: 2, name: 'Price stickers' }
  ).castShadow = false
  if (jars.length) {
    const J = l => jars.filter(l),
      pick = k => J(p => p[7] === k),
      lay = l => l.map(p => [p[0], p[1], p[2], 1, 1, 1, p[6] - Math.PI / 2, p[7], p[8]])
    const all = lay(jars),
      R = 0.0365,
      shell = turned(
        [
          [0, 0.004],
          [0.03, 0.0015],
          [0.0335, 0],
          [R, 0.004],
          [R, 0.012],
          [0.0361, 0.016],
          [0.0361, 0.078],
          [R, 0.082],
          [R, 0.09],
          [0.0345, 0.1],
          [0.031, 0.108],
          [0.0305, 0.118]
        ],
        40
      )
    many(g, shell, M.jar, all, { tint: false, name: 'Jars' }).castShadow = false
    const syrup = m =>
      patch(m, 'syrup', s => {
        s.fragmentShader = s.fragmentShader.replace(
          '#include <opaque_fragment>',
          `  {
    float nv=abs(dot(normal,normalize(vViewPosition)));
    outgoingLight=totalSpecular+totalDiffuse*mix(vec3(.42,.20,.08),vec3(1.35,1.5,.9),smoothstep(.25,1.,nv));
  }
#include <opaque_fragment>`
        )
      })
    const fill = (k, color, rough, top, wave = 0) => {
      const n = lay(pick(k)),
        clear = k === 0 || k === 4
      if (n.length)
        Object.assign(
          many(
            g,
            turned(
              [
                [0, 0.007],
                [0.031, 0.006],
                [0.034, 0.01],
                [0.0336, 0.017],
                [0.0336, 0.077],
                [0.0342, 0.083],
                [0.0342, 0.089],
                [0.0325, Math.min(top, 0.098)],
                [0.029, top + wave],
                [0.012, top - wave],
                [0, top]
              ],
              30
            ),
            clear
              ? syrup(std(color, rough, 0, { envMapIntensity: 1.2 }))
              : std(color, rough, 0, { envMapIntensity: 1.2 }),
            n,
            { tint: false, name: 'Jar contents' }
          ),
          { castShadow: false, receiveShadow: !clear }
        )
    }
    fill(0, 0x7c0a14, 0.06, 0.1, 0.001)
    fill(1, 0xa8703a, 0.42, 0.101, 0.0022)
    fill(3, 0xd9a010, 0.3, 0.1, 0.0012)
    fill(4, 0xc87200, 0.04, 0.101)
    const n = pick(2),
      pk = []
    for (const j of n)
      for (let i = 0; i < 9; i++) {
        const a = (i / 8) * TAU + j[6],
          q = i < 8 ? 0.0245 : 0.004
        pk.push([
          j[0] + q * Math.cos(a),
          j[1] + 0.009 + 0.003 * r(),
          j[2] + q * Math.sin(a),
          1,
          0.9 + 0.12 * r(),
          1,
          r() * 6,
          0,
          0.75 + 0.4 * r(),
          0.1 * (r() - 0.5),
          0.1 * (r() - 0.5)
        ])
      }
    const pg = web(
      12,
      12,
      (u, v) => {
        const a = u * TAU,
          q =
            0.0092
            * Math.max(0, 1 - abs(v * 2 - 1) ** 3.2) ** 0.5
            * (1 + 0.1 * Math.sin(a * 6 + v * 7) * Math.sin(v * 31) + 0.05 * Math.sin(a * 3 + v * 19))
        return [q * Math.cos(a), v * 0.084, q * Math.sin(a)]
      },
      (u, v) => [u, v]
    )
    {
      const i = pg.index.array
      for (let k = 0; k < i.length; k += 3) {
        const t = i[k]
        i[k] = i[k + 1]
        i[k + 1] = t
      }
      pg.computeVertexNormals()
    }
    many(g, pg, std(0x6f7f22, 0.22), pk, { name: 'Pickles' })
    const wrap = new T.CylinderGeometry(0.0367, 0.0367, 0.048, 44, 1, true).translate(0, 0.0475, 0)
    many(
      g,
      wrap,
      (() => {
        const lm = std(0xffffff, 0.4, 0, { map: sheet(small ? 1024 : 2048, small ? 512 : 1020, drawJars) })
        return lm
      })(),
      all.map(p => [...p]),
      { cols: 2, rows: 3, tint: false, name: 'Jar labels' }
    )
    const cap = web(
      60,
      6,
      (u, v) => {
        const a = u * TAU,
          p = [
            [0.0318, 0.1065],
            [0.033, 0.107],
            [0.0332, 0.11],
            [0.0332, 0.119],
            [0.0318, 0.1212],
            [0.0285, 0.1206],
            [0, 0.1206]
          ][Math.round(v * 6)],
          k = p[1] > 0.108 && p[1] < 0.1195 ? 1 + 0.016 * Math.sin(a * 20) : 1
        return [p[0] * k * Math.cos(a), p[1], -p[0] * k * Math.sin(a)]
      },
      (u, v) => [u, v]
    )
    const cc = [0xb3182c, 0x17655e, 0xe6e2d6, 0x7c1c0f, 0xc9a24a]
    for (let k = 0; k < 5; k++)
      many(g, cap, std(cc[k], 0.28, 0.35, { side: T.DoubleSide }), lay(pick(k)), {
        tint: false,
        name: 'Jar lids'
      })
  }
  if (bags.length) {
    const bill = std(0xffffff, 0.78, 0, {
      map: sheet(small ? 1024 : 2048, small ? 512 : 1024, drawPosters),
      side: T.DoubleSide
    })
    many(
      g,
      web(
        14,
        18,
        (u, v) => [
          u - 0.5,
          v - 0.5,
          0.0015
            + 0.03 * Math.max(0, v - 0.88) * Math.abs(u - 0.5) * 8
            + (((0.022 * Math.max(0, 0.1 - v)) / 0.1) * Math.max(0, u - 0.7)) / 0.3
            + 0.0015 * Math.sin(u * 9 + v * 5)
        ],
        (u, v) => [u, v]
      ),
      bill,
      posters,
      { cols: 4, rows: 1, name: 'Posters' }
    ).castShadow = false
    const map = sheet(small ? 2048 : 4096, small ? 1024 : 2048, drawBags),
      film = card(
        std(0xffffff, 0.2, 0, { map, side: T.DoubleSide, envMapIntensity: 1.25 }),
        0.1,
        120,
        'film'
      ),
      paper = card(std(0xffffff, 0.82, 0, { map, side: T.DoubleSide }), 0.09, 95, 'film'),
      of = (a, b) => bags.filter(p => p[7] >= a && p[7] < b),
      o = { cols: 4, rows: 2, name: 'Bags' }
    const c = of(0, 3)
    many(
      g,
      pillow(1),
      film,
      c.filter((_, i) => i % 2),
      o
    )
    many(
      g,
      pillow(4.3),
      film,
      c.filter((_, i) => !(i % 2)),
      o
    )
    many(g, sack(), paper, of(3, 6), o)
    const b = of(6, 8)
    many(g, loaf(), film, b, o)
    many(
      g,
      new T.TorusGeometry(0.0085, 0.0024, 8, 18).rotateY(Math.PI / 2),
      std(0xb3182c, 0.4),
      b.map(p => [
        p[0] + Math.cos(p[6]) * p[3] * 0.563,
        p[1] + p[4] * 0.44,
        p[2] - Math.sin(p[6]) * p[3] * 0.563,
        1,
        1.5,
        1.5,
        p[6]
      ]),
      { tint: false, name: 'Bag ties' }
    )
  }
}

function glass(A, tint, drink, level, rib = [0, 0, 0]) {
  const m = std(0xffffff, 0.06, 0, { envMapIntensity: 1.15 })
  return patch(m, 'bottle', s => {
    Object.assign(s.uniforms, {
      aeBack: A.coolerLight,
      aeGlass: { value: new T.Vector3(...tint) },
      aeDrink: { value: new T.Vector3(...drink) },
      aeLevel: { value: level },
      aeRib: { value: new T.Vector3(...rib) }
    })
    s.vertexShader =
      'varying vec3 aeLoc,aeAt;varying vec2 aeCore;varying float aeVary;\n'
      + s.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n aeLoc=position;aeAt=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;aeCore=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xz;aeVary=fract(sin(dot(instanceMatrix[3].xyz,vec3(12.9,78.2,37.7)))*4375.5);'
      )
    s.fragmentShader =
      `uniform vec3 aeBack,aeGlass,aeDrink,aeRib;uniform float aeLevel;varying vec3 aeLoc,aeAt;varying vec2 aeCore;varying float aeVary;
  ${noise}
  vec3 beads(vec2 p,float size,float share){
   p/=size;vec2 i=floor(p),f=fract(p)-.5;vec2 h=h22(i+floor(aeVary*97.)*3.);float k=h21(i+41.+floor(aeVary*61.));
   if(k>share)return vec3(0.);float R=.12+.26*fract(k*71.);vec2 d=(f-(h-.5)*.42)*vec2(1.,.86);float q=length(d)/R;
   return q<1.?vec3(d/R*sqrt(q),1.)*smoothstep(1.,.82,q):vec3(0.);
  }
  vec3 aeBead=vec3(0.);
  `
      + s.fragmentShader
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
  {
    vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz),t=normalize(cross(up,normal)),b=cross(normal,t);
    float turn=atan(aeLoc.z,aeLoc.x);
    vec2 p=vec2(turn*.031,aeLoc.y);
    float fine=1.-smoothstep(.0003,.0011,fwidth(aeLoc.y)+.0*turn);
    if(fine>0.){
      aeBead=beads(p,.0052,.30)+beads(p+.7,.0027,.42)+.8*beads(p+1.9,.0015,.55);
      aeBead*=fine*smoothstep(.004,.03,aeLoc.y);
    }
    float on=smoothstep(aeRib.x,aeRib.x+.006,aeLoc.y)*smoothstep(aeRib.y,aeRib.y-.006,aeLoc.y);
    float side=-.42*on*sin(turn*aeRib.z)+.35*exp(-pow((abs(turn)-1.5708)*70.,2.))*sign(abs(turn)-1.5708);
    normal=normalize(normal+t*(side+aeBead.x*1.25)+b*aeBead.y*1.25);
  }`
        )
        .replace(
          '#include <opaque_fragment>',
          `
  vec3 V=normalize(aeAt-cameraPosition),N=normalize(inverseTransformDirection(normal,viewMatrix));
  float nv=clamp(-dot(V,N),0.,1.),R=length(aeLoc.xz),lv=aeLevel+.014*(aeVary-.5),y0=aeLoc.y;
  vec2 nh=normalize(aeAt.xz-aeCore);
  float full=1.-smoothstep(-.0003,.0003,y0-lv);
  vec3 D=normalize(mix(refract(V,N,.94),refract(V,N,1./1.36),full));
  float L=min(2.*R*max(0.,-dot(nh,D.xz))/max(dot(D.xz,D.xz),.08),.085),y1=y0+D.y*L;
  float under=clamp((lv-min(y0,y1))/max(abs(y1-y0),1e-5),0.,1.);
  vec2 h2=normalize(aeAt.xz+D.xz*L-aeCore);
  vec3 N2=vec3(h2.x,0.,h2.y),E=y1<lv?refract(D,-N2,1.36):D;
  if(dot(E,E)<.01)E=reflect(D,-N2);
  float on=max(-E.z,.10),lane=(aeCore.x+h2.x*R+E.x/on*.046-aeCore.x)/.079,yy=y1+E.y/on*.046,
    gap=abs(fract(lane+.5)-.5)*2.;
  float wide=mix(.80,.36,smoothstep(.092,.150,yy)),lit=smoothstep(wide-.06,wide+.12,gap);
  vec3 rear=aeBack*mix(exp(-aeGlass*.8-aeDrink*.25)*.42,vec3(1.08),lit)*mix(.42,1.,smoothstep(-.005,.085,yy));
  rear=mix(aeBack*vec3(.050,.055,.060),rear,smoothstep(.02,.34,-E.z));
  vec3 gone=aeGlass*(.30+1.0*pow(1.-nv,2.6))+aeDrink*1.3*under*L/.062;
  vec3 through=rear*exp(-gone*2.3);
  float a=(y0-lv)/.0009,c=(y1-lv)/.0009;
  through*=1.+1.1*exp(-a*a)+.7*exp(-c*c)-.45*exp(-(a+2.4)*(a+2.4));
  float heel=smoothstep(.013,.004,y0);
  through*=1.-.62*heel;
  through+=aeBack*exp(-aeGlass*1.4)*.34*exp(-pow((y0-.0125)/.0016,2.))*(.35+.65*nv);
  through*=1.+aeBead.z*(.12-1.15*aeBead.y);
  vec3 F=reflect(V,N);
  vec2 fh=normalize(F.xz+1e-5);
  float glint=smoothstep(.972,.990,dot(fh,vec2(.86,.51)))+smoothstep(.972,.990,dot(fh,vec2(-.86,.51)));
  glint*=smoothstep(.85,.35,abs(F.y))*(.05+.95*pow(1.-nv,5.))*5.5;
  outgoingLight=totalSpecular*.85+through+aeBack*min(glint,1.6)*.75+totalDiffuse*exp(-gone*1.5)*.025;
#include <opaque_fragment>`
        )
  })
}

const smooth = (p, n) =>
  new T.CatmullRomCurve3(
    p.map(q => new T.Vector3(q[0], q[1], 0)),
    false,
    'centripetal'
  )
    .getPoints((p.length - 1) * n)
    .map(v => [Math.max(0, v.x), v.y])

export function bottles(A, g, list) {
  const M = A.mat,
    label = std(0xffffff, 0.42, 0, { map: drinkSheet(A.small) })
  const kinds = [
    {
      glass: [0.1, 0.04, 0.06],
      drink: [1.9, 3.0, 3.8],
      level: 0.158,
      rib: [0.1, 0.146, 18],
      skin: 0,
      cap: 0,
      wrap: [0.0318, 0.0318, 0.05, 0.092],
      p: [
        [0, 0.006],
        [0.02, 0.002],
        [0.029, 0],
        [0.0318, 0.006],
        [0.0312, 0.016],
        [0.029, 0.034],
        [0.0288, 0.046],
        [0.0312, 0.05],
        [0.0312, 0.054],
        [0.0312, 0.071],
        [0.0312, 0.088],
        [0.0312, 0.092],
        [0.029, 0.098],
        [0.0282, 0.112],
        [0.0262, 0.128],
        [0.0205, 0.146],
        [0.015, 0.164],
        [0.0128, 0.18],
        [0.0126, 0.196],
        [0.014, 0.199],
        [0.014, 0.204],
        [0.0126, 0.207],
        [0.0128, 0.212]
      ]
    },
    {
      glass: [0.85, 1.9, 4.2],
      drink: [0.1, 0.22, 0.62],
      level: 0.17,
      skin: 1,
      cap: 1,
      wrap: [0.0312, 0.0312, 0.034, 0.092],
      p: [
        [0, 0.008],
        [0.022, 0.002],
        [0.0285, 0],
        [0.0305, 0.005],
        [0.0306, 0.01],
        [0.0306, 0.055],
        [0.0306, 0.1],
        [0.0306, 0.11],
        [0.0296, 0.124],
        [0.0246, 0.14],
        [0.0176, 0.156],
        [0.0145, 0.17],
        [0.0132, 0.2],
        [0.013, 0.216],
        [0.0145, 0.219],
        [0.0145, 0.225],
        [0.013, 0.228],
        [0.0132, 0.233]
      ]
    },
    {
      glass: [1.6, 0.36, 1.35],
      drink: [0.12, 0.04, 0.16],
      level: 0.162,
      rib: [0.092, 0.13, 14],
      skin: 2,
      cap: 2,
      wrap: [0.0316, 0.0316, 0.04, 0.088],
      p: [
        [0, 0.007],
        [0.022, 0.002],
        [0.029, 0],
        [0.031, 0.006],
        [0.031, 0.012],
        [0.031, 0.05],
        [0.031, 0.086],
        [0.031, 0.094],
        [0.03, 0.108],
        [0.0255, 0.126],
        [0.0185, 0.145],
        [0.014, 0.166],
        [0.0128, 0.188],
        [0.0126, 0.2],
        [0.0142, 0.203],
        [0.0142, 0.208],
        [0.0127, 0.211],
        [0.0129, 0.216]
      ]
    },
    {
      glass: [0.7, 1.6, 3.4],
      drink: [0.45, 1.0, 2.0],
      level: 0.14,
      skin: 3,
      cap: 0,
      wrap: [0.0338, 0.0338, 0.03, 0.078],
      p: [
        [0, 0.007],
        [0.024, 0.002],
        [0.031, 0],
        [0.0332, 0.006],
        [0.0332, 0.012],
        [0.0332, 0.045],
        [0.0332, 0.076],
        [0.0332, 0.084],
        [0.0318, 0.098],
        [0.0258, 0.114],
        [0.018, 0.128],
        [0.0148, 0.142],
        [0.0136, 0.16],
        [0.0136, 0.172],
        [0.015, 0.175],
        [0.015, 0.18],
        [0.0136, 0.183],
        [0.0138, 0.188]
      ]
    }
  ]
  const caps = [0xa8261a, 0xc9a24a, 0x2d7a45].map(c => std(c, 0.3, 0.6, { side: T.DoubleSide }))
  const N = 84,
    prof = [
      [0, 0.0036, 0],
      [0.008, 0.0036, 0],
      [0.0115, 0.0033, 0],
      [0.0133, 0.0024, 0],
      [0.014, 0.001, 0.012],
      [0.0146, -0.0008, 0.03],
      [0.0158, -0.0026, 0.05],
      [0.0163, -0.0033, 0.055]
    ],
    P = [],
    I = []
  prof.forEach(([q, y, w]) => {
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU,
        R = q * (1 + w * Math.cos(a * 21))
      P.push(R * Math.cos(a), y, R * Math.sin(a))
    }
  })
  for (let j = 0; j < prof.length - 1; j++)
    for (let i = 0; i < N; i++) {
      const a = j * N + i,
        b = j * N + ((i + 1) % N)
      I.push(a, b, a + N, b, b + N, a + N)
    }
  const crown = new T.BufferGeometry()
  crown.setAttribute('position', new T.Float32BufferAttribute(P, 3))
  crown.setIndex(I)
  crown.computeVertexNormals()
  kinds.forEach((k, i) => {
    const L = list
      .filter(b => b[3] === i)
      .map(b => [b[0], b[1], b[2], 1, 1, 1, (b[4] - 0.5) * 1.1 - Math.PI / 2, k.skin, 1])
    if (!L.length) return
    const o = many(
      g,
      turned(smooth(k.p, A.small ? 1 : 2), A.small ? 28 : 44),
      glass(A, k.glass, k.drink, k.level, k.rib),
      L,
      { tint: false, name: 'Bottles' }
    )
    o.castShadow = false
    const [r0, r1, y0, y1] = k.wrap,
      w = new T.CylinderGeometry(r1 + 0.0004, r0 + 0.0004, y1 - y0, 48, 1, true).translate(
        0,
        (y0 + y1) / 2,
        0
      )
    many(g, w, label, L, { cols: 1, rows: 4, tint: false, name: 'Bottle labels' }).castShadow = false
    const top = k.p[k.p.length - 1][1]
    many(
      g,
      crown,
      caps[k.cap],
      L.map(b => [b[0], b[1] + top - 0.0016, b[2], 1, 1, 1, b[6]]),
      { tint: false, name: 'Crown caps' }
    ).castShadow = false
  })
}
