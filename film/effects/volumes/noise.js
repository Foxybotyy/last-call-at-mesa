import * as T from 'three'

let shared,
  references = 0

export function seeded(seed) {
  return function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function build() {
  const N = 96,
    cells = 16,
    random = seeded(5391)
  const lattice = new Float32Array(cells ** 3 * 4)
  const voxels = new Uint8Array(N ** 3 * 4)
  for (let i = 0; i < lattice.length; i++) lattice[i] = random() * 255
  const smooth = x => x * x * x * (10 + x * (6 * x - 15))
  const edge = i => (i & (cells - 1)) * 4
  const index = (x, y, z) => edge(x) + cells * (edge(y) + cells * edge(z))
  const lerp = (a, b, t) => a + (b - a) * t
  let cursor = 0
  for (let k = 0; k < N; k++) {
    const z = (k * cells) / N,
      iz = Math.floor(z),
      dz = smooth(z - iz)
    for (let j = 0; j < N; j++) {
      const y = (j * cells) / N,
        iy = Math.floor(y),
        dy = smooth(y - iy)
      for (let i = 0; i < N; i++) {
        const x = (i * cells) / N,
          ix = Math.floor(x),
          dx = smooth(x - ix)
        const a = index(ix, iy, iz),
          b = index(ix + 1, iy, iz),
          c = index(ix, iy + 1, iz),
          d = index(ix + 1, iy + 1, iz)
        const e = index(ix, iy, iz + 1),
          f = index(ix + 1, iy, iz + 1),
          g = index(ix, iy + 1, iz + 1),
          h = index(ix + 1, iy + 1, iz + 1)
        for (let m = 0; m < 4; m++) {
          const low = lerp(
            lerp(lattice[a + m], lattice[b + m], dx),
            lerp(lattice[c + m], lattice[d + m], dx),
            dy
          )
          const high = lerp(
            lerp(lattice[e + m], lattice[f + m], dx),
            lerp(lattice[g + m], lattice[h + m], dx),
            dy
          )
          voxels[cursor++] = Math.round(lerp(low, high, dz))
        }
      }
    }
  }
  const map = new T.Data3DTexture(voxels, N, N, N)
  map.format = T.RGBAFormat
  map.wrapS = map.wrapT = map.wrapR = T.RepeatWrapping
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  map.name = 'Cinder / vector field'
  return map
}

export function takeNoise() {
  if (!shared) shared = build()
  references++
  return shared
}

export function dropNoise() {
  if (--references === 0) {
    shared.dispose()
    shared = null
  }
}

let cellular,
  blastUsers = 0

export function takeCells() {
  blastUsers++
  if (cellular) return cellular
  const n = 96,
    m = 8,
    random = seeded(44783),
    cell = new Float32Array(m * m * m * 3)
  for (let i = 0; i < cell.length; i++) cell[i] = 0.035 + 0.93 * random()
  const data = new Uint8Array(n * n * n * 4)
  const indices = new Int16Array(27 * 3)
  let t = 0
  for (let z = -1; z <= 1; z++)
    for (let y = -1; y <= 1; y++)
      for (let x = -1; x <= 1; x++) {
        indices[t++] = x
        indices[t++] = y
        indices[t++] = z
      }
  let ptr = 0
  for (let k = 0; k < n; k++) {
    const z = (k * m) / n
    for (let j = 0; j < n; j++) {
      const y = (j * m) / n
      for (let i = 0; i < n; i++) {
        const x = (i * m) / n
        let best = 10,
          vx = 0,
          vy = 0,
          vz = 0
        for (let d = 0; d < 81; d += 3) {
          const a = (x | 0) + indices[d],
            b = (y | 0) + indices[d + 1],
            c = (z | 0) + indices[d + 2]
          const u = 3 * ((a & 7) + 8 * ((b & 7) + 8 * (c & 7)))
          const dx = x - a - cell[u],
            dy = y - b - cell[u + 1],
            dz = z - c - cell[u + 2]
          const length = dx * dx + dy * dy + dz * dz
          if (length < best) {
            best = length
            vx = dx
            vy = dy
            vz = dz
          }
        }
        const dist = Math.sqrt(best)
        const scale = 126 / Math.max(0.03, dist)
        data[ptr++] = Math.round(127.5 + vx * scale)
        data[ptr++] = Math.round(127.5 + vy * scale)
        data[ptr++] = Math.round(127.5 + vz * scale)
        data[ptr++] = Math.round(255 * Math.max(0, 1 - dist))
      }
    }
  }
  cellular = new T.Data3DTexture(data, n, n, n)
  cellular.format = T.RGBAFormat
  cellular.wrapS = cellular.wrapT = cellular.wrapR = T.RepeatWrapping
  cellular.magFilter = cellular.minFilter = T.LinearFilter
  cellular.name = 'Cinder / billows'
  cellular.needsUpdate = true
  return cellular
}

export function dropCells() {
  if (--blastUsers === 0) {
    cellular.dispose()
    cellular = null
  }
}
