const $ = id => document.getElementById(id)

export function steady() {
  let pace = 0,
    skip = 2,
    held = null
  return {
    reset() {
      pace = 0
      skip = 2
      held = null
    },
    take(x, y) {
      if (skip > 0) {
        skip--
        return null
      }
      const l = Math.hypot(x, y)
      if (!l) return null
      if (l > 90 && l > pace * 6 + 30) {
        const h = held
        held = [x, y, l]
        if (!h || h[0] * x + h[1] * y < 0.6 * h[2] * l) {
          pace = pace * 0.8 + Math.min(l, 40) * 0.2
          return null
        }
      } else held = null
      pace = pace * 0.7 + Math.min(l, 220) * 0.3
      const k = Math.min(1, 150 / l)
      return [x * k, y * k]
    }
  }
}

export function visitor(A) {
  const { cam, canvas } = A,
    body = document.body,
    touch = matchMedia('(pointer:coarse)').matches || A.small
  const stick = { id: null, x: 0, y: 0, dx: 0, dy: 0 },
    look = { id: null, x: 0, y: 0 }
  let started = false,
    yaw = 0,
    pitch = 0,
    t0 = performance.now()
  A.reach = 62
  const turn = (dx, dy, k) => {
    yaw -= dx * k
    pitch = Math.max(-1.35, Math.min(1.35, pitch - dy * k))
  }
  const mouse = steady(),
    plain = () => {
      try {
        canvas.requestPointerLock?.()?.catch?.(() => {})
      } catch {}
    }
  const lock = () => {
    if (touch) return
    try {
      const p = canvas.requestPointerLock?.({ unadjustedMovement: true })
      p?.catch?.(e => {
        if (e.name === 'NotSupportedError') plain()
      })
    } catch {
      plain()
    }
  }
  const locked = () => document.pointerLockElement === canvas
  function start() {
    if (started) return
    started = true
    body.classList.add('started')
    $('welcome').inert = true
    lock()
    canvas.focus()
    A.note(
      touch
        ? 'Left thumb walks. Right thumb looks around.'
        : 'W A S D to walk, mouse to look, Shift to hurry, H to see your hands'
    )
  }
  $('enter').onclick = start
  A.aim = () => {
    yaw = cam.rotation.y
    pitch = cam.rotation.x
  }
  A.begin = start
  canvas.tabIndex = 0
  canvas.onpointerdown = e => {
    if (!started) return
    e.preventDefault()
    canvas.focus()
    if (e.pointerType === 'touch') {
      canvas.setPointerCapture(e.pointerId)
      if (stick.id === null && e.clientX < innerWidth * 0.45) {
        Object.assign(stick, { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 })
        const s = $('stick')
        s.style.left = e.clientX + 'px'
        s.style.top = e.clientY + 'px'
        s.classList.add('live')
        s.firstElementChild.style.transform = ''
      } else if (look.id === null) Object.assign(look, { id: e.pointerId, x: e.clientX, y: e.clientY })
      return
    }
    if (!locked()) lock()
    Object.assign(look, { id: e.pointerId, x: e.clientX, y: e.clientY })
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove = e => {
    if (locked()) {
      const m = mouse.take(e.movementX, e.movementY)
      if (m) turn(m[0], m[1], 0.0019)
      return
    }
    if (e.pointerId === stick.id) {
      let x = (e.clientX - stick.x) / 52,
        y = (e.clientY - stick.y) / 52
      const l = Math.hypot(x, y)
      if (l > 1) {
        x /= l
        y /= l
      }
      stick.dx = x
      stick.dy = y
      $('stick').firstElementChild.style.transform = `translate(${x * 40}px,${y * 40}px)`
    } else if (e.pointerId === look.id) {
      turn(e.clientX - look.x, e.clientY - look.y, e.pointerType === 'touch' ? 0.0052 : 0.0034)
      look.x = e.clientX
      look.y = e.clientY
    }
  }
  canvas.onpointerup = canvas.onpointercancel = e => {
    if (e.pointerId === stick.id) {
      Object.assign(stick, { id: null, dx: 0, dy: 0 })
      $('stick').classList.remove('live')
    }
    if (e.pointerId === look.id) look.id = null
  }
  canvas.oncontextmenu = e => e.preventDefault()
  addEventListener('blur', () => {
    stick.id = look.id = null
    stick.dx = stick.dy = 0
    $('stick').classList.remove('live')
  })
  document.addEventListener('pointerlockchange', () => {
    mouse.reset()
    look.id = null
    body.classList.toggle('locked', locked())
    if (started && !touch) A.note(locked() ? '' : 'Click the scene to look around again')
  })
  addEventListener('keydown', e => {
    if (
      !started
      && (e.code === 'Enter' || e.code === 'KeyW')
      && A.ready
      && e.target.tagName !== 'BUTTON'
      && e.target.tagName !== 'SELECT'
    )
      start()
  })
  const full = $('full')
  if (!document.documentElement.requestFullscreen) full.hidden = true
  full.onclick = () => {
    document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen().catch(() => {})
    full.blur()
  }
  let ac,
    gain,
    hum,
    wind,
    last = 0
  $('sound').onclick = () => {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)()
      gain = ac.createGain()
      gain.gain.value = 0
      gain.connect(ac.destination)
      const n = ac.sampleRate * 6,
        b = ac.createBuffer(1, n, ac.sampleRate),
        d = b.getChannelData(0)
      let a = 0
      for (let i = 0; i < n; i++) {
        a = a * 0.985 + (Math.random() * 2 - 1) * 0.015
        d[i] = a * 6
      }
      for (let i = 0; i < 4000; i++) {
        const k = i / 4000
        d[i] = d[i] * k + d[n - 4000 + i] * (1 - k)
      }
      const s = ac.createBufferSource()
      s.buffer = b
      s.loop = true
      s.loopEnd = (n - 4000) / ac.sampleRate
      const f = ac.createBiquadFilter()
      f.type = 'lowpass'
      f.frequency.value = 420
      wind = ac.createGain()
      wind.gain.value = 0.3
      s.connect(f).connect(wind).connect(gain)
      s.start()
      A.noise = b
      hum = ac.createGain()
      hum.gain.value = 0
      hum.connect(gain)
      for (const [q, g] of [
        [120, 0.5],
        [240, 0.22],
        [360, 0.1]
      ]) {
        const o = ac.createOscillator(),
          g1 = ac.createGain()
        o.frequency.value = q
        g1.gain.value = g
        o.connect(g1).connect(hum)
        o.start()
      }
    }
    const on = $('sound').getAttribute('aria-pressed') !== 'true'
    ac.resume()
    gain.gain.setTargetAtTime(on ? 0.8 : 0, ac.currentTime, 0.4)
    $('sound').setAttribute('aria-pressed', on)
    $('sound').textContent = on ? 'Sound on' : 'Sound off'
    $('sound').blur()
  }
  const foot = () => {
    if (!ac || ac.state !== 'running') return
    const s = ac.createBufferSource(),
      f = ac.createBiquadFilter(),
      g = ac.createGain(),
      t = ac.currentTime
    s.buffer = A.noise
    f.type = 'bandpass'
    f.frequency.value = 620 + Math.random() * 320
    f.Q.value = 0.7
    g.gain.setValueAtTime(0.55, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.13)
    s.connect(f).connect(g).connect(gain)
    s.start(t, Math.random() * 4, 0.16)
  }
  A.input = dt => {
    if (!started) {
      const t = matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : (performance.now() - t0) / 1000
      cam.rotation.y = yaw + 0.022 * Math.sin(t * 0.16)
      cam.rotation.x = pitch + 0.007 * Math.sin(t * 0.11)
      return null
    }
    const k = 1 - Math.exp(-dt * 32)
    cam.rotation.y += (yaw - cam.rotation.y) * k
    cam.rotation.x += (pitch - cam.rotation.x) * k
    if (ac) {
      const p = cam.position
      hum.gain.setTargetAtTime(
        0.03 / (1 + ((p.x + 7) ** 2 + p.z ** 2) / 40)
          + 0.022 / (1 + ((p.x + 1.2) ** 2 + (p.z + 14.6) ** 2) / 18),
        ac.currentTime,
        0.3
      )
      wind.gain.setTargetAtTime(
        0.27 + 0.12 * Math.sin(A.time * 0.21) + 0.06 * Math.sin(A.time * 0.57),
        ac.currentTime,
        0.6
      )
    }
    const steps = A.person?.root.visible ? A.person.S.steps : Math.floor(A.stride / 0.73)
    if (steps !== last) {
      last = steps
      foot()
    }
    return { dx: stick.dx, dz: stick.dy, fast: Math.hypot(stick.dx, stick.dy) > 0.96 }
  }
}
