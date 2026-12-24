import * as T from 'three'
import { rng } from '../engine/model.js'

const TAU = Math.PI * 2

const shade = (hex, k) => {
  const c = new T.Color(hex)
  k > 0 ? c.lerp(new T.Color(1, 1, 1), k) : c.multiplyScalar(1 + k)
  return '#' + c.getHexString()
}

const SERIF = 'Georgia, serif',
  SANS = 'Arial, Helvetica, sans-serif',
  HEAVY = '"Arial Black", "Arial Bold", Arial, sans-serif',
  SLIM = '"Arial Narrow", Arial, sans-serif',
  HAND = '"Brush Script MT", "Segoe Script", cursive',
  COOPER = '"Cooper Black", "Arial Rounded MT Bold", Georgia, serif'

function fit(
  c,
  t,
  x,
  y,
  wide,
  size,
  font,
  ink,
  { style = 'bold', space = 0, align = 'center', outline, lift, arch = 0 } = {}
) {
  c.save()
  c.textAlign = align
  c.textBaseline = 'middle'
  c.letterSpacing = space + 'px'
  c.font = `${style} ${size}px ${font}`
  const w = c.measureText(t).width
  if (w > wide) {
    size *= wide / w
    c.letterSpacing = (space * wide) / w + 'px'
    c.font = `${style} ${size}px ${font}`
  }
  c.lineJoin = 'round'
  if (lift) {
    c.fillStyle = lift
    c.fillText(t, x + size * 0.045, y + size * 0.055)
  }
  if (outline) {
    c.strokeStyle = outline
    c.lineWidth = size * 0.16
    c.strokeText(t, x, y)
  }
  c.fillStyle = ink
  c.fillText(t, x, y)
  c.restore()
  return size
}

function small(c, t, x, y, wide, size, ink, { font = SLIM, style = '', lead = 1.18, max = 99 } = {}) {
  c.save()
  c.font = `${style} ${size}px ${font}`
  c.fillStyle = ink
  c.textAlign = 'left'
  c.textBaseline = 'top'
  let line = '',
    n = 0
  for (const w of t.split(' ')) {
    const q = line ? line + ' ' + w : w
    if (c.measureText(q).width > wide && line) {
      c.fillText(line, x, y)
      y += size * lead
      line = w
      if (++n >= max) {
        c.restore()
        return y
      }
    } else line = q
  }
  c.fillText(line, x, y)
  c.restore()
  return y + size * lead
}

const photo = (c, P, kind, x, y, s) => {
  const p = P[kind]
  s *= 1.14
  if (p) c.drawImage(p, x - s / 2, y - s / 2, s, s)
}

const rays = (c, x, y, R, n, ink) => {
  c.save()
  c.translate(x, y)
  c.fillStyle = ink
  for (let i = 0; i < n; i++) {
    c.rotate(TAU / n)
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(-R * Math.sin(TAU / n / 4), -R)
    c.lineTo(R * Math.sin(TAU / n / 4), -R)
    c.fill()
  }
  c.restore()
}

const grade = (c, x, y, w, h, ...s) => {
  const g = c.createLinearGradient(x, y, x, y + h)
  s.forEach((q, i) => g.addColorStop(i / (s.length - 1), q))
  c.fillStyle = g
  c.fillRect(x, y, w, h)
}

function suds(c, x, y, s, a, b, r) {
  c.save()
  c.translate(x, y)
  c.scale(s, s)
  rays(c, 0, 0, 150, 22, a)
  const g = c.createRadialGradient(0, 0, 5, 0, 0, 92)
  g.addColorStop(0, '#ffffff')
  g.addColorStop(0.6, '#f4fbff')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  c.fillStyle = g
  c.beginPath()
  c.arc(0, 0, 92, 0, 7)
  c.fill()
  for (let i = 0; i < 34; i++) {
    const w = r() * TAU,
      q = 20 + 95 * Math.sqrt(r()),
      R = 5 + 20 * r() ** 2,
      X = q * Math.cos(w),
      Y = q * Math.sin(w) * 0.8 + 16,
      k = c.createRadialGradient(X - R * 0.3, Y - R * 0.35, R * 0.05, X, Y, R)
    k.addColorStop(0, 'rgba(255,255,255,.98)')
    k.addColorStop(0.35, 'rgba(214,238,250,.35)')
    k.addColorStop(0.85, 'rgba(120,180,220,.35)')
    k.addColorStop(1, b)
    c.fillStyle = k
    c.beginPath()
    c.arc(X, Y, R, 0, 7)
    c.fill()
    c.fillStyle = 'rgba(255,255,255,.95)'
    c.beginPath()
    c.ellipse(X - R * 0.36, Y - R * 0.42, R * 0.2, R * 0.11, -0.7, 0, 7)
    c.fill()
  }
  c.restore()
}

const flash = (c, x, y, R, t, bg, ink, rot = 0.2, n = 16) => {
  c.save()
  c.translate(x, y)
  c.rotate(rot)
  c.fillStyle = 'rgba(0,0,0,.22)'
  const star = k => {
    c.beginPath()
    for (let i = 0; i < n * 2; i++) {
      const w = (i / n) * Math.PI,
        d = i % 2 ? R * 0.8 : R
      c.lineTo(d * Math.cos(w) + k, d * Math.sin(w) + k)
    }
    c.fill()
  }
  star(2)
  c.fillStyle = bg
  star(0)
  const L = t.split('|')
  L.forEach((q, i) =>
    fit(
      c,
      q,
      0,
      (i - (L.length - 1) / 2) * R * 0.46 + 1,
      R * 1.36,
      R * (L.length > 1 ? 0.46 : 0.6),
      HEAVY,
      ink,
      { style: '' }
    )
  )
  c.restore()
}

export const BRANDS = {
  Sunup: { f: COOPER, s: '', a: '#f7b32b', b: '#b5290f', c: '#fff6df' },
  Lobo: { f: HEAVY, s: 'italic', a: '#a5200f', b: '#2a0f0a', c: '#ffe5ae' },
  Pecos: { f: SERIF, s: 'bold', a: '#1b4c84', b: '#b8261a', c: '#f8f1dd' },
  'Big Sky': { f: HAND, s: '', a: '#74261a', b: '#e2a13a', c: '#f8e6bd' },
  'Dixie Jo': { f: COOPER, s: '', a: '#17655e', b: '#e46a24', c: '#fdf0cb' },
  'Rio Bravo': { f: HEAVY, s: '', a: '#d95d19', b: '#4b1a0c', c: '#fff1c6' },
  Mira: { f: HEAVY, s: 'italic', a: '#1746a8', b: '#e8321f', c: '#ffffff' },
  Oasis: { f: SERIF, s: 'bold italic', a: '#e3b21d', b: '#1f6a50', c: '#fff9e2' },
  Tanager: { f: SERIF, s: 'bold', a: '#efe2c2', b: '#a93018', c: '#fffaf0' },
  Alta: { f: SANS, s: 'bold', a: '#dcebf2', b: '#1c5590', c: '#ffffff' },
  Coyote: { f: COOPER, s: '', a: '#8c421c', b: '#f1a42c', c: '#ffeab8' },
  Verde: { f: SERIF, s: 'bold italic', a: '#2f7434', b: '#f0c430', c: '#fff7d4' },
  Pinto: { f: HAND, s: '', a: '#d9607f', b: '#6c1c3a', c: '#fff1e6' },
  Halo: { f: HEAVY, s: '', a: '#f4d02e', b: '#1c3c86', c: '#ffffff' },
  Juniper: { f: SERIF, s: 'bold', a: '#1f6b4c', b: '#c89a36', c: '#fbf4d8' },
  'Red Rock': { f: SLIM, s: 'bold', a: '#b53d22', b: '#f0c069', c: '#ffefd0' }
}

const packs = [
  [
    'Sunup',
    'Corn Flakes',
    'flakes',
    'Toasted golden & crisp',
    '12 OZ.',
    0,
    'Milled corn, sugar, salt, malt flavoring.'
  ],
  [
    'Lobo',
    'Chili Mix',
    'chili',
    'Just add beef & tomatoes',
    '8 OZ.',
    1,
    'Chili pepper, dried onion, salt, garlic, cumin, oregano.'
  ],
  [
    'Pecos',
    'Saltines',
    'saltines',
    '4 fresh packs inside',
    '16 OZ.',
    2,
    'Enriched flour, vegetable shortening, salt, yeast, soda.'
  ],
  [
    'Big Sky',
    'Ground Coffee',
    'coffee',
    'Mountain grown · drip grind',
    '1 LB.',
    3,
    '100% pure roasted coffee.'
  ],
  [
    'Dixie Jo',
    'Salted Peanuts',
    'peanuts',
    'Roasted in the shell & out',
    '14 OZ.',
    4,
    'Peanuts, peanut oil, salt.'
  ],
  [
    'Rio Bravo',
    'Tortilla Chips',
    'tortilla',
    'Stone ground white corn',
    '11 OZ.',
    5,
    'Ground corn, vegetable oil, salt, lime.'
  ],
  [
    'Mira',
    'Laundry Soap',
    'suds',
    'Whiter whites in any water',
    '3 LBS. 1 OZ.',
    6,
    'Soap, washing soda, borax, bluing, perfume.'
  ],
  [
    'Oasis',
    'Cheese Crackers',
    'cheese',
    'Baked with real cheddar',
    '10 OZ.',
    0,
    'Enriched flour, cheddar cheese, shortening, salt, paprika.'
  ],
  [
    'Tanager',
    'Pancake Mix',
    'pancakes',
    'Light as a feather',
    '32 OZ.',
    2,
    'Wheat flour, corn flour, sugar, leavening, dried buttermilk, salt.'
  ],
  ['Alta', 'Powdered Milk', 'milk', 'Makes 8 full quarts', '25 OZ.', 5, 'Nonfat dry milk, vitamins A and D.'],
  [
    'Coyote',
    'Oat Loops',
    'loops',
    'Honey sweet oat cereal',
    '15 OZ.',
    4,
    'Oat flour, sugar, honey, wheat starch, salt.'
  ],
  [
    'Verde',
    'Rice Dinner',
    'rice',
    'Ready in 20 minutes',
    '7 OZ.',
    1,
    'Long grain rice, dried peas, carrots, peppers, salt, spices.'
  ],
  [
    'Pinto',
    'Sugar Wafers',
    'wafers',
    'Strawberry & vanilla',
    '9 OZ.',
    3,
    'Sugar, flour, shortening, cornstarch, dried strawberries.'
  ],
  [
    'Halo',
    'Scrub Powder',
    'suds',
    'Cuts grease on contact',
    '21 OZ.',
    6,
    'Ground feldspar, soda ash, bleach, soap.'
  ],
  [
    'Juniper',
    'Tea Bags',
    'tea',
    '48 orange pekoe tea bags',
    '3 OZ.',
    2,
    'Orange pekoe and pekoe cut black tea.'
  ],
  [
    'Red Rock',
    'Grahams',
    'graham',
    'Honey baked',
    '16 OZ.',
    1,
    'Graham flour, sugar, honey, molasses, shortening, salt.'
  ]
]

export const PACK = { front: 352 / 512, top: 400 / 512 }

const worn = (c, r, x, y, w, h, n, k = 1) => {
  c.save()
  for (let i = 0; i < n; i++) {
    const s = (r() * 4) | 0,
      a = r(),
      L = (2 + r() * r() * 26) * k
    c.globalAlpha = 0.1 + 0.38 * r()
    c.fillStyle = r() > 0.35 ? '#efe7d5' : '#b9a88a'
    s < 2
      ? c.fillRect(x + (s ? w - 1.6 * r() - 0.8 : 0), y + a * h, 1 + 1.6 * r(), L)
      : c.fillRect(x + a * w, y + (s > 2 ? h - 1.6 * r() - 0.8 : 0), L, 1 + 1.6 * r())
  }
  for (let i = 0; i < n * 0.5; i++) {
    c.globalAlpha = 0.03 + 0.07 * r()
    c.fillStyle = '#4a3418'
    c.beginPath()
    c.ellipse(x + r() * w, y + r() * h, 0.4 + 2.2 * r() ** 3, 0.4 + 1.4 * r() ** 3, r() * 3, 0, 7)
    c.fill()
  }
  c.restore()
}

export function drawPacks(c, S, P) {
  const N = S / 4,
    k = N / 512
  packs.forEach(([brand, name, pic, line, weight, plan, parts], i) => {
    const r = rng(i * 77 + 5),
      B = BRANDS[brand],
      W = 352,
      H = 512,
      X = 176,
      mark = (x, y, w, size, ink, o = {}) => fit(c, brand, x, y, w, size, B.f, ink, { style: B.s, ...o }),
      title = (y, size, ink, o = {}) =>
        fit(c, name.toUpperCase(), X, y, o.w ?? W - 34, size, o.f ?? HEAVY, ink, { style: '', ...o })
    c.save()
    c.translate((i % 4) * N, (i >> 2) * N)
    c.scale(k, k)
    c.beginPath()
    c.rect(0, 0, 512, 512)
    c.clip()
    c.save()
    c.beginPath()
    c.rect(0, 0, W, H)
    c.clip()
    if (plan === 0) {
      grade(c, 0, 0, W, H, shade(B.a, 0.18), B.a, shade(B.a, -0.1))
      rays(c, X, 330, 430, 26, 'rgba(255,255,255,.16)')
      grade(c, 0, 392, W, 120, shade(B.b, 0.05), shade(B.b, -0.35))
      c.fillStyle = B.c
      c.fillRect(0, 388, W, 5)
      mark(X, 78, W - 28, 118, B.b, { outline: B.c, lift: shade(B.b, -0.5) })
      title(158, 40, B.b)
      fit(c, line, X, 190, W - 60, 18, SERIF, shade(B.b, -0.35), { style: 'italic bold' })
      photo(c, P, pic, X, 322, 352)
      flash(c, 52, 226, 36, 'NEW|CRISP', B.b, B.c, -0.22)
    }
    if (plan === 1) {
      grade(c, 0, 0, W, H, shade(B.a, 0.06), shade(B.a, -0.3))
      c.fillStyle = B.b
      c.beginPath()
      c.moveTo(0, 34)
      c.lineTo(W, 8)
      c.lineTo(W, 122)
      c.lineTo(0, 150)
      c.fill()
      c.fillStyle = B.c
      for (const [y, h] of [
        [150, 4],
        [158, 2]
      ]) {
        c.beginPath()
        c.moveTo(0, y)
        c.lineTo(W, y - 28)
        c.lineTo(W, y - 28 + h)
        c.lineTo(0, y + h)
        c.fill()
      }
      c.save()
      c.translate(X, 80)
      c.rotate(-0.076)
      mark(0, 2, W - 44, 92, B.c, { lift: 'rgba(0,0,0,.5)' })
      c.restore()
      title(192, 40, B.c)
      fit(c, line, X, 221, W - 50, 17, SANS, B.c, { style: 'italic' })
      const g = c.createRadialGradient(X, 352, 20, X, 352, 210)
      g.addColorStop(0, shade(B.a, 0.42))
      g.addColorStop(1, 'rgba(0,0,0,0)')
      c.fillStyle = g
      c.fillRect(0, 230, W, 282)
      photo(c, P, pic, X, 346, 330)
    }
    if (plan === 2) {
      grade(c, 0, 0, W, H, shade(B.c, 0.2), B.c, shade(B.c, -0.06))
      c.fillStyle = B.a === '#efe2c2' ? B.b : B.a
      c.fillRect(0, 0, W, 16)
      c.fillRect(0, 496, W, 16)
      const M = B.a === '#efe2c2' ? B.b : B.a
      c.beginPath()
      c.ellipse(X, 82, 150, 52, 0, 0, 7)
      c.fill()
      c.strokeStyle = B.b === '#c89a36' ? B.b : B.c
      c.lineWidth = 3
      c.beginPath()
      c.ellipse(X, 82, 142, 45, 0, 0, 7)
      c.stroke()
      mark(X, 84, 238, 72, B.c)
      title(162, 44, M)
      fit(c, line, X, 192, W - 50, 17, SERIF, shade(M, -0.3), { style: 'italic' })
      c.save()
      c.beginPath()
      c.roundRect(20, 212, W - 40, 250, 26)
      c.clip()
      grade(c, 20, 212, W - 40, 250, shade(M, 0.55), shade(M, 0.12), shade(M, -0.18))
      c.fillStyle = 'rgba(255,255,255,.14)'
      for (let y = 212; y < 470; y += 22) c.fillRect(20, y, W - 40, 11)
      for (let x = 20; x < W - 10; x += 22) c.fillRect(x, 212, 11, 250)
      photo(c, P, pic, X, 336, 318)
      c.restore()
      c.strokeStyle = M
      c.lineWidth = 4
      c.beginPath()
      c.roundRect(20, 212, W - 40, 250, 26)
      c.stroke()
    }
    if (plan === 3) {
      grade(c, 0, 0, W, H, B.a, shade(B.a, -0.22))
      const Q = [B.b, shade(B.b, 0.45), B.c]
      c.lineWidth = 17
      Q.forEach((q, j) => {
        c.strokeStyle = q
        c.beginPath()
        c.moveTo(-10, 250 + j * 17)
        c.bezierCurveTo(90, 250 + j * 17, 96, 176 + j * 17, 190, 176 + j * 17)
        c.lineTo(W + 10, 176 + j * 17)
        c.stroke()
      })
      mark(X, 88, W - 40, 120, B.c, { lift: shade(B.a, -0.6) })
      title(304, 36, B.c, { w: W - 50 })
      fit(c, line, X, 330, W - 50, 16, SANS, B.c, { style: '' })
      const g = c.createRadialGradient(X, 410, 10, X, 410, 180)
      g.addColorStop(0, shade(B.c, -0.05))
      g.addColorStop(1, 'rgba(0,0,0,0)')
      c.globalAlpha = 0.55
      c.fillStyle = g
      c.fillRect(0, 310, W, 202)
      c.globalAlpha = 1
      photo(c, P, pic, X, 416, 236)
    }
    if (plan === 4) {
      grade(c, 0, 0, W, H, B.b, shade(B.b, 0.25))
      c.fillStyle = B.a
      c.beginPath()
      c.moveTo(0, 0)
      c.lineTo(W, 0)
      c.lineTo(W, 196)
      c.quadraticCurveTo(X, 262, 0, 196)
      c.fill()
      c.strokeStyle = B.c
      c.lineWidth = 6
      c.beginPath()
      c.moveTo(0, 204)
      c.quadraticCurveTo(X, 270, W, 204)
      c.stroke()
      mark(X, 74, W - 36, 98, B.c, { outline: shade(B.a, -0.45) })
      title(146, 37, B.c)
      fit(c, line, X, 178, W - 60, 17, SERIF, B.c, { style: 'italic' })
      const g = c.createRadialGradient(X, 370, 20, X, 370, 230)
      g.addColorStop(0, 'rgba(255,250,225,.75)')
      g.addColorStop(1, 'rgba(255,240,200,0)')
      c.fillStyle = g
      c.fillRect(0, 205, W, 307)
      photo(c, P, pic, X, 358, 346)
    }
    if (plan === 5) {
      grade(c, 0, 0, W, H, shade(B.c, 0.1), B.c)
      for (let j = 0; j < 5; j++) {
        c.fillStyle = j % 2 ? B.c : [B.a, 0, B.b, 0, shade(B.a, -0.25)][j] || B.c
        c.beginPath()
        c.arc(X, 470, 330 - j * 26, 0, 7)
        c.fill()
      }
      c.fillStyle = shade(B.a, 0.32)
      c.beginPath()
      c.arc(X, 470, 200, 0, 7)
      c.fill()
      mark(X, 62, W - 40, 86, B.b, { lift: shade(B.a, -0.1) })
      title(118, 33, shade(B.b, -0.1), { w: W - 70 })
      photo(c, P, pic, X, 372, 320)
      c.fillStyle = B.b
      c.fillRect(0, 474, W, 38)
      fit(c, line, X, 140, 190, 13, SANS, shade(B.b, -0.2), { style: 'bold' })
    }
    if (plan === 6) {
      grade(c, 0, 0, W, H, B.a, shade(B.a, -0.12))
      suds(c, X, 322, 1.42, shade(B.a, 0.45), shade(B.a, -0.35), r)
      c.save()
      c.translate(X, 86)
      c.rotate(-0.09)
      c.fillStyle = B.b
      c.beginPath()
      c.roundRect(-186, -56, 372, 112, 10)
      c.fill()
      mark(0, 4, 300, 112, B.c, { lift: 'rgba(0,0,0,.35)' })
      c.restore()
      title(188, 34, B.a === '#f4d02e' ? B.b : B.c, { outline: B.a })
      c.save()
      c.translate(X, 446)
      c.rotate(-0.03)
      c.fillStyle = B.b
      c.fillRect(-160, -17, 320, 34)
      fit(c, line, 0, 1, 296, 20, SANS, B.c, { style: 'italic bold' })
      c.restore()
      flash(c, 300, 238, 38, i % 2 ? 'GIANT|SIZE' : '5¢ OFF', '#e8321f', '#ffffff', 0.2)
    }
    const low = [B.c, B.c, shade(B.b, -0.1), B.c, shade(B.b, -0.5), B.c, B.a === '#f4d02e' ? B.b : B.c][plan]
    if (plan !== 2) {
      fit(c, 'NET WT. ' + weight, 16, 494, 150, 15, SANS, low, { align: 'left' })
    } else fit(c, 'NET WT. ' + weight, X, 478, 200, 14, SANS, shade(B.b, -0.2))
    if (pic !== 'suds' && plan !== 2)
      fit(c, 'SERVING SUGGESTION', W - 14, 495, 110, 8, SANS, low, { align: 'right', style: '' })
    worn(c, r, 0, 0, W, H, 150)
    c.restore()
    c.save()
    c.translate(352, 0)
    c.beginPath()
    c.rect(0, 0, 160, 400)
    c.clip()
    const base = plan === 2 || plan === 5 ? B.c : B.a,
      ink =
        plan === 2 || plan === 5
          ? shade(B.b, -0.3)
          : new T.Color(base).getHSL({}).l > 0.48
            ? shade(B.b, -0.35)
            : B.c
    c.fillStyle = base
    c.fillRect(0, 0, 160, 400)
    mark(80, 34, 134, 38, ink)
    fit(c, name.toUpperCase(), 80, 64, 134, 15, SANS, ink)
    c.fillStyle = ink
    c.fillRect(12, 78, 136, 1.5)
    let y = small(c, 'INGREDIENTS: ' + parts, 12, 86, 136, 9.6, ink)
    y += 7
    c.fillRect(12, y, 136, 1)
    y = small(
      c,
      pic === 'suds' ? 'DIRECTIONS' : ['EASY SUPPER', 'QUICK LUNCH', 'SUNDAY BEST', 'KIDS LOVE IT'][i % 4],
      12,
      y + 6,
      136,
      12.5,
      ink,
      { style: 'bold', font: SANS }
    )
    y = small(
      c,
      pic === 'suds'
        ? 'Use one half cup for a full load. Add to water before clothes. For heavy soil, soak for thirty minutes. Keep out of reach of children. Store in a dry place.'
        : [
            'Heat oven to 375 degrees. Mix two cups with one egg and a half cup of milk. Spread in a buttered pan and bake 25 minutes until golden.',
            'Pour one cup in a bowl. Add cold milk and sliced fruit. Serve right away. Good any time of the day.',
            'Combine with one can of tomatoes. Simmer slowly for 20 minutes, stirring now and then. Serves four to six.',
            'Crush twelve pieces fine. Stir in three tablespoons of melted butter. Press in a pie plate and chill.'
          ][i % 4],
      12,
      y + 2,
      136,
      9.4,
      ink
    )
    const ty = Math.max(y + 8, 268)
    c.fillStyle = '#f6f0e0'
    c.fillRect(12, ty, 136, 82)
    c.strokeStyle = '#26221c'
    c.lineWidth = 1.2
    c.strokeRect(12, ty, 136, 82)
    if (pic !== 'suds') {
      fit(c, 'NUTRITION INFORMATION', 80, ty + 9, 126, 8.5, SANS, '#26221c')
      ;[
        ['Serving size', '1 oz.'],
        ['Calories', 90 + ((r() * 80) | 0)],
        ['Protein', 2 + ((r() * 5) | 0) + ' g'],
        ['Carbohydrate', 14 + ((r() * 12) | 0) + ' g'],
        ['Fat', 1 + ((r() * 9) | 0) + ' g'],
        ['Vitamin A', '*']
      ].forEach(([a, b], q) => {
        const v = ty + 21 + q * 10.4
        fit(c, a, 18, v, 80, 8.6, SLIM, '#26221c', { style: '', align: 'left' })
        fit(c, '' + b, 142, v, 50, 8.6, SLIM, '#26221c', { style: '', align: 'right' })
      })
    } else {
      fit(c, 'CAUTION', 80, ty + 15, 110, 17, HEAVY, '#b5230f', { style: '' })
      small(
        c,
        'Eye irritant. If splashed in eyes, flush with water. Do not mix with other cleaners.',
        18,
        ty + 28,
        124,
        9.4,
        '#26221c'
      )
    }
    small(
      c,
      brand + ' Foods Co., Desert City. © 1972. Satisfaction guaranteed or your money back.',
      12,
      Math.max(ty + 90, 362),
      136,
      8,
      ink,
      { max: 3 }
    )
    worn(c, r, 0, 0, 160, 400, 60)
    c.restore()
    c.save()
    c.translate(352, 400)
    c.fillStyle = shade(base, -0.04)
    c.fillRect(0, 0, 160, 112)
    mark(80, 40, 104, 28, ink)
    fit(c, name.toUpperCase(), 80, 62, 104, 10, SANS, ink)
    c.strokeStyle = 'rgba(20,12,4,.55)'
    c.lineWidth = 1.3
    c.beginPath()
    c.moveTo(0, 80)
    c.lineTo(52, 80)
    c.quadraticCurveTo(56, 92, 64, 92)
    c.lineTo(96, 92)
    c.quadraticCurveTo(104, 92, 108, 80)
    c.lineTo(160, 80)
    c.stroke()
    fit(c, 'TO OPEN: PRESS IN · TO CLOSE: INSERT TAB', 80, 101, 140, 7, SANS, ink, { style: '' })
    worn(c, r, 0, 0, 160, 112, 40)
    c.restore()
    c.restore()
  })
}

const tins = [
  ['Verde', 'Sweet Peas', 'peas', 'Tender garden', '1 LB. 1 OZ.'],
  ['Lobo', 'Chili con Carne', 'chili', 'With beans', '15 OZ.'],
  ['Rio Bravo', 'Whole Tomatoes', 'tomatoes', 'Peeled', '1 LB. 12 OZ.'],
  ['Sunup', 'Whole Kernel Corn', 'corn', 'Golden', '1 LB. 1 OZ.'],
  ['Alta', 'Cling Peaches', 'peaches', 'In heavy syrup', '1 LB. 13 OZ.'],
  ['Dixie Jo', 'Pork & Beans', 'porkbeans', 'In tomato sauce', '1 LB.'],
  ['Big Sky', 'Tomato Soup', 'soup', 'Condensed', '10¾ OZ.'],
  ['Oasis', 'Cream Corn', 'creamcorn', 'Golden', '1 LB. 1 OZ.']
]

export function drawTins(c, S, P) {
  const k = S / 2048
  c.save()
  c.scale(k, k)
  tins.forEach(([brand, name, pic, line, weight], i) => {
    const B = BRANDS[brand],
      r = rng(i * 31 + 9),
      plan = i % 4,
      dark = [B.a, shade(B.b, -0.1), B.b, B.a][plan] === B.c ? B.b : plan === 2 ? B.b : B.a,
      pale = B.c
    c.save()
    c.translate((i % 2) * 1024, (i >> 1) * 512)
    c.beginPath()
    c.rect(0, 0, 1024, 512)
    c.clip()
    const ink = new T.Color(dark).getHSL({}).l > 0.55 ? shade(B.b, -0.15) : pale
    grade(c, 0, 0, 1024, 512, shade(dark, 0.06), dark, shade(dark, -0.15))
    if (plan === 1) {
      grade(c, 0, 248, 1024, 264, shade(pale, 0.1), shade(pale, -0.12))
    }
    if (plan === 2) {
      c.fillStyle = pale
      c.fillRect(0, 0, 1024, 206)
      c.fillStyle = B.a
      c.fillRect(0, 206, 1024, 9)
      c.fillRect(0, 221, 1024, 4)
    }
    if (plan === 3)
      for (let x = 0; x < 1024; x += 64) {
        c.fillStyle = 'rgba(255,255,255,.10)'
        c.fillRect(x, 0, 32, 512)
      }
    for (const x of [256, 768]) {
      const M = plan === 2 ? dark : ink
      const s = c.createRadialGradient(x, 360, 20, x, 360, 220)
      s.addColorStop(0, plan === 1 ? 'rgba(255,255,255,.9)' : 'rgba(255,246,220,.78)')
      s.addColorStop(1, 'rgba(255,240,205,0)')
      c.fillStyle = s
      c.fillRect(x - 220, 220, 440, 292)
      photo(c, P, pic, x, 348, 352)
      fit(c, brand, x, 78, 360, 104, B.f, M, { style: B.s, lift: plan === 2 ? undefined : 'rgba(0,0,0,.32)' })
      c.fillStyle = plan === 2 ? B.a : B.b
      c.fillRect(x - 206, 136, 412, 50)
      fit(
        c,
        name.toUpperCase(),
        x,
        162,
        392,
        40,
        HEAVY,
        new T.Color(plan === 2 ? B.a : B.b).getHSL({}).l > 0.5 ? '#2b160a' : '#fff8e4',
        { style: '' }
      )
      fit(c, line, x, plan === 2 ? 238 : 208, 250, 24, SERIF, plan === 2 ? pale : M, { style: 'italic bold' })
      fit(c, 'NET WT. ' + weight, x, 490, 220, 17, SANS, plan === 1 ? '#2b160a' : plan === 2 ? pale : M)
    }
    for (const [x, t] of [
      [512, 1],
      [0, 0],
      [1024, 0]
    ]) {
      c.fillStyle = '#f5eedb'
      c.fillRect(x - 64, 30, 128, 452)
      c.fillStyle = '#241f18'
      if (t) {
        let y = small(c, 'SERVING IDEA', x - 56, 40, 112, 14, '#241f18', { font: SANS, style: 'bold' })
        y = small(
          c,
          'Empty contents into a saucepan. Heat slowly, stirring often. Do not boil. Season to taste and serve at once. Unused portion keeps two days if covered and chilled.',
          x - 56,
          y + 4,
          112,
          13,
          '#241f18'
        )
        small(
          c,
          'INGREDIENTS: '
            + name
            + ', water, sugar, salt, spice. Packed by '
            + brand
            + ' Foods Co., Desert City.',
          x - 56,
          y + 14,
          112,
          12,
          '#241f18'
        )
      } else c.fillRect(x - 1, 0, 1.6, 512)
    }
    c.fillStyle = 'rgba(0,0,0,.30)'
    c.fillRect(6, 0, 2.5, 512)
    for (let q = 0; q < 120; q++) {
      c.globalAlpha = 0.05 + 0.16 * r()
      c.fillStyle = r() > 0.5 ? '#5a4630' : '#efe7d5'
      c.fillRect(r() * 1024, r() * 512, 2 + r() * 26, 1.2)
    }
    for (let q = 0; q < 90; q++) {
      c.globalAlpha = 0.2 + 0.5 * r()
      c.fillStyle = '#e9e0cb'
      const t = r() > 0.5
      c.fillRect(r() * 1024, t ? 0 : 512 - 2 - 3 * r(), 3 + r() * 20, 2 + 3 * r())
    }
    c.globalAlpha = 1
    c.restore()
  })
  c.restore()
}

export function drawBags(c, W, P) {
  const N = W / 4,
    k = N / 512
  const list = [
    ['Big Sky', 'Potato Chips', 'potato', '69¢', '#e8b41f', '#a11f12', '#fff6d8'],
    ['Rio Bravo', 'Corn Chips', 'tortilla', '59¢', '#c22c10', '#3a1409', '#fff3cf'],
    ['Oasis', 'Cheese Bits', 'cheese', '49¢', '#1d5a8f', '#d4380f', '#fffbe8'],
    ['Tanager', 'All Purpose Flour', '', '', '#f1eadb', '#a93018', '#fffaf0'],
    ['Pecos', 'Pure Cane Sugar', '', '', '#f3efe6', '#1b4c84', '#ffffff'],
    ['Lobo', 'Pinto Beans', '', '', '#d9b98a', '#7a2413', '#fff1d2'],
    ['Sunup', 'White Bread', '', '', '#fbf6ea', '#c62f17', '#ffffff'],
    ['Tanager', 'Wheat Bread', '', '', '#d8a65c', '#7a3a14', '#fff6e0']
  ]
  c.save()
  c.scale(k, k)
  list.forEach(([brand, name, pic, price, bg, ink, pale], i) => {
    const B = BRANDS[brand],
      r = rng(i * 61 + 3)
    c.save()
    c.translate((i % 4) * 512, (i >> 2) * 512)
    c.beginPath()
    c.rect(0, 0, 512, 512)
    c.clip()
    if (i < 3) {
      grade(c, 0, 0, 512, 512, shade(bg, 0.12), bg, shade(bg, -0.18))
      for (let q = 0; q < 4; q++) {
        c.fillStyle = [ink, pale, ink, pale][q]
        c.save()
        c.translate(256, 190)
        c.rotate(-0.1)
        c.beginPath()
        c.ellipse(0, 0, 236 - q * 9, 104 - q * 8, 0, 0, 7)
        c.fill()
        c.restore()
      }
      c.save()
      c.translate(256, 176)
      c.rotate(-0.1)
      fit(c, brand, 0, 0, 392, 120, COOPER, ink, { style: '' })
      c.restore()
      c.save()
      c.translate(256, 240)
      c.rotate(-0.1)
      fit(c, name.toUpperCase(), 0, 0, 320, 36, HEAVY, bg, { style: '' })
      c.restore()
      const g = c.createRadialGradient(256, 392, 20, 256, 392, 220)
      g.addColorStop(0, 'rgba(255,246,214,.75)')
      g.addColorStop(1, 'rgba(255,240,200,0)')
      c.fillStyle = g
      c.fillRect(0, 270, 512, 242)
      photo(c, P, pic, 256, 384, 250)
      flash(c, 430, 84, 46, price, '#ffffff', '#b5230f', 0.15)
      fit(c, 'NET WT. 9 OZ.', 34, 478, 130, 17, SANS, pale, { align: 'left' })
      fit(c, 'FRESH TO YOU', 256, 52, 220, 20, SANS, pale, { space: 4 })
      for (const y of [0, 490]) {
        c.fillStyle = shade(bg, -0.1)
        c.fillRect(0, y, 512, 22)
        c.fillStyle = 'rgba(255,255,255,.25)'
        for (let q = 0; q < 5; q++) c.fillRect(0, y + 2 + q * 4.4, 512, 1.4)
      }
    } else if (i < 6) {
      grade(c, 0, 0, 512, 512, bg, shade(bg, -0.05))
      c.strokeStyle = ink
      c.lineWidth = 5
      c.strokeRect(74, 64, 364, 396)
      c.lineWidth = 1.6
      c.strokeRect(82, 72, 348, 380)
      rays(c, 256, 250, 170, 30, shade(bg, -0.1))
      c.fillStyle = ink
      c.beginPath()
      c.arc(256, 240, 118, 0, 7)
      c.fill()
      c.strokeStyle = pale
      c.lineWidth = 3
      c.beginPath()
      c.arc(256, 240, 109, 0, 7)
      c.stroke()
      fit(c, brand, 256, 226, 196, 76, B.f, pale, { style: B.s })
      fit(c, 'SINCE 1911', 256, 282, 120, 17, SANS, pale, { space: 3 })
      fit(c, name.toUpperCase(), 256, 108, 320, 34, HEAVY, ink, { style: '' })
      fit(
        c,
        ['BLEACHED · ENRICHED', 'EXTRA FINE GRANULATED', 'TRIPLE CLEANED'][i - 3],
        256,
        388,
        300,
        18,
        SANS,
        ink
      )
      fit(c, 'NET WT. 5 LBS.', 256, 430, 240, 24, SANS, ink)
      c.globalAlpha = 0.05
      for (let q = 0; q < 2600; q++) {
        c.fillStyle = r() > 0.5 ? '#6b5230' : '#fff'
        c.fillRect(r() * 512, r() * 512, 1 + r() * 7, 0.8)
      }
      c.globalAlpha = 1
    } else {
      c.fillStyle = bg
      c.fillRect(0, 0, 512, 512)
      for (let y = 0; y < 9; y++)
        for (let x = 0; x < 12; x++) {
          c.fillStyle = [ink, '#e9a51f', '#2a5f9c'][(x + y * 2) % 3]
          c.globalAlpha = 0.92
          c.beginPath()
          c.arc(x * 46 + (y % 2) * 23, y * 62 + 14, i === 6 ? 13 : 0, 0, 7)
          c.fill()
        }
      c.globalAlpha = 1
      if (i === 7)
        for (let x = 0; x < 512; x += 32) {
          c.fillStyle = 'rgba(122,58,20,.28)'
          c.fillRect(x, 0, 12, 512)
        }
      for (const y of [128, 384]) {
        c.fillStyle = ink
        c.beginPath()
        c.roundRect(96, y - 74, 320, 148, 40)
        c.fill()
        c.strokeStyle = pale
        c.lineWidth = 4
        c.beginPath()
        c.roundRect(104, y - 66, 304, 132, 34)
        c.stroke()
        fit(c, brand, 256, y - 18, 270, 78, B.f, pale, { style: B.s })
        fit(c, name.toUpperCase() + ' · 1½ LB. LOAF', 256, y + 40, 270, 24, SANS, pale)
      }
    }
    c.restore()
  })
  c.restore()
}

export const JARS = [
  ['Pinto', 'Strawberry Preserves', '#fdf3e4', '#b3182c'],
  ['Dixie Jo', 'Peanut Butter', '#17655e', '#ffe9a8'],
  ['Verde', 'Dill Pickles', '#f5edc8', '#2f6a2e'],
  ['Oasis', 'Yellow Mustard', '#e9b81c', '#7c1c0f'],
  ['Coyote', 'Desert Honey', '#fbeec6', '#8c421c']
]

export function drawJars(c, W) {
  const k = W / 2048
  c.save()
  c.scale(k, k)
  JARS.forEach(([brand, name, bg, ink], i) => {
    const B = BRANDS[brand],
      r = rng(i * 17 + 4)
    c.save()
    c.translate((i % 2) * 1024, (i >> 1) * 340)
    c.beginPath()
    c.rect(0, 0, 1024, 340)
    c.clip()
    grade(c, 0, 0, 1024, 340, shade(bg, 0.1), shade(bg, -0.06))
    c.fillStyle = ink
    for (const y of [10, 320]) c.fillRect(0, y, 1024, 9)
    for (const x of [256, 768]) {
      fit(c, brand, x, 116, 400, 124, B.f, ink, { style: B.s })
      c.fillStyle = ink
      c.beginPath()
      c.roundRect(x - 214, 190, 428, 64, 16)
      c.fill()
      fit(c, name.toUpperCase(), x, 223, 396, 40, SANS, bg)
      fit(c, 'NET WT. 18 OZ. (1 LB. 2 OZ.)', x, 288, 300, 20, SANS, ink)
    }
    small(
      c,
      'Keep in a cool place after opening. ' + brand + ' Foods Co., Desert City. Packed in 1973.',
      470,
      60,
      86,
      15,
      ink
    )
    for (let q = 0; q < 160; q++) {
      c.globalAlpha = 0.05 + 0.14 * r()
      c.fillStyle = r() > 0.5 ? '#5a4630' : '#fff'
      c.fillRect(r() * 1024, r() * 340, 1 + r() * 14, 1.2)
    }
    c.globalAlpha = 1
    c.restore()
  })
  c.restore()
}

export function drawPosters(c, W, P) {
  const k = W / 2048
  c.save()
  c.scale(k, k)
  const list = [
    ['#f6e9c8', '#b5270f', 'Big Sky', 'COFFEE', 'coffee', '99¢', '1 LB. CAN OR BOX'],
    ['#f2c32e', '#1c3c86', 'Sunup', 'CORN FLAKES', 'flakes', '3 for $1', 'WHILE THEY LAST'],
    ['#f4efe0', '#2f7434', 'Verde', 'GARDEN PEAS', 'peas', '5 / 89¢', 'STOCK UP & SAVE'],
    ['#d9501c', '#fff1cf', 'Tanager', 'PANCAKE MIX', 'pancakes', '43¢', 'SUNDAY SPECIAL']
  ]
  list.forEach(([bg, ink, brand, name, pic, price, line], i) => {
    const r = rng(i * 41 + 6),
      B = BRANDS[brand]
    c.save()
    c.translate(i * 512, 0)
    c.beginPath()
    c.rect(0, 0, 512, 1024)
    c.clip()
    grade(c, 0, 0, 512, 1024, shade(bg, 0.08), bg, shade(bg, -0.08))
    rays(c, 256, 560, 900, 28, i === 3 ? 'rgba(255,220,120,.20)' : 'rgba(255,255,255,.28)')
    c.strokeStyle = ink
    c.lineWidth = 9
    c.strokeRect(24, 24, 464, 976)
    c.lineWidth = 2.5
    c.strokeRect(38, 38, 436, 948)
    fit(c, "THIS WEEK'S SPECIAL", 256, 88, 390, 36, SANS, ink, { space: 3 })
    fit(c, brand, 256, 186, 400, 140, B.f, ink, { style: B.s })
    fit(c, name, 256, 286, 400, 54, HEAVY, ink, { style: '' })
    photo(c, P, pic, 256, 500, 480)
    c.save()
    c.translate(256, 790)
    c.rotate(-0.05)
    c.fillStyle = ink
    c.beginPath()
    c.roundRect(-200, -92, 400, 184, 22)
    c.fill()
    fit(c, price, 0, 6, 350, 165, HEAVY, bg, { style: '' })
    c.restore()
    fit(c, line, 256, 938, 390, 32, SANS, ink)
    c.fillStyle = 'rgba(240,225,190,.14)'
    c.fillRect(0, 0, 512, 1024)
    for (const y of [340, 682]) {
      c.fillStyle = 'rgba(60,40,20,.16)'
      c.fillRect(0, y, 512, 2)
      c.fillStyle = 'rgba(255,255,255,.25)'
      c.fillRect(0, y + 2, 512, 2)
    }
    for (let q = 0; q < 500; q++) {
      c.globalAlpha = 0.03 + 0.09 * r()
      c.fillStyle = '#6b4a22'
      c.beginPath()
      c.ellipse(r() * 512, r() * 1024, 0.5 + 3 * r() ** 4, 0.5 + 3 * r() ** 4, 0, 0, 7)
      c.fill()
    }
    c.globalAlpha = 0.75
    c.fillStyle = '#d9c78e'
    for (const [x, y, a] of [
      [40, 20, -0.7],
      [472, 20, 0.7]
    ]) {
      c.save()
      c.translate(x, y)
      c.rotate(a)
      c.fillRect(-46, -14, 92, 28)
      c.restore()
    }
    c.globalAlpha = 1
    c.restore()
  })
  c.restore()
}
