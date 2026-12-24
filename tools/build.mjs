import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as esbuild from 'esbuild'

process.chdir(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'))

const engine = JSON.parse(fs.readFileSync('package.json')).aether
const size = text => Math.round(text.length / 1024) + ' KiB'

async function bundle(entry, name, minify) {
  const out = await esbuild.build({
    entryPoints: [entry],
    bundle: true,
    write: false,
    format: 'esm',
    target: 'es2022',
    minify,
    legalComments: 'inline',
    loader: { '.json': 'json', '.bin': 'binary' },
    define: { BUILD: JSON.stringify(name) }
  })
  return out.outputFiles[0].text
}

const [station, film] = await Promise.all([
  bundle('app/main.js', engine, !process.argv.includes('--dev')),
  bundle('film/main.js', 'film', false)
])

const notice = '<!--\n' + fs.readFileSync('licenses/three.js.txt', 'utf8').replaceAll('--', '—') + '\n--></head>'
const studio = fs
  .readFileSync('app/index.html', 'utf8')
  .replaceAll('VERSION', engine)
  .replace('{{CSS}}', () => fs.readFileSync('app/studio.css', 'utf8'))
  .replace('</head>', () => notice)
  .replace('{{CODE}}', () => station.replace(/<\/script/gi, '<\\/script'))
const visitor = studio
  .replace('<body>', '<body data-player>')
  .replace(/<title>.*?<\/title>/, '<title>Mesa Gasoline</title>')
  .replace('<span>Aether Studio ' + engine + '</span><br>', '')
const screen =
  '<!doctype html><meta charset="utf-8"><title>film</title><body style="margin:0;background:#000">' +
  '<canvas id="view" style="width:100vw;display:block"></canvas><script type="module" src="film.js"></script>'

fs.mkdirSync('dist/film', { recursive: true })
fs.writeFileSync('dist/studio.html', studio)
fs.writeFileSync('dist/index.html', visitor)
fs.writeFileSync('dist/film/index.html', screen)
fs.writeFileSync('dist/film/film.js', film)

console.log('dist/index.html   walk around   ', size(visitor))
console.log('dist/studio.html  scene editor  ', size(studio))
console.log('dist/film         the film      ', size(film))
