import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { render } from './render.mjs'

process.chdir(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'))

const size = process.argv[2] || '1920x1080'
const out = `dist/Last-Call-at-Mesa-${size.split('x')[1]}p.mp4`
const work = 'dist/work'
const PARTS = [
  ['0-800', '800-1600'],
  ['1600-2480', '2480-2934']
]

const run = (command, args) =>
  new Promise((done, fail) => {
    const child = spawn(command, args, { stdio: 'inherit' })
    child.on('error', fail)
    child.on('close', code => (code ? fail(Error(`${command} stopped with code ${code}`)) : done()))
  })

async function picture() {
  const lanes = PARTS.map(async (lane, i) => {
    for (const pick of lane) await render({ size, out: `${work}/${pick}.mp4`, pick, slot: 'AB'[i] })
  })
  await Promise.all(lanes)
}

async function sound() {
  await run(process.execPath, ['tools/cues.mjs', 'film/sounds/cues.json'])
  await run(process.env.PYTHON || 'python', ['tools/mix.py', 'film/sounds', `${work}/mix.wav`])
  const limit = 'alimiter=limit=0.74:attack=1:release=60:level=0:latency=1'
  await run('ffmpeg', [
    '-y',
    '-v',
    'error',
    '-i',
    `${work}/mix.wav`,
    '-af',
    limit,
    '-c:a',
    'pcm_s24le',
    `${work}/sound.wav`
  ])
}

fs.mkdirSync(work, { recursive: true })
await run(process.execPath, ['tools/build.mjs'])
await sound()
await picture()
fs.writeFileSync(
  `${work}/parts.txt`,
  PARTS.flat()
    .map(pick => `file '${pick}.mp4'\n`)
    .join('')
)
await run('ffmpeg', [
  ...[
    '-y',
    '-v',
    'error',
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    `${work}/parts.txt`,
    '-i',
    `${work}/sound.wav`
  ],
  ...[
    '-map',
    '0:v',
    '-map',
    '1:a',
    '-c:v',
    'copy',
    '-c:a',
    'aac',
    '-b:a',
    '320k',
    '-movflags',
    '+faststart',
    out
  ]
])
console.log('Finished', out)
process.exit()
