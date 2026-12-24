import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { openChrome, pause } from './chrome.mjs'

process.chdir(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'))

const build = () => execFileSync(process.execPath, ['tools/build.mjs'], { stdio: 'inherit' })
build()

const chrome = await openChrome({
  profile: fs.mkdtempSync(path.join(os.tmpdir(), 'mesa-light-')),
  flags: ['--allow-file-access-from-files'],
  onMessage: (type, text) => console.log(text.slice(0, 900))
})
await chrome.send('Page.navigate', { url: pathToFileURL(path.resolve('dist/studio.html')).href })
for (let i = 0; i < 600 && !(await chrome.run('window.Aether?.ready').catch(() => 0)); i++) await pause(200)

const light = await chrome.run(`
  Aether.restore({ version: Aether.sceneVersion, scene: 'mesa-walk', objects: {}, settings: {} }, false)
  Aether.traceLight({ log: console.log })
`)
await chrome.close()
if (typeof light !== 'string' || light[0] !== '{') throw Error('The light could not be traced')
fs.writeFileSync('assets/light.json', light)
console.log('assets/light.json', Math.round(light.length / 1024) + ' KiB')
build()
process.exit()
