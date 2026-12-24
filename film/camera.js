import * as T from 'three'
import { view, cutAt } from './shots.js'
import { WORDS } from './words.js'

const { smoothstep: ss, clamp } = T.MathUtils,
  vertexShader = 'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}'

const hash = n => {
  const s = Math.sin(n * 91.17 + 47.3) * 43758.5453
  return s - Math.floor(s)
}

export async function recorder(A) {
  const { renderer: r, cam, TIME } = A
  const ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    plane = new T.PlaneGeometry(2, 2)
  const screen = (fragmentShader, uniforms, extra = {}) => {
    const s = new T.Scene()
    s.add(
      new T.Mesh(
        plane,
        new T.ShaderMaterial({
          vertexShader,
          fragmentShader,
          uniforms,
          depthTest: false,
          depthWrite: false,
          toneMapped: false,
          ...extra
        })
      )
    )
    return s
  }
  let W = 0,
    H = 0,
    shot,
    sum,
    hud,
    hudTex,
    pixels
  const add = { frame: { value: null }, gain: { value: 1 } },
    lens = {
      frame: { value: null },
      hud: { value: null },
      size: { value: new T.Vector2() },
      t: { value: 0 },
      spin: { value: new T.Vector2() },
      flash: { value: 0 },
      glitch: { value: 0 },
      crack: { value: 0 },
      dark: { value: 0 },
      black: { value: 0 },
      seed: { value: 0 },
      noise: { value: 1 }
    }
  const captions = new URLSearchParams(location.search).has('words')
  const adder = screen(
    'varying vec2 st;uniform sampler2D frame;uniform float gain;void main(){vec3 c=texture2D(frame,st).rgb;gl_FragColor=vec4(pow(c,vec3(2.2))*gain,1.);}',
    add,
    { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, transparent: true }
  )
  const final = screen(
    `  varying vec2 st;
  uniform sampler2D frame,hud;
  uniform vec2 size,spin;
  uniform float t,flash,glitch,crack,dark,black,seed,noise;
  float h1(float n){
    return fract(sin(n*127.1+311.7)*43758.5453);
  }
  float h2(vec2 p){
    vec3 q=fract(vec3(p.xyx)*.1031);
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float vn(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);
  }
  vec3 look(vec2 uv){
    return texture2D(frame,uv).rgb;
  }
  vec3 split(vec2 p){
    vec2 o=p-vec2(.62,-.31);
    float r=length(o),a=atan(o.y,o.x),d=9.,side=0.;
    for(int i=0;i<13;i++){
      float k=float(i),b=k/13.*6.2832-3.1416+.34*(h1(k)-.5)
        +(.030*(vn(vec2(r*11.+k*9.,k))-.5)+.012*(vn(vec2(r*47.+k*5.,k+3.))-.5))/(.12+r)*min(1.,r*9.);
      float da=atan(sin(a-b),cos(a-b)),reach=.10+.95*h1(k+4.)*h1(k+4.);
      if(r<reach){
        float e=abs(da)*r+.0022*smoothstep(reach*.55,reach,r);
        if(e<d){
          d=e;
          side=sign(da)*(.4+h1(k));
        }
      }
    }
    float sector=floor((a+3.1416)/6.2832*13.);
    for(int j=0;j<3;j++){
      float R=.045+.075*float(j)*(1.+.3*float(j))+.035*h1(sector+float(j)*17.);
      if(h1(sector*3.+float(j))>.35+.18*float(j)){
        float e=abs(r-R-.010*(abs(fract((a+3.1416)/6.2832*13.)-.5)*2.-.5));
        if(e<d){
          d=e;
          side=sign(r-R)*.6;
        }
      }
    }
    return vec3(d,side,r);
  }
  void main(){
    vec2 uv=st;
    float asp=size.x/size.y,row=floor(st.y*size.y/ (size.y/68.)),band=h1(row+seed*13.);
    vec2 cell=floor(st*vec2(32.,18.)),slab=floor(st*vec2(5.,18.));
    float bad=step(1.-glitch*.55,h2(slab+seed*7.3));
    vec2 jump=(vec2(h2(slab+seed),h2(slab+seed+9.))-.5)*vec2(.22,.07)*bad;
    float tear=step(1.-glitch*.4,band)*(h1(row*3.+seed)-.5)*.09*glitch;
    uv+=jump+vec2(tear,0.);
    vec2 p=(uv*2.-1.)*vec2(1.,1./asp);
    float strike=0.,shine=0.;
    if(crack>0.){
      vec3 k=split(p);
      float w=.0011+.0010*vn(p*60.);
      strike=smoothstep(w,w*.25,k.x)*crack;
      shine=smoothstep(.010,.0,k.x)*crack;
      p+=k.y*.0055*shine*vec2(.7,.7);
    }
    float r2=dot(p,p);
    float K=.23,edge=1.+K*(1.+1./(asp*asp));
    vec2 q=p*(1.+K*r2)/edge;
    q+=spin*(uv.y-.5);
    vec2 c0=q*vec2(1.,asp)*.5+.5,ca=(c0-.5)*r2*.0032;
    vec3 c=vec3(look(c0+ca).r,look(c0).g,look(c0-ca).b);
    vec2 px=1.35/size;
    vec3 soft=.25*(look(c0+vec2(px.x,0.))+look(c0-vec2(px.x,0.))+look(c0+vec2(0.,px.y))+look(c0-vec2(0.,px.y)));
    c=max(c+(c-soft)*.55,0.);
    if(bad>.5&&h2(slab+seed+3.)>.5)c=c.gbr*vec3(1.,.7,1.1);
    c=pow(c,vec3(1./2.2));
    float y=dot(c,vec3(.2126,.7152,.0722));
    c=mix(vec3(y),c,.90);
    c=mix(c*vec3(.93,1.,1.05),c*vec3(1.02,1.,.97),smoothstep(.1,.7,y));
    c=c*1.10-.012;
    c=mix(c,smoothstep(0.,1.,c),.30);
    c*=1.-.40*smoothstep(.55,1.45,length((st*2.-1.)*vec2(.92,.80)));
    float grime=smoothstep(.62,.95,vn(p*7.+3.)*.6+vn(p*23.)*.4)*crack;
    c+=grime*.035;
    c*=1.-.55*crack*smoothstep(.80,.93,vn(p*46.+9.)*.45+vn(p*9.+31.)*.55);
    c=mix(c,c*.45+.10,strike*.8);
    c+=shine*.05+strike*(.12+.35*y);
    c=mix(c,vec3(1.,.97,.90),flash);
    vec2 g=floor(gl_FragCoord.xy/max(1.,size.y/1300.));
    float n=h2(g+seed*61.)-.5,m=h2(floor(g/2.)+seed*23.+7.)-.5,chroma=h2(floor(g/3.)+seed*41.)-.5;
    c+=noise*(.028*n+.024*m)*(1.-.65*y)+noise*vec3(.012,-.004,-.012)*chroma*(1.-y);
    c*=1.-.03*glitch*step(.5,fract(st.y*size.y/ (size.y/270.)));
    c*=1.-black;
    vec2 hv=st+jump*.7+vec2(tear*.6,0.);
    vec4 o=texture2D(hud,hv);
    c=mix(c,vec3(0.),texture2D(hud,hv+vec2(-1.2,1.2)/size*size.y/1080.).a*.45*(1.-black));
    c=mix(c,o.rgb/max(o.a,.001),o.a);
    gl_FragColor=vec4(clamp(c,0.,1.),1.);
  }`,
    lens
  )
  A.setSize = (w, h, over = 1.1) => {
    W = w
    H = h
    const cw = Math.round((w * over) / 8) * 8,
      ch = Math.round((h * over) / 8) * 8
    r.setPixelRatio(1)
    r.setSize(cw, ch, false)
    cam.aspect = w / h
    shot?.dispose()
    sum?.dispose()
    shot = new T.FramebufferTexture(cw, ch)
    shot.colorSpace = T.NoColorSpace
    shot.minFilter = shot.magFilter = T.LinearFilter
    sum = new T.WebGLRenderTarget(cw, ch, {
      type: T.HalfFloatType,
      depthBuffer: false,
      minFilter: T.LinearFilter,
      magFilter: T.LinearFilter
    })
    hud = document.createElement('canvas')
    hud.width = w
    hud.height = h
    hudTex?.dispose()
    hudTex = new T.CanvasTexture(hud)
    hudTex.colorSpace = T.NoColorSpace
    hudTex.generateMipmaps = false
    hudTex.minFilter = T.LinearFilter
    hudTex.premultiplyAlpha = true
    lens.frame.value = sum.texture
    lens.hud.value = hudTex
    lens.size.value.set(w, h)
    add.frame.value = shot
    pixels = new Uint8Array(w * h * 4)
  }
  function overlay(at) {
    const t = Math.round(at * 30) / 30 + 1e-4
    const c = hud.getContext('2d'),
      u = H / 1080,
      lost = t >= TIME.lost && !A.cut
    c.clearRect(0, 0, W, H)
    c.save()
    c.scale(u, u)
    const w = W / u
    c.textBaseline = 'alphabetic'
    c.fillStyle = '#f4f6f2'
    const f = (s, b = 600) => (c.font = `${b} ${s}px Consolas, "Courier New", monospace`)
    const sec = 18 * 3600 + 52 * 60 + 9 + t,
      p = (n, k = 2) => String(Math.floor(n)).padStart(k, '0'),
      clock = `${p(sec / 3600)}:${p((sec / 60) % 60)}:${p(sec % 60)}`
    if (A.cut) {
      const bar = Math.round((1080 - w / 2.39) / 2)
      c.fillStyle = '#000'
      c.fillRect(0, 0, w, bar)
      c.fillRect(0, 1080 - bar, w, bar)
    }
    if (t >= TIME.out) {
      const [x, y] = dot,
        k = t < TIME.out + 0.85 ? 1 : 0
      if (k) {
        const q = c.createRadialGradient(x * w, y * 1080, 0, x * w, y * 1080, 34)
        q.addColorStop(0, '#ffd0c0')
        q.addColorStop(0.16, '#ff3a22')
        q.addColorStop(0.42, 'rgba(190,16,6,.42)')
        q.addColorStop(1, 'rgba(120,0,0,0)')
        c.fillStyle = q
        c.fillRect(0, 0, w, 1080)
      }
    } else if (!A.cut && !lost) {
      if (t < 0.62) {
        f(30)
        c.textAlign = 'left'
        c.fillText('MESA COUNTY SHERIFF', 70, 92)
        f(24, 400)
        c.fillStyle = '#b9beb9'
        if (t > 0.16) c.fillText('UNIT 7   OFF DUTY', 70, 128)
        if (t > 0.32) c.fillText('RECORDING', 70, 162)
      } else {
        c.textAlign = 'right'
        f(30)
        c.fillText(`SEP 13  ${clock}`, w - 64, 84)
        f(24, 400)
        c.fillText('MESA COUNTY SHERIFF', w - 64, 118)
        c.fillText('UNIT 7   OFF DUTY', w - 64, 150)
        c.textAlign = 'left'
        f(28)
        if (t % 1 < 0.62) {
          c.fillStyle = '#ff3a2c'
          c.beginPath()
          c.arc(76, 75, 9, 0, 7)
          c.fill()
        }
        c.fillStyle = '#f4f6f2'
        c.fillText('REC', 98, 84)
        f(24, 400)
        c.fillText(`${p(t / 60)}:${p(t % 60)}:${p((t % 1) * 30)}`, 164, 84)
        const hurt = t > TIME.boom + 0.8
        c.strokeStyle = c.fillStyle = hurt ? '#ff6a4a' : '#f4f6f2'
        c.lineWidth = 2.5
        c.strokeRect(68, 102, 40, 19)
        c.fillRect(108, 107, 4, 9)
        c.fillRect(72, 106, hurt ? 6 : 21, 11)
        c.fillText(hurt ? '9%' : '58%', 124, 119)
        if (hurt && t % 0.8 < 0.5) {
          f(26)
          c.fillText('IMPACT DETECTED', 68, H / u - 66)
        }
      }
    }
    if (captions)
      for (const [a, b, who, text] of WORDS)
        if (t >= a && t < b) {
          c.textAlign = 'center'
          c.font = '600 38px Arial'
          const say = who ? who + ':  ' + text : text,
            m = c.measureText(say).width
          const y = A.cut ? 1026 : 974
          c.fillStyle = 'rgba(0,0,0,.62)'
          if (!A.cut) c.fillRect(w / 2 - m / 2 - 24, y - 44, m + 48, 62)
          c.fillStyle = who === 'PHONE' || who === 'DISPATCH' ? '#ffd98a' : who ? '#ffffff' : '#b8d4e0'
          c.fillText(say, w / 2, y)
        }
    c.restore()
    hudTex.needsUpdate = true
  }
  let previous = -9,
    was = null,
    dot = [0.5, 0.5]
  const tip = new T.Vector3()
  A.shoot = (i, fps = 30, quality = 1) => {
    const t = i / fps,
      shutter = 1 / 72,
      cut = (A.cut = cutAt(t)),
      a = view(t, cut),
      b = view(t + shutter, cut),
      f = H / 2 / Math.tan((a.fov * Math.PI) / 360)
    if (previous !== i - 1) {
      for (let k = Math.max(0, i - 40); k < i; k++) A.body(k / fps, 1 / fps)
    }
    if (t < TIME.boom + 0.1 || cut) A.body(t, 1 / fps)
    const wrap = x => Math.atan2(Math.sin(x), Math.cos(x)),
      yaw = wrap(b.yaw - a.yaw),
      pitch = b.pitch - a.pitch,
      moved =
        ((f * Math.hypot(yaw, pitch, wrap(b.roll - a.roll) * 0.7)) / H) * 1080
        + ((f / H) * 1080 * a.at.distanceTo(b.at)) / 2.4
    const pull = a.pull,
      dark = t < 0.55 || (t >= TIME.lost && !cut) || t >= TIME.out,
      N = dark
        ? 1
        : Math.round(
            clamp(
              Math.max(
                8,
                moved / 2.6,
                pull.open > 0.002 ? 44 : 0,
                t > TIME.boom && t < TIME.boom + 3.2 ? 18 : 0
              ),
              8,
              48
            ) * quality
          ) || 1
    if (previous !== i - 1 && !dark)
      for (let k = 0; k < 8; k++) {
        A.world(t, k === 0)
        A.draw(1 / fps / 8)
      }
    if (previous !== i - 1 || cut !== was) A.resetMeter()
    was = cut
    r.setRenderTarget(sum)
    r.setClearColor(0, 0)
    r.clear()
    r.setRenderTarget(null)
    const blur = A.cfg.blur
    if (pull.open > 0.002) A.cfg.blur = 0
    if (!dark)
      for (let k = 0; k < N; k++) {
        A.world(t + (shutter * (k + 0.5)) / N, k === 0 || pull.open > 0.002)
        const w = r.domElement.width,
          h = r.domElement.height
        let jx = (((k + 1) * 0.7548776662) % 1) - 0.5,
          jy = (((k + 1) * 0.569840291) % 1) - 0.5
        if (pull.open > 0.002) {
          const q = Math.sqrt((k + 0.5) / N) * pull.open,
            g = k * 2.39996,
            dx = q * Math.cos(g),
            dy = q * Math.sin(g),
            px = (h / 2 / Math.tan((cam.fov * Math.PI) / 360)) * pull.at
          cam.translateX(dx)
          cam.translateY(dy)
          jx -= dx * px
          jy += dy * px
          cam.updateMatrixWorld()
        }
        cam.setViewOffset(w, h, jx, jy, w, h)
        if (pull.open > 0.002) A.glassy = true
        r.info.reset()
        A.draw(1 / fps / N)
        cam.clearViewOffset()
        r.copyFramebufferToTexture(shot)
        add.gain.value = 1 / N
        r.autoClear = false
        r.setRenderTarget(sum)
        r.render(adder, ortho)
        r.setRenderTarget(null)
        r.autoClear = true
      }
    if (cut && !dark) {
      const p = A.person.tally(tip).project(cam)
      dot = [p.x * 0.5 + 0.5, 0.5 - p.y * 0.5]
    }
    A.cfg.blur = blur
    previous = i
    const B = TIME.boom,
      s = t - B,
      G = lens.glitch
    lens.t.value = t
    lens.seed.value = hash(i) * 50 + i * 0.13
    lens.spin.value.set(yaw, -pitch).multiplyScalar((((f / H) * 2 * (9 / 16) * 0.75 * 0.012) / shutter) * 0.5)
    lens.flash.value = s >= 0 ? Math.min(1, 0.98 * Math.exp(-15 * s) + 0.1 * Math.exp(-3 * s)) : 0
    G.value = s > 0.66 && s < 1.02 ? 0.75 * hash(i) : s > 0.02 && s < 0.15 ? 0.22 : 0
    for (const [x, y, v] of [
      [75.68, 75.78, 0.35],
      [78.3, 78.38, 0.35],
      [80.42, 80.54, 0.5],
      [81.5, 81.64, 0.6],
      [81.95, 82.2, 1]
    ])
      if (t >= x && t < y) G.value = v * (0.6 + 0.4 * hash(i + 5))
    if (t < 0.7 && t >= 0.6) G.value = 0.5
    lens.flash.value *= cut ? 0.35 : 1
    if (cut) {
      G.value = 0
      lens.spin.value.set(0, 0)
    }
    lens.crack.value = s > 0.69 && !cut ? 1 : 0
    lens.black.value = dark || t < 0.62 ? 1 : 0
    lens.noise.value = t > TIME.dark && t < TIME.power ? 1.5 : 1
    overlay(t)
    r.setRenderTarget(null)
    r.setViewport(0, 0, W, H)
    r.setClearColor(0, 1)
    r.render(final, ortho)
    r.setViewport(0, 0, r.domElement.width, r.domElement.height)
    const gl = r.getContext()
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    return pixels
  }
}
