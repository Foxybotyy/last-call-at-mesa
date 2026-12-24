import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { openChrome, pause } from './chrome.mjs'

const FPS = 30
const FRAMES = 2934
const film = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist', 'film')

export async function render({ size, out, pick = '', quality = 1, columns = 3, words = false, slot = 'A' }) {
  if (!fs.existsSync(path.join(film, 'film.js'))) throw Error('Run npm run build first')
  const [width, height] = size.split('x').map(Number)
  const range = /^(\d+)-(\d+)$/.exec(pick)
  const still = out.endsWith('.png')
  const frames = range
    ? Array.from({ length: range[2] - range[1] }, (_, i) => +range[1] + i)
    : pick
      ? pick.split(',').map(second => Math.round(second * FPS))
      : Array.from({ length: FRAMES }, (_, i) => i)

  const colour = ['-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709']
  const codec = still
    ? ['-vf', `vflip,tile=${columns}x${Math.ceil(frames.length / columns)}`, '-frames:v', '1']
    : [
        ...['-vf', 'vflip,format=yuv420p', '-c:v', 'libx264'],
        ...(width > 2000 ? ['-preset', 'medium', '-crf', '17'] : ['-preset', 'veryfast', '-crf', '18']),
        ...colour,
        ...['-movflags', '+faststart']
      ]
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true })
  const encoder = spawn(
    'ffmpeg',
    [
      ...[
        '-y',
        '-v',
        'error',
        '-f',
        'rawvideo',
        '-pix_fmt',
        'rgba',
        '-s',
        size,
        '-r',
        String(FPS),
        '-i',
        '-'
      ],
      ...codec,
      out
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] }
  )
  const encoded = new Promise((done, fail) => {
    encoder.on('error', () => fail(Error('Install FFmpeg and make sure it is on your PATH')))
    encoder.on('close', code => (code ? fail(Error('FFmpeg stopped with code ' + code)) : done()))
  })
  encoded.catch(() => {})

  const began = Date.now()
  const seconds = () => Math.round((Date.now() - began) / 1000)
  let count = 0

  const server = http.createServer((request, response) => {
    if (request.method === 'POST') {
      const parts = []
      request.on('data', part => parts.push(part))
      request.on('end', () => {
        const room = encoder.stdin.write(Buffer.concat(parts))
        if (++count % 30 === 0 && !still) console.log(`${slot}  ${count} of ${frames.length}  ${seconds()} s`)
        if (room) response.end('ok')
        else encoder.stdin.once('drain', () => response.end('ok'))
      })
      return
    }
    const name = path.basename(request.url.split('?')[0]) || 'index.html'
    const file = path.join(film, name)
    if (!fs.existsSync(file)) {
      response.statusCode = 404
      response.end()
      return
    }
    response.setHeader('content-type', file.endsWith('.js') ? 'text/javascript' : 'text/html')
    fs.createReadStream(file).pipe(response)
  })
  await new Promise(done => server.listen(0, '127.0.0.1', done))

  let failure = ''
  const chrome = await openChrome({
    profile: path.join(os.tmpdir(), 'last-call-at-mesa-' + slot),
    onMessage: (type, text) => {
      if (type === 'error') failure ||= text
    }
  })

  try {
    const page = `http://127.0.0.1:${server.address().port}/${words ? '?words' : ''}`
    await chrome.send('Page.navigate', { url: page })
    for (let i = 0; i < 1200 && !failure; i++) {
      await pause(150)
      const state = await chrome.run('window.Aether?.ready ? 1 : window.Aether?.failed || 0').catch(() => 0)
      if (state === 1) break
      if (state) failure = state
      if (i === 1199) failure = 'The scene did not finish loading'
    }
    if (failure) throw Error(failure)
    await chrome.run(`(async () => {
      Aether.setSize(${width}, ${height})
      for (const frame of ${JSON.stringify(frames)}) {
        await fetch('/frame', { method: 'POST', body: Aether.shoot(frame, ${FPS}, ${quality}) })
      }
    })()`)
    encoder.stdin.end()
    await encoded
    console.log(`${out}  ${count} frames  ${seconds()} s`)
  } finally {
    encoder.stdin.end()
    server.close()
    await chrome.close()
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [size, out, pick, quality, columns] = process.argv.slice(2)
  if (!size || !out) {
    console.log('node tools/render.mjs 1280x720 still.png 11.5,47,75     moments, in seconds, on one sheet')
    console.log('node tools/render.mjs 1280x720 part.mp4 0-300           a range of frames')
    console.log('node tools/render.mjs 3840x2160 film.mp4                every frame, silent')
    process.exit(1)
  }
  await render({
    size,
    out,
    pick,
    quality: +quality || 1,
    columns: +columns || 3,
    words: !!process.env.WORDS,
    slot: process.env.SLOT
  })
  process.exit()
}
