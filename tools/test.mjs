import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { steady } from '../engine/visitor.js'

const file = fileURLToPath(import.meta.url),
  here = path.join(path.dirname(file), '..'),
  part = process.argv[2],
  PARTS = ['mouse', 'edit', 'light', 'desert', 'camera', 'body', 'cloth', 'mirror', 'head', 'visit', 'phone']

if (!part) {
  const queue = [...PARTS]
  const bad = []
  const worker = async () => {
    while (queue.length) {
      const name = queue.shift()
      const code = await new Promise(done => {
        let text = ''
        const child = spawn(process.execPath, [file, name])
        child.stdout.on('data', data => (text += data))
        child.stderr.on('data', data => (text += data))
        child.on('close', code => {
          console.log(text.trimEnd())
          done(code)
        })
      })
      if (code) bad.push(name)
    }
  }
  await Promise.all([worker(), worker(), worker()])
  console.log(bad.length ? 'FAILED: ' + bad.join(', ') : 'All parts passed')
  process.exit(bad.length ? 1 : 0)
}

let passed = 0

const ok = (name, value, detail = '') => {
  assert(value, name + ' ' + detail)
  passed++
  console.log('  ok', name, detail)
}

const done = () => console.log('  ' + passed + ' checks passed')

if (part === 'mouse') {
  console.log('Mouse filter')
  const play = list => {
    const s = steady()
    s.reset()
    let sum = 0,
      most = 0
    for (const x of list) {
      const m = s.take(x, 0)
      if (m) {
        sum += m[0]
        most = Math.max(most, Math.abs(m[0]))
      }
    }
    return { sum, most }
  }
  const slow = Array(60).fill(4),
    spiked = [...slow]
  spiked[20] = 870
  spiked[41] = -1240
  ok(
    'ignores lone false jumps',
    Math.abs(play(spiked).sum - play(slow).sum) <= 9,
    `turned ${play(spiked).sum} px, ${play(slow).sum} without the jumps`
  )
  const pair = [...slow]
  pair[30] = 900
  pair[31] = -900
  ok('ignores a jump and its rebound', Math.abs(play(pair).sum - play(slow).sum) <= 9)
  const flick = [3, 8, 20, 45, 80, 120, 140, 130, 90, 50, 20, 6],
    real = flick.slice(2).reduce((a, b) => a + b)
  ok(
    'keeps a real flick',
    play(flick).sum > real * 0.8,
    `${Math.round((play(flick).sum / real) * 100)}% of it`
  )
  ok('drops the first events after capture', play([700, -300, 5, 5]).sum === 10)
  done()
  process.exit(0)
}

const editor = pathToFileURL(path.join(here, 'dist', 'studio.html')).href,
  walk = pathToFileURL(path.join(here, 'dist', 'index.html')).href

const chrome =
  process.env.CHROME
  || [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome'
  ].find(fs.existsSync)

assert(chrome, 'Install Google Chrome or set CHROME')
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mesa-test-')),
  port = 9800 + PARTS.indexOf(part) * 50 + Math.floor(Math.random() * 50)

const browser = spawn(
  chrome,
  [
    '--headless=new',
    '--remote-debugging-port=' + port,
    '--user-data-dir=' + dir,
    '--enable-gpu',
    '--no-first-run',
    '--allow-file-access-from-files',
    '--window-size=1280,760',
    'about:blank'
  ],
  { stdio: 'ignore' }
)

const wait = ms => new Promise(r => setTimeout(r, ms)),
  errors = [],
  calls = new Map()
let id = 0,
  ws

const finish = async code => {
  try {
    ws?.send(JSON.stringify({ id: ++id, method: 'Browser.close' }))
  } catch {}
  await wait(400)
  browser.kill()
  await wait(200)
  try {
    fs.rmSync(dir, { recursive: true, force: true })
  } catch {}
  process.exit(code)
}

const guard = setTimeout(() => {
  console.error('Timed out')
  finish(1)
}, 180000)

const send = (method, params = {}) =>
  new Promise(r => {
    calls.set(++id, r)
    ws.send(JSON.stringify({ id, method, params }))
  })

const run = async code => {
  const r = await send('Runtime.evaluate', {
    expression: code,
    awaitPromise: true,
    returnByValue: true,
    userGesture: true
  })
  if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text)
  return r.result.value
}

const open = async url => {
  const t = Date.now()
  await send('Page.navigate', { url })
  for (let i = 0; i < 300; i++) {
    await wait(150)
    const s = await run(
      'window.Aether?.ready?1:document.body?.classList.contains("failed")?document.getElementById("phase").textContent:0'
    ).catch(() => 0)
    if (s === 1) return ((Date.now() - t) / 1000).toFixed(1) + ' s'
    if (s) throw Error(s)
  }
  throw Error('Did not start')
}

const mouse = (type, x, y, o = {}) =>
  send('Input.dispatchMouseEvent', {
    type,
    x,
    y,
    button: 'left',
    buttons: type === 'mouseReleased' ? 0 : 1,
    clickCount: 1,
    ...o
  })

const drag = async (a, b, o) => {
  await mouse('mousePressed', ...a, o)
  for (let i = 1; i <= 6; i++)
    await mouse('mouseMoved', a[0] + ((b[0] - a[0]) * i) / 6, a[1] + ((b[1] - a[1]) * i) / 6, o)
  await mouse('mouseReleased', ...b, o)
}

const key = async (code, k, ms = 30, modifiers = 0) => {
  const p = {
    code,
    key: k,
    modifiers,
    windowsVirtualKeyCode: k.length === 1 ? k.toUpperCase().charCodeAt(0) : code === 'Escape' ? 27 : 0
  }
  await send('Input.dispatchKeyEvent', { type: 'keyDown', ...p })
  await wait(ms)
  await send('Input.dispatchKeyEvent', { type: 'keyUp', ...p })
}

const pos = n => run(`Aether.props.get('${n}').position.toArray()`),
  cam = () => run('Aether.cam.position.toArray()'),
  near = (a, b, e = 1e-3) => a.every((v, i) => Math.abs(v - b[i]) < e),
  flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2])

const centre = q =>
  run(
    `(()=>{const r=document.querySelector(${JSON.stringify(q)}).getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()`
  )

const clean = async () => {
  const gl = await run('Aether.renderer.getContext().getError()')
  ok('no errors', gl === 0 && !errors.length, errors.join('\n'))
}

const light = () =>
  run(
    `(()=>{const A=Aether;A.draw(.016);const c=document.createElement('canvas');c.width=c.height=32;const x=c.getContext('2d');x.drawImage(A.canvas,0,0,32,32);const d=x.getImageData(0,0,32,32).data;let s=0;for(let i=0;i<d.length;i+=4)s+=d[i]+d[i+1]+d[i+2];return s/3072})()`
  )

const REACH = `(()=>{const A=Aether,p=A.cam.position.clone(),S=.2,key=(i,j)=>i+','+j,seen=new Set(),q=[[-1.5/S|0,14.4/S|0]];seen.add(key(...q[0]));while(q.length){const [i,j]=q.pop();for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const u=i+a,v=j+b,k=key(u,v);if(seen.has(k)||Math.abs(u*S)>44||Math.abs(v*S)>44)continue;p.set(u*S,1.6,v*S);A.clear(p);if(Math.hypot(p.x-u*S,p.z-v*S)>.07)continue;seen.add(k);q.push([u,v])}}
 const by=(x,z,r=1.1)=>{for(const k of seen){const [i,j]=k.split(',');if(Math.hypot(i*S-x,j*S-z)<r)return true}return false};return {cells:seen.size,places:[...document.getElementById('travel').options].map(o=>{A.go(o.value);const c=A.cam.position;return [o.text,by(c.x,c.z,.3)]}),counter:by(-4.7,-13.9,.6),coolers:by(4.45,-16.4,.6),aisle:by(1.7,-14.4,.5)}})()`

try {
  for (let i = 0; i < 60 && !ws; i++) {
    await wait(150)
    try {
      ws = new WebSocket(
        (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page')
          .webSocketDebuggerUrl
      )
    } catch {}
  }
  await new Promise(r => (ws.onopen = r))
  ws.onmessage = e => {
    const m = JSON.parse(e.data)
    if (m.id) {
      calls.get(m.id)?.(m.result || { result: {}, exceptionDetails: { text: m.error?.message } })
      calls.delete(m.id)
    }
    if (m.method === 'Runtime.exceptionThrown')
      errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text)
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error')
      errors.push(
        m.params.args
          .map(a => a.value || a.description)
          .join(' ')
          .slice(0, 400)
      )
  }
  await send('Runtime.enable')
  await send('Page.enable')
  await send('Emulation.setFocusEmulationEnabled', { enabled: true })
  await send('Page.bringToFront')
  if (part === 'edit') {
    console.log('Editor')
    ok('opens in Edit mode', true, await open(editor + '?quick'))
    ok('is not playing', await run('!Aether.playing'))
    await run('Aether.go(5)')
    await wait(300)
    const p = await run(
      `(()=>{const g=Aether.props.get('Pickup'),r=document.getElementById('view').getBoundingClientRect(),v=g.position.clone();v.y+=.8;v.project(Aether.cam);return [r.left+(v.x+1)/2*r.width,r.top+(1-v.y)/2*r.height]})()`
    )
    await mouse('mousePressed', ...p)
    await mouse('mouseReleased', ...p)
    ok('click selects a prop', (await run('document.querySelector(".row.on span").textContent')) === 'Pickup')
    const before = await pos('Pickup')
    await drag(p, [p[0] - 90, p[1] + 14], { modifiers: 8 })
    const moved = await pos('Pickup')
    ok(
      'Shift-drag moves it by a sane amount',
      flat(moved, before) > 0.2 && flat(moved, before) < 8 && moved[1] === before[1],
      flat(moved, before).toFixed(2) + ' m'
    )
    await key('KeyZ', 'z', 30, 2)
    ok('undo restores it', near(await pos('Pickup'), before, 1e-4))
    await key('KeyZ', 'z', 30, 10)
    ok('redo moves it again', near(await pos('Pickup'), moved, 1e-4))
    await run(
      `document.querySelector('[data-tab="1"]').click();const s=document.getElementById('set-yardLight');s.dispatchEvent(new PointerEvent('pointerdown'));s.value=.4;s.dispatchEvent(new Event('input'))`
    )
    ok('sliders change the scene', (await run('Aether.cfg.yardLight')) === 0.4)
    await run('Aether.go(7)')
    const view = await cam()
    await key('KeyS', 's', 30, 2)
    ok('saves on the device', await run('!!localStorage.getItem("aether-10.1-mesa-walk")'))
    await run('document.getElementById("play").click()')
    ok('Play starts at walking height', Math.abs((await cam())[1] - 1.66) < 0.5)
    const a = await cam()
    await key('KeyW', 'w', 900)
    ok('walks forward', flat(await cam(), a) > 0.4, flat(await cam(), a).toFixed(2) + ' m')
    await key('Escape', 'Escape')
    ok('Esc returns to the same view', near(await cam(), view, 1e-6) && !(await run('Aether.playing')))
    ok(
      'scene file round trip',
      await run(
        `(()=>{const s=JSON.stringify(Aether.snapshot());Aether.restore(JSON.parse(s));return JSON.stringify(Aether.snapshot())===s})()`
      )
    )
    ok(
      'rejects foreign files',
      await run(
        `(()=>{const s=JSON.stringify(Aether.snapshot());try{Aether.restore({version:9});return false}catch{return s===JSON.stringify(Aether.snapshot())}})()`
      )
    )
    fs.writeFileSync(path.join(dir, 'game.html'), await run('Aether.playable()'))
    await open(editor + '?quick')
    ok('reopening keeps the moved truck', near(await pos('Pickup'), moved))
    ok('and the light', (await run('Aether.cfg.yardLight')) === 0.4)
    ok('and the view', near(await cam(), view))
    await open(pathToFileURL(path.join(dir, 'game.html')).href + '?quick')
    ok(
      'the exported page carries the edits',
      (await run('Aether.playing')) && near(await pos('Pickup'), moved)
    )
    await clean()
  }
  if (part === 'desert') {
    console.log('Desert')
    await open(editor + '?quick')
    await run(
      `document.body.classList.add('play','clean');Aether.fitView();Aether.manual=true;Object.assign(Aether.cfg,{adapt:0,flicker:0,grain:0,wind:0,dust:0,blur:0});window.view=(v,set={},box=[.1,.5,.8,.45])=>{const A=Aether,c=A.cam,was={};for(const k in set){was[k]=A.cfg[k];A.cfg[k]=set[k]}c.position.set(v[0],v[1],v[2]);c.fov=v[6];c.updateProjectionMatrix();c.up.set(0,1,0);c.lookAt(v[3],v[4],v[5]);for(let i=0;i<4;i++)A.frame(.016);const k=document.createElement('canvas');k.width=320;k.height=180;const x=k.getContext('2d',{willReadFrequently:true});A.draw(.016);const W=A.canvas.width,H=A.canvas.height;x.drawImage(A.canvas,W*box[0],H*box[1],W*box[2],H*box[3],0,0,320,180);const d=x.getImageData(0,0,320,180).data,g=[];for(let i=0;i<d.length;i+=4)g.push((d[i]+d[i+1]+d[i+2])/3);for(const k in was)A.cfg[k]=was[k];return g};window.mean=g=>g.reduce((a,b)=>a+b)/g.length;window.off=(a,b,t=3)=>a.reduce((n,v,i)=>n+(Math.abs(v-b[i])>t),0)/a.length`
    )
    const field = '[-34,1.7,-16,-70,.9,-34,50]',
      n = await run('Aether.flora.count')
    ok('the desert is planted', n > 60000, n + ' plants')
    const full = await run(`off(view(${field}),view(${field},{plants:0}))`)
    ok('plants cover the open ground', full > 0.6, (full * 100).toFixed(0) + '% of the view')
    ok(
      'the Amount slider clears them and brings them back',
      await run(`(()=>{const a=view(${field});view(${field},{plants:0});return off(a,view(${field}))<.01})()`)
    )
    ok(
      'none grow on the road, the lot or in the shop',
      await run(`Aether.flora.items.every(p=>!(p.z>26&&p.z<35)&&!(Math.abs(p.x)<30&&p.z>-20&&p.z<20))`)
    )
    ok(
      'all stand on the ground',
      await run('Aether.flora.items.every(p=>Math.abs(p.y-Aether.ground(p.x,p.z))<.2)')
    )
    const same = await run(
      `(()=>{const f=Aether.flora,u=f.uniforms.span.value,near=u.clone(),v=[44,1.7,-6,56,.2,-13,45],a=mean(view(v));u.set(0,.01);const b=mean(view(v));u.copy(near);return [a,b]})()`
    )
    ok(
      'near and far plants are lit alike',
      Math.abs(same[0] / same[1] - 1) < 0.2,
      same.map(v => v.toFixed(1)).join(' and ')
    )
    const can = '[-.9,1.25,-13.0,.6,.75,-13.7,46]',
      line = await run(
        `(()=>{const a=view(${can},{line:0},[0,0,1,1]),b=view(${can},{line:1},[0,0,1,1]);let dark=0,light=0;a.forEach((v,i)=>{if(v-b[i]>6)dark++;if(b[i]-v>3)light++});return [dark/a.length,light/a.length]})()`
      )
    ok(
      'packs on a shelf cast a contact line',
      line[0] > 0.03 && line[0] < 0.5,
      (line[0] * 100).toFixed(0) + '% of the view'
    )
    ok('and it only ever darkens', line[1] < 0.005, (line[1] * 100).toFixed(2) + '% lighter')
    const open2 = await run(
      `(()=>{const v=[-3,1.7,8.4,-3,0,6.6,40],b=[.3,.3,.4,.4];return mean(view(v,{line:1},b))/mean(view(v,{line:0},b))})()`
    )
    ok('open ground is left alone', open2 > 0.95, (open2 * 100).toFixed(0) + '%')
    await run('Aether.cfg.plants=.5;Aether.cfg.line=.4;Aether.cfg.desertLight=1.5')
    ok(
      'the new settings are in the scene file',
      await run(
        `(()=>{const s=JSON.parse(JSON.stringify(Aether.snapshot()));Aether.cfg.plants=1;Aether.cfg.line=1;Aether.cfg.desertLight=2.7;Aether.restore(s);return Aether.cfg.plants===.5&&Aether.cfg.line===.4&&Aether.cfg.desertLight===1.5})()`
      )
    )
    await clean()
  }
  if (part === 'camera') {
    console.log('Camera, road and hills')
    await open(editor + '?quick')
    await run(
      `document.body.classList.add('play','clean');Aether.fitView();Aether.manual=true;Object.assign(Aether.cfg,{adapt:0,flicker:0,grain:0,wind:0});window.view=(v,set={},box=[0,0,1,1],n=24)=>{const A=Aether,c=A.cam,was={};for(const k in set){was[k]=A.cfg[k];A.cfg[k]=set[k]}c.position.set(v[0],v[1],v[2]);c.fov=v[6];c.updateProjectionMatrix();c.up.set(0,1,0);c.lookAt(v[3],v[4],v[5]);A.resetFocus();for(let i=0;i<n;i++)A.frame(.016);const k=document.createElement('canvas');k.width=320;k.height=180;const x=k.getContext('2d',{willReadFrequently:true});A.draw(.016);const W=A.canvas.width,H=A.canvas.height;x.drawImage(A.canvas,W*box[0],H*box[1],320,180,0,0,320,180);const d=x.getImageData(0,0,320,180).data,g=[];for(let i=0;i<d.length;i+=4)g.push((d[i]+d[i+1]+d[i+2])/3);for(const k in was)A.cfg[k]=was[k];return g};window.mean=g=>g.reduce((a,b)=>a+b)/g.length;window.crisp=g=>{let s=0;for(let i=1;i<g.length;i++)if(i%320)s+=Math.abs(g[i]-g[i-1]);return s/g.length}`
    )
    const nozzle = '[-10.2,1.4,3.0,-8.95,1.25,2.36,36]',
      back = await run(`crisp(view(${nozzle},{blur:1.5},[.04,.2]))/crisp(view(${nozzle},{blur:0},[.04,.2]))`),
      front = await run(
        `crisp(view(${nozzle},{blur:1.5},[.38,.36]))/crisp(view(${nozzle},{blur:0},[.38,.36]))`
      )
    ok('what stands behind goes soft', back < 0.75, (back * 100).toFixed(0) + '% of the detail')
    ok('what you look at stays sharp', front > 0.88 && front > back + 0.15, (front * 100).toFixed(0) + '%')
    const pick = await run(
      `crisp(view(${nozzle},{blur:1.5,focusAt:9},[.38,.36]))/crisp(view(${nozzle},{blur:0},[.38,.36]))`
    )
    ok(
      'focus can be set by hand',
      pick < front - 0.1,
      (pick * 100).toFixed(0) + '% on the pump, focused past it'
    )
    const wide = await run(
      `(()=>{const v=[0,1.7,30,-6,3,-6,45];return crisp(view(v,{blur:1},[.4,.3]))/crisp(view(v,{blur:0},[.4,.3]))})()`
    )
    ok('a wide view stays sharp', wide > 0.9, (wide * 100).toFixed(0) + '%')
    const low = await run(
      `(()=>{const v=[20,1.7,12,60,6,-60,30];return [mean(view(v,{mist:3},[.1,.42])),mean(view(v,{mist:0},[.1,.42]))]})()`
    )
    ok(
      'low haze shows over the desert',
      Math.abs(low[0] - low[1]) > 0.8,
      low.map(v => v.toFixed(1)).join(' and ')
    )
    const air = await run(
      `(()=>{const v=[-14,1.6,6.5,-2,2.4,-5,52];return [mean(view(v,{dust:3},[.4,.4])),mean(view(v,{dust:0},[.4,.4]))]})()`
    )
    ok('dust catches the canopy light', air[0] > air[1] + 1, air.map(v => v.toFixed(1)).join(' and '))
    const hill = await run(
      `(()=>{const g=Aether.scene.getObjectByName('Range').geometry.attributes.position;let top=-1e9,rim=1e9;for(let i=0;i<g.count;i++){const r=Math.hypot(g.getX(i),g.getZ(i));top=Math.max(top,g.getY(i));rim=Math.min(rim,r)}return [top,rim,g.count]})()`
    )
    ok(
      'the hills are solid ground, far off',
      hill[0] > 40 && hill[0] < 260 && hill[1] > 400 && hill[2] > 5e4,
      hill.map(v => Math.round(v)).join(', ')
    )
    const road = await run(
      `(()=>{const v=[-2,1.2,11,-3.5,0,8.6,40];return crisp(view(v,{blur:0},[.35,.55]))})()`
    )
    ok('the asphalt shows its stones', road > 1.2, road.toFixed(2))
    await run('Object.assign(Aether.cfg,{blur:.3,focusAt:7,dust:.6,mist:2})')
    ok(
      'the camera settings are in the scene file',
      await run(
        `(()=>{const s=JSON.parse(JSON.stringify(Aether.snapshot()));Object.assign(Aether.cfg,{blur:1,focusAt:0,dust:1,mist:1});Aether.restore(s);const c=Aether.cfg;return c.blur===.3&&c.focusAt===7&&c.dust===.6&&c.mist===2})()`
      )
    )
    await clean()
  }
  if (part === 'cloth') {
    console.log('His clothes and hands')
    await open(editor + '?quick')
    await run('Aether.go(1)')
    await wait(200)
    await run('document.getElementById("play").click()')
    await wait(300)
    await run(`Aether.manual=true;Object.assign(Aether.cfg,{adapt:0,flicker:0,grain:0,blur:0});window.P=Aether.person;window.S=P.S;window.mean=()=>P.shirt.fly.mean.map(v=>v*1000);
   window.step=(n,z=0,fast=false,each)=>{for(let i=0;i<n;i++){if(z)Aether.walk(1/60,0,z,fast);Aether.time+=1/60;Aether.movePerson(1/60);each&&each(i)}};window.stand=(x,z,yaw)=>{const c=Aether.cam;c.position.set(x,1.66,z);c.rotation.set(0,yaw,0);S.fresh=true;step(150)}`)
    const go = await run(
        `(()=>{stand(-6,2.4,0);const rest=mean()[2],a=[],b=[];let top=0,legs=0;step(26,-1,false,()=>{a.push(mean()[2]);top=Math.max(top,P.shirt.fly.most);legs=Math.max(legs,P.jeans.fly.most)});step(170,0,false,()=>b.push(mean()[2]));const end=b.slice(-20);return [rest,Math.max(...a),Math.min(...b),Math.max(...end)-Math.min(...end),end.at(-1),top*1000,legs*1000]})()`
      ),
      f = go.map(v => v.toFixed(1))
    ok('the shirt is left behind when he sets off', go[1] > go[0] + 6, f[0] + ' to ' + f[1] + ' mm')
    ok(
      'it swings past when he stops, then hangs still',
      go[2] < go[0] - 2 && go[3] < 5 && Math.abs(go[4] - go[0]) < 9,
      `${f[2]} mm, then within ${f[3]} mm`
    )
    ok(
      'denim gives far less than cotton',
      go[6] > 1 && go[6] < go[5] * 0.65 && go[5] < 64,
      f[5] + ' and ' + f[6] + ' mm'
    )
    const turn = await run(
      `(()=>{stand(-6,1,0);const w=[];step(26,0,false,()=>{Aether.cam.rotation.y+=.07;w.push(P.shirt.fly.most*1000)});const most=Math.max(...w);step(200);return [most,P.shirt.fly.most*1000]})()`
    )
    ok(
      'turning winds it round him',
      turn[0] > turn[1] + 8,
      turn.map(v => v.toFixed(1)).join(', then ') + ' mm'
    )
    const wind = await run(
      `(()=>{const c=Aether.cam,g=(x,z)=>{stand(x,z,0);let m=0;step(240,0,false,()=>m=Math.max(m,P.shirt.fly.most*1000));return m};return [g(-6,1),g(0,-13)]})()`
    )
    ok(
      'there is a breeze outside and none in the shop',
      wind[0] > wind[1] * 2,
      wind.map(v => v.toFixed(1)).join(' and ') + ' mm'
    )
    const cost = await run(
      '(()=>{const t=performance.now();for(let i=0;i<400;i++)Aether.movePerson(1/60);return (performance.now()-t)/400})()'
    )
    ok('the cloth is cheap to move', cost < 1.2, cost.toFixed(2) + ' ms a frame')
    await run(
      `window.spot=pts=>{for(let i=0;i<3;i++)Aether.frame(1/60);const A=Aether,W=A.canvas.width,H=A.canvas.height,k=document.createElement('canvas');k.width=k.height=8;const c=k.getContext('2d',{willReadFrequently:true}),v=A.cam.position.clone();return pts.map(p=>{v.set(...p).project(A.cam);A.draw(1/60);c.drawImage(A.canvas,(v.x*.5+.5)*W-4,(.5-v.y*.5)*H-4,8,8,0,0,8,8);const d=c.getImageData(0,0,8,8).data,s=[0,0,0];for(let i=0;i<d.length;i+=4)for(let j=0;j<3;j++)s[j]+=d[i+j]/64;return s})}`
    )
    const red = await run(
      `(()=>{const A=Aether,c=A.cam;A.playing=false;const out=[];for(const dir of [-1,1]){const p=S.pin={x:-6,z:.4,yaw:0};let v=0;step(3);step(16,0,false,()=>{v=Math.min(2.2,v+.2);p.z+=dir*v/60});for(const [side,low] of [[-1,1.10],[1,.92]]){c.position.set(p.x+.4,1.1,p.z+(side<0?-2:1.2));c.fov=26;c.updateProjectionMatrix();c.lookAt(p.x,1,p.z);for(const [r,g,b] of spot([[p.x-.08,low,p.z],[p.x,low+.02,p.z],[p.x+.08,low,p.z],[p.x,1.14,p.z],[p.x,1.2,p.z]]))out.push(r/(g+b+1))}}S.pin=null;A.playing=true;return out})()`
    )
    ok(
      'nothing shows through the moving shirt, front or back',
      red.every(v => v > 0.9),
      'red over the rest ' + Math.min(...red).toFixed(2) + ' at worst'
    )
    const hem = await run(
      `P.meshes.filter(m=>m.fly).map(m=>{const g=m.geometry,p=g.attributes.position,x=g.attributes.aMark2,u=g.attributes.aPush;let rows=0,low=0,most=0;for(let i=0;i<p.count;i++)if(x.getY(i)>0){rows++;most=Math.max(most,Math.abs(u.getX(i)));if(x.getY(i)>1&&p.getY(i)<.0535)low++}return [m.name,rows,low,most*2000]})`
    )
    ok(
      'hems are rolled and have a thickness',
      hem.every(h => h[1] > 500 && h[2] === 0) && hem.find(h => h[0] === 'Jeans')[3] > 2,
      hem.map(h => h[0] + ' ' + h[3].toFixed(1) + ' mm').join(', ')
    )
    const skin = await run(
      `P.meshes.filter(m=>/arm/i.test(m.name)).map(m=>{const u=m.material.userData.u,k=m.geometry.attributes.aKind.array;let nails=0;for(const v of k)if(v===7)nails++;return [u.uRelief.value.image.width,u.uColour.value.image.width,nails]})`
    )
    ok(
      'both arms wear the painted skin and five nails',
      skin.length === 2 && skin.every(s => s[0] === 4096 && s[1] === 2048 && s[2] === 5 * 35 * 40),
      skin[0].join(', ')
    )
    const tiles = await run(
      `(()=>{const u=P.jeans.material.userData.u,v=P.shirt.material.userData.u,r=Aether.renderer;return [u.uThread.value,u.uCrease.value,v.uThread.value].map(t=>t&&t.image.width)})()`
    )
    ok(
      'denim and cotton have their own thread',
      tiles.every(t => t === 512)
        && (await run(
          'P.jeans.material.userData.u.uThread.value!==P.shirt.material.userData.u.uThread.value'
        ))
    )
    await clean()
  }
  if (part === 'body') {
    console.log('The person you play')
    await open(editor + '?quick')
    const P = 'Aether.person',
      shown = () => run(P + '.root.visible&&Aether.field.u.aeMan.value.w>0')
    ok(
      'he is not in the way while editing',
      !(await run(P + '.root.visible')) && (await run('Aether.field.u.aeMan.value.w')) === 0
    )
    ok(
      'probes and light tracing leave him out',
      await run(P + '.meshes.every(m=>(m.layers.mask===8||m.layers.mask===32)&&!m.castShadow)')
    )
    await run('Aether.go(1)')
    await wait(250)
    await run('document.getElementById("play").click()')
    await wait(400)
    ok('Play puts him under your eyes', await shown())
    await run(`Aether.manual=true;Object.assign(Aether.cfg,{adapt:0,flicker:0,grain:0,blur:0});window.S=Aether.person.S;window.step=(n,z=0,fast=false,x=0)=>{for(let i=0;i<n;i++){if(z||x)Aether.walk(1/60,x,z,fast);Aether.movePerson(1/60);if(window.each)each()}};
   window.at=n=>{const e=Aether.person.bones.find(b=>b.name===n).matrixWorld,v=Aether.cam.position.clone().setFromMatrixPosition(e);return v.applyMatrix4(Aether.person.root.matrix)};window.stand=(x,z,yaw)=>{const c=Aether.cam;c.position.set(x,1.66,z);c.rotation.set(0,yaw,0);S.fresh=true;step(30)}`)
    await run('stand(-6,1,0)')
    const still = await run(
      `(()=>{const a=at('footL'),b=at('footR'),h=at('uarmL');let sway=0;const y0=[];for(let i=0;i<90;i++){Aether.time+=1/30;step(1);y0.push(at('uarmL').z);sway=Math.max(sway,at('footL').distanceTo(a),at('footR').distanceTo(b))}return [sway,Math.max(...y0)-Math.min(...y0)]})()`
    )
    ok(
      'standing, he breathes on still feet',
      still[0] < 0.004 && still[1] > 0.0002,
      still.map(v => (v * 1000).toFixed(1)).join(' and ') + ' mm'
    )
    const look = await run(
      `(()=>{const c=Aether.cam,a=at('footL');c.rotation.y+=.45;step(60);const small=at('footL').distanceTo(a);c.rotation.y+=1.1;step(120);return [small,Math.abs(c.rotation.y-S.yaw)]})()`
    )
    ok(
      'a glance leaves his feet, a turn brings them round',
      look[0] < 0.01 && look[1] < 0.7,
      look.map(v => v.toFixed(2)).join(' m, ') + ' rad left'
    )
    const slip = (fast, n) =>
      run(
        `(()=>{stand(9,8.4,Math.PI/2);step(40,-1,${fast});let worst=0,sum=0,k=0;const was={};window.each=()=>{for(const f of ['toeL','toeR']){const p=at(f),q=was[f];if(q&&p.y<.03+Aether.floor(p.x,p.z)&&q.y<.03+Aether.floor(q.x,q.z)){const d=Math.hypot(p.x-q.x,p.z-q.z)*60;worst=Math.max(worst,d);sum+=d;k++}was[f]=p}};const a=Aether.cam.position.clone(),s0=S.steps;step(${n},-1,${fast});window.each=null;const went=Aether.cam.position.distanceTo(a);return [sum/k,went/(${n}/60),went/(S.steps-s0),k]})()`
      )
    const w = await slip(false, 150),
      r = await slip(true, 110)
    ok(
      'walking, his feet grip the ground',
      w[0] < w[1] * 0.16 && w[3] > 40,
      `${w[0].toFixed(2)} m/s of slip at ${w[1].toFixed(1)} m/s, ${w[2].toFixed(2)} m a step`
    )
    ok(
      'running too',
      r[0] < r[1] * 0.22 && r[1] > w[1] * 1.4,
      `${r[0].toFixed(2)} m/s of slip at ${r[1].toFixed(1)} m/s, ${r[2].toFixed(2)} m a step`
    )
    ok(
      'he is not left hanging under a flying camera',
      await run(
        `(()=>{const c=Aether.cam,p=c.position.clone();c.position.y+=9;step(2);const up=Aether.person.root.visible;c.position.copy(p);S.fresh=true;step(2);return !up&&Aether.person.root.visible})()`
      )
    )
    ok(
      'every joint stays sound',
      await run(
        `(()=>{let good=true;window.each=()=>{for(const b of Aether.person.bones)if(!b.matrixWorld.elements.every(Number.isFinite))good=false;for(const [a,b,l] of [['thighL','shinL'],['uarmR','farmR'],['farmL','handL']].map(k=>[...k,window['l'+k[0]]??=at(k[0]).distanceTo(at(k[1]))]))if(Math.abs(at(a).distanceTo(at(b))-l)>.002)good=false};stand(-9,8.4,0);step(40,-1);step(40,1,true);step(40,0,false,1);step(40);window.each=null;return good})()`
      )
    )
    await key('KeyH', 'h')
    const up = await run(
      `(()=>{step(90);const p=at('handL'),q=p.clone().project(Aether.cam);return [p.y,at('handR').y,S.raise]})()`
    )
    await key('KeyH', 'h')
    const down = await run(`(()=>{step(120);return at('handL').y})()`)
    ok(
      'H lifts his hands and drops them again',
      up[0] > 1.2 && up[1] > 1.2 && up[2] > 0.95 && down < 1.0,
      [...up.slice(0, 2), down].map(v => v.toFixed(2)).join(', ') + ' m'
    )
    const kerb = await run(
      `(()=>{stand(-6,1,0);const a=at('toeL').y;stand(-7.35,-1.9,0);return [a,at('toeL').y,Aether.floor(S.x,S.z)-Aether.floor(-6,1.2)]})()`
    )
    ok(
      'he stands on top of a kerb',
      kerb[2] > 0.05 && Math.abs(kerb[1] - kerb[0] - kerb[2]) < 0.03,
      (kerb[2] * 100).toFixed(0) + ' cm up'
    )
    await run(
      `window.pic=(x,y,r=8)=>{for(let i=0;i<4;i++)Aether.frame(1/60);const k=document.createElement('canvas');k.width=k.height=r*2;const c=k.getContext('2d');Aether.draw(1/60);c.drawImage(Aether.canvas,x*Aether.canvas.width-r,y*Aether.canvas.height-r,r*2,r*2,0,0,r*2,r*2);const d=c.getImageData(0,0,r*2,r*2).data,s=[0,0,0];for(let i=0;i<d.length;i+=4)for(let j=0;j<3;j++)s[j]+=d[i+j];return s.map(v=>v/(r*r*4))}`
    )
    await run('stand(-6,.6,0);Aether.cam.rotation.x=-1.35')
    const shirt = await run('pic(.5,.93)')
    await run('Aether.cfg.person=0')
    const bare = await run('pic(.5,.93)')
    await run('Aether.cfg.person=1')
    ok(
      'looking down you see a red shirt',
      shirt[0] > shirt[1] * 3 && shirt[0] > 40 && bare[0] < bare[1] * 1.4,
      shirt.map(v => v.toFixed(0)).join('/') + ', ground ' + bare.map(v => v.toFixed(0)).join('/')
    )
    const shade = await run(
      `(()=>{const A=Aether,c=A.cam;A.playing=false;const see=x=>{A.person.S.pin={x,z:0,yaw:0};c.position.set(-5.2,2.6,1.6);c.fov=30;c.updateProjectionMatrix();c.rotation.set(0,0,0);c.lookAt(-6,0,.42);const p=pic(.5,.5,10);return p[0]+p[1]+p[2]};const on=see(-6),off=see(-30);A.person.S.pin=null;A.playing=true;return [on/3,off/3]})()`
    )
    ok('he throws a shadow', shade[0] < shade[1] - 2, shade.map(v => v.toFixed(1)).join(' and '))
    await run('Aether.manual=false')
    await wait(200)
    await key('Escape', 'Escape')
    await wait(200)
    ok(
      'back in Edit he is gone, shadow and all',
      !(await run(P + '.root.visible')) && (await run('Aether.field.u.aeMan.value.w')) === 0
    )
    await run('Aether.cfg.person=0')
    ok(
      'the setting is in the scene file',
      await run(
        `(()=>{const s=JSON.parse(JSON.stringify(Aether.snapshot()));Aether.cfg.person=1;Aether.restore(s);return Aether.cfg.person===0})()`
      )
    )
    await run('document.getElementById("play").click()')
    await wait(300)
    ok('and switches him off', !(await run(P + '.root.visible')))
    await clean()
  }
  if (part === 'mirror') {
    console.log('His reflection, belt and badge')
    await open(editor + '?quick')
    await run(`Aether.go(1);Object.assign(Aether.cfg,{adapt:0,flicker:0,grain:0,blur:0,haze:0,mist:0});window.half=x=>{const e=x>>10&31,q=x&1023;return (x>>15?-1:1)*(e?2**(e-15)*(1+q/1024):0)};
   window.look=(p,t,fov=54)=>{const c=Aether.cam;c.position.set(...p);c.fov=fov;c.updateProjectionMatrix();c.lookAt(...t);for(let i=0;i<4;i++)Aether.frame(1/60)};
   window.seen=n=>{const m=Aether.mirrors.find(m=>m.name===n),rt=m.view.rt,w=rt.width,h=rt.height,b=new Uint16Array(w*h*4);m.draw();Aether.renderer.readRenderTargetPixels(rt,0,0,w,h,b);let k=0,lo=h,hi=0,red=0;for(let i=0;i<w*h;i++)if(half(b[i*4+3])<-1){const y=i/w|0;k++;lo=Math.min(lo,y);hi=Math.max(hi,y);if(half(b[i*4])>2.2*half(b[i*4+1]))red++}return [k/(w*h),(hi-lo)/h,k?red/k:0]};
   window.pix=(p,r=7)=>{const A=Aether,v=A.cam.position.clone().set(...p).project(A.cam);A.draw(1/60);const k=document.createElement('canvas');k.width=k.height=r*2;const c=k.getContext('2d');c.drawImage(A.canvas,(v.x*.5+.5)*A.canvas.width-r,(.5-v.y*.5)*A.canvas.height-r,r*2,r*2,0,0,r*2,r*2);const d=c.getImageData(0,0,r*2,r*2).data,s=[0,0,0];for(let i=0;i<d.length;i+=4)for(let j=0;j<3;j++)s[j]+=d[i+j]/(r*r*4);return s}`)
    await run(`Aether.manual=true;look([2.85,1.64,-15.7],[2.85,1.5,-17.3])`)
    ok('nobody is in the glass while editing', (await run("seen('Cooler doors')[0]")) === 0)
    await run('Aether.playing=true')
    for (const [n, label, p, t] of [
      ['Cooler doors', 'drink cooler', [2.85, 1.64, -15.7], [2.85, 1.5, -17.3]],
      ['Shop front', 'window from inside', [-0.3, 1.64, -12.9], [-0.5, 1.5, -11.7]],
      ['Shop front', 'window from outside', [-1.45, 1.64, -10.2], [-1.45, 1.5, -11.7]]
    ]) {
      const s = await run(`look(${JSON.stringify(p)},${JSON.stringify(t)});seen('${n}')`)
      ok(
        'he is in the ' + label,
        s[0] > 0.015 && s[1] > 0.35 && s[2] > 0.12,
        `${(s[0] * 100).toFixed(1)}% of the picture, ${(s[2] * 100).toFixed(0)}% of him red`
      )
    }
    const chest = await run(
      `(()=>{look([2.85,1.64,-15.7],[2.85,1.5,-17.3]);const p=[2.85,1.42,-17.25],on=pix(p);Aether.cfg.person=0;look([2.85,1.64,-15.7],[2.85,1.5,-17.3]);const off=pix(p);Aether.cfg.person=1;return [on,off]})()`
    )
    ok(
      'you can see his shirt on the cooler door',
      chest[0][0] / chest[0][1] > (chest[1][0] / chest[1][1]) * 1.15,
      chest.map(c => c.map(v => v.toFixed(0)).join('/')).join(' with him, ') + ' without'
    )
    const floor = await run(
      `(()=>{const A=Aether;A.playing=false;A.person.S.pin={x:3.1,z:-15.4,yaw:3.6};look([4.8,1.5,-13.0],[3.0,.35,-15.6]);const s=seen('Shop floor');A.person.S.pin=null;A.playing=true;return s})()`
    )
    ok('the waxed floor holds him too', floor[0] > 0.01, `${(floor[0] * 100).toFixed(1)}% of the picture`)
    const head = await run(
      `(()=>{const A=Aether,h=A.person.meshes.find(m=>m.name==='Camera head');look([2.85,1.64,-15.7],[2.85,.2,-16.3],80);const own=A.cam.layers.test(h.layers);A.person.S.pin={x:-6,z:0,yaw:0};A.playing=false;A.movePerson(1/60);const other=h.layers.mask===8;A.person.S.pin=null;A.playing=true;A.movePerson(1/60);return [own,other,h.layers.mask]})()`
    )
    ok('his own eyes never see his camera', !head[0] && head[1] && head[2] === 32)
    ok(
      'each picture waits its turn',
      await run(
        `(()=>{const A=Aether;look([3.0,1.64,-15.3],[2.6,.9,-17.0]);let n=0;const was=A.mirrors.map(m=>m.draw),wet=A.mirrorPass;A.mirrors.forEach((m,i)=>m.draw=()=>{n++;was[i]()});A.mirrorPass=()=>{n++;wet()};let most=0;for(let i=0;i<12;i++){n=0;A.frame(1/60);most=Math.max(most,n)}A.mirrors.forEach((m,i)=>m.draw=was[i]);A.mirrorPass=wet;return most===1})()`
      )
    )
    const belt = await run(
      `(()=>{const A=Aether;A.playing=false;A.person.S.pin={x:-6,z:0,yaw:0};look([-5.87,1.02,-.62],[-5.87,.94,0],14);const p=pix([-5.87,.945,-.12],10),b=A.person.meshes.find(m=>m.name==='Belt');A.person.S.pin=null;return [p,b.geometry.attributes.position.count]})()`
    )
    ok(
      'a gold badge hangs on his belt',
      belt[0][0] > belt[0][2] * 1.5 && belt[1] > 2000,
      belt[0].map(v => v.toFixed(0)).join('/')
    )
    await clean()
  }
  if (part === 'head') {
    console.log('Camera head, cacti, soil and wall lamps')
    await open(editor + '?quick')
    await run(
      `document.body.classList.add('play','clean');Aether.fitView();Aether.manual=true;Object.assign(Aether.cfg,{adapt:0,flicker:0,grain:0,wind:0,blur:0});window.shoot=(v,b=[0,0,1,1],n=8)=>{const A=Aether,c=A.cam;c.position.set(v[0],v[1],v[2]);c.fov=v[6]||50;c.updateProjectionMatrix();c.up.set(0,1,0);c.lookAt(v[3],v[4],v[5]);for(let i=0;i<n;i++)A.frame(.016);const W=A.canvas.width,H=A.canvas.height,w=Math.round(b[2]*W),h=Math.round(b[3]*H),k=document.createElement('canvas');k.width=w;k.height=h;const x=k.getContext('2d');A.draw(.016);x.drawImage(A.canvas,b[0]*W,b[1]*H,w,h,0,0,w,h);const d=x.getImageData(0,0,w,h).data;let s=0,red=0,rough=0;const l=i=>d[i]+d[i+1]+d[i+2];for(let i=0;i<d.length;i+=4){s+=l(i)/3;if(d[i]>120&&d[i]>d[i+1]*1.5)red++;if((i/4)%w)rough+=Math.abs(l(i)-l(i-4))/3}return [s/(w*h),red,rough/(w*h)]}`
    )
    const cam = await run(
      `(()=>{const M=Aether.person.meshes,h=M.find(m=>m.name==='Camera head');return [!!h,M.some(m=>m.name==='Head'),h.material.defines.PART,h.geometry.attributes.position.count]})()`
    )
    ok(
      'a camcorder stands where his head was',
      cam[0] && !cam[1] && cam[2] === 6 && cam[3] > 8000,
      cam[3] + ' points'
    )
    const rec = await run(
      `(()=>{const A=Aether,h=A.person.meshes.find(m=>m.name==='Camera head'),v=[-6.28,1.7,-.62,-6.02,1.64,-.12,30],b=[.56,.2,.12,.2],u=h.material.userData.u.uRec,was=u.value;A.playing=false;A.person.S.pin={x:-6,z:0,yaw:0};u.value=1;const on=shoot(v,b)[1];u.value=0;const off=shoot(v,b)[1];u.value=was;A.person.S.pin=null;return [on,off]})()`
    )
    ok('its red recording light works', rec[0] > rec[1] + 8, rec.join(' and ') + ' red pixels')
    const cacti = await run(
      `(()=>{const A=Aether,n=[...A.props.keys()].filter(k=>/^(Saguaro|Barrel cactus|Prickly pear|Cholla) \\d/.test(k));let whole=true,spines=0;for(const k of n){const m=[];A.props.get(k).traverse(o=>o.isMesh&&m.push(o));if(m.length<2)whole=false;for(const o of m)if(o.material.userData.size)spines+=o.geometry.index?o.geometry.index.count/3:o.geometry.attributes.position.count/3}return [n.length,whole,spines|0]})()`
    )
    ok(
      'four kinds of cactus stand as props with real spines',
      cacti[0] === 23 && cacti[1] && cacti[2] > 1e4,
      cacti[0] + ' plants, ' + cacti[2] + ' spine faces'
    )
    await run(`Aether.props.get('Saguaro 1').position.x+=2;for(let i=0;i<4;i++)Aether.frame(.016)`)
    ok(
      'a cactus can be moved and saved',
      await run(
        `(()=>{const s=JSON.stringify(Aether.snapshot()),x=Aether.props.get('Saguaro 1').position.x;Aether.props.get('Saguaro 1').position.x=0;Aether.restore(JSON.parse(s));return Math.abs(Aether.props.get('Saguaro 1').position.x-x)<.001})()`
      )
    )
    const lot = await run(
      `(()=>{const A=Aether;let m;A.scene.traverse(o=>{if(o.isMesh&&o.renderOrder===6&&!m)m=o.material});const at=v=>{shoot(v,[0,0,.1,.1],3);return !!m.defines.LITTER};return [at([-24,1.6,19,-26,0,21]),at([-3,1.6,-14.5,-3,1,-17]),at([0,40,60,0,0,0]),at([-24,1.6,19,-26,0,21])]})()`
    )
    ok('close soil detail runs only near the soil', lot[0] && !lot[1] && !lot[2] && lot[3], lot.join(' '))
    const soil = await run(`shoot([-24,.8,21.5,-24.6,0,22.6,40],[.3,.35,.4,.4])`)
    ok('the soil shows its crust and stones', soil[2] > 1, soil[2].toFixed(2))
    const wall = await run(
      `(()=>{const v=[2.9,1.7,-21.5,2.9,1.4,-18.2],b=[.4,.45,.2,.2],on=shoot(v,b)[0];Aether.cfg.shopLightLevel=0;const off=shoot(v,b)[0];Aether.cfg.shopLightLevel=1;return [on,off]})()`
    )
    ok(
      'a lamp lights the wall behind the shop',
      wall[0] > wall[1] * 1.8,
      wall.map(v => v.toFixed(0)).join(' and ')
    )
    await clean()
  }
  if (part === 'light') {
    console.log('Light')
    await open(editor + '?quick')
    ok(
      'no stand-in fill lights are left',
      (await run('(()=>{let n=0;Aether.scene.traverse(o=>{if(o.isLight)n++});return n})()')) === 0
    )
    await run(
      `document.body.classList.add('play','clean');Aether.fitView();Aether.manual=true;Aether.cfg.adapt=0;Aether.cfg.flicker=0;window.patch=(eye,at,r=6)=>{const A=Aether,c=A.cam;c.position.set(...eye);c.fov=50;c.updateProjectionMatrix();c.lookAt(...at);for(let i=0;i<10;i++)A.frame(.016);const k=document.createElement('canvas');k.width=k.height=r*2;const x=k.getContext('2d');A.draw(.016);x.drawImage(A.canvas,A.canvas.width/2-r,A.canvas.height/2-r,r*2,r*2,0,0,r*2,r*2);const d=x.getImageData(0,0,r*2,r*2).data;let s=0;for(let i=0;i<d.length;i+=4)s+=d[i]+d[i+1]+d[i+2];return s/(r*r*12)}`
    )
    const pad = 'patch([-3,1.7,4.6],[-7,0,4.2])',
      a = await run(pad)
    await run('Aether.cfg.canopyLight=0')
    const b = await run(pad)
    await run('Aether.cfg.canopyLight=1')
    ok('the canopy lamps light the slab', a > b * 2.5, b.toFixed(0) + ' to ' + a.toFixed(0))
    ok('and it comes back exactly', Math.abs((await run(pad)) - a) < 2)
    const ceiling = 'patch([3.4,1.6,-13],[1,3.15,-15])',
      c = await run(ceiling)
    await run('Aether.cfg.shopLightLevel=0')
    const d = await run(ceiling)
    await run('Aether.cfg.shopLightLevel=1')
    ok('bounced light reaches the shop ceiling', c > d + 12, d.toFixed(0) + ' to ' + c.toFixed(0))
    const spot = 'patch([13.5,1.7,-4.5],[12.4,0,-.9],8)',
      e = await run(spot)
    await run(
      `Aether.props.get('Fuel tanker').position.x+=30;Aether.shadeSoon();for(let i=0;i<12;i++)Aether.frame(.016)`
    )
    const f = await run(spot)
    ok('moving the tanker lights the ground it shaded', f > e * 1.4, e.toFixed(0) + ' to ' + f.toFixed(0))
    const tile = 'patch([-6.5,1.55,-12.4],[-1.5,.16,-14.4],10)'
    await run('Aether.cfg.wax=0')
    const g = await run(tile)
    await run('Aether.cfg.wax=1')
    const h = await run(tile)
    ok('the shop floor mirrors the room', Math.abs(h - g) > 2.5, g.toFixed(1) + ' to ' + h.toFixed(1))
    ok(
      'mirrors taking turns do not flicker',
      await run(
        `(()=>{const v=[];for(let i=0;i<8;i++)v.push(${tile});return Math.max(...v)-Math.min(...v)<1.5})()`
      )
    )
    ok(
      'the paint is lacquered',
      (await run(
        `(()=>{let c=0;Aether.props.get('Pickup').traverse(o=>{if(o.material?.clearcoat===1&&o.material.envMap)c++});return c})()`
      )) > 0
    )
    ok(
      'a moved truck gets a fresh reflection',
      await run(
        `(()=>{const A=Aether,p=A.props.get('Pickup');let m;p.traverse(o=>{if(!m&&o.material?.clearcoat)m=o.material});const was=m.envMap;p.position.x+=4;A.probe();const now=m.envMap;p.position.x-=4;A.probe();return !!now&&now!==was&&p.visible})()`
      )
    )
    const wear = (prop, view, share) =>
      run(`(()=>{const A=Aether,all=[];A.props.get('${prop}').traverse(o=>{const u=o.material&&A.renderer.properties.get(o.material).uniforms;if(u?.aeUse&&!all.includes(u))all.push(u)});
   const look=()=>{const c=A.cam;c.position.set(${view.slice(0, 3)});c.lookAt(${view.slice(3)});c.updateMatrixWorld();A.manual=true;for(let i=0;i<4;i++)A.frame(.016);const g=A.renderer.getContext(),w=g.drawingBufferWidth,h=g.drawingBufferHeight,n=Math.round(h*.22),p=new Uint8Array(n*n*4);g.readPixels((w-n)>>1,(h-n)>>1,n,n,g.RGBA,g.UNSIGNED_BYTE,p);return p};
   const on=look(),keep=all.map(u=>[u.aeUse.value.clone(),u.aeBand.value.w,u.aeTouch.value.map(t=>t.y)]);for(const u of all){u.aeUse.value.set(0,0,0,0);u.aeBand.value.w=0;for(const t of u.aeTouch.value)t.y=-99}const off=look();all.forEach((u,i)=>{u.aeUse.value.copy(keep[i][0]);u.aeBand.value.w=keep[i][1];u.aeTouch.value.forEach((t,k)=>t.y=keep[i][2][k])});
   let d=0;for(let i=0;i<on.length;i++)d+=Math.abs(on[i]-off[i])>14;return [all.length,d/on.length]})()`).then(
        r => {
          ok('real wear on: ' + prop, r[0] > 0 && r[1] > share, (r[1] * 100).toFixed(1) + '% of the view')
        }
      )
    await wear('Canopy', [-1.4, 1.0, 3.5, -2.2, 0.62, 2.3], 0.01)
    await wear('Trash can 2', [-1.55, 0.9, 2.2, -1.55, 0.5, 3.7], 0.01)
    await wear(
      'Pump 1',
      await run(`(()=>{const p=Aether.props.get('Pump 1').position;return [p.x,.8,p.z+1.6,p.x,.42,p.z]})()`),
      0.004
    )
    await wear(
      'Ice box',
      await run(
        `(()=>{const p=Aether.props.get('Ice box').position;return [p.x,1.2,p.z+1.7,p.x,.95,p.z+.4]})()`
      ),
      0.004
    )
    ok('no graphics errors', (await run('Aether.renderer.getContext().getError()')) === 0)
    await clean()
  }
  if (part === 'visit') {
    console.log('Visitor page')
    ok('loads on a first visit', true, await open(walk + '?cold'))
    ok(
      'shows the start screen',
      await run('document.body.classList.contains("visiting")&&!document.body.classList.contains("started")')
    )
    const at = await cam()
    await key('KeyD', 'd', 500)
    ok('nobody moves before Walk in', near(await cam(), at, 0.02))
    const e = await centre('#enter')
    await mouse('mousePressed', ...e)
    await mouse('mouseReleased', ...e)
    await wait(500)
    ok('Walk in starts it', await run('document.body.classList.contains("started")'))
    const real = await run('document.pointerLockElement===Aether.canvas')
    if (!real)
      await run(
        `Object.defineProperty(document,'pointerLockElement',{configurable:true,get:()=>Aether.canvas});document.dispatchEvent(new Event('pointerlockchange'))`
      )
    ok(
      'the mouse is captured',
      await run('document.body.classList.contains("locked")'),
      real ? '' : '(simulated: this browser has no window)'
    )
    await run(
      `window.outside=0;addEventListener('pointermove',e=>{if(e.isTrusted){window.outside++;e.stopImmediatePropagation()}},true)`
    )
    const spin = await run(
      `(async()=>{const c=Aether.cam,s=c.rotation.y;for(let i=0;i<50;i++){Aether.canvas.dispatchEvent(new PointerEvent('pointermove',{movementX:i===20?950:i===33?-1300:i%2?2:-2,movementY:0,pointerId:1,bubbles:true}));await new Promise(requestAnimationFrame)}return Math.abs(c.rotation.y-s)*57.3})()`
    )
    ok('false mouse jumps do not turn the view', spin < 2, spin.toFixed(2) + ' degrees')
    const turned = await run(
      `(async()=>{const c=Aether.cam,s=c.rotation.y;for(let i=0;i<30;i++){Aether.canvas.dispatchEvent(new PointerEvent('pointermove',{movementX:12,movementY:0,pointerId:1,bubbles:true}));await new Promise(requestAnimationFrame)}await new Promise(r=>setTimeout(r,400));const a=c.rotation.y;await new Promise(r=>setTimeout(r,500));return [(s-a)*57.3,Math.abs(c.rotation.y-a)*57.3]})()`
    )
    ok(
      'a real move turns it, then it stays still',
      turned[0] > 25 && turned[0] < 45 && turned[1] < 0.1,
      turned.map(v => v.toFixed(1)).join(' then ') + ' degrees'
    )
    console.log('     real mouse events kept out:', await run('window.outside'))
    const a = await cam()
    await key('KeyW', 'w', 900)
    ok('walks', flat(await cam(), a) > 0.5, flat(await cam(), a).toFixed(2) + ' m')
    const r = await run(REACH)
    ok(
      'every camera spot can be walked to',
      r.places.every(p => p[1]),
      r.places
        .filter(p => !p[1])
        .map(p => p[0])
        .join(', ')
    )
    ok(
      'the shop is open: counter, aisle and coolers',
      r.counter && r.aisle && r.coolers,
      r.cells + ' cells reachable'
    )
    const wall = await run(
      `(()=>{const c=Aether.cam;c.position.set(-.8,1.66,-9);c.rotation.y=0;for(let i=0;i<240;i++)Aether.walk(1/60,0,-1,true);return c.position.z})()`
    )
    ok('walls stop you', wall > -11.4, 'at ' + wall.toFixed(2))
    const props = await run(
      `(()=>{const A=Aether,c=A.cam,bad=[];for(const [n,g] of A.props){if(!/^Pump|^Pickup|^Fuel tanker|^Bench|^Ice box|^Trash/.test(n))continue;const p=g.position;for(let k=0;k<8;k++){const w=k*Math.PI/4;c.position.set(p.x+7*Math.sin(w),1.6,p.z+7*Math.cos(w));A.clear(c.position);c.rotation.y=w;let hit=9;for(let i=0;i<120;i++){A.walk(1/60,0,-1,true);hit=Math.min(hit,Math.hypot(c.position.x-p.x,c.position.z-p.z))}if(hit<.25)bad.push(n)}A.stopWalk()}return [...new Set(bad)]})()`
    )
    ok('solid props cannot be walked through', !props.length, props.join(', '))
    await run('document.getElementById("sound").click()')
    await wait(300)
    ok('sound switches on', (await run('document.getElementById("sound").textContent')) === 'Sound on')
    await run('Aether.go(0)')
    await wait(400)
    const b = await light()
    ok('the picture is lit', b > 12 && b < 200, b.toFixed(0) + ' of 255')
    await clean()
  }
  if (part === 'phone') {
    console.log('Phone, 390 x 780')
    await send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 780,
      deviceScaleFactor: 3,
      mobile: true
    })
    await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
    ok('loads', true, await open(walk))
    ok('uses the phone settings', await run('Aether.small'))
    const touch = (type, ...pts) =>
        send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) }),
      e = await centre('#enter')
    await touch('touchStart', [...e, 0])
    await touch('touchEnd')
    await wait(400)
    ok('Walk in works by touch', await run('document.body.classList.contains("started")'))
    const b = await light()
    ok('the picture is not black', b > 10, b.toFixed(0) + ' of 255')
    const a = await cam()
    await touch('touchStart', [90, 600, 1])
    await touch('touchMove', [90, 540, 1])
    await wait(900)
    await touch('touchEnd')
    ok('left thumb walks', flat(await cam(), a) > 0.5, flat(await cam(), a).toFixed(2) + ' m')
    const y = await run('Aether.cam.rotation.y')
    await touch('touchStart', [300, 400, 1])
    for (let i = 1; i < 9; i++) await touch('touchMove', [300 - i * 10, 400, 1])
    await touch('touchEnd')
    await wait(300)
    ok('right thumb looks', Math.abs((await run('Aether.cam.rotation.y')) - y) > 0.2)
    ok('nothing spills off the screen', await run('document.documentElement.scrollWidth<=innerWidth'))
    ok(
      'controls fit',
      await run(
        `[...document.querySelectorAll('#topbar button,#travel')].every(b=>{const r=b.getBoundingClientRect();return !r.width||r.left>=0&&r.right<=innerWidth})`
      )
    )
    await clean()
  }
  done()
  clearTimeout(guard)
  await finish(0)
} catch (e) {
  console.error('FAILED', e.message, errors.join('\n'))
  clearTimeout(guard)
  await finish(1)
}
