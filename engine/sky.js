import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { noise } from './surfaces.js'

const glsl = `
  varying vec2 st;
  uniform vec3 sunDir;
  uniform float dusk,cover;
  ${noise}
  float cloud(vec2 p,int n){
    vec2 warp=vec2(fb(p*.7+3.,4096.,3),fb(p*.7+19.,4096.,3));
    return fb(p+1.6*warp,4096.,n);
  }
  void main(){
    float lon=(st.x-.5)*6.2831853,lat=(st.y-.5)*3.14159265;
    vec3 d=vec3(cos(lon)*cos(lat),sin(lat),sin(lon)*cos(lat));
    float y=max(d.y,0.);
    vec2 flat2=normalize(d.xz+1e-5),sf=normalize(sunDir.xz);
    float side=clamp(.5+.5*dot(flat2,sf),0.,1.),warm=pow(side,3.2),wide=pow(side,1.3);
    vec3 ember=mix(vec3(1.25,.52,.17),vec3(.400,.128,.034),dusk),
      straw=mix(vec3(.80,.58,.33),vec3(.150,.106,.062),dusk);
    vec3 blue=mix(vec3(.27,.38,.55),vec3(.036,.060,.108),dusk),
      zenith=mix(vec3(.060,.120,.275),vec3(.0048,.0095,.0245),dusk),
      belt=mix(vec3(.36,.27,.34),vec3(.026,.028,.043),dusk);
    vec3 c=zenith+blue*exp(-y*2.6)*(.34+.66*wide)+warm*(straw*exp(-y*7.5)+ember*exp(-y*19.))+(1.-wide)*belt
      *exp(-y*6.);
    vec2 p=d.xz/(y+.09),q=vec2(dot(p,sf),dot(p,vec2(-sf.y,sf.x)));
    vec2 bend=vec2(fb(q*.22+3.,4096.,4),fb(q*.22+19.,4096.,4))-.5;
    q+=bend*2.2;
    float veil=smoothstep(.50-.12*cover,.86-.10*cover,fb(q*vec2(.55,.15)+31.,4096.,6)*.62
      +fb(q*vec2(2.6,.42)+9.,4096.,6)*.38)*smoothstep(.02,.20,d.y);
    float bars=smoothstep(.60-.16*cover,.80-.12*cover,fb(vec2(lon*2.3+bend.x*.5,d.y*46.)+5.,4096.,6))
      *smoothstep(.010,.035,d.y)*smoothstep(.20,.07,d.y);
    float under=smoothstep(.55,.8,fb(vec2(lon*2.3+bend.x*.5,(d.y-.006)*46.)+5.,4096.,5));
    c=mix(c,c*.52+blue*.10,bars*.62);
    c+=ember*bars*(1.-under)*warm*.42;
    c+=(straw*.40*warm+blue*.42+zenith)*veil*cover*(.55+.45*exp(-y*3.));
    float mass=max(veil*.5,bars);
    vec2 g=vec2(lon*cos(lat)*70.,lat*70.);
    vec2 i=floor(g);
    float sp=step(.955,h21(i+3.));
    vec2 o=g-i-.2-.6*h22(i);
    float mag=pow(h21(i+9.),4.);
    c+=mix(vec3(.75,.85,1.),vec3(1.,.9,.75),h21(i+17.))*sp*exp(-dot(o,o)*900.)*(1.-mass)*smoothstep(.10,.55,d.y)
      *smoothstep(.45,1.,dusk)*(.10+1.5*mag);
    if(d.y<0.)c=mix(c,(blue*.35+straw*.25*warm+belt*.2),smoothstep(0.,-.05,d.y));
    gl_FragColor=vec4(c,1.);
  }`

export function duskSky(A) {
  const { renderer: r, scene } = A
  const pano = new T.WebGLRenderTarget(4096, 2048, {
    type: T.HalfFloatType,
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
    wrapS: T.RepeatWrapping
  })
  pano.texture.mapping = T.EquirectangularReflectionMapping
  const gain = { value: 1 }
  const dome = new T.Mesh(
    new T.SphereGeometry(1, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { sky: { value: pano.texture }, gain },
      vertexShader:
        'varying vec3 way;void main(){way=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}',
      fragmentShader: `varying vec3 way;uniform sampler2D sky;uniform float gain;void main(){vec3 d=normalize(way);
   gl_FragColor=vec4(textureLod(sky,vec2(atan(d.z,d.x)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5),0.).rgb*gain,1.);}`
    })
  )
  dome.frustumCulled = false
  dome.renderOrder = -1000
  dome.name = 'Sky'
  dome.raycast = () => {}
  scene.add(dome)
  const u = { sunDir: { value: new T.Vector3() }, dusk: { value: 0 }, cover: { value: 0 } }
  const quad = new FullScreenQuad(
    new T.ShaderMaterial({
      uniforms: u,
      fragmentShader: glsl,
      depthTest: false,
      depthWrite: false,
      vertexShader: 'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}'
    })
  )
  const filter = new T.PMREMGenerator(r),
    low = new T.WebGLRenderTarget(1024, 512, {
      type: T.HalfFloatType,
      depthBuffer: false,
      wrapS: T.RepeatWrapping
    })
  low.texture.mapping = T.EquirectangularReflectionMapping
  const copy = new FullScreenQuad(
    new T.ShaderMaterial({
      uniforms: { t: { value: pano.texture } },
      depthTest: false,
      depthWrite: false,
      vertexShader: 'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: 'varying vec2 st;uniform sampler2D t;void main(){gl_FragColor=textureLod(t,st,2.);}'
    })
  )
  let env = null,
    last = ''
  const tiny = new T.WebGLRenderTarget(16, 8, { type: T.FloatType, depthBuffer: false }),
    px = new Float32Array(16 * 8 * 4)
  const mean = new FullScreenQuad(
    new T.ShaderMaterial({
      uniforms: { t: { value: pano.texture } },
      depthTest: false,
      depthWrite: false,
      vertexShader: copy.material.vertexShader,
      fragmentShader: 'varying vec2 st;uniform sampler2D t;void main(){gl_FragColor=textureLod(t,st,8.);}'
    })
  )
  A.sky = pano.texture
  A.settings.push([
    'Dusk',
    ['dusk', 'Time after sunset', 0, 1, 0.01, 0.8],
    ['cover', 'Cloud cover', 0, 1, 0.01, 0.45],
    ['azimuth', 'Sunset direction', -180, 180, 1, 48],
    ['skylight', 'Sky brightness', 0, 3, 0.02, 1]
  ])
  return c => {
    const key = [c.dusk, c.cover, c.azimuth].join()
    const a = (c.azimuth * Math.PI) / 180
    const dir = new T.Vector3(Math.sin(a), 0.11, -Math.cos(a)).normalize()
    scene.environmentIntensity = gain.value = c.skylight
    ;(A.sunset ??= { value: new T.Vector3() }).value.copy(dir)
    A.skyGain = c.skylight
    if (key === last) return
    last = key
    u.sunDir.value.copy(dir)
    u.dusk.value = c.dusk
    u.cover.value = c.cover
    const saved = r.getRenderTarget()
    r.setRenderTarget(pano)
    quad.render(r)
    r.setRenderTarget(low)
    copy.render(r)
    r.setRenderTarget(tiny)
    mean.render(r)
    r.readRenderTargetPixels(tiny, 0, 0, 16, 8, px)
    r.setRenderTarget(saved)
    {
      const m = [0, 0, 0]
      let w = 0
      for (let y = 4; y < 8; y++) {
        const e = Math.cos((((y + 0.5 - 4) / 4) * Math.PI) / 2)
        for (let x = 0; x < 16; x++) {
          w += e
          for (let k = 0; k < 3; k++) m[k] += e * px[(y * 16 + x) * 4 + k]
        }
      }
      A.skyMean = m.map(v => v / w)
    }
    {
      const e = Array.from({ length: 4 }, () => new T.Vector3()),
        v = new T.Vector3()
      let w = 0
      for (let y = 0; y < 8; y++) {
        const lat = ((y + 0.5) / 8 - 0.5) * Math.PI,
          k = Math.cos(lat)
        for (let x = 0; x < 16; x++) {
          const lon = ((x + 0.5) / 16 - 0.5) * Math.PI * 2,
            o = (y * 16 + x) * 4
          v.set(px[o], px[o + 1], px[o + 2]).multiplyScalar(k)
          w += k
          e[0].add(v)
          ;[Math.cos(lon) * k, Math.sin(lat), Math.sin(lon) * k].forEach((d, i) =>
            e[i + 1].addScaledVector(v, 3 * d)
          )
        }
      }
      A.skySH = e.map(q => q.multiplyScalar(1 / w))
    }
    env = filter.fromEquirectangular(low.texture, env)
    scene.environment = env.texture
  }
}
