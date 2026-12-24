import * as T from 'three'
import { visitor } from './visitor.js'

const $ = id => document.getElementById(id),
  KEY = 'aether-10.1-mesa-walk',
  near = (a, b) => Math.abs(a - b) < 1e-5
const LIGHT = ['Dusk', 'Air', 'Station lights', 'Wet ground', 'Camera', 'Contact light', 'You']

export async function studio(A, phase) {
  A.sceneVersion = 10
  const { cam, cfg, props, renderer, canvas, places } = A,
    body = document.body
  const isPlayer = body.hasAttribute('data-player'),
    query = new URLSearchParams(location.search)
  const cap = A.small ? 1.25 : 1.5
  let selected = 'Pump 1',
    tab = 0,
    tool = 'move',
    keys = new Set(),
    home = null,
    scale = 1,
    dirtyUi = true
  A.note = t => {
    $('hint').textContent = t
    clearTimeout(A.noteTimer)
    if (t) A.noteTimer = setTimeout(() => ($('hint').textContent = ''), 3600)
  }

  const xyz = g =>
    [...g.position.toArray(), ...g.rotation.toArray().slice(0, 3), ...g.scale.toArray()].map(
      v => +v.toFixed(5)
    )
  A.snapshot = () => {
    const objects = {},
      settings = {}
    for (const [n, g] of props) {
      const v = xyz(g),
        same = v.every((x, i) => near(x, g.userData.home[i]))
      if (!same || !g.visible) objects[n] = { at: v, visible: g.visible }
    }
    for (const k in cfg) if (cfg[k] !== A.defaults[k]) settings[k] = cfg[k]
    return {
      version: 10,
      scene: 'mesa-walk',
      objects,
      settings,
      camera: [...cam.position.toArray(), cam.rotation.x, cam.rotation.y, cam.fov].map(v => +v.toFixed(5))
    }
  }
  A.restore = (s, camera = true) => {
    if (
      !s
      || s.version !== 10
      || s.scene !== 'mesa-walk'
      || typeof s.objects !== 'object'
      || typeof s.settings !== 'object'
    )
      throw Error('This is not a Mesa Gasoline walk scene.')
    Object.assign(cfg, A.defaults)
    for (const [k, v] of Object.entries(s.settings)) if (k in A.defaults && Number.isFinite(v)) cfg[k] = v
    for (const [n, g] of props) {
      const o = s.objects[n],
        ok = Array.isArray(o?.at) && o.at.length === 9 && o.at.every(Number.isFinite),
        v = ok ? o.at : g.userData.home
      g.position.fromArray(v, 0)
      g.rotation.set(v[3], v[4], v[5])
      g.scale.fromArray(v, 6)
      g.visible = o?.visible !== false
    }
    if (camera && Array.isArray(s.camera) && s.camera.length === 6 && s.camera.every(Number.isFinite)) {
      cam.position.fromArray(s.camera)
      cam.rotation.set(s.camera[3], s.camera[4], 0)
      cam.fov = s.camera[5]
      cam.updateProjectionMatrix()
    }
    changed()
  }
  const past = [],
    future = [],
    mark = () => {
      const s = JSON.stringify(A.snapshot())
      if (past.at(-1) !== s) past.push(s)
      if (past.length > 80) past.shift()
      future.length = 0
      buttons()
    }
  const swap = (a, b) => {
    if (!a.length) return
    b.push(JSON.stringify(A.snapshot()))
    A.restore(JSON.parse(a.pop()), false)
    redraw()
    buttons()
  }
  const buttons = () => {
    $('undo').disabled = !past.length
    $('redo').disabled = !future.length
  }
  function changed() {
    A.light()
    A.sunDirty = true
    A.mirrorDirty = true
    dirtyUi = true
  }
  $('undo').onclick = () => swap(past, future)
  $('redo').onclick = () => swap(future, past)

  function list() {
    const find = $('search').value.toLowerCase(),
      groups = new Map()
    for (const [n, g] of props)
      if (n.toLowerCase().includes(find)) {
        const c = g.userData.class
        if (!groups.has(c)) groups.set(c, [])
        groups.get(c).push([n, g])
      }
    $('tree').replaceChildren()
    $('count').textContent = props.size + ' objects'
    for (const [c, items] of groups) {
      const h = document.createElement('h4')
      h.textContent = c
      $('tree').append(h)
      for (const [n, g] of items) {
        const row = document.createElement('div'),
          s = document.createElement('span'),
          b = document.createElement('button')
        row.className = 'row' + (n === selected ? ' on' : '') + (g.visible ? '' : ' off')
        s.textContent = n
        b.textContent = g.visible ? '●' : '○'
        b.title = b.ariaLabel = (g.visible ? 'Hide ' : 'Show ') + n
        b.onclick = e => {
          e.stopPropagation()
          mark()
          g.visible = !g.visible
          changed()
          redraw()
        }
        row.onclick = () => select(n)
        row.ondblclick = focus
        row.append(s, b)
        $('tree').append(row)
      }
    }
  }
  $('search').oninput = list
  function select(n) {
    selected = n
    tab = 0
    redraw()
    $('tree').querySelector('.on')?.scrollIntoView({ block: 'nearest' })
  }
  function focus() {
    const g = props.get(selected),
      b = new T.Box3().setFromObject(g),
      c = b.getCenter(new T.Vector3()),
      s = Math.max(1.4, b.getSize(new T.Vector3()).length())
    const d = new T.Vector3(0, 0, 1).applyQuaternion(cam.quaternion)
    d.y = Math.max(0.16, d.y)
    cam.position.copy(c).addScaledVector(d.normalize(), s * 1.15 + 1)
    cam.position.y = Math.max(cam.position.y, 0.6)
    cam.lookAt(c)
  }
  $('focus').onclick = focus

  function slider(parent, [key, label, min, max, step]) {
    const l = document.createElement('label'),
      o = document.createElement('output'),
      i = document.createElement('input')
    l.textContent = label
    l.htmlFor = i.id = 'set-' + key
    o.textContent = +cfg[key].toFixed(4)
    l.append(o)
    Object.assign(i, { type: 'range', min, max, step })
    i.value = cfg[key]
    i.onpointerdown = i.onkeydown = e => {
      if (!e.repeat && e.key !== 'Tab') mark()
    }
    i.oninput = () => {
      cfg[key] = +i.value
      o.textContent = +cfg[key].toFixed(4)
      changed()
    }
    parent.append(l, i)
  }
  function panel() {
    const p = $('panel')
    p.replaceChildren()
    for (const b of document.querySelectorAll('[data-tab]')) b.classList.toggle('on', +b.dataset.tab === tab)
    if (tab === 0) {
      const g = props.get(selected),
        s = document.createElement('section'),
        h = document.createElement('h3')
      h.textContent = selected
      s.append(h)
      p.append(s)
      const field = (label, get, set, step = 0.1) => {
        const l = document.createElement('label'),
          i = document.createElement('input')
        l.textContent = label
        i.type = 'number'
        i.step = step
        i.value = +get().toFixed(3)
        i.onchange = () => {
          if (!Number.isFinite(i.valueAsNumber)) {
            i.value = +get().toFixed(3)
            return
          }
          mark()
          set(i.valueAsNumber)
          changed()
        }
        l.append(i)
        s.append(l)
      }
      for (const [k, n] of [
        ['x', 'Left / right'],
        ['y', 'Height'],
        ['z', 'Near / far']
      ])
        field(
          n,
          () => g.position[k],
          v => (g.position[k] = v)
        )
      field(
        'Turn (degrees)',
        () => (g.rotation.y * 180) / Math.PI,
        v => (g.rotation.y = (v * Math.PI) / 180),
        5
      )
      field(
        'Scale',
        () => g.scale.x,
        v => g.scale.setScalar(Math.min(5, Math.max(0.1, v))),
        0.05
      )
      s.insertAdjacentHTML(
        'beforeend',
        '<div class="line"><button id="hide"></button><button id="original">Put back</button></div><p>Shift-drag it in the view, or type exact values in metres.</p>'
      )
      $('hide').textContent = g.visible ? 'Hide' : 'Show'
      $('hide').onclick = () => {
        mark()
        g.visible = !g.visible
        changed()
        redraw()
      }
      $('original').onclick = () => {
        mark()
        const v = g.userData.home
        g.position.fromArray(v, 0)
        g.rotation.set(v[3], v[4], v[5])
        g.scale.fromArray(v, 6)
        g.visible = true
        changed()
        redraw()
      }
      return
    }
    for (const [title, ...rows] of A.settings) {
      const d = document.createElement('details')
      d.open = LIGHT.indexOf(title) < 4
      const s = document.createElement('summary')
      s.textContent = title
      d.append(s)
      p.append(d)
      rows.forEach(r => slider(d, r))
    }
  }
  for (const b of document.querySelectorAll('[data-tab]'))
    b.onclick = () => {
      tab = +b.dataset.tab
      panel()
    }
  const redraw = () => {
    list()
    panel()
  }
  A.select = select
  A.redraw = redraw
  for (const b of document.querySelectorAll('[data-tool]'))
    b.onclick = () => {
      tool = b.dataset.tool
      document.querySelectorAll('[data-tool]').forEach(x => x.classList.toggle('on', x === b))
    }

  function go(i) {
    const p = places[+i]
    if (!p) return
    cam.position.set(p[1], p[2], p[3])
    cam.fov = p[7]
    cam.updateProjectionMatrix()
    cam.up.set(0, 1, 0)
    cam.lookAt(p[4], p[5], p[6])
    cam.rotation.z = 0
    if (A.playing) {
      A.clear(cam.position)
      cam.position.y = A.floor(cam.position.x, cam.position.z) + 1.64
      A.stopWalk()
    }
    A.aim?.()
    A.resetMeter()
    $('camera').value = $('travel').value = i
  }
  A.go = go
  places.forEach((p, i) => {
    $('camera').append(new Option(p[0], i))
    if (p[2] < 2.4) $('travel').append(new Option(p[0], i))
  })
  $('camera').onchange = e => go(+e.target.value)
  $('travel').onchange = e => {
    go(+e.target.value)
    A.stopWalk()
    e.target.blur()
  }

  const ray = new T.Raycaster(),
    pt = new T.Vector2(),
    floor = new T.Plane(new T.Vector3(0, 1, 0), 0),
    hit = new T.Vector3()
  let drag = null
  const cast = e => {
    const r = canvas.getBoundingClientRect()
    pt.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2)
    ray.setFromCamera(pt, cam)
    return ray
  }
  const under = e => {
    cast(e)
    const all = [...props.values()].filter(g => g.visible && g.body.visible)
    const h = ray.intersectObjects(all, true).find(h => {
      for (let o = h.object; o; o = o.parent) if (!o.visible) return false
      return true
    })
    for (let o = h?.object; o; o = o.parent)
      if (props.get(o.name) === o) return { name: o.name, distance: h.distance }
  }
  A.sight = (from, to, within = [...props.values()], big = 6000) => {
    const list = []
    for (const g of within)
      g.traverse(o => {
        if (
          o.isMesh
          && !o.isInstancedMesh
          && !o.material.transparent
          && (o.geometry.index?.count ?? 0) < big * 3
        )
          list.push(o)
      })
    const r = new T.Raycaster(new T.Vector3(...from), new T.Vector3(...to).normalize(), 0.01, 400),
      h = r.intersectObjects(list, false)[0]
    return h ? h.distance : null
  }
  canvas.onpointerdown = e => {
    canvas.setPointerCapture(e.pointerId)
    canvas.focus?.()
    document.activeElement?.blur?.()
    drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, button: e.button }
    if (!A.playing && e.shiftKey && e.button === 0) {
      mark()
      const g = props.get(selected),
        far = g.position.distanceTo(cam.position)
      drag.edit = {
        g,
        from: g.position.clone(),
        r: g.rotation.y,
        s: g.scale.x,
        unit: (2 * far * Math.tan((cam.fov * Math.PI) / 360)) / canvas.clientHeight,
        tilt: Math.max(0.3, Math.sin(Math.abs(cam.rotation.x)))
      }
    }
  }
  canvas.onpointermove = e => {
    if (!drag) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    drag.x = e.clientX
    drag.y = e.clientY
    if (drag.edit) {
      const { g, from, r, s, unit, tilt } = drag.edit
      if (tool === 'move') {
        const u = (e.clientX - drag.sx) * unit,
          v = ((e.clientY - drag.sy) * unit) / tilt,
          c = Math.cos(cam.rotation.y),
          n = Math.sin(cam.rotation.y)
        g.position.x = from.x + u * c + v * n
        g.position.z = from.z - u * n + v * c
      } else if (tool === 'turn') g.rotation.y = r + (e.clientX - drag.sx) * 0.01
      else g.scale.setScalar(T.MathUtils.clamp(s * Math.exp((e.clientX - drag.sx) * 0.005), 0.1, 5))
      A.sunDirty = true
      return
    }
    if (drag.button === 2 && !A.playing) {
      const k = 0.0016 * Math.max(4, cam.position.y * 1.5)
      cam.translateX(-dx * k * 4)
      cam.translateY(dy * k * 4)
      cam.position.y = Math.max(0.15, cam.position.y)
      return
    }
    const k = (0.0022 * cam.fov) / 45
    cam.rotation.y += dx * k * (A.playing ? -1 : 1)
    cam.rotation.x = T.MathUtils.clamp(cam.rotation.x + dy * k * (A.playing ? -1 : 1), -1.5, 1.5)
  }
  canvas.onpointerup = e => {
    const d = drag
    drag = null
    if (!d) return
    if (d.edit) {
      changed()
      panel()
      return
    }
    if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 4 || d.button) return
    if (!A.playing) {
      const u = under(e)
      if (u) select(u.name)
    }
  }
  canvas.onpointercancel = () => (drag = null)
  canvas.oncontextmenu = e => e.preventDefault()
  canvas.addEventListener(
    'wheel',
    e => {
      e.preventDefault()
      if (A.playing) return
      cam.translateZ(T.MathUtils.clamp(e.deltaY, -150, 150) * 0.012)
      cam.position.y = Math.max(0.15, cam.position.y)
    },
    { passive: false }
  )

  function play() {
    home = [...cam.position.toArray(), cam.rotation.x, cam.rotation.y, cam.fov]
    A.playing = true
    body.classList.add('play')
    A.solids()
    A.stopWalk()
    if (cam.position.y > 3.2 || Math.hypot(cam.position.x, cam.position.z) > 60) go(0)
    cam.fov = Math.max(56, cam.fov)
    cam.updateProjectionMatrix()
    document.activeElement?.blur()
    A.note(isPlayer ? '' : 'WASD to walk · Shift to hurry · H to see your hands · Esc to edit')
    fit()
  }
  function edit() {
    if (isPlayer) return
    A.playing = false
    body.classList.remove('play', 'clean')
    if (home) {
      cam.position.fromArray(home)
      cam.rotation.set(home[3], home[4], 0)
      cam.fov = home[5]
      cam.updateProjectionMatrix()
    }
    keys.clear()
    A.note('')
    redraw()
    fit()
  }
  $('play').onclick = play
  $('exit').onclick = edit
  $('hideUi').onclick = () => {
    body.classList.add('clean')
  }
  A.play = play
  A.edit = edit

  const download = (data, name, type) => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type }))
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 4000)
  }
  A.save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(A.snapshot()))
      A.note('Saved on this device')
      return true
    } catch (e) {
      A.note('This browser blocked saving. Use Export scene file instead.')
      return false
    }
  }
  $('save').onclick = $('saveCopy').onclick = A.save
  $('out').onclick = () =>
    download(JSON.stringify(A.snapshot(), null, 1), 'mesa-station.json', 'application/json')
  $('in').onclick = () => $('file').click()
  $('file').onchange = async e => {
    const f = e.target.files[0]
    e.target.value = ''
    if (!f) return
    try {
      const s = JSON.parse(await f.text())
      mark()
      A.restore(s)
      redraw()
      A.note('Opened ' + f.name)
    } catch (err) {
      A.note('Could not open that file. ' + err.message)
    }
  }
  A.playable = () =>
    A.page
      .replace(
        /<script id="sceneData" type="application\/json">[^]*?<\/script>/,
        () =>
          '<script id="sceneData" type="application/json">'
          + JSON.stringify(A.snapshot()).replaceAll('<', '\\u003c')
          + '<\/script>'
      )
      .replace(/<body[^>]*>/, '<body data-player>')
      .replace(/<title>.*?<\/title>/, '<title>Mesa Gasoline</title>')
  $('exportGame').onclick = () => {
    download(A.playable(), 'mesa-station-playable.html', 'text/html')
    A.note('Playable page exported')
  }
  $('resetAll').onclick = () => {
    mark()
    A.restore({ version: 10, scene: 'mesa-walk', objects: {}, settings: {} }, false)
    go(0)
    redraw()
    A.note('Original scene restored. Undo brings yours back.')
  }
  $('menuButton').onclick = () => ($('menuList').hidden = !$('menuList').hidden)
  addEventListener('click', e => {
    if (e.target !== $('menuButton')) $('menuList').hidden = true
  })
  $('help').onclick = () => $('keys').showModal()
  $('dock').onclick = () => {
    body.classList.toggle('closed')
    fit()
  }
  $('snap').onclick = () => {
    A.draw(0.016)
    canvas.toBlob(b => b && download(b, 'mesa-station.png'))
  }

  addEventListener('keydown', e => {
    if ($('keys').open || (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range'))
      return
    const ctrl = e.ctrlKey || e.metaKey
    if (ctrl) {
      if (e.code === 'KeyS') {
        e.preventDefault()
        A.save()
      }
      if (!A.playing && e.code === 'KeyZ') {
        e.preventDefault()
        e.shiftKey ? swap(future, past) : swap(past, future)
      }
      return
    }
    if (e.code === 'Escape') {
      if (body.classList.contains('clean')) body.classList.remove('clean')
      else if (A.playing) edit()
      return
    }
    if (e.repeat) {
      return
    }
    keys.add(e.code)
    if (e.code === 'KeyK') $('snap').click()
    if (A.playing && e.code === 'KeyH' && !e.repeat && A.person) A.person.raised = !A.person.raised
    if (!A.playing) {
      if (e.code === 'KeyF') focus()
      if (e.code === 'Tab' && e.target === body) {
        e.preventDefault()
        $('dock').click()
      }
    }
  })
  addEventListener('keyup', e => keys.delete(e.code))
  addEventListener('blur', () => keys.clear())
  for (const b of document.querySelectorAll('[data-key]')) {
    b.onpointerdown = e => {
      e.preventDefault()
      b.setPointerCapture(e.pointerId)
      keys.add(b.dataset.key)
    }
    b.onpointerup = b.onpointercancel = () => keys.delete(b.dataset.key)
  }

  function fit() {
    const r = $('stage').getBoundingClientRect(),
      w = Math.max(2, r.width),
      h = Math.max(2, r.height)
    renderer.setPixelRatio(1)
    renderer.setSize(
      Math.round(w * Math.min(devicePixelRatio, cap) * scale),
      Math.round(h * Math.min(devicePixelRatio, cap) * scale),
      false
    )
    cam.aspect = w / h
    cam.updateProjectionMatrix()
  }
  new ResizeObserver(fit).observe($('stage'))
  A.fitView = fit
  const has = k => keys.has(k)
  function step(dt) {
    A.time += dt
    const dx = (has('KeyD') || has('ArrowRight')) - (has('KeyA') || has('ArrowLeft')),
      dz = (has('KeyS') || has('ArrowDown')) - (has('KeyW') || has('ArrowUp')),
      fast = has('ShiftLeft')
    if (A.playing) {
      if (A.input) {
        const i = A.input(dt)
        if (i) A.walk(dt, dx + i.dx, dz + i.dz, fast || i.fast)
      } else A.walk(dt, dx, dz, fast)
    } else if (!drag?.edit) {
      const v = (fast ? 14 : 5) * dt
      if (dx) cam.translateX(dx * v)
      if (dz) cam.translateZ(dz * v)
      cam.position.y = Math.max(0.15, cam.position.y + (has('KeyE') - has('KeyQ')) * v)
    }
  }
  A.frame = dt => {
    step(dt)
    A.movePerson?.(dt)
    renderer.info.reset()
    A.draw(dt)
  }

  let stored = $('sceneData').textContent.trim()
  if (!stored && !isPlayer)
    try {
      stored = localStorage.getItem(KEY)
    } catch {}
  go(0)
  if (stored && !query.has('fresh'))
    try {
      A.restore(JSON.parse(stored))
    } catch (e) {
      console.warn(e)
    }
  for (const [k, v] of query) if (k in A.defaults && Number.isFinite(+v)) cfg[k] = +v
  changed()
  redraw()
  buttons()
  fit()
  await phase('Switching on the lights')
  if (!query.has('quick')) await A.warm()
  if (isPlayer) {
    visitor(A)
    cam.fov = 60
    play()
    A.aim()
    body.classList.add('visiting')
  }
  if (query.has('cam')) go(+query.get('cam'))
  for (let i = 0; i < 4; i++) A.frame(0.016)
  clearTimeout(A.probeTimer)
  A.probe()
  A.probe()
  A.resetMeter()
  for (let i = 0; i < 2; i++) A.frame(0.016)
  $('boot').classList.add('gone')
  setTimeout(() => $('boot').remove(), 700)
  A.marks.push(['Ready', Math.round(performance.now())])
  A.ready = true
  let last = performance.now(),
    slow = 0,
    frames = 0,
    mark0 = last
  function loop(now) {
    requestAnimationFrame(loop)
    const dt = Math.min(0.1, (now - last) / 1000)
    last = now
    if (document.hidden || A.manual) return
    A.frame(dt)
    frames++
    slow = dt > 0.0245 ? slow + 1 : Math.max(0, slow - 0.6)
    if (slow > 40 && scale > 0.62) {
      scale *= 0.87
      slow = 0
      fit()
    }
    if (now - mark0 > 700) {
      $('stats').textContent =
        Math.round((frames * 1000) / (now - mark0))
        + ' fps · '
        + renderer.info.render.calls
        + ' draws · '
        + Math.round(renderer.info.render.triangles / 1000)
        + 'k triangles'
        + (scale < 1 ? ' · ' + Math.round(scale * 100) + '% resolution' : '')
      frames = 0
      mark0 = now
    }
  }
  requestAnimationFrame(loop)
}
