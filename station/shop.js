import * as T from 'three'
import { box, soft, cyl, rod, curve, panel, mesh, batch, group, rng, basic, std } from '../engine/model.js'
import { sheet, plate, rolled, bolt, strut, lathe } from '../engine/shape.js'
import { print, centred } from './print.js'
import { tubes } from './canopy.js'
import { stock, bottles } from './goods.js'
import { counter } from './counter.js'
import { paneMirror } from '../engine/panes.js'
import { polishedFloor } from '../engine/polish.js'
import { wallLamp } from './fittings.js'

const PI = Math.PI,
  glowWarm = new T.Color(1, 0.62, 0.3)

export const DOOR = { x: -3.2, w: 1.16 }

export function shop(A) {
  const { mat: M } = A,
    r = rng(911),
    o = A.object('Shop', 'Structure', -1.2, 0, -14.6),
    g = o.body
  const W = 14.4,
    D = 7.2,
    H = 3.35,
    x1 = W / 2,
    z1 = D / 2
  soft(g, M.concrete, 0, 0.07, 0.6, W + 0.8, 0.16, D + 2.6, 0.03)
  soft(g, M.kerb, 0, 0.06, z1 + 1.86, W + 0.9, 0.14, 0.16, 0.03)
  box(g, M.stucco, 0, H / 2, -z1, W, H, 0.2)
  box(g, M.stucco, -x1, H / 2, 0, 0.2, H, D)
  box(g, M.stucco, -5.55, H / 2, z1, 3.3, H, 0.2)
  box(g, M.stucco, 1.65, 3.005, z1, 11.1, 0.69, 0.2)
  box(g, M.stucco, 2.135, 0.42, z1, 9.17, 0.62, 0.2)
  box(g, M.stucco, 6.95, H / 2, z1, 0.5, H, 0.2)
  box(g, M.stucco, -2.52, H / 2, z1, 0.14, H, 0.2)
  box(g, M.stucco, x1, H / 2, -1.9, 0.2, H, 3.4)
  box(g, M.stucco, x1, 3.005, 1.7, 0.2, 0.69, 3.8)
  box(g, M.stucco, x1, 0.42, 1.7, 0.2, 0.62, 3.8)
  box(g, M.concrete, 2.135, 0.745, z1 + 0.02, 9.2, 0.035, 0.28)
  box(g, M.concrete, x1 + 0.02, 0.745, 1.7, 0.28, 0.035, 3.8)
  const F = (w, x, z, ry) => {
    const f = group(g, '', x, H + 0.18, z, ry)
    box(f, M.fasciaShop, 0, 0, 0, w, 0.54, 0.04)
    rolled(
      f,
      M.trim,
      [
        [-0.07, 0.262],
        [0.04, 0.262],
        [0.04, 0.2],
        [0.048, 0.2],
        [0.048, 0.285],
        [-0.07, 0.275]
      ],
      w + 0.08,
      0,
      0,
      0
    )
    rolled(
      f,
      M.trim,
      [
        [-0.1, -0.27],
        [0.032, -0.27],
        [0.032, -0.21],
        [0.04, -0.21],
        [0.04, -0.295],
        [-0.1, -0.28]
      ],
      w + 0.06,
      0,
      0,
      0
    )
    box(f, M.red, 0, -0.1, 0.024, w + 0.04, 0.12, 0.008)
  }
  F(W + 0.7, 0, z1 + 0.85, 0)
  F(W + 0.7, 0, -z1 - 0.2, PI)
  for (const e of [-1, 1]) {
    box(g, M.stucco, 0, H + 0.17, e * z1, W, 0.36, 0.2)
    box(g, M.stucco, e * x1, H + 0.17, 0, 0.2, 0.36, D)
  }
  F(D + 1.05, x1 + 0.35, 0.32, PI / 2)
  F(D + 1.05, -x1 - 0.35, 0.32, -PI / 2)
  box(g, M.boards, 0, H - 0.02, 0.32, W + 0.62, 0.05, D + 1.0)
  box(g, M.roof, 0, H + 0.38, 0.32, W + 0.6, 0.08, D + 0.95)
  for (let i = 0; i < 9; i++)
    strut(g, M.beam, [-6.8 + i * 1.7, H - 0.07, z1 + 0.1], [-6.8 + i * 1.7, H - 0.07, z1 + 0.8], 0.055, 0.07)
  const inside = M.wall
  box(g, M.vinyl2, 0, 0.153, 0, W - 0.2, 0.012, D - 0.2)
  const ceil = print(
    512,
    512,
    (c, w, h) => {
      c.fillStyle = '#d3cdbf'
      c.fillRect(0, 0, w, h)
      const q = rng(5)
      for (let i = 0; i < 1500; i++) {
        c.fillStyle = '#7d766a'
        c.fillRect(q() * w, q() * h, 2, 2)
      }
      c.fillStyle = '#7c7468'
      c.fillRect(0, 0, w, 6)
      c.fillRect(0, 0, 6, h)
    },
    { age: 0.2, rough: 0.95 }
  )
  ceil.map.wrapS = ceil.map.wrapT = T.RepeatWrapping
  ceil.map.repeat.set(12, 6)
  panel(g, ceil, 0, H - 0.1, 0, W - 0.2, D - 0.2, 0, PI / 2)
  box(g, M.white, 0, H - 0.078, 0, W - 0.2, 0.036, D - 0.2)
  box(g, inside, 0, H / 2, -z1 + 0.12, W - 0.2, H - 0.2, 0.04)
  box(g, inside, -x1 + 0.12, H / 2, 0, 0.04, H - 0.2, D - 0.2)
  box(g, inside, x1 - 0.12, H / 2, -1.9, 0.04, H - 0.2, 3.4)
  box(g, inside, -5.55, H / 2, z1 - 0.12, 3.3, H - 0.2, 0.04)
  for (const [x, z, w, d] of [
    [0, -z1 + 0.15, W - 0.2, 0.02],
    [-x1 + 0.15, 0, 0.02, D - 0.2]
  ])
    box(g, M.gripRed, x, 0.21, z, w, 0.1, d)
  for (const [x, y, w, h] of [
    [1.65, 3.005, 11.1, 0.69],
    [2.135, 0.42, 9.17, 0.62],
    [6.95, H / 2, 0.5, H],
    [-2.52, H / 2, 0.14, H]
  ])
    box(g, inside, x, y, z1 - 0.115, w, h, 0.03)
  box(g, inside, x1 - 0.115, 3.005, 1.7, 0.03, 0.69, 3.8)
  box(g, inside, x1 - 0.115, 0.42, 1.7, 0.03, 0.62, 3.8)
  const boxes = [],
    cans = [],
    jars = [],
    bags = [],
    walls = [],
    peg = print(
      512,
      512,
      (c, w, h) => {
        c.fillStyle = '#d9d3c4'
        c.fillRect(0, 0, w, h)
        c.fillStyle = '#2a2620'
        for (let i = 0; i < 8; i++)
          for (let j = 0; j < 8; j++) {
            c.beginPath()
            c.arc(32 + i * 64, 32 + j * 64, 7, 0, 7)
            c.fill()
          }
      },
      { seed: 44, age: 0.7, rough: 0.7 }
    )
  peg.map.wrapS = peg.map.wrapT = T.RepeatWrapping
  peg.side = T.DoubleSide
  const rail = print(
    2048,
    64,
    (c, w, h) => {
      const q = rng(8)
      c.fillStyle = '#cfc8b6'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#8d2616'
      c.fillRect(0, 0, w, 5)
      c.fillRect(0, h - 5, w, 5)
      for (let i = 0; i < 12; i++) {
        const x = 24 + i * 170 + q() * 40
        c.fillStyle = '#f7f1de'
        c.fillRect(x, 9, 96, 46)
        c.strokeStyle = '#8d877a'
        c.strokeRect(x, 9, 96, 46)
        centred(
          c,
          (q() > 0.3 ? 19 + ((q() * 60) | 0) : '2/' + (35 + ((q() * 5) | 0) * 5)) + '¢',
          x + 48,
          33,
          'bold 38px Arial',
          '#a02a18'
        )
      }
    },
    { seed: 45, age: 0.9, rough: 0.5 }
  )
  rail.map.wrapS = T.RepeatWrapping
  rail.side = T.DoubleSide
  function shelf(x, z, len, levels, ry = 0, deep = 0.42, wall = false) {
    const c = Math.cos(ry),
      s = Math.sin(ry),
      f = group(g, '', x, 0, z, ry),
      top = 0.3 + levels * 0.42
    walls.push([x, z, len + 0.1, deep + 0.1, ry])
    soft(f, M.cabinet, 0, 0.245, 0, len, 0.085, deep, 0.008)
    soft(f, M.shellBlack, 0, 0.18, 0, len - 0.02, 0.08, deep - 0.06, 0.004)
    for (const e of wall ? [1] : [-1, 1])
      sheet(
        f,
        peg,
        1,
        1,
        (u, v) => [(u - 0.5) * len, 0.28 + (top - 0.28) * v, wall ? -deep / 2 + 0.02 : e * 0.009],
        { uv: (u, v) => [u * len * 4.9, v * (top - 0.28) * 4.9] }
      ).castShadow = false
    const bays = Math.max(1, Math.round(len / 1.05))
    for (let i = 0; i <= bays; i++) {
      const u = -len / 2 + (i * len) / bays
      soft(f, M.cabinet, u, (top + 0.2) / 2, wall ? -deep / 2 + 0.03 : 0, 0.03, top - 0.2, 0.045, 0.004)
      for (let y = 0.34; y < top - 0.05; y += 0.05)
        for (const e of wall ? [1] : [-1, 1])
          box(f, M.black, u, y, (wall ? -deep / 2 + 0.03 : 0) + e * 0.0229, 0.005, 0.018, 0.001).castShadow =
            false
    }
    soft(f, M.cabinet, 0, top, wall ? -deep / 2 + 0.03 : 0, len + 0.02, 0.026, 0.055, 0.006)
    for (let k = 0; k < levels; k++) {
      const y = k ? 0.44 + k * 0.42 : 0.2875
      for (const e of wall ? [1] : [-1, 1]) {
        if (k) {
          const d = wall ? deep - 0.04 : deep / 2 - 0.02,
            m = wall ? 0.02 : e * (deep / 4 + 0.006)
          soft(f, M.cabinet, 0, y - 0.011, m, len - 0.012, 0.022, d, 0.005)
          for (let i = 0; i <= bays; i++) {
            const u = -len / 2 + (i * len) / bays
            plate(f, M.cabinet, u, y - 0.045, wall ? 0 : e * 0.1, 0.17, 0.06, 0.004, {
              ry: PI / 2,
              r: 0.02,
              edge: 0.001
            })
          }
        }
        const r0 = sheet(
          f,
          rail,
          1,
          1,
          (u, v) => [(u - 0.5) * len, y - 0.034 + 0.04 * v, e * (deep / 2 + 0.005 - 0.006 * v)],
          { uv: (u, v) => [(e > 0 ? u : 1 - u) * len * 0.58 + k * 0.37, v] }
        )
        r0.castShadow = false
        box(f, M.dull, 0, y + 0.007, e * (deep / 2 + 0.001), len, 0.004, 0.008).castShadow = false
        box(f, M.dull, 0, y - 0.036, e * (deep / 2 + 0.006), len, 0.004, 0.006).castShadow = false
      }
      for (const e of wall ? [1] : [-1, 1])
        for (let u = -len / 2 + 0.05; u < len / 2 - 0.08;) {
          const roll = r(),
            kind = roll < 0.4 ? 0 : roll < 0.68 ? 1 : roll < 0.79 ? 2 : roll < 0.9 ? 3 : roll < 0.96 ? 4 : 5,
            q = 0.88 + 0.3 * r(),
            rows = wall ? 3 : 2
          const brand = [
              () => (r() * 16) | 0,
              () => (r() * 8) | 0,
              () => (r() * 5) | 0,
              () => (r() * 3) | 0,
              () => 3 + ((r() * 3) | 0),
              () => 6 + ((r() * 2) | 0)
            ][kind](),
            n = [
              2 + ((r() * 4) | 0),
              2 + ((r() * 5) | 0),
              3 + ((r() * 4) | 0),
              2 + ((r() * 2) | 0),
              2 + ((r() * 2) | 0),
              1 + ((r() * 2) | 0)
            ][kind]
          const [w, h, dd] = [
            () => [0.15 * q, 0.15 * q * 1.42, 0.15 * q * 0.42],
            () => {
              const w = brand === 6 ? 0.066 : 0.0745
              return [w, brand === 6 ? 0.1 : brand === 2 || brand === 4 ? 0.118 : 0.11, w]
            },
            () => [0.076, 0.121, 0.076],
            () => [0.185, 0.262, 0.085],
            () => [0.128, 0.215, 0.088],
            () => [0.285, 0.112, 0.112]
          ][kind]()
          for (
            let i = 0;
            i < n && u < len / 2 - w - 0.01;
            i++, u += w + (kind ? 0.004 : 0.003) + 0.004 * r()
          ) {
            const taken = r() < 0.13 ? 1 : 0,
              deepest = kind > 2 ? 1 + (r() < 0.6 ? 1 : 0) : rows
            for (let j = taken; j < deepest; j++) {
              const back = deep / 2 - 0.02 - dd / 2 - j * (dd + 0.008) - 0.012 * r() ** 2
              if (back < (wall ? -deep / 2 + 0.05 : 0.02) + dd / 2 - (kind > 2 ? 0.03 : 0)) continue
              const X = u + w / 2,
                Z = e * back,
                F = e < 0 ? PI : 0,
                put = (yy, t, lean = 0) => [
                  x + c * X + s * Z,
                  yy,
                  z - s * X + c * Z,
                  w,
                  h,
                  dd,
                  ry + F + t,
                  brand,
                  0.84 + 0.16 * r(),
                  lean
                ]
              if (kind === 0) boxes.push(put(y + h / 2, (r() - 0.5) * (r() < 0.22 ? 0.46 : 0.12)))
              else if (kind === 1) {
                const tin = (...a) => {
                  const p = put(...a)
                  p.back = j > taken
                  cans.push(p)
                }
                tin(y, (r() - 0.5) * (r() < 0.2 ? 2.4 : 0.5))
                if (brand % 2 === 0 || r() > 0.55) tin(y + h + 0.0005, (r() - 0.5) * 0.6)
              } else if (kind === 2) jars.push(put(y, (r() - 0.5) * 0.6))
              else if (kind === 5) {
                bags.push(put(y, (r() - 0.5) * 0.06))
                if (r() > 0.45) bags.push(put(y + h * 0.985, (r() - 0.5) * 0.1))
              } else bags.push(put(y, (r() - 0.5) * 0.16, kind === 3 ? -0.1 - 0.05 * r() : 0))
            }
          }
          u += 0.012 + 0.07 * (r() > 0.8)
        }
    }
    for (const e of [-1, 1])
      plate(f, M.cabinet, e * (len / 2 + 0.012), (top + 0.06) / 2 + 0.08, 0, deep + 0.03, top - 0.1, 0.018, {
        ry: PI / 2,
        r: 0.02,
        edge: 0.005
      })
  }
  shelf(1.7, 1.15, 4.2, 3)
  shelf(1.7, -0.75, 4.2, 3)
  shelf(-1.6, -3.28, 8, 5, 0, 0.36, true)
  shelf(6.8, -1.9, 3.0, 4, -PI / 2, 0.34, true)
  counter(A, g, boxes, walls)
  const posters = []
  ;[
    [1.15, -1, 1],
    [1.15, 1, 0],
    [-0.75, -1, 3],
    [-0.75, 1, 2]
  ].forEach(([z, e, cell]) =>
    posters.push([1.7 + e * 2.1225, 1.02 + 0.02 * e, z + 0.01 * e, 0.34, 0.68, 1, (e * PI) / 2, cell, 1])
  )
  posters.push([-1.6 + 4.0225, 1.45, -3.26, 0.3, 0.6, 1, PI / 2, 1, 1])
  stock(A, g, boxes, cans, jars, bags, posters)
  const n = 4,
    cx = 4.45,
    cw = 0.8,
    wide = n * cw + 0.1,
    zb = -3.452,
    zf = -2.72,
    X0 = cx - wide / 2,
    fill = []
  walls.push([cx, -3.14, wide + 0.1, 0.84, 0])
  A.coolerLight = { value: new T.Vector3(1, 1, 1) }
  const cooler = (A.coolerGlow = basic(0xeef4f3, {
      map: print(
        256,
        512,
        (c, w, h) => {
          const k = c.createLinearGradient(0, 0, 0, h)
          k.addColorStop(0, '#ffffff')
          k.addColorStop(0.25, '#dfe6e5')
          k.addColorStop(1, '#a9b3b3')
          c.fillStyle = k
          c.fillRect(0, 0, w, h)
          c.fillStyle = 'rgba(60,80,90,.35)'
          for (let i = 1; i < 8; i++) c.fillRect(i * 32, 0, 1.5, h)
        },
        { age: 0 }
      ).map
    })),
    white = std(0xcfd8d8, 0.42, 0, { side: T.DoubleSide })
  for (const e of [-1, 1]) soft(g, M.cabinet, cx + e * (wide / 2 + 0.02), 1.27, -3.13, 0.04, 2.2, 0.82, 0.01)
  soft(g, M.cabinet, cx, 2.36, -3.13, wide + 0.08, 0.05, 0.82, 0.01)
  box(g, M.cabinet, cx, 0.24, -3.13, wide, 0.12, 0.78)
  box(g, white, cx, 0.315, -3.1, wide, 0.015, 0.72)
  box(g, white, cx, 2.2, -3.1, wide, 0.015, 0.72)
  panel(g, cooler, cx, 1.26, zb, wide, 1.9)
  for (const e of [-1, 1]) panel(g, white, cx + e * (wide / 2 - 0.002), 1.26, -3.1, 0.78, 1.9, (-e * PI) / 2)
  soft(g, M.shellBlack, cx, 0.235, -2.73, wide - 0.02, 0.13, 0.03, 0.006)
  for (let i = 0; i < 4; i++) soft(g, M.dull, cx, 0.195 + i * 0.027, -2.712, wide - 0.12, 0.008, 0.014, 0.003)
  for (let i = 0; i < n; i++) {
    const x = X0 + 0.05 + cw * (i + 0.5)
    soft(g, M.coolerFrame, x - cw / 2, 1.26, zf + 0.012, 0.055, 1.94, 0.05, 0.006)
    if (i === n - 1) soft(g, M.coolerFrame, x + cw / 2, 1.26, zf + 0.012, 0.055, 1.94, 0.05, 0.006)
    for (let k = 0; k < 4; k++) {
      const y = 0.4 + k * 0.43
      for (const z of [-3.44, -3.24, -3.04, -2.82])
        rod(g, M.dull, [x - 0.37, y - 0.01, z], [x + 0.37, y - 0.01, z], 0.0034, 6)
      for (let j = 0; j < 21; j++)
        rod(
          g,
          M.dull,
          [x - 0.36 + j * 0.036, y - 0.005, -3.44],
          [x - 0.36 + j * 0.036, y - 0.005, -2.82],
          0.0018,
          5
        ).castShadow = false
      const pr = sheet(g, rail, 1, 1, (u, v) => [x - 0.36 + 0.72 * u, y - 0.034 + 0.03 * v, -2.806], {
        uv: (u, v) => [u * 0.42 + k * 0.23 + i * 0.31, v]
      })
      pr.castShadow = false
      let kind = [0, 1, 2, 3][(i + k) % 4],
        cols = 9
      for (let b = 0; b < cols; b++) {
        if (b === 5) kind = (kind + 1) % 4
        const gone = r() < 0.13 ? 1 : 0
        for (let j = gone; j < 4; j++)
          fill.push([
            x - 0.316 + b * 0.079 + 0.004 * (r() - 0.5),
            y - 0.0025,
            -2.868 - j * 0.082 + 0.006 * (r() - 0.5),
            kind,
            r()
          ])
      }
    }
    const s = i % 2 ? 1 : -1,
      Y = 1.26,
      H1 = 1.9,
      f = group(g, '', x, Y, zf + 0.062)
    plate(f, M.coolerFrame, 0, 0, 0, cw - 0.018, H1, 0.042, {
      r: 0.012,
      edge: 0.004,
      holes: [[0, 0, cw - 0.128, H1 - 0.13, 0.01]]
    })
    plate(f, M.black, 0, 0, -0.024, cw - 0.03, H1 - 0.02, 0.014, {
      r: 0.01,
      edge: 0.003,
      holes: [[0, 0, cw - 0.11, H1 - 0.12, 0.012]]
    })
    plate(f, M.black, 0, 0, 0.0, cw - 0.122, H1 - 0.124, 0.03, {
      r: 0.011,
      edge: 0.002,
      holes: [[0, 0, cw - 0.146, H1 - 0.148, 0.008]]
    })
    const q = panel(f, M.coolGlass, 0, 0, 0.004, cw - 0.14, H1 - 0.142)
    q.renderOrder = 2
    const hx = s * (cw / 2 - 0.042)
    curve(
      f,
      M.chrome,
      [
        [hx, -0.3, 0.024],
        [hx, -0.3, 0.052],
        [hx, -0.275, 0.066],
        [hx, -0.18, 0.07],
        [hx, 0, 0.071],
        [hx, 0.18, 0.07],
        [hx, 0.275, 0.066],
        [hx, 0.3, 0.052],
        [hx, 0.3, 0.024]
      ],
      0.0105,
      60,
      14
    )
    for (const e of [-1, 1]) {
      soft(f, M.chrome, hx, e * 0.3, 0.024, 0.036, 0.06, 0.01, 0.004)
      for (const d of [-0.019, 0.019]) bolt(f, M.dull, hx, e * 0.3 + d, 0.03, 0.0042, 'z', 0.003)
    }
    for (const e of [-1, 1]) {
      soft(f, M.dull, -s * (cw / 2 - 0.045), e * (H1 / 2 - 0.012), 0.02, 0.06, 0.028, 0.03, 0.005)
      cyl(f, M.dull, -s * (cw / 2 - 0.024), e * (H1 / 2 - 0.012), 0.03, 0.008, 0.04, 0.008, 12)
    }
    if (i === 1)
      panel(
        f,
        print(
          256,
          96,
          (c, w, h) => {
            c.fillStyle = '#e9e2cc'
            c.fillRect(0, 0, w, h)
            centred(c, 'PLEASE CLOSE DOOR', w / 2, 34, 'bold 22px Arial', '#a02a18')
            centred(c, 'DECIDE FIRST  ·  THEN OPEN', w / 2, 66, '15px Arial', '#2a2722')
          },
          { seed: 46, age: 0.6 }
        ),
        0.02,
        0.72,
        0.0065,
        0.2,
        0.075
      )
    const tube = cyl(g, M.tubeCool, x + cw / 2 - 0.055, 1.26, -2.775, 0.012, 1.72, 0.012, 10)
    tube.castShadow = false
  }
  bottles(A, g, fill)
  paneMirror(A, g, zf + 0.066, M.coolGlass, {
    x: [X0, X0 + wide],
    y: [0.3, 2.2],
    range: 9,
    one: true,
    share: 1.6,
    lift: 1.5,
    inside: true,
    name: 'Cooler doors'
  })
  const head = basic(0xffffff, {
    map: print(
      2048,
      160,
      (c, w, h) => {
        const k = c.createLinearGradient(0, 0, 0, h)
        k.addColorStop(0, '#2a7ba4')
        k.addColorStop(0.5, '#1d5b7c')
        k.addColorStop(1, '#174a66')
        c.fillStyle = k
        c.fillRect(0, 0, w, h)
        c.fillStyle = '#e8f1ee'
        c.fillRect(0, 12, w, 5)
        c.fillRect(0, h - 17, w, 5)
        for (const x of [150, w - 150]) {
          c.save()
          c.translate(x, h / 2)
          c.strokeStyle = '#e8f1ee'
          c.lineWidth = 7
          for (let i = 0; i < 6; i++) {
            c.rotate(PI / 3)
            c.beginPath()
            c.moveTo(0, 0)
            c.lineTo(0, -46)
            c.moveTo(-13, -34)
            c.lineTo(0, -22)
            c.lineTo(13, -34)
            c.stroke()
          }
          c.restore()
        }
        centred(
          c,
          'ICE  COLD  DRINKS   ·   BEER   ·   SODA',
          w / 2,
          h * 0.53,
          'bold 70px Arial',
          '#f3f8f5',
          '4px'
        )
      },
      { seed: 41, age: 0.25 }
    ).map
  })
  A.coolerHead = head
  soft(g, M.brushed, cx, 2.36, -2.7, wide + 0.1, 0.25, 0.05, 0.008)
  panel(g, head, cx, 2.36, -2.6735, wide + 0.02, 0.185)
  for (const e of [-1, 1]) soft(g, M.chrome, cx, 2.36 + e * 0.103, -2.668, wide + 0.06, 0.012, 0.014, 0.004)
  A.shopTubes = tubes(
    A,
    g,
    [
      [-4.6, H - 0.24, 0.4],
      [-1.2, H - 0.24, 0.4],
      [2.2, H - 0.24, 0.4],
      [5.4, H - 0.24, 0.4],
      [-3.0, H - 0.24, -2.1],
      [1.4, H - 0.24, -2.1],
      [5.0, H - 0.24, -1.7]
    ],
    'Shop tubes'
  )
  A.eaveTubes = tubes(
    A,
    g,
    [
      [-3.0, H - 0.16, z1 + 0.5],
      [1.6, H - 0.16, z1 + 0.5],
      [5.4, H - 0.16, z1 + 0.5]
    ],
    'Eave tubes'
  )
  const y0 = 0.76,
    y1 = 2.68,
    frame = (p, x, z, w, ry, low = y0, put = true) => {
      const f = group(p, '', x, (low + y1) / 2, z, ry),
        h = y1 - low
      plate(f, M.dull, 0, 0, 0, w, h, 0.09, {
        r: 0.004,
        edge: 0.004,
        holes: [[0, 0, w - 0.1, h - 0.1, 0.01]]
      })
      if (A.film && p === g) A.panes.push({ x, y: (low + y1) / 2, z, ry, w: w - 0.1, h: h - 0.1 })
      const q = panel(
        f,
        p === g && !ry ? M.glassFront : p === g ? M.glass : M.doorGlass,
        0,
        0,
        0,
        w - 0.1,
        h - 0.1
      )
      q.renderOrder = 3
      return f
    }
  paneMirror(A, g, z1, M.glassFront)
  polishedFloor(
    A,
    g,
    0.159,
    new T.Box3(new T.Vector3(-8.4, 0.1, -18.2), new T.Vector3(6, 0.2, -11)),
    M.vinyl2
  )
  for (const [x, w] of [
    [-1.5, 1.9],
    [0.4, 1.9],
    [2.3, 1.9],
    [4.2, 1.9],
    [5.92, 1.54]
  ])
    frame(g, x, z1, w, 0)
  for (const z of [0.75, 2.65]) frame(g, x1, z, 1.88, PI / 2)
  const dw = DOOR.w,
    hx = DOOR.x - dw / 2
  for (const s of [-1, 1]) box(g, M.dull, DOOR.x + s * (dw / 2 + 0.03), 1.42, z1, 0.06, 2.52, 0.13)
  box(g, M.dull, DOOR.x, 2.66, z1, dw + 0.12, 0.06, 0.13)
  box(g, M.dull, DOOR.x, 0.16, z1, dw, 0.018, 0.26)
  const leaf = group(g, '', hx, 0, z1 + 0.02, -1.62),
    df = frame(leaf, dw / 2, 0, dw - 0.02, 0, 0.18)
  for (const s of [-1, 1]) {
    rod(leaf, M.chrome, [dw - 0.13, 0.98, s * 0.075], [dw - 0.13, 1.3, s * 0.075], 0.012, 12)
    for (const y of [1.0, 1.28]) rod(leaf, M.chrome, [dw - 0.13, y, 0], [dw - 0.13, y, s * 0.075], 0.008, 8)
  }
  box(leaf, M.dull, dw / 2, 0.92, 0, dw - 0.1, 0.07, 0.05)
  walls.push([hx, z1 + 0.6, 0.1, 1.15, 0])
  A.shopWalls = walls
  const sticker = (t, bg, ink, x, y, w, h, s, z = z1 - 0.012) =>
    panel(
      g,
      print(
        384,
        192,
        (c, W, H) => {
          c.fillStyle = bg
          c.fillRect(0, 0, W, H)
          c.strokeStyle = ink
          c.lineWidth = 6
          c.strokeRect(10, 10, W - 20, H - 20)
          const L = t.split('|')
          L.forEach((q, i) =>
            centred(
              c,
              q,
              W / 2,
              (H * (i + 1)) / (L.length + 1),
              'bold ' + (q.length > 8 ? 42 : 66) + 'px Arial',
              ink
            )
          )
        },
        { seed: s, both: true }
      ),
      x,
      y,
      z,
      w,
      h
    )
  sticker('COLD|DRINKS', '#26567a', '#f2ead6', 0.0, 2.4, 0.6, 0.3, 51)
  sticker('NO CREDIT', '#d8b04a', '#2a2115', 3.9, 0.98, 0.56, 0.24, 52)
  sticker('ROAD MAPS|25¢', '#ece2c8', '#a02a18', 2.6, 2.38, 0.54, 0.3, 53)
  const open = print(
    384,
    192,
    (c, W, H) => {
      c.fillStyle = '#a02a18'
      c.fillRect(0, 0, W, H)
      c.strokeStyle = '#f5ead2'
      c.lineWidth = 6
      c.strokeRect(12, 12, W - 24, H - 24)
      centred(c, 'OPEN', W / 2, H * 0.54, 'bold 104px Arial', '#f5ead2')
    },
    { seed: 55 }
  )
  for (const e of [0, PI]) panel(leaf, open, dw / 2, 1.72, e ? -0.012 : 0.012, 0.42, 0.21, e)
  for (const [x, y, w, h] of [
    [-6.4, 1.72, 0.86, 0.96],
    [-4.95, 1.18, 0.94, 2.06]
  ]) {
    plate(g, M.trim, x, y, z1 + 0.1, w + 0.14, h + 0.1, 0.05, {
      r: 0.01,
      edge: 0.002,
      holes: [[0, 0, w, h, 0.006]]
    })
    plate(g, M.shellTeal, x, y, z1 + 0.095, w - 0.012, h - 0.012, 0.035, { r: 0.004, edge: 0.004 })
    if (h > 2) {
      for (const q of [-0.48, 0.42])
        plate(g, M.shellTeal, x, y + q, z1 + 0.115, w - 0.24, 0.72, 0.01, { r: 0.01, edge: 0.004 })
      const k = mesh(g, new T.SphereGeometry(0.031, 18, 12), M.dull, x + w * 0.4, y - 0.05, z1 + 0.165)
      cyl(g, M.dull, x + w * 0.4, y - 0.05, z1 + 0.125, 0.033, 0.012, 0.033, 18).rotation.x = PI / 2
      sticker('REST ROOM|KEY INSIDE', '#ece2c8', '#2a2722', x, y + 0.5, 0.34, 0.17, 56, z1 + 0.125)
    } else
      for (let i = 0; i < 9; i++) {
        const l = box(g, M.shellTeal, x, y - 0.4 + i * 0.1, z1 + 0.12, w - 0.08, 0.012, 0.075)
        l.rotation.x = 0.6
      }
  }
  for (const [x, z, w, h] of [
    [1.6, -0.4, 1.5, 0.8],
    [4.9, -0.9, 1.15, 0.62]
  ]) {
    soft(g, M.zinc, x, H + 0.46 + h / 2, z, w, h, 1.05, 0.03)
    for (const s of [-1, 1])
      for (let i = 0; i < 10; i++) {
        const l = box(g, M.zinc, x, H + 0.52 + (i * h) / 11, z + s * 0.535, w * 0.86, 0.008, 0.05)
        l.rotation.x = s * 0.6
      }
    for (let k = 1; k < 5; k++)
      mesh(g, new T.TorusGeometry(0.085 * k, 0.005, 6, 40).rotateX(PI / 2), M.black, x, H + 0.475 + h, z)
    cyl(g, M.black, x, H + 0.462 + h, z, 0.36, 0.012, 0.36, 30)
    for (const q of [-1, 1]) box(g, M.wood, x + q * w * 0.36, H + 0.44, z, 0.1, 0.09, 1.2)
  }
  rod(g, M.zinc, [-2, H + 0.4, -2], [-2, H + 1.5, -2], 0.05, 14)
  lathe(
    g,
    M.zinc,
    [
      [0.05, -0.06],
      [0.13, -0.02],
      [0.0, 0.08]
    ],
    -2,
    H + 1.56,
    -2,
    16
  )
  curve(
    g,
    M.black,
    [
      [-5.6, H + 0.4, -1],
      [-5.6, H + 2.4, -1]
    ],
    0.014,
    4,
    8
  )
  for (let i = 0; i < 5; i++)
    rod(
      g,
      M.dull,
      [-6.2 + i * 0.05, H + 2.1 - i * 0.12, -1],
      [-5.0 - i * 0.05, H + 2.1 - i * 0.12, -1],
      0.006,
      6
    )
  curve(
    g,
    M.zinc,
    [
      [x1 + 0.15, H - 0.02, -1],
      [x1 + 0.15, 2.2, -1],
      [x1 + 0.15, 0.45, -1],
      [x1 + 0.18, 0.26, -1],
      [x1 + 0.32, 0.18, -1]
    ],
    0.042,
    40,
    12
  )
  for (const y of [1, 2.4]) box(g, M.zinc, x1 + 0.12, y, -1, 0.08, 0.025, 0.12)
  curve(
    g,
    M.zinc,
    [
      [-5.72, H - 0.05, z1 + 0.125],
      [-5.72, 2.6, z1 + 0.125],
      [-5.72, 2.15, z1 + 0.125]
    ],
    0.014,
    12,
    8
  )
  soft(g, M.zinc, -5.72, 1.8, z1 + 0.17, 0.26, 0.52, 0.13, 0.012)
  const dial = cyl(g, M.zinc, -5.72, 1.9, z1 + 0.25, 0.085, 0.05, 0.085, 24)
  dial.rotation.x = PI / 2
  const face = mesh(
    g,
    new T.SphereGeometry(0.078, 20, 10, 0, PI * 2, 0, PI / 2).rotateX(PI / 2).scale(1, 1, 0.6),
    M.glass,
    -5.72,
    1.9,
    z1 + 0.272
  )
  face.castShadow = false
  const wallAt = [
    [2.9, 2.46, -z1 - 0.1, PI],
    [-x1 - 0.1, 2.4, -1.5, -PI / 2]
  ].map(([x, y, z, ry]) => wallLamp(A, g, x, y, z, ry, { up: H - 0.06 - y }))
  batch(g)
  A.shopTubes.level[1] = 0.06
  A.shopTubes.level[4] = 0.8
  A.eaveTubes.level[0] = 0.85
  A.tubeLamps(A.shopTubes, 'shop', { rgb: [1, 0.97, 0.87], power: 5.6, reach: 15, near: 0.1, wide: 79 })
  A.tubeLamps(A.eaveTubes, 'shop', { rgb: [0.96, 1, 0.84], power: 4.2, reach: 15, near: 0.1, wide: 78 })
  A.shopLamps = (c, glow, at, COOL) => {
    A.coolerGlow.color.setRGB(0.93, 1.0, 0.99).multiplyScalar(0.92 * c.shopLightLevel)
    A.coolerLight.value.set(1.0, 1.12, 1.12).multiplyScalar(1.05 * c.shopLightLevel)
    A.coolerHead.color.setScalar(1.25 * c.shopLightLevel)
    M.tubeCool.color.setRGB(0.85, 1, 1).multiplyScalar(0.05 + 5 * c.shopLightLevel)
    A.wallBulb.color.setRGB(1, 0.6, 0.27).multiplyScalar(14 * c.shopLightLevel)
    for (const h of wallAt)
      glow(at.set(0, -0.1, 0.1).applyMatrix4(h.matrixWorld), glowWarm, 0.1 * c.shopLightLevel, 0.22)
    A.eaveTubes.at.forEach(p =>
      glow(at.copy(p).applyMatrix4(A.eaveTubes.group.matrixWorld), COOL, 0.18 * c.shopLightLevel, 0.35)
    )
  }
}
