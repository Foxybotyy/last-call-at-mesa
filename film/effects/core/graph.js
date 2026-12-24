import { Color, Vector3, MathUtils } from 'three'

export const operators = {
  Noise: [],
  Height: [],
  Density: [],
  Radius: [],
  Pulse: [],
  Constant: [],
  Multiply: ['A', 'B'],
  Add: ['A', 'B'],
  Invert: ['A'],
  Threshold: ['A'],
  Gain: ['A'],
  Output: ['Emission', 'Opacity', 'Ramp']
}

export function defaultGraph() {
  return [
    { id: 1, type: 'Noise', x: 18, y: 38, value: 3.4, inputs: [] },
    { id: 2, type: 'Gain', x: 204, y: 48, value: 0.36, inputs: [1] },
    { id: 3, type: 'Add', x: 394, y: 65, value: 0.82, inputs: [2, null] },
    { id: 4, type: 'Output', x: 585, y: 74, value: 1, inputs: [3, null, null] }
  ]
}

export function compileGraph(nodes) {
  if (!Array.isArray(nodes) || nodes.length > 48) throw Error('A shader graph can contain up to 48 nodes.')
  const items = new Map(),
    output = []
  for (const n of nodes) {
    if (
      !n
      || !Number.isSafeInteger(n.id)
      || n.id < 0
      || items.has(n.id)
      || !Object.hasOwn(operators, n.type)
      || !Number.isFinite(n.value)
      || Math.abs(n.value) > 100
      || !Array.isArray(n.inputs)
      || n.inputs.length !== operators[n.type].length
      || ![n.x, n.y].every(Number.isFinite)
    )
      throw Error('Invalid shader node.')
    items.set(n.id, n)
    if (n.type === 'Output') output.push(n)
  }
  if (output.length !== 1) throw Error('Use one Output node.')
  const active = new Set(),
    seen = new Set(),
    lines = []
  function visit(n) {
    if (active.has(n)) throw Error('A connection cannot feed back into itself.')
    if (seen.has(n)) return 'cn' + n.id
    active.add(n)
    const v = n.value.toFixed(5)
    const deps = n.inputs.map((id, i) => {
      if (id == null) return n.type === 'Output' ? ['1.', '1.', 'cxHeat'][i] : i === 1 ? v : '1.'
      if (!items.has(id) || items.get(id).type === 'Output') throw Error('Connection missing a source.')
      return visit(items.get(id))
    })
    const [a, b] = deps
    const expression = {
      Noise: '0.5+field(p*(' + v + ')-vec3(0.,t*.78,0.)).w',
      Height: 'clamp(p.y,0.,1.)',
      Radius: 'length(p.xz)',
      Density: '1.-exp(-s.extinction*.35)',
      Pulse: '0.5+.5*sin(t*(' + v + '))',
      Constant: v,
      Multiply: a + '*' + b,
      Add: a + '+(' + b + ')',
      Invert: '1.-' + a,
      Threshold: 'smoothstep((' + v + ')-.04,(' + v + ')+.04,' + a + ')',
      Gain: a + '*(' + v + ')'
    }[n.type]
    const ref = 'cn' + n.id
    if (expression) lines.push('float ' + ref + '=clamp(' + expression + ',-64.,64.);')
    else
      lines.push(
        'cxGain=clamp(' + a + ',0.,5.); cxAlpha=clamp(' + b + ',0.,4.); cxHeat=clamp(' + deps[2] + ',0.,1.);'
      )
    active.delete(n)
    seen.add(n)
    return ref
  }
  visit(output[0])
  const src = lines.join('\n')
  for (const node of nodes) visit(node)
  return src
}

const declarations = `
uniform vec3 cxLow,cxMid,cxHigh;
uniform float cxRamp,cxTemperature,cxShade,cxSeed;
`

export function installGraph(f, compiled) {
  const m = f.volume.material,
    u = m.uniforms
  if (!m.userData.cinderSource) {
    m.userData.cinderSource = m.fragmentShader
    for (const k of ['cxLow', 'cxMid', 'cxHigh']) u[k] = { value: new Color() }
    for (const k of ['cxRamp', 'cxTemperature', 'cxShade', 'cxSeed']) u[k] = { value: 0 }
  }
  const src = m.userData.cinderSource
  const shade = `
    if(s.extinction>0.00005 || dot(s.emission,s.emission)>.000001){
      float cxE=max(max(s.emission.r,s.emission.g),s.emission.b);
      float cxHeat=clamp(1.-exp(-.61*cxE/(s.extinction+.16)),0.,1.);
      float cxGain=1.,cxAlpha=1.;
      ${compiled}
      float cxH=clamp(cxHeat+cxTemperature*.37,0.,1.);
      vec3 cxColor=mix(mix(cxLow,cxMid,smoothstep(0.,.55,cxH)),cxHigh,smoothstep(.48,1.,cxH));
      s.emission=mix(s.emission,cxColor*cxE,cxRamp);
      s.emission*=cxGain*vec3(1.-max(0.,cxTemperature)*.29,1.+.27*cxTemperature,exp2(2.55*cxTemperature));
      s.extinction*=cxAlpha;
      s.emission*=cxAlpha;
      #ifndef LIT
      if(cxShade>.001 && s.extinction>.09 && cxHeat<.48){
        vec3 qlight=p*vec3(3.5,4.1,3.5)-vec3(0.,t*.77,0.);
        vec3 dlight=vec3(-.28,.52,-.19);
        float occult=.55*field(qlight+dlight).w+.31*field(qlight+2.3*dlight).w+.14*field(qlight+5.*dlight).w;
        float shade=clamp(.75+.74*occult+.22*p.y,.34,1.14);
        s.emission*=mix(vec3(1.),vec3(.94,.98,1.08)*shade,cxShade*(1.-smoothstep(.12,.48,cxHeat)));
      }
      #endif
    }
    float delta=ds*fade;`
  m.fragmentShader = declarations + src.replace('float delta=ds*fade;', shade)
  m.needsUpdate = true
}

export function keyValue(keys, time, fallback) {
  if (!keys?.length) return fallback
  if (time <= keys[0].time) return keys[0].value
  const j = keys.findIndex(k => k.time >= time)
  if (j === -1) return keys.at(-1).value
  const a = keys[j - 1],
    b = keys[j]
  const t = (time - a.time) / (b.time - a.time)
  if (a.ease === 'hold') return time === b.time ? b.value : a.value
  const u = a.ease === 'linear' ? t : t * t * (3 - 2 * t)
  if (typeof a.value === 'string') return '#' + new Color(a.value).lerp(new Color(b.value), u).getHexString()
  return MathUtils.lerp(a.value, b.value, u)
}
