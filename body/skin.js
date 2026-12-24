import * as T from 'three'
import { DIGITS, PALM, VEINS, unroll } from './flesh.js'

const { lerp, clamp } = T.MathUtils,
  { hypot, sin, cos, PI, abs, max, min } = Math

export const W = 4096,
  H = 2048,
  K = 8,
  KH = 7.4,
  KA = 3.2

const rng = s => () =>
  ((s = Math.imul(s ^ (s >>> 15), s | 1)),
  (s ^= s + Math.imul(s ^ (s >>> 7), s | 61)),
  (s ^ (s >>> 14)) >>> 0) / 4294967296

const STRIP = [
    [0, 200],
    [1, 568],
    [2, 904],
    [3, 1240],
    [4, 1576]
  ],
  SPAN = 1744

const digitAt = (d, side) => ({ x: STRIP[d][1] + side * SPAN, y: 4, from: 6, k: K, half: d ? 166 : 198 }),
  handAt = side => ({
    x: side ? 1386 : 442,
    y: 888,
    from: -30,
    k: KH,
    lo: side ? -53 : -58,
    hi: side ? 55 : 74
  }),
  armAt = side => ({ x: 2038 + side * 468, y: 888, from: -372, k: KA, half: 229 })

const spot = (c, u, v) => [c.x + u * c.k, c.y + (v - c.from) * c.k]

function creases() {
  const r = rng(9187),
    R = (a, b) => a + (b - a) * r(),
    seg = [],
    lists = {},
    open = name => {
      lists[name] = [seg.length, 0]
      return name
    }
  const draw = (pts, { w = 0.32, d = 0.3, red = 0, blue = 0, wob = 0.25, step = 1.6, full = 0 } = {}) => {
    const c = new T.CatmullRomCurve3(
        pts.map(p => new T.Vector3(p[0], p[1], 0)),
        false,
        'centripetal'
      ),
      n = max(2, Math.ceil(c.getLength() / step)),
      q = c.getSpacedPoints(n),
      a = R(0, 9),
      b = R(0, 9)
    let last = null
    q.forEach((p, i) => {
      const t = i / n,
        k = full ? 1 : min(1, sin(PI * clamp(t, 0, 1)) * 1.9) ** 0.8,
        j = wob * (sin(i * 1.31 + a) + 0.6 * sin(i * 2.7 + b)),
        e = q[min(n, i + 1)],
        f = q[max(0, i - 1)],
        l = hypot(e.x - f.x, e.y - f.y) || 1,
        o = [
          p.x - ((e.y - f.y) / l) * j,
          p.y + ((e.x - f.x) / l) * j,
          w * (0.6 + 0.4 * k) * (1 + 0.25 * sin(i * 0.9 + b)),
          d * max(0.02, k) * (1 + 0.3 * sin(i * 0.73 + a)),
          red * k,
          blue * max(0.15, k)
        ]
      if (last)
        seg.push([last[0], last[1], o[0], o[1], last[2], o[2], last[3], o[3], last[4], o[4], last[5], o[5]])
      last = o
    })
  }
  const close = n => {
    lists[n][1] = seg.length - lists[n][0]
  }
  DIGITS.forEach((D, d) => {
    const { A, P } = D,
      Dj = D.D,
      L = D.L,
      half = P * 1.86
    let n = open('p' + d)
    const across = (y, sag, o, h = half) =>
      draw(
        [
          [-h, y + R(-0.5, 0.5) - sag * 0.6],
          [-h * 0.5, y + R(-0.4, 0.4)],
          [0, y + sag + R(-0.3, 0.3)],
          [h * 0.5, y + R(-0.4, 0.4)],
          [h, y + R(-0.5, 0.5) - sag * 0.6]
        ],
        o
      )
    if (d) {
      across(A * 0.475, -0.9, { w: 0.55, d: 0.55, red: 0.9 })
      across(A * 0.475 + 2.7, -0.5, { w: 0.36, d: 0.26, red: 0.5 })
      across(A * 0.475 - 2.2, 0.3, { w: 0.3, d: 0.16, red: 0.3 }, half * 0.7)
      across(A - 1.7, 0.7, { w: 0.5, d: 0.5, red: 1 })
      across(A + 2.0, -0.7, { w: 0.44, d: 0.42, red: 0.8 })
      for (let i = 0; i < 5; i++) {
        const x = R(-0.8, 0.8) * P,
          y = A + R(-1.8, 1.6)
        draw(
          [
            [x - R(1, 3), y + R(-0.8, 0.8)],
            [x + R(1, 3), y + R(-0.8, 0.8)]
          ],
          { w: 0.26, d: R(0.1, 0.2), red: 0.3 }
        )
      }
      across(Dj, 0.4, { w: 0.46, d: 0.48, red: 0.8 })
      across(Dj - 2.1, 0.2, { w: 0.26, d: 0.13, red: 0.2 }, half * 0.6)
    } else {
      across(A - 1, 1.0, { w: 0.6, d: 0.5, red: 0.9 }, half * 1.1)
      across(A + 4.2, 0.5, { w: 0.45, d: 0.34, red: 0.6 })
      across(A - 5, 0.5, { w: 0.36, d: 0.22, red: 0.4 }, half * 0.8)
      across(Dj - 1, 0.4, { w: 0.52, d: 0.5, red: 0.9 })
      across(Dj + 1.8, -0.3, { w: 0.36, d: 0.26, red: 0.4 })
      across(Dj - 3.4, 0.4, { w: 0.28, d: 0.16, red: 0.2 }, half * 0.7)
    }
    for (let i = 0; i < 17; i++) {
      const x = R(-1.35, 1.35) * P,
        y = R(d ? A * 0.55 : A, L - 5),
        l = R(2.5, 8)
      draw(
        [
          [x, y - l / 2],
          [x + R(-0.8, 0.8), y],
          [x + R(-1, 1), y + l / 2]
        ],
        { w: R(0.13, 0.2), d: R(0.03, 0.075) }
      )
    }
    for (let i = 0; i < 9; i++) {
      const x = R(-1, 1) * P,
        y = R(d ? A * 0.6 : A, L - 6),
        l = R(3, 8)
      draw(
        [
          [x - l / 2, y + R(-0.8, 0.8)],
          [x + l / 2, y + R(-0.8, 0.8)]
        ],
        { w: R(0.14, 0.2), d: R(0.03, 0.07) }
      )
    }
    close(n)
    n = open('b' + d)
    const gather = (y0, list, wide, bowed) => {
      for (const [o, dep, w] of list) {
        const s = Math.sign(o) || -0.25,
          x0 = R(-0.1, 0.1) * P,
          h = wide * (1 - 0.045 * abs(o)) * R(0.82, 1.05),
          b = bowed * (0.35 + abs(o) * 0.16)
        draw(
          [
            [x0 - h, y0 + o - s * b * 1.25 + R(-0.3, 0.3)],
            [x0 - h * 0.6, y0 + o - s * b * 0.3 + R(-0.35, 0.35)],
            [x0 - h * 0.1, y0 + o + R(-0.35, 0.35)],
            [x0 + h * 0.45, y0 + o - s * b * 0.12 + R(-0.35, 0.35)],
            [x0 + h, y0 + o - s * b * 1.2 + R(-0.3, 0.3)]
          ],
          { w, d: dep, red: 0.12, wob: 0.22, step: 1.3 }
        )
      }
    }
    if (d) {
      gather(
        A + 0.4,
        [
          [-7.6, 0.13, 0.34],
          [-5.6, 0.24, 0.4],
          [-3.7, 0.38, 0.46],
          [-2.1, 0.34, 0.36],
          [-0.4, 0.44, 0.42],
          [1.3, 0.26, 0.34],
          [2.7, 0.38, 0.44],
          [4.4, 0.28, 0.4],
          [6.3, 0.15, 0.34]
        ],
        P * 0.98,
        1.25
      )
      gather(
        Dj - 0.3,
        [
          [-4.6, 0.1, 0.28],
          [-3.1, 0.17, 0.3],
          [-1.6, 0.26, 0.34],
          [-0.2, 0.24, 0.3],
          [1.3, 0.25, 0.34],
          [2.7, 0.15, 0.3]
        ],
        P * 0.8,
        0.5
      )
      for (let i = 0; i < 4; i++) {
        const s = i & 1 ? 1 : -1,
          y = A + R(-4, 4)
        draw(
          [
            [s * P * R(0.45, 0.7), y - R(2, 4)],
            [s * P * R(0.85, 1.0), y],
            [s * P * R(0.5, 0.75), y + R(2, 4)]
          ],
          { w: 0.4, d: R(0.14, 0.24), red: 0.1 }
        )
      }
    } else
      gather(
        Dj - 0.2,
        [
          [-7.6, 0.14, 0.36],
          [-5.8, 0.26, 0.4],
          [-4.1, 0.36, 0.46],
          [-2.5, 0.4, 0.44],
          [-0.9, 0.46, 0.46],
          [0.8, 0.4, 0.44],
          [2.4, 0.36, 0.42],
          [4.0, 0.24, 0.36],
          [5.4, 0.14, 0.3]
        ],
        P * 0.98,
        0.55
      )
    for (let i = 0; i < (d ? 26 : 22); i++) {
      const y = R(d ? A * 0.35 : A * 0.8, Dj + 4),
        x = R(-0.5, 0.5) * P,
        l = R(0.5, 1.1) * P
      draw(
        [
          [x - l, y + R(-0.5, 0.5)],
          [x, y + R(-0.4, 0.4)],
          [x + l, y + R(-0.5, 0.5)]
        ],
        { w: R(0.16, 0.28), d: R(0.04, 0.1) }
      )
    }
    close(n)
  })
  let n = open('palm')
  PALM.forEach((l, i) =>
    draw(
      l.filter((_, k) => !(k & 1)),
      { w: [0.62, 0.5, 0.56][i], d: [0.6, 0.42, 0.5][i], red: 0.9, wob: 0.17, step: 2.1 }
    )
  )
  draw(
    [
      [27, 64.5],
      [17, 58],
      [8, 45],
      [4, 30]
    ],
    { w: 0.4, d: 0.24, red: 0.4 }
  )
  draw(
    [
      [2, 12],
      [5, 30],
      [4, 48],
      [8, 66],
      [9, 82]
    ],
    { w: 0.5, d: 0.38, red: 0.6 }
  )
  draw(
    [
      [-7, 18],
      [-8, 34],
      [-14, 50],
      [-15, 66]
    ],
    { w: 0.38, d: 0.22, red: 0.3 }
  )
  draw(
    [
      [-14, 59.5],
      [-6, 66],
      [-3, 78]
    ],
    { w: 0.42, d: 0.27, red: 0.4 }
  )
  draw(
    [
      [4, 66],
      [14, 71],
      [21, 82]
    ],
    { w: 0.42, d: 0.27, red: 0.5 }
  )
  draw(
    [
      [-28, 61],
      [-20, 68],
      [-18, 79]
    ],
    { w: 0.36, d: 0.2, red: 0.3 }
  )
  draw(
    [
      [12, 60],
      [2, 55],
      [-10, 40]
    ],
    { w: 0.36, d: 0.2, red: 0.3 }
  )
  for (let i = 0; i < 13; i++) {
    const t = i / 12,
      a = [lerp(26, 9, t) + R(-2, 2), lerp(60, 14, t)],
      l = R(9, 24)
    draw(
      [
        [a[0], a[1]],
        [a[0] + l * 0.5 + R(-1, 1), a[1] - l * R(0.05, 0.45)],
        [a[0] + l, a[1] - l * R(0.2, 0.75)]
      ],
      { w: R(0.24, 0.4), d: R(0.09, 0.22), red: 0.2 }
    )
  }
  for (let i = 0; i < 11; i++) {
    const y = R(10, 52),
      x = R(-34, -20),
      l = R(7, 16)
    draw(
      [
        [x - l * 0.4, y - R(0, 3)],
        [x, y],
        [x + l * 0.6, y + R(1, 5)]
      ],
      { w: R(0.22, 0.36), d: R(0.08, 0.17), red: 0.1 }
    )
  }
  for (let i = 0; i < 14; i++) {
    const x = R(-34, 32),
      y = R(64, 88),
      l = R(5, 13)
    draw(
      [
        [x - l / 2, y + R(-1.5, 1.5)],
        [x, y + R(-0.6, 0.6)],
        [x + l / 2, y + R(-1.5, 1.5)]
      ],
      { w: R(0.22, 0.36), d: R(0.08, 0.2), red: 0.2 }
    )
  }
  for (let i = 0; i < 46; i++) {
    const x = R(-34, 34),
      y = R(6, 90),
      a = R(0, PI),
      l = R(3, 10)
    draw(
      [
        [x - (cos(a) * l) / 2, y - (sin(a) * l) / 2],
        [x + R(-0.5, 0.5), y + R(-0.5, 0.5)],
        [x + (cos(a) * l) / 2, y + (sin(a) * l) / 2]
      ],
      { w: R(0.16, 0.26), d: R(0.04, 0.11) }
    )
  }
  draw(
    [
      [-30, 1],
      [-14, 4.6],
      [2, 4.0],
      [16, 5.6],
      [31, 2]
    ],
    { w: 0.6, d: 0.48, red: 0.6 }
  )
  draw(
    [
      [-30, -6.5],
      [-12, -4.6],
      [4, -5.6],
      [18, -4],
      [31, -7]
    ],
    { w: 0.5, d: 0.34, red: 0.4 }
  )
  draw(
    [
      [-26, -14],
      [-8, -13],
      [10, -14.5],
      [26, -13]
    ],
    { w: 0.42, d: 0.2, red: 0.2 }
  )
  const VP = [
    [
      [3, 4],
      [7, -30],
      [13, -64],
      [4, -110],
      [-7, -160],
      [-5, -230]
    ],
    [
      [-9, 2],
      [-14, -34],
      [-19, -74],
      [-9, -130],
      [2, -200]
    ],
    [
      [11, -28],
      [18, -60],
      [25, -96],
      [19, -150],
      [15, -215]
    ],
    [
      [13, -64],
      [4, -82],
      [-9, -130]
    ]
  ]
  for (const v of VP) draw(v, { w: 1, d: 0, blue: 0.75, step: 4, full: 1 })
  close(n)
  n = open('back')
  for (const [k, D] of DIGITS.slice(1).entries()) {
    const [x, y] = D.b[0].p
    for (let i = 0; i < 8; i++) {
      const o = i * 2.5 - 9,
        h = R(4.5, 8.5)
      draw(
        [
          [x - h, y + o + R(-1, 1) - abs(o) * 0.1],
          [x + R(-1, 1), y + o],
          [x + h, y + o + R(-1, 1) - abs(o) * 0.1]
        ],
        { w: R(0.3, 0.44), d: R(0.12, 0.25) * (k === 3 ? 0.8 : 1), red: 0.1 }
      )
    }
  }
  for (let i = 0; i < 3; i++) {
    const a = DIGITS[i + 1].b[0].p,
      b = DIGITS[i + 2].b[0].p,
      x = (a[0] + b[0]) / 2,
      y = (a[1] + b[1]) / 2 + 13
    for (let k = 0; k < 5; k++)
      draw(
        [
          [x - R(5, 9), y + k * 2 - 5],
          [x, y + k * 2 - 3 + R(-0.6, 0.6)],
          [x + R(5, 9), y + k * 2 - 5]
        ],
        { w: 0.32, d: R(0.1, 0.2) }
      )
  }
  for (let i = 0; i < 34; i++) {
    const x = R(-36, 38),
      y = R(-6, 70),
      l = R(6, 17),
      t = R(-0.35, 0.35)
    draw(
      [
        [x - l / 2, y - (t * l) / 2],
        [x, y + R(-0.6, 0.6)],
        [x + l / 2, y + (t * l) / 2]
      ],
      { w: R(0.2, 0.34), d: R(0.05, 0.12) }
    )
  }
  for (const y of [3, -3.5, -9])
    draw(
      [
        [-28, y - 2],
        [-9, y + R(-1, 1)],
        [10, y + R(-1, 1)],
        [28, y - 2]
      ],
      { w: 0.4, d: 0.15 }
    )
  for (const v of VEINS)
    draw(
      v.filter((_, k) => k % 3 === 0 || k === v.length - 1),
      { w: 1, d: 0, blue: 0.5, step: 4, full: 1 }
    )
  close(n)
  const wrap = (x, y, s) => {
    const z = 16 + 12 * clamp(-y / 200, 0, 1)
    return [Math.atan2(x, z) * lerp(24, 40, clamp(-y / 215, 0, 1)), y]
  }
  n = open('armb')
  for (const v of VEINS)
    draw(
      v.filter((_, k) => k % 3 === 0 || k === v.length - 1).map(p => wrap(...p)),
      { w: 1.2, d: 0, blue: 0.7, step: 6, full: 1 }
    )
  close(n)
  n = open('armp')
  for (const v of VP)
    draw(
      v.map(p => wrap(...p)),
      { w: 1.2, d: 0, blue: 0.85, step: 6, full: 1 }
    )
  for (let i = 0; i < 9; i++) {
    const y = R(-120, -20)
    draw(
      [
        [-30, y + R(-3, 3)],
        [0, y + R(-2, 2)],
        [30, y + R(-3, 3)]
      ],
      { w: 0.6, d: 0.1 }
    )
  }
  close(n)
  const wide = 256,
    rows = Math.ceil(seg.length / wide),
    d = new Float32Array(wide * 3 * rows * 4)
  seg.forEach((s, i) => d.set(s, i * 12))
  const t = new T.DataTexture(d, wide * 3, rows, T.RGBAFormat, T.FloatType)
  t.needsUpdate = true
  return { t, lists, count: seg.length }
}

const shared = `
float bh21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float bh31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float bn2(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(bh21(i),bh21(i+vec2(1,0)),f.x),mix(bh21(i+vec2(0,1)),bh21(i+1.),f.x),f.y);}
float bn(vec3 p){vec3 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(mix(bh31(i),bh31(i+vec3(1,0,0)),f.x),mix(bh31(i+vec3(0,1,0)),bh31(i+vec3(1,1,0)),f.x),f.y),mix(mix(bh31(i+vec3(0,0,1)),bh31(i+vec3(1,0,1)),f.x),mix(bh31(i+vec3(0,1,1)),bh31(i+1.),f.x),f.y),f.z);}
float bf(vec3 p){return bn(p)*.52+bn(p*2.03+7.1)*.28+bn(p*4.1+3.7)*.20;}
vec2 bcell(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=vec2(bh21(i+g),bh21(i+g+57.3));float d=dot(g+o-f,g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(vec2(a,b));}
`

const vert = `precision highp float;
in vec3 position,normal,aQ;in vec2 aDot,aSheet;out vec3 vP,vN,vQ;out vec2 vC;
void main(){vP=position;vN=normal;vQ=aQ;vC=aSheet;gl_Position=vec4(aDot/vec2(${W}.,${H}.)*2.-1.,0.,1.);}`

const paint = `  precision highp float;
  precision highp int;
  precision highp sampler2D;
  in vec3 vP,vN,vQ;
  in vec2 vC;
  layout(location=0) out vec4 oH;
  layout(location=1) out vec4 oC;
  uniform int uPalm,uPart;
  uniform ivec2 uSeg;
  uniform sampler2D uLines;
  uniform vec4 uJoint,uNail;
  uniform vec4 uKnuckle[4];
  ${shared}
  float nailIn(vec2 p){
    float c=(uNail.y+uNail.z)*.5,h=(uNail.z-uNail.y)*.5,e=p.y<c?2.5:3.2;
    return (1.-pow(pow(abs(p.x)/uNail.x,e)+pow(abs(p.y-c)/h,e),1./e))*uNail.x;
  }
  void main(){
    vec2 c=vC;
    vec3 n=normalize(vN);
    float h=0.,line=0.,flush=0.,vein=0.;
    for(int i=uSeg.x;i<uSeg.x+uSeg.y;i++){
      ivec2 t=ivec2((i%256)*3,i/256);
      vec4 a=texelFetch(uLines,t,0);
      vec2 e=a.zw-a.xy,w=c-a.xy;
      float u=clamp(dot(w,e)/max(dot(e,e),1e-6),0.,1.),d=length(w-e*u);
      if(d>6.)continue;
      vec4 b=texelFetch(uLines,t+ivec2(1,0),0),r=texelFetch(uLines,t+ivec2(2,0),0);
      float wide=mix(b.x,b.y,u),deep=mix(b.z,b.w,u);
      line=max(line,deep*exp(-pow(d/wide,1.3)));
      flush=max(flush,mix(r.x,r.y,u)*exp(-d*d/(wide*wide*9.+.4)));
      vein=max(vein,mix(r.z,r.w,u)*exp(-d*d*.16));
    }
    float big=bf(vP*.045),mid=bf(vP*.13+9.),spots=bf(vP*.34+21.),fine=bn(vP*1.1);
    float blood,tan_,rough,cells=1.,grease=bf(vP*.09+50.);
    vec3 col;
    float turn=uPart==0?atan(-vQ.z,abs(vQ.x))*.62:-n.z,
      tone=smoothstep(-.52,.66,turn+.42*(mid-.45)+.12*(spots-.45));
    vec3 colB=mix(vec3(.462,.250,.160),vec3(.545,.320,.215),big),
      colP=mix(vec3(.560,.325,.218),vec3(.620,.385,.262),big);
    float tanB=.10+.26*smoothstep(0.,-60.,vP.y)+.10*mid,tanP=uPart==2?.10:.02;
    float bloodB=.14+.30*smoothstep(.42,.75,mid)+.10*(spots-.5),
      isle=smoothstep(.44,.68,bf(vP*.40+3.)+.35*(mid-.45)),bloodP=.40+.26*(mid-.4)-.30*isle+.22*(spots-.5);
    colP=mix(colP,vec3(.655,.440,.285),.36*isle);
    if(uPart==1){
      vec2 q1=(vP.xy-vec2(27.,38.))/vec2(16.,26.),q2=(vP.xy-vec2(-28.,36.))/vec2(12.,28.),
        q3=(vP.xy-vec2(0.,48.))/18.;
      bloodP+=.20*(exp(-dot(q1,q1))+exp(-dot(q2,q2)))-.22*exp(-dot(q3,q3))+.18*smoothstep(70.,82.,vP.y);
      bloodP*=smoothstep(-24.,8.,vP.y)*.75+.25;
    }
    if(uPart==2)bloodP*=.28;
    col=mix(colB,colP,tone);
    tan_=mix(tanB,tanP,tone);
    blood=mix(bloodB,bloodP,tone);
    if(uPalm==0){
      float s=uPart==2?.62:1.;
      vec2 w=c*s+.75*(vec2(bn2(c*.33),bn2(c*.33+31.))-.5)*2.;
      mat2 turn=mat2(.93,.36,-.36,.93);
      vec2 k=bcell(turn*w*vec2(.98,1.42)),k2=bcell(turn*w*vec2(2.3,2.9)+9.);
      float p1=smoothstep(0.,.34,k.y-k.x),p2=smoothstep(0.,.4,k2.y-k2.x);
      cells=mix(p1,p1*p2,.4);
      h+=.052*p1+(uPart==2?0.:.017)*p2+.05*(bn2(c*.8+3.)-.5)+.02*(bn2(c*2.6)-.5);
      rough=.45+.09*grease;
      vec2 g=c/7.,i=floor(g);
      float f=(1.-smoothstep(.04,.13,length(fract(g)-.25-.5*vec2(bh21(i),bh21(i+57.3)))+.03*(bn2(c*1.5)-.5)))
        *step(.80,bh21(i+3.));
      tan_+=.55*f*(uPart==0?.4:1.);
      g=c/2.1;
      i=floor(g);
      f=1.-smoothstep(.03,.11,length(fract(g)-.2-.6*vec2(bh21(i+7.),bh21(i+77.3))));
      if(uPart>0){
        h-=.05*f;
        tan_+=.25*f*step(.5,bh21(i+13.));
      }
      if(uPart==1)for(int j=0;j<4;j++){
        vec2 q=(vP.xy-uKnuckle[j].xy)/vec2(8.2,9.5);
        blood+=.42*exp(-dot(q,q))*(.7+.6*spots);
      }
    } else{
      float y=c.y,x=c.x,f;
      if(uPart==0&&y>uJoint.y+1.5){
        float o=uJoint.y+(uJoint.z-uJoint.y)*.50,v=y-o,
          up=length(vec2(x*1.02,v)+.9*(vec2(bn2(c*.21),bn2(c*.21+8.))-.5));
        f=mix(up,-v+.018*x*x,smoothstep(0.,9.,-v-.25*abs(x)));
      }
      else if(uPart==0)f=y+.020*x*x*(mod(uJoint.w,2.)<1.?1.:.4)+.30*x+3.2*bn2(c*.11);
      else f=y*.86+x*(.42-.010*y)+9.*bn2(c*.040)+2.4*bn2(c*.13);
      float r=sin(f*13.1),dry=smoothstep(.62,.80,bn2(c*.16+60.));
      float keep=1.-.55*dry;
      if(uPart<2)h+=.0165*r*keep;
      h+=.055*(bn2(c*.75+3.)-.5)+.016*(bn2(c*3.)-.5);
      cells=.80+.20*r*keep;
      h+=.10*(bn2(c*.28+17.)-.5)*(bn2(c*vec2(.9,.5))-.3);
      float thin=uPart==2?1.:uPart==1?smoothstep(-8.,-24.,vP.y):0.;
      if(thin>0.){
        vec2 w=c*.8+.8*(vec2(bn2(c*.3),bn2(c*.3+31.))-.5)*2.,k=bcell(w*vec2(1.45,.95));
        h+=thin*(.040*smoothstep(0.,.34,k.y-k.x)+.05*(bn2(c*vec2(.5,.16)+4.)-.5));
      }
      rough=.46+.12*grease+.08*dry+.08*thin;
    }
    if(uPart==0){
      float a=(c.y-uJoint.x)/6.2,d=(c.y-uJoint.y)/4.2;
      if(uPalm==0){
        blood+=.50*exp(-a*a)*(.65+.7*spots)+.30*exp(-d*d)+.24*smoothstep(uJoint.y+3.,uJoint.y+9.,c.y);
        rough-=.05*exp(-a*a);
      }
      else blood+=.36*smoothstep(uJoint.y+2.,uJoint.y+12.,c.y)-.06;
      if(uPalm==0&&vQ.z>0.){
        float i=nailIn(vQ.xy),round_=vQ.y-uNail.y;
        blood+=.34*(1.-smoothstep(0.,2.6,-i));
        float torn=bn2(vec2(atan(vQ.x,vQ.y-uNail.y-6.)*16.,i*1.3)),lip=exp(-pow((i+.10+.32*(torn-.5))/.24,2.))
          *(1.-smoothstep(uNail.z-4.,uNail.z-2.,vQ.y));
        h+=.12*lip*(.4+torn);
        col=mix(col,vec3(.70,.56,.44),.55*lip*smoothstep(.35,.7,torn));
        rough+=.22*lip;
        h-=.05*exp(-pow((i+.9)/.35,2.))*(1.-smoothstep(uNail.z-4.,uNail.z-2.,vQ.y));
        float under=smoothstep(.15,.7,i)*(1.-smoothstep(uNail.z-4.5,uNail.z-2.,vQ.y));
        col*=1.-.34*under;
        float quick=smoothstep(uNail.z-2.2,uNail.z-.8,vQ.y);
        col=mix(col,vec3(.60,.40,.28),.5*quick*step(0.,i));
      }
    }
    h-=line;
    blood+=.62*flush;
    col*=exp(-tan_*vec3(.55,1.05,1.55));
    col*=mix(vec3(1.),vec3(1.03,.66,.60),clamp(blood*.86,0.,1.1));
    col=mix(col,col*vec3(.70,.92,1.02),vein*(uPalm==1?.62:.46));
    col*=.93+.14*fine;
    col*=1.-.20*(1.-cells);
    col*=mix(vec3(1.),vec3(.74,.55,.50),smoothstep(.03,.6,line));
    rough+=.10*(1.-cells)+.22*smoothstep(.05,.4,line);
    oH=vec4(h,rough,0.,1.);
    oC=vec4(sqrt(clamp(col,0.,1.)),1.);
  }`

const slope = `  precision highp float;
  precision highp sampler2D;
  uniform sampler2D uHigh;
  out vec4 o;
  void main(){
    ivec2 p=ivec2(gl_FragCoord.xy),m=textureSize(uHigh,0)-1;
    float s=float(m.x+1)/${W}.;
    float k=(gl_FragCoord.y<884.*s?${K}.:gl_FragCoord.x>1804.*s?${KA}:${KH})*s;
#define AT(X,Y) texelFetch(uHigh,clamp(p+ivec2(X,Y),ivec2(0),m),0).r
    vec4 a=texelFetch(uHigh,p,0);
    float r=AT(1,0),l=AT(-1,0),u=AT(0,1),d=AT(0,-1);
    vec2 g=vec2(r-l,u-d)*.5*k;
    float far=(AT(5,0)+AT(-5,0)+AT(0,5)+AT(0,-5)+AT(4,4)+AT(-4,4)+AT(4,-4)+AT(-4,-4))*.125;
    o=vec4(.5+g/3.,clamp(.5+(a.x-far)*2.2,0.,1.),a.y);
  }`

const copy = `precision highp float;uniform sampler2D uFrom;in vec2 vU;out vec4 o;void main(){o=vec4(texture(uFrom,vU).rgb,1.);}`
const full = `in vec3 position;out vec2 vU;void main(){vU=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`
const strand = `in vec3 position;in float aThin;out float vThin;void main(){vThin=aThin;gl_Position=vec4(position.xy/vec2(${W}.,${H}.)*2.-1.,0.,1.);}`

const hairs = `  precision highp float;
  in float vThin;
  layout(location=0) out vec4 oH;
  layout(location=1) out vec4 oC;
  void main(){
    oH=vec4(0.);
    oC=vec4(sqrt(vec3(.070,.036,.020)),vThin);
  }`

function fur() {
  const r = rng(551),
    R = (a, b) => a + (b - a) * r(),
    pos = [],
    thin = [],
    idx = []
  const one = (c, x, y, dx, dy, len, wide) => {
    const n = 4,
      l = hypot(dx, dy),
      bend = R(-0.25, 0.25),
      w = max(1.15, wide * c.k),
      a = min(0.92, ((wide * c.k) / w) * 1.25)
    let p = [x, y],
      t = Math.atan2(dy, dx)
    const b = pos.length / 3
    for (let i = 0; i <= n; i++) {
      const [X, Y] = spot(c, p[0], p[1]),
        k = 1 - 0.75 * (i / n) ** 2,
        nx = -sin(t) * w * k * 0.5,
        ny = cos(t) * w * k * 0.5
      pos.push(X + nx, Y + ny, 0, X - nx, Y - ny, 0)
      thin.push(a * (1 - (0.6 * i) / n), a * (1 - (0.6 * i) / n))
      if (i < n)
        idx.push(b + i * 2, b + i * 2 + 1, b + i * 2 + 2, b + i * 2 + 2, b + i * 2 + 1, b + i * 2 + 3)
      p = [p[0] + (cos(t) * len) / n, p[1] + (sin(t) * len) / n]
      t += bend / n
    }
  }
  const armB = armAt(0),
    armP = armAt(1),
    hand = handAt(0)
  for (let i = 0; i < 3400; i++) {
    const y = R(-366, -22),
      u = R(-64, 64),
      k = clamp((-y - 14) / 70, 0, 1)
    if (r() > 0.3 + 0.7 * k) continue
    one(armB, u, y, R(-0.75, -0.25), 1, R(6, 13) * (0.6 + 0.4 * k), R(0.05, 0.085))
  }
  for (let i = 0; i < 420; i++) {
    const y = R(-366, -60),
      s = r() < 0.5 ? -1 : 1
    one(armP, s * R(34, 64), y, R(-0.5, 0.5), 1, R(5, 10), R(0.04, 0.07))
  }
  for (let i = 0; i < 330; i++) {
    const x = R(-40, 24),
      y = R(-28, 62)
    if (r() > 0.95 - 0.011 * (x + 40) - 0.004 * max(0, y)) continue
    one(hand, x, y, R(-0.8, -0.3), 1, R(4, 9), R(0.045, 0.075))
  }
  DIGITS.forEach((D, d) => {
    if (!d) return
    const c = digitAt(d, 0)
    for (let i = 0; i < 26; i++)
      one(c, R(-0.62, 0.62) * D.P, R(0.4, 0.8) * D.A, R(-0.7, 0), 1, R(3, 6.5), R(0.045, 0.07))
    if (d < 4)
      for (let i = 0; i < 7; i++)
        one(c, R(-0.5, 0.5) * D.P, D.A + R(0.3, 0.55) * (D.D - D.A), R(-0.6, 0), 1, R(2, 4), R(0.035, 0.05))
  })
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('aThin', new T.Float32BufferAttribute(thin, 1))
  g.setIndex(idx)
  return g
}

let kit = null

export function warmSkin(renderer) {
  const raws = (f, v, u = {}, o = {}) =>
    new T.RawShaderMaterial({
      glslVersion: T.GLSL3,
      vertexShader: v,
      fragmentShader: f,
      uniforms: u,
      depthTest: false,
      depthWrite: false,
      side: T.DoubleSide,
      ...o
    })
  const u = {
    uPalm: { value: 0 },
    uPart: { value: 0 },
    uSeg: { value: new T.Vector2() },
    uLines: { value: null },
    uJoint: { value: new T.Vector4() },
    uNail: { value: new T.Vector4(6, 90, 104, 96) },
    uKnuckle: { value: DIGITS.slice(1).map(d => new T.Vector4(d.b[0].p[0], d.b[0].p[1], 0, 0)) }
  }
  kit = {
    u,
    skin: raws(paint, vert, u),
    hair: raws(hairs, strand, {}, { transparent: true }),
    slope: raws(slope, full, { uHigh: { value: null } }),
    copy: raws(copy, full, { uFrom: { value: null } })
  }
  const scene = new T.Scene(),
    g = new T.BufferGeometry().setAttribute(
      'position',
      new T.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3)
    )
  for (const k of ['skin', 'hair', 'slope', 'copy']) scene.add(new T.Mesh(g, kit[k]))
  renderer.compile(scene, new T.Camera())
  g.dispose()
}

export function paintSkin(renderer, arm, size = 1) {
  if (!kit) warmSkin(renderer)
  const { a, b, mix, q } = unroll(arm.pos, arm.nor, arm.on, arm.own),
    n = arm.on.length,
    I = arm.idx,
    lines = creases(),
    w = W * size,
    h = H * size
  const raw = new T.WebGLRenderTarget(w, h, {
    count: 2,
    depthBuffer: false,
    generateMipmaps: false,
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter
  })
  raw.textures[0].type = T.HalfFloatType
  raw.textures[1].type = T.UnsignedByteType
  raw.textures[1].minFilter = raw.textures[1].magFilter = T.LinearFilter
  const big = max(...(renderer.capabilities.isWebGL2 ? [renderer.capabilities.getMaxAnisotropy()] : [1])),
    keep = (x, y) =>
      new T.WebGLRenderTarget(x, y, {
        depthBuffer: false,
        generateMipmaps: true,
        minFilter: T.LinearMipmapLinearFilter,
        magFilter: T.LinearFilter,
        anisotropy: min(8, big)
      }),
    relief = keep(w, h),
    colour = keep(w / 2, h / 2)
  const cam = new T.Camera(),
    scene = new T.Scene(),
    geo = new T.BufferGeometry()
  const { u } = kit
  u.uLines.value = lines.t
  kit.slope.uniforms.uHigh.value = raw.textures[0]
  kit.copy.uniforms.uFrom.value = raw.textures[1]
  const mesh = new T.Mesh(geo, kit.skin)
  mesh.frustumCulled = false
  scene.add(mesh)
  geo.setAttribute('position', new T.BufferAttribute(arm.pos, 3))
  geo.setAttribute('normal', new T.BufferAttribute(arm.nor, 3))
  geo.setAttribute('aQ', new T.BufferAttribute(q, 3))
  const was = {
    t: renderer.getRenderTarget(),
    auto: renderer.autoClear,
    c: renderer.getClearColor(new T.Color()),
    a: renderer.getClearAlpha(),
    tone: renderer.toneMapping
  }
  renderer.autoClear = false
  renderer.setRenderTarget(raw)
  renderer.setClearColor(new T.Color().setRGB(0.73, 0.55, 0.45, T.LinearSRGBColorSpace), 1)
  renderer.clear()
  const uv = { hand: new Float32Array(n * 4), own: new Float32Array(n * 4) }
  const chart = (part, side, c, name, pick, D, d) => {
    const dot = new Float32Array(n * 2),
      sheet = new Float32Array(n * 2),
      ok = new Uint8Array(n)
    for (let v = 0; v < n; v++) {
      const y = arm.pos[v * 3 + 1]
      let U, V2
      if (part === 1) {
        U = a[v * 2 + side]
        V2 = y
      } else {
        U = b[v * 3 + side]
        V2 = b[v * 3 + 2]
      }
      const up = part === 2 && V2 < -338 ? -338 - V2 : 0,
        p = spot(c, U, V2),
        e = up ? spot(c, U * (1 - 0.24 * Math.min(1, up / 110)), -338 + up * 0.8) : p
      dot[v * 2] = p[0]
      dot[v * 2 + 1] = p[1]
      sheet[v * 2] = U
      sheet[v * 2 + 1] = V2
      ok[v] = pick(v) && (part === 1 ? U > c.lo && U < c.hi : abs(U * c.k) < c.half * 1.12) ? 1 : 0
      if (part === 1 || ok[v] || up) {
        const o = part === 1 ? uv.hand : uv.own
        if (part === 1 || pick(v) || up) {
          o[v * 4 + side * 2] = e[0] / W
          o[v * 4 + side * 2 + 1] = e[1] / H
        }
      }
    }
    const f = [],
      far = part === 2 ? 24 : 9
    for (let t = 0; t < I.length; t += 3) {
      const i = I[t],
        j = I[t + 1],
        k = I[t + 2],
        p = sheet[i * 2],
        q = sheet[j * 2],
        s = sheet[k * 2]
      if (ok[i] && ok[j] && ok[k] && max(p, q, s) - min(p, q, s) < far) f.push(i, j, k)
    }
    const at = (k, x) => {
      geo.setAttribute(k, new T.BufferAttribute(x, 2))
    }
    at('aDot', dot)
    at('aSheet', sheet)
    geo.setIndex(f)
    u.uPart.value = part
    u.uPalm.value = side
    u.uSeg.value.set(...lines.lists[name])
    if (D) {
      u.uJoint.value.set(D.A, D.D, D.L, d)
      u.uNail.value.set(D.nail.w, D.nail.root, D.nail.tip, D.s0)
    }
    renderer.render(scene, cam)
  }
  for (const side of [0, 1]) {
    const shown = v => (side ? mix[v * 2 + 1] > 0 : mix[v * 2 + 1] < 1)
    chart(
      1,
      side,
      handAt(side),
      side ? 'palm' : 'back',
      v => arm.pos[v * 3 + 1] > -29 && mix[v * 2] < 1 && shown(v)
    )
    chart(
      2,
      side,
      armAt(side),
      side ? 'armp' : 'armb',
      v => arm.pos[v * 3 + 1] < 4 && arm.pos[v * 3 + 1] > -371
    )
    DIGITS.forEach((D, d) =>
      chart(
        0,
        side,
        digitAt(d, side),
        (side ? 'p' : 'b') + d,
        v => arm.pos[v * 3 + 1] >= 10 && arm.on[v] === d && b[v * 3 + 2] > (d ? 3 : 20),
        D,
        d
      )
    )
  }
  const hair = new T.Mesh(fur(), kit.hair)
  hair.frustumCulled = false
  scene.remove(mesh)
  scene.add(hair)
  renderer.render(scene, cam)
  scene.remove(hair)
  const quad = new T.Mesh(
    new T.BufferGeometry().setAttribute(
      'position',
      new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)
    ),
    kit.slope
  )
  quad.frustumCulled = false
  scene.add(quad)
  renderer.setRenderTarget(relief)
  renderer.render(scene, cam)
  quad.material = kit.copy
  renderer.setRenderTarget(colour)
  renderer.render(scene, cam)
  renderer.setRenderTarget(was.t)
  renderer.autoClear = was.auto
  renderer.setClearColor(was.c, was.a)
  raw.dispose()
  lines.t.dispose()
  hair.geometry.dispose()
  for (const k of ['skin', 'hair', 'slope', 'copy']) kit[k].dispose()
  kit = null
  return {
    relief: relief.texture,
    colour: colour.texture,
    hand: uv.hand,
    own: uv.own,
    mix,
    segments: lines.count
  }
}
