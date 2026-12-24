export async function unpack(bytes) {
  const raw = new Uint8Array(
    await new Response(
      new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
    ).arrayBuffer()
  )
  const n = new DataView(raw.buffer).getUint32(0, true),
    head = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n)))
  let at = 4 + n
  const kinds = { Uint8Array, Int8Array }
  for (const part of Object.values(head))
    for (const k in part) {
      const d = part[k]
      if (!Array.isArray(d)) continue
      if (d[0] === 'delta') {
        const [, len, unit, stride] = d,
          b = raw.subarray(at, at + len * 2),
          o = new Float32Array(len),
          m = len / stride
        at += len * 2
        for (let c = 0; c < stride; c++) {
          let v = 0
          for (let j = 0; j < m; j++) {
            const i = c * m + j,
              z = b[i] | (b[len + i] << 8)
            v = ((v + ((z >>> 1) ^ -(z & 1))) << 16) >> 16
            o[j * stride + c] = v * unit
          }
        }
        part[k] = o
      } else if (kinds[d[0]]) {
        const b = raw.slice(at, at + d[1])
        at += d[1]
        part[k] = d[0] === 'Int8Array' ? new Int8Array(b.buffer) : b
      }
    }
  for (const part of Object.values(head)) {
    if (part.idx3) {
      const b = part.idx3,
        m = b.length / 3,
        o = new Uint32Array(m)
      let v = 0
      for (let i = 0; i < m; i++) {
        const z = b[i] | (b[i + m] << 8) | (b[i + 2 * m] << 16)
        v += (z >>> 1) ^ -(z & 1)
        o[i] = v
      }
      part.idx = o
      delete part.idx3
    } else if (part.idx) part.idx = Uint32Array.from(part.idx, v => (v < 0 ? v + 65536 : v))
  }
  return head
}
