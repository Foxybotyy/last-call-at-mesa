import * as T from 'three'
import { canvas, rng, std, basic } from '../engine/model.js'

export function print(
  w,
  h,
  draw,
  { age = 0.35, seed = 1, rough = 0.5, lit = 0, clear = false, both = false } = {}
) {
  const map = canvas(w, h, c => {
    draw(c, w, h)
    const r = rng(seed * 977 + 13)
    if (clear) {
      c.globalCompositeOperation = 'destination-out'
      for (let i = 0; i < w * h * age * 0.0022; i++) {
        c.globalAlpha = 0.25 + 0.7 * r()
        c.beginPath()
        c.arc(r() * w, r() * h, r() ** 3 * w * 0.01 + 0.4, 0, 7)
        c.fill()
      }
      c.globalCompositeOperation = 'source-over'
    } else
      for (let i = 0; i < w * h * age * 0.002; i++) {
        c.globalAlpha = 0.05 + 0.22 * r()
        c.fillStyle = r() > 0.5 ? '#4a3018' : '#8b7857'
        c.beginPath()
        c.ellipse(r() * w, r() * h, r() ** 3 * w * 0.016 + 0.5, r() ** 3 * h * 0.016 + 0.5, r() * 3, 0, 7)
        c.fill()
      }
    c.globalAlpha = 1
  })
  if (lit) return basic(0xffffff, { map })
  return std(0xffffff, rough, 0, {
    map,
    ...(clear ? { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 } : {}),
    ...(both ? { side: T.DoubleSide } : {})
  })
}

export function centred(c, t, x, y, font, color, space = '0px') {
  c.font = font
  c.fillStyle = color
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.letterSpacing = space
  c.fillText(t, x, y)
  c.letterSpacing = '0px'
}

export function carve(w, h, draw, strength = 2, wrapY = false) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const x = c.getContext('2d', { willReadFrequently: true })
  draw(x, w, h)
  const a = x.getImageData(0, 0, w, h).data,
    out = new Uint8Array(w * h * 4),
    at = (i, j) => a[(Math.min(h - 1, Math.max(0, j)) * w + ((i + w) % w)) * 4] / 255
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const X = (at(i - 1, j) - at(i + 1, j)) * strength,
        Y = (at(i, j + 1) - at(i, j - 1)) * strength,
        l = 1 / Math.hypot(X, Y, 1),
        k = ((h - 1 - j) * w + i) * 4
      out[k] = (X * l * 0.5 + 0.5) * 255
      out[k + 1] = (Y * l * 0.5 + 0.5) * 255
      out[k + 2] = (l * 0.5 + 0.5) * 255
      out[k + 3] = 255
    }
  const t = new T.DataTexture(out, w, h)
  t.generateMipmaps = true
  t.minFilter = T.LinearMipmapLinearFilter
  t.magFilter = T.LinearFilter
  t.anisotropy = 8
  t.needsUpdate = true
  return t
}
