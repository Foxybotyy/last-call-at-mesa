import fs from 'node:fs'
import { spawn } from 'node:child_process'

const PLACES = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome'
]

export const pause = ms => new Promise(done => setTimeout(done, ms))

export function findChrome() {
  const chrome = process.env.CHROME || PLACES.find(fs.existsSync)
  if (!chrome) throw Error('Install Google Chrome or set CHROME to its path')
  return chrome
}

export async function openChrome({ profile, flags = [], onMessage }) {
  const port = 9300 + Math.floor(Math.random() * 1200)
  const backend = process.env.ANGLE || (process.platform === 'win32' ? 'd3d11' : '')
  const child = spawn(
    findChrome(),
    [
      '--headless=new',
      '--remote-debugging-port=' + port,
      '--user-data-dir=' + profile,
      '--enable-gpu',
      ...(backend ? ['--use-angle=' + backend] : []),
      '--no-first-run',
      '--disable-background-timer-throttling',
      '--window-size=1280,720',
      ...flags,
      'about:blank'
    ],
    { stdio: 'ignore' }
  )

  let socket
  for (let i = 0; i < 80 && !socket; i++) {
    await pause(200)
    try {
      const tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json()
      socket = new WebSocket(tabs.find(tab => tab.type === 'page').webSocketDebuggerUrl)
    } catch {}
  }
  if (!socket) {
    child.kill()
    throw Error('Chrome did not start')
  }
  await new Promise(done => (socket.onopen = done))

  let id = 0
  const waiting = new Map()
  const send = (method, params = {}) =>
    new Promise(done => {
      waiting.set(++id, done)
      socket.send(JSON.stringify({ id, method, params }))
    })

  socket.onmessage = event => {
    const message = JSON.parse(event.data)
    if (message.id) {
      waiting.get(message.id)?.(message.result || message)
      waiting.delete(message.id)
      return
    }
    const { method, params } = message
    if (method === 'Runtime.exceptionThrown') {
      onMessage?.('error', params.exceptionDetails.exception?.description || params.exceptionDetails.text)
    } else if (method === 'Runtime.consoleAPICalled') {
      onMessage?.(params.type, params.args.map(arg => arg.description || arg.value).join(' '))
    }
  }

  const run = async expression => {
    const reply = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (reply.exceptionDetails) {
      throw Error(reply.exceptionDetails.exception?.description || reply.exceptionDetails.text)
    }
    return reply.result?.value
  }

  const close = async () => {
    await Promise.race([send('Browser.close'), pause(1500)])
    child.kill()
  }

  await send('Runtime.enable')
  await send('Page.enable')
  return { child, send, run, close }
}
