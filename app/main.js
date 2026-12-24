import * as T from 'three'
import { installUmbra } from '../engine/umbra.js'
import { field, trace } from '../engine/field.js'
import stored from '../assets/light.json'
import { group } from '../engine/model.js'
import { duskSky } from '../engine/sky.js'
import { pipeline } from '../engine/pipeline.js'
import { finishBakes } from '../engine/surfaces.js'
import { probes } from '../engine/probes.js'
import { walking } from '../engine/walk.js'
import { station, places } from '../station/index.js'
import { studio } from '../engine/studio.js'
import { person, warmPerson } from '../body/man.js'

const page = '<!doctype html>\n' + document.documentElement.outerHTML
installUmbra()
const cold = new URLSearchParams(location.search).has('cold')
if (cold)
  T.ShaderChunk.opaque_fragment =
    `outgoingLight*=${(1 + Math.random() * 1e-4).toFixed(9)};\n` + T.ShaderChunk.opaque_fragment
const canvas = document.getElementById('view')

const sorry = t => {
  document.getElementById('phase').textContent = t
  document.body.classList.add('failed')
}

let renderer

try {
  renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
} catch (e) {
  sorry('This scene needs WebGL 2. Try a current version of Chrome, Edge, Firefox or Safari.')
  throw e
}

canvas.addEventListener('webglcontextlost', e => {
  e.preventDefault()
  const b = document.getElementById('hint')
  b.textContent = 'The graphics were interrupted. Reload the page to carry on.'
  b.classList.add('stay')
})

renderer.outputColorSpace = T.SRGBColorSpace
renderer.toneMapping = T.ACESFilmicToneMapping
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFSoftShadowMap
renderer.info.autoReset = false
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(45, 1.6, 0.08, 2400)
cam.rotation.order = 'YXZ'
const small = matchMedia('(pointer:coarse)').matches || new URLSearchParams(location.search).has('small')

const A = (window.Aether = {
  small,
  version: BUILD,
  page,
  canvas,
  renderer,
  scene,
  cam,
  cfg: {},
  settings: [],
  mirrors: [],
  covering: [],
  props: new Map(),
  places,
  gpuTargets: new Set(),
  time: 0,
  playing: false,
  sunDirty: false
})

A.object = (name, type, x, y, z, ry = 0) => {
  const g = group(scene, name, x, y, z, ry)
  g.body = group(g, name)
  g.userData = { class: type }
  A.props.set(name, g)
  return g
}

const began = performance.now()
A.marks = []

const phase = async t => {
  A.marks.push([t, Math.round(performance.now() - began)])
  document.getElementById('phase').textContent = t
  await new Promise(r => setTimeout(r, 20))
}

const seen = new T.Vector3(1e6),
  turned = new T.Quaternion()

async function open() {
  await phase('Painting the evening sky')
  const light = duskSky(A)
  pipeline(A)
  field(A)
  warmPerson(renderer)
  await phase('Building the station')
  station(A)
  await finishBakes(renderer)
  await A.develop?.()
  A.settings.push(['You', ['person', 'Show your body in Play', 0, 1, 1, 1]])
  for (const [, ...rows] of A.settings) for (const [key, , , , , value] of rows) A.cfg[key] = value
  A.defaults = { ...A.cfg }
  for (const g of A.props.values())
    g.userData.home = [...g.position.toArray(), ...g.rotation.toArray().slice(0, 3), ...g.scale.toArray()]
  A.light = () => {
    light(A.cfg)
    A.probeSoon?.()
  }
  A.beforeDraw = () => {
    if (A.sunDirty) {
      A.sunDirty = false
      A.shadeSoon()
    }
    A.lamps(A.cfg)
    for (const f of A.nearby) f(cam.position)
    const jump =
        A.everyMirror || seen.distanceToSquared(cam.position) > 0.2 || turned.angleTo(cam.quaternion) > 0.5,
      inside = A.indoors(cam.position)
    A.sideGlass?.()
    let next = null,
      most = 1,
      open = 0
    for (const m of A.mirrors) {
      const wait = m.see()
      if (!wait) {
        m.age = 1e4
        continue
      }
      open++
      m.age++
      if (jump || m.age >= 1e4) {
        m.draw()
        m.age = 0
        continue
      }
      if (m.age / wait >= most) {
        most = m.age / wait
        next = m
      }
    }
    const wet = inside ? 4 : open ? 2 : 1
    A.wetAge = (A.wetAge || 0) + 1
    if (jump || A.wetAge / wet >= most) {
      A.mirrorPass()
      A.wetAge = 0
    } else if (next) {
      next.draw()
      next.age = 0
    }
    seen.copy(cam.position)
    turned.copy(cam.quaternion)
  }
  A.light()
  walking(A)
  await phase('Setting up reflections')
  probes(A)
  A.joinField()
  if (stored) {
    A.loadField(stored.light)
    A.field.sky0 = stored.sky
  }
  A.traceLight = o => {
    A.tracing = true
    let light
    try {
      light = trace(A, o)
    } finally {
      A.tracing = false
    }
    A.field.sky0 = [...A.skyMean]
    return JSON.stringify({ sky: A.skyMean, light })
  }
  await phase('Getting dressed')
  await person(A)
  A.joinField()
  await studio(A, phase)
}

open().catch(e => {
  console.error('FAIL', e)
  document.getElementById('phase').textContent = 'Aether could not start: ' + e.message
  document.body.classList.add('failed')
})
