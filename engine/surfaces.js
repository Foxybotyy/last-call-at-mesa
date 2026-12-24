import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

export const noise = `
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p,float per){
  vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
  vec2 a=mod(i,per),b=mod(i+1.,per);
  return mix(mix(h21(a),h21(vec2(b.x,a.y)),f.x),mix(h21(vec2(a.x,b.y)),h21(b),f.x),f.y);
}
float fb(vec2 p,float per,int n){
  float s=0.,a=.5,w=0.;
  for(int i=0;i<n;i++){s+=a*vn(p,per);w+=a;p*=2.;per*=2.;a*=.5;}
  return s/w;
}
vec3 cells(vec2 p,float per){
  vec2 i=floor(p),f=fract(p),best=vec2(0.),at=vec2(0.);float d=9.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 g=vec2(x,y),o=g+h22(mod(i+g,per))-f;float l=dot(o,o);
    if(l<d){d=l;best=o;at=mod(i+g,per);}
  }
  float e=9.;
  for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){
    vec2 g=vec2(x,y),o=g+h22(mod(i+g,per))-f,v=o-best;
    if(dot(v,v)>1e-5)e=min(e,dot(.5*(best+o),normalize(v)));
  }
  return vec3(sqrt(d),e,h21(at+7.7));
}
`

const vertexShader = 'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}'

const craft = `
  float ln(vec2 p,float per){
    vec2 i=floor(p),f=fract(p),a=mod(i,per),b=mod(i+1.,per);
    float A=h21(a),B=h21(vec2(b.x,a.y)),C=h21(vec2(a.x,b.y)),D=h21(b);
    return f.x>f.y?A+f.x*(B-A)+f.y*(D-B):A+f.y*(C-A)+f.x*(D-C);
  }
  float lfb(vec2 p,float per,int n){
    float s=0.,a=.5,w=0.;
    for(int i=0;i<n;i++){
      s+=a*ln(p,per);
      w+=a;
      p*=2.;
      per*=2.;
      a*=.5;
    }
    return s/w;
  }
  vec2 wob(vec2 uv,float f,int n){
    return vec2(lfb(uv*f,f,n),lfb(uv*f+17.,f,n))-.5;
  }
  float runny(vec2 uv,float fx,float fy,int n){
    return mix(fb(vec2(uv.x*fx,uv.y*fy+3.),fx,n),fb(vec2(uv.x*fx,(uv.y-1.)*fy+3.+fx),fx,n),
      smoothstep(.25,.75,uv.y));
  }
  vec2 seams(vec2 p,float per,float keep){
    vec2 i=floor(p),f=fract(p),best=vec2(0.),home=vec2(0.);
    float d=9.;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      vec2 g=vec2(x,y),c=mod(i+g,per),o=g+h22(c)-f;
      float l=dot(o,o);
      if(l<d){
        d=l;
        best=o;
        home=c;
      }
    }
    float e=9.,id=0.;
    for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){
      vec2 g=vec2(x,y),c=mod(i+g,per),o=g+h22(c)-f,v=o-best;
      if(dot(v,v)<1e-5)continue;
      float k=fract(h21(c+3.1)+h21(home+3.1));
      if(k>keep)continue;
      float q=dot(.5*(best+o),normalize(v));
      if(q<e){
        e=q;
        id=k/keep;
      }
    }
    return vec2(min(e,3.),id);
  }
  vec4 crackData(float s,float w,float fill){
    return vec4((s+.006)/.06,w/.016,fill,1.);
  }
  float shut(float d,float w){
    return d-w*.5+.004*(1.-smoothstep(.0002,.0011,w));
  }
  vec3 rustAt(vec2 uv,out float bump){
    float a=fb(uv*9.,9.,6),b=fb(uv*47.+3.,47.,5),c=fb(uv*230.+7.,230.,3);
    vec3 p=cells(uv*170.,170.),q=cells(uv*420.+5.,420.);
    float crust=lfb(uv*70.+11.,70.,4),pit=smoothstep(.42,.12,p.x)*step(.45,p.z);
    vec3 k=mix(vec3(.045,.024,.016),vec3(.165,.066,.027),smoothstep(.30,.62,a*.45+b*.55));
    k=mix(k,vec3(.32,.135,.045),smoothstep(.47,.66,b*.45+c*.35+crust*.2)*.80);
    k=mix(k,vec3(.40,.205,.075),smoothstep(.60,.78,c*.55+crust*.45)*smoothstep(.42,.60,a)*.65);
    k*=(.70+.55*c)*(.86+.28*q.z);
    k*=1.-.62*pit;
    bump=.45*crust+.30*c+.25*b-.5*pit;
    return k;
  }
  vec3 woodAt(vec2 q){
    float bow=.55*fb(vec2(q.x*2.,q.y),2.,3)+.05*fb(vec2(q.x*6.,q.y*5.),6.,3),
      ring=vn(vec2(bow*30.+q.x*0.,3.),4096.);
    float t=fract(bow*22.),late=smoothstep(.45,.95,t)*(1.-smoothstep(.95,1.,t));
    float pore=fb(vec2(q.x*420.,q.y*14.),420.,3),streak=fb(vec2(q.x*60.,q.y*3.),60.,4);
    float l=.070-.022*late-.030*smoothstep(.55,.78,pore)-.022*(streak-.5);
    l*=1.-.7*smoothstep(.80,.90,vn(vec2(q.x*90.,q.y*4.+9.),90.)*.62+pore*.38);
    return max(l,.006)*vec3(1.24,.96,.70);
  }
  vec3 hideAt(vec2 q){
    vec3 a=cells(q*52.,52.),b=cells(q*110.+4.,110.);
    return vec3(.075)*(.42+.62*smoothstep(.0,.20,a.y)+.16*smoothstep(.0,.2,b.y)+.12*(fb(q*8.,8.,3)-.5));
  }
  float crumple(vec2 p,float per){
    vec2 i=floor(p),f=fract(p);
    float m=9.;
    for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){
      vec2 g=vec2(x,y),c=mod(i+g,per),o=g+h22(c)-f;
      float a=6.283*h21(c+3.3);
      m=min(m,length(o)+.42*dot(o,vec2(cos(a),sin(a)))+.35*h21(c+8.1));
    }
    return m;
  }
`

export function stack(size, layers) {
  const make = i => {
    const t = new T.WebGLArrayRenderTarget(size, size, layers, {
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
      magFilter: T.LinearFilter,
      wrapS: T.RepeatWrapping,
      wrapT: T.RepeatWrapping,
      anisotropy: 8,
      colorSpace: i ? T.NoColorSpace : T.SRGBColorSpace
    })
    return t
  }
  return { map: make(0), normalMap: make(1) }
}

let packer,
  jobs = [],
  started = []
const deep = new Map()

const deepTarget = size => {
  if (!deep.has(size))
    deep.set(
      size,
      new T.WebGLRenderTarget(size, size, {
        count: 2,
        type: T.HalfFloatType,
        depthBuffer: false,
        minFilter: T.NearestFilter,
        magFilter: T.NearestFilter,
        wrapS: T.RepeatWrapping,
        wrapT: T.RepeatWrapping
      })
    )
  return deep.get(size)
}

export function bake(r, { size = 1024, metres = 2, relief = 0.004, glsl, only, stack, layer = 0 }) {
  const maps = {},
    targets = [],
    passes = []
  for (const [i, name] of ['map', 'normalMap'].entries()) {
    if (only && only !== name) continue
    const rt = stack
      ? stack[name]
      : new T.WebGLRenderTarget(size, size, {
          depthBuffer: false,
          generateMipmaps: true,
          minFilter: T.LinearMipmapLinearFilter,
          wrapS: T.RepeatWrapping,
          wrapT: T.RepeatWrapping,
          anisotropy: 8,
          colorSpace: i ? T.NoColorSpace : T.SRGBColorSpace
        })
    maps[name] = rt.texture
    targets.push(rt)
    passes.push([i, rt])
  }
  const material = new T.ShaderMaterial({
    glslVersion: T.GLSL3,
    vertexShader,
    depthTest: false,
    depthWrite: false,
    uniforms: {},
    fragmentShader: `varying vec2 st;
  layout(location=0) out highp vec4 outA;layout(location=1) out highp vec4 outB;
  ${noise}
  float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
  ${craft}
  void surface(vec2 uv,out vec3 colour,out float height,out float rough){${glsl}}
  void main(){vec3 c;float h,k;surface(st,c,h,k);outA=vec4(max(c,vec3(0.)),clamp(h,0.,1.));outB=vec4(h,k,0.,1.);}`
  })
  jobs.push({ material, size, passes, layer, slope: (relief * size) / metres })
  return {
    maps,
    metres,
    dispose() {
      targets.forEach(t => t.dispose())
    }
  }
}

export function startBakes(r) {
  if (!jobs.length) return
  const list = jobs,
    scene = new T.Scene(),
    plane = new T.PlaneGeometry(2, 2),
    before = r.getRenderTarget()
  jobs = []
  for (const j of list) {
    const m = new T.Mesh(plane, j.material)
    m.frustumCulled = false
    scene.add(m)
  }
  r.setRenderTarget(deepTarget(list[0].size))
  const ready = r.compileAsync(scene, new T.Camera())
  r.setRenderTarget(before)
  started.push({ list, ready })
}

export async function finishBakes(r) {
  startBakes(r)
  packer ??= [0, 1].map(
    i =>
      new T.ShaderMaterial({
        vertexShader,
        depthTest: false,
        depthWrite: false,
        defines: { PASS: i },
        uniforms: { a: { value: null }, b: { value: null }, slope: { value: 1 } },
        fragmentShader: `uniform sampler2D a,b;uniform float slope;
  void main(){
   ivec2 n=textureSize(b,0),p=ivec2(gl_FragCoord.xy);
   #if PASS==0
    gl_FragColor=texelFetch(a,p,0);
   #else
    vec2 k=texelFetch(b,p,0).xy;float x=texelFetch(b,ivec2((p.x+1)%n.x,p.y),0).x,y=texelFetch(b,ivec2(p.x,(p.y+1)%n.y),0).x;
    gl_FragColor=vec4(normalize(vec3((k.x-x)*slope,(k.x-y)*slope,1.))*.5+.5,clamp(k.y,.03,1.));
   #endif
  }`
      })
  )
  const quad = new FullScreenQuad(),
    previous = r.getRenderTarget()
  for (const { list, ready } of started) {
    await ready
    for (const [n, j] of list.entries()) {
      const raw = deepTarget(j.size)
      quad.material = j.material
      r.setRenderTarget(raw)
      quad.render(r)
      j.material.dispose()
      for (const [i, rt] of j.passes) {
        const q = (quad.material = packer[i])
        q.uniforms.a.value = raw.textures[0]
        q.uniforms.b.value = raw.textures[1]
        q.uniforms.slope.value = j.slope
        r.setRenderTarget(rt, j.layer)
        quad.render(r)
      }
      if (n % 6 === 5) {
        r.setRenderTarget(previous)
        await new Promise(f => setTimeout(f))
      }
    }
  }
  started = []
  r.setRenderTarget(previous)
  quad.dispose()
  deep.forEach(t => t.dispose())
  deep.clear()
  packer.forEach(m => m.dispose())
  packer = null
}

export const faults = `
  vec3 faultAt(vec2 p,vec3 at,vec2 gx,vec2 gy){
    vec3 k=textureGrad(FAULT,vec3(p*at.x,at.y),gx*at.x,gy*at.x).rgb;
    float w=k.g*.016;
    return vec3(k.r*.06-.006+w*.5*(1.-at.z),w*at.z,k.b);
  }
  float faultDepth(vec3 k,float grit,float most){
    float s=k.x+(grit-.5)*min(.0050,k.y*.85+.0004),open=1.-smoothstep(-.0011,.0006,s);
    float chip=smoothstep(.0002,.0012,k.y)*exp(-max(s,0.)*190.)*(.25+1.1*grit);
    return open*min(most,.0020+k.y*3.2)*(1.-.6*k.z)+chip*min(.0024,k.y*.55);
  }`

let grain

export function fineGrain(r) {
  return (grain ??= bake(r, {
    size: 1024,
    metres: 0.36,
    relief: 0.0011,
    only: 'normalMap',
    glsl: `
  vec3 a=cells(uv*150.,150.),b=cells(uv*330.+3.,330.),c=cells(uv*64.+9.,64.);
  float f=fb(uv*300.,300.,2),wide=fb(uv*14.,14.,4);
  float sand=smoothstep(.62,.15,a.x)*(.4+.6*a.z),fines=smoothstep(.6,.15,b.x)*b.z,
    hole=smoothstep(.34,.10,c.x+.10*(f-.5))*step(.80,c.z);
  height=.40+.34*sand+.16*fines+.14*wide-.55*hole;
  colour=vec3(0.);
  rough=clamp(.36+.26*(sand-.3)+.30*(b.z-.5)*fines+.30*(wide-.5)+.20*(f-.5)-.30*hole+.14*step(.90,a.z)*sand-.14
    *step(a.z,.10)*sand+.10,0.,1.);`
  }))
}

let worn

const wornMap = () =>
  (worn ??= bake(null, {
    size: 2048,
    metres: 1.5,
    only: 'map',
    glsl: `
  float flake=lfb(uv*4.,4.,2)*.50+lfb(uv*15.,15.,3)*.27+lfb(uv*62.,62.,3)*.15+lfb(uv*240.,240.,3)*.08;
  vec2 q=uv+vec2(0.,.012*fb(uv*4.,4.,3));
  float set=smoothstep(.40,.62,fb(vec2(uv.x*3.,uv.y*11.),3.,3));
  float line=vn(vec2(q.x*5.,q.y*300.),4096.)*.5+vn(vec2(q.x*11.+3.,q.y*620.),4096.)*.3
    +vn(vec2(q.x*3.+7.,q.y*90.),4096.)*.2;
  vec2 k=vec2(uv.x*.94+uv.y*.34,uv.y*.94-uv.x*.34);
  float mark=vn(vec2(uv.x*13.+fb(uv*6.,6.,2)*3.,uv.y*70.+fb(uv*6.+3.,6.,2)*9.),4096.)*.6+fb(uv*24.,24.,3)*.4;
  float smear=fb(vec2(uv.x*7.+2.*fb(uv*5.,5.,2),uv.y*16.),4096.,4)*.6+fb(uv*40.,40.,3)*.4;
  height=clamp((smear-.5)*2.2+.5,0.,1.);
  colour=clamp(vec3((flake-.5)*2.1+.5,(line-.5)*1.5+.5+.28*(set-.6),(mark-.5)*1.9+.5),0.,1.);
  rough=.5;`
  }))

export function dress(
  material,
  baked,
  { scale = 1, tint, dust = 0.5, turn = false, grit = 0, crack, mud = 0, wear, used } = {}
) {
  Object.assign(material, baked.maps)
  if (tint) material.color.set(tint)
  material.userData.box = true
  return triplanar(material, 1 / (baked.metres * scale), dust, turn, grit, crack, mud, wear, used)
}

export function patch(m, tag, callback) {
  const old = m.onBeforeCompile,
    key = m.customProgramCacheKey()
  m.onBeforeCompile = function (sh, r) {
    old.call(m, sh, r)
    callback(sh)
  }
  m.customProgramCacheKey = () => key + '-' + tag
  return m
}

export const worldPoint = `#include <project_vertex>
 vec4 aeP=vec4(transformed,1.);
 #ifdef USE_INSTANCING
  aeP=instanceMatrix*aeP;
 #endif
 aeWorld=(modelMatrix*aeP).xyz;`

function triplanar(m, rate, dust, turn, grit, crack, mud, wear, used) {
  if (used) {
    wornMap()
    m.defines = { ...m.defines, AE_USED: 1 }
  }
  if (wear) m.defines = { ...m.defines, AE_WEAR: wear.kind }
  if (crack) m.defines = { ...m.defines, AE_DEEP: 1 }
  if (mud) m.defines = { ...m.defines, AE_MUD: 1 }
  return patch(
    m,
    'box-uv'
      + (wear ? '-wear' + wear.kind : '')
      + (crack ? '-deep' : '')
      + (mud ? '-mud' : '')
      + (used ? '-used' : ''),
    s => {
      if (used) {
        const o = used
        Object.assign(s.uniforms, {
          aeWorn: { value: worn.maps.map },
          aeUse: { value: new T.Vector4(o.edge ?? 1, o.scuff ?? 0, o.kick ?? 0, o.foot ?? 0) },
          aeBand: { value: new T.Vector4(o.band?.[0] ?? 0.3, o.band?.[1] ?? 0.7, o.base ?? 0, o.chip ?? 1) },
          aeTouch: { value: [0, 1, 2].map(i => new T.Vector4(...(o.touch?.[i] || [0, -99, 0, 0.1]))) },
          aeFold: { value: new T.Vector4(...(o.fold || [0, 0, 0]), (o.age ?? 1) - 1) }
        })
      }
      Object.assign(s.uniforms, {
        aeRate: { value: rate },
        aeDust: { value: dust },
        aeTurn: { value: turn ? 1 : 0 },
        aeGrit: { value: grit },
        aeFine: { value: grain.maps.normalMap }
      })
      if (mud) s.uniforms.aeMud = { value: mud }
      if (wear)
        Object.assign(s.uniforms, {
          aeUnder: { value: wear.under.maps.map },
          aeUnderN: { value: wear.under.maps.normalMap },
          aeWear: {
            value: new T.Vector4(
              wear.span?.[0] ?? 0,
              wear.span?.[1] ?? 1,
              1 / wear.under.metres,
              wear.amount ?? 1
            )
          }
        })
      if (crack) {
        s.uniforms.aeCrack = { value: crack.map }
        s.uniforms.aeFault = {
          value: new T.Vector4(1 / crack.metres, crack.layer, crack.wide ?? 1, crack.deep ?? 0.02)
        }
      }
      s.vertexShader =
        'varying vec3 aeWorld;varying vec3 aeLocal,aeSide;\n#ifdef AE_DEEP\nvarying vec3 aeEye;\n#endif\n'
        + s.vertexShader.replace(
          '#include <project_vertex>',
          worldPoint
            + `
    mat3 aeM=mat3(modelMatrix);vec3 aeScale=vec3(length(aeM[0]),length(aeM[1]),length(aeM[2]));
    aeLocal=transformed*aeScale;aeSide=normal/aeScale;
    #ifdef USE_INSTANCING
     aeLocal=(instanceMatrix*vec4(transformed,1.)).xyz;
    #endif
    #ifdef AE_DEEP
     aeEye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz*aeScale-aeLocal;
    #endif`
        )
      s.fragmentShader =
        `uniform float aeRate,aeDust,aeTurn,aeGrit;uniform sampler2D aeFine;varying vec3 aeWorld;varying vec3 aeLocal,aeSide;
  #ifdef AE_MUD
   uniform float aeMud;
  #endif
  #ifdef AE_USED
   uniform sampler2D aeWorn;uniform vec4 aeUse,aeBand,aeTouch[3];uniform vec4 aeFold;
  #endif
  #ifdef AE_WEAR
   uniform sampler2D aeUnder,aeUnderN;uniform vec4 aeWear;
  #endif
  #ifdef AE_DEEP
   varying vec3 aeEye;uniform mediump sampler2DArray aeCrack;uniform vec4 aeFault;
   #define FAULT aeCrack
   ${faults}
  #endif
  `
        + s.fragmentShader
          .replace(
            '#include <map_fragment>',
            `
  vec3 aeN=abs(aeSide);
  bool aeTop=aeN.y>max(aeN.x,aeN.z),aeEnd=aeN.x>aeN.z;
  vec2 aeP=aeTop?aeLocal.xz:aeEnd?aeLocal.zy:aeLocal.xy;
  vec2 aeGx=dFdx(aeP),aeGy=dFdy(aeP),aeLean=vec2(0.);
  float aeSunk=0.,aeLoam=0.;
#ifdef AE_DEEP
  float aeFar=length(aeEye),aePx=max(length(aeGx),length(aeGy));
  if(aePx<.05){
    vec2 across=aeTop?aeEye.xz:aeEnd?aeEye.zy:aeEye.xy;
    float into=abs(aeTop?aeEye.y:aeEnd?aeEye.x:aeEye.z);
    vec2 slant=across/max(into,.22*aeFar),q=aeP;
    vec3 at=aeFault.xyz;
    vec3 k=faultAt(q,at,aeGx,aeGy);
#define AE_G(p) textureGrad(aeFine,(p)*2.78,aeGx*2.78,aeGy*2.78).a
    if(aeFar<8.&&k.x<length(slant)*aeFault.w+.004){
      float z=0.;
      for(int i=0;i<20;i++){
        k=faultAt(q,at,aeGx,aeGy);
        float h=faultDepth(k,AE_G(q),aeFault.w);
        if(z>=h)break;
        z+=max(.0007,(h-z)*.30);
        z=min(z,h+.0007);
        if(h<=z)break;
        q=aeP-slant*z;
      }
    }
    aeP=q;
    float g0=AE_G(q),h0=faultDepth(k,g0,aeFault.w),e=max(.0010,aePx*.7);
    if(k.x<.03){
      vec2 qx=q+vec2(e,0.),qy=q+vec2(0.,e);
      aeLean=vec2(faultDepth(faultAt(qx,at,aeGx,aeGy),AE_G(qx),aeFault.w)-h0,
        faultDepth(faultAt(qy,at,aeGx,aeGy),AE_G(qy),aeFault.w)-h0)/e;
      aeLean=clamp(aeLean,-2.2,2.2);
    }
    aeSunk=h0*clamp(k.y*2./aePx+.15,0.,1.);
    aeLoam=k.z;
  }
#endif
  vec2 aeUv=aeP*aeRate,aeUx=aeGx*aeRate,aeUy=aeGy*aeRate;
  if(aeTurn>.5){
    aeUv=aeUv.yx;
    aeUx=aeUx.yx;
    aeUy=aeUy.yx;
  }
  aeUv+=vMapUv;
  vec4 aeC=textureGrad(map,aeUv,aeUx,aeUy);
#ifdef AE_DEEP
  vec2 aeUw=aeUv+vec2(.43,.29);
  vec4 aeC2=textureGrad(map,aeUw,aeUx,aeUy);
  float aeSwap=smoothstep(.44,.56,.5+.30*sin(aeP.x*.83+1.9*sin(aeP.y*.71+1.))+.22
    *sin(aeP.y*1.31-aeP.x*.47+2.*sin(aeP.x*.39))+.35*(aeC.a-aeC2.a));
  aeC=mix(aeC,aeC2,aeSwap);
#endif
#ifdef AE_WEAR
#define AE_N(s,o) (textureGrad(aeFine,aeP*(s)+(o),aeGx*(s),aeGy*(s)).a-.46)
  float aeFail=0.,aeHalo=0.;
  {
    float big=AE_N(.13,.1)+.8*AE_N(.33,.5),mid=AE_N(1.1,.2),tiny=AE_N(3.9,.8),y=aeP.y,src=0.,stain=0.;
    vec2 rs=vec2(1.3,.045),rt=vec2(3.7,.10);
    float run=.6*textureGrad(aeFine,aeP*rs+.3,aeGx*rs,aeGy*rs).a+.4
      *textureGrad(aeFine,aeP*rt+.7,aeGx*rt,aeGy*rt).a;
    run=smoothstep(.44,.62,run);
#if AE_WEAR==1
    src=.60*smoothstep(.60,.18,y)+.42*smoothstep(4.05,4.66,y)+.10*smoothstep(1.5,1.24,y)*step(1.,y);
    stain=run*(.75*smoothstep(2.6,4.6,y)+.55*smoothstep(1.0,.3,y));
#elif AE_WEAR==2
    float up=y-aeWear.x,down=aeWear.y-y;
    src=.62*smoothstep(.20,.01,up)+.40*smoothstep(.13,.0,down)+.10*run*smoothstep(.0,.5,down);
    stain=run*(1.-.45*smoothstep(.1,.9,down));
#else
    vec2 g=aeLocal.xz/vec2(2.9,2.3),c=floor(g);
    float d=9.,pick=0.;
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
      vec2 q=c+vec2(i,j);
      vec3 h=fract(sin(vec3(dot(q,vec2(12.98,78.23)),dot(q,vec2(39.34,11.13)),dot(q,vec2(73.15,52.23))))
        *43758.5);
      if(h.z>.52)continue;
      float R=.30+1.5*h.z,e=length((g-q-.15-.7*h.xy)*vec2(2.9,2.3)*vec2(.8,1.2))-R;
      if(e<d){
        d=e;
        pick=h.x;
      }
    }
    d+=1.5*big+.5*mid;
    src=.75*smoothstep(.05,-.45,d);
    stain=.85*smoothstep(.10,-.05,d)*(1.-.45*smoothstep(-.02,-.30,d))+.6*smoothstep(.035,.0,abs(d-.06));
#endif
    float f=src*aeWear.w+1.45*big+.75*mid+.55*tiny;
    aeFail=smoothstep(.50,.53,f);
    aeHalo=smoothstep(.26,.50,f)*(1.-aeFail);
    aeC.rgb*=mix(vec3(1.),vec3(.60,.45,.32),clamp(stain,0.,1.)*.62);
    aeC.rgb=mix(aeC.rgb,aeC.rgb*vec3(.72,.50,.33),aeHalo*.55);
    vec4 u=textureGrad(aeUnder,aeP*aeWear.z,aeGx*aeWear.z,aeGy*aeWear.z);
    aeC=mix(aeC,vec4(u.rgb*(1.-.35*smoothstep(.62,.52,f)),AE_WEAR==3?.60:.10),aeFail);
  }
#endif
#ifdef AE_USED
  float aeRub=0.,aeGrease=0.,aeBare=0.,aeHand=0.;
  vec3 aeInk=vec3(.030,.028,.027);
  {
    vec4 w=textureGrad(aeWorn,aeP*.667+vMapUv,aeGx*.667,aeGy*.667),W;
    {
      vec2 r=aeTop?aeLocal.xz:vec2(aeLocal.x+aeLocal.z,aeLocal.y),rx=dFdx(r),ry=dFdy(r);
      W=textureGrad(aeWorn,r*.19+vMapUv*3.,rx*.19,ry*.19);
      w.gb=textureGrad(aeWorn,r*.667+vMapUv,rx*.667,ry*.667).gb;
    }
    float y=aeLocal.y,u=W.r-.5;
    vec3 nx=dFdx(aeSide),ny=dFdy(aeSide),px=dFdx(aeLocal),py=dFdy(aeLocal);
    float l2=max(dot(px,px)+dot(py,py),1e-10);
    float edge=smoothstep(28.,120.,(dot(nx,px)+dot(ny,py))/l2)*(1.-smoothstep(.0025,.008,sqrt(l2)));
    float band=smoothstep(aeBand.x-.08,aeBand.x+.08,y+.10*u)*smoothstep(aeBand.y+.08,aeBand.y-.08,y+.10*u),
      low=smoothstep(aeBand.z+.36,aeBand.z+.03,y);
    float hit=band*smoothstep(.30,.62,W.b),gouge=hit*smoothstep(.70,.76,w.g);
    for(int i=0;i<3;i++){
      vec3 d=(mix(aeLocal,abs(aeLocal),aeFold.xyz)-aeTouch[i].xyz)/aeTouch[i].w;
      aeHand=max(aeHand,exp(-1.6*dot(d,d)));
    }
    float loss=aeUse.x*edge*.34+aeUse.y*hit*.16+aeUse.w*.34*smoothstep(aeBand.z+.22,aeBand.z,y)+.10*aeHand+.62
      *(w.r-.5)+.34*u+.20*aeFold.w;
    aeBare=max(smoothstep(.300,.306,loss),gouge*min(1.,aeUse.y))*aeBand.w;
    float primer=smoothstep(.272,.278,loss)*(1.-aeBare)*aeBand.w;
    vec3 steel=mix(vec3(.225,.205,.185),vec3(.150,.066,.030),
      smoothstep(.30,.60,w.a+.4*u+.5*smoothstep(aeBand.z+.3,aeBand.z,y)-.25*gouge)*smoothstep(0.,.4,aeUse.w));
    aeC.rgb=mix(aeC.rgb,aeC.rgb*vec3(.74,.54,.38),smoothstep(.16,.27,loss)*.40*aeBand.w);
    aeC=mix(aeC,vec4(.30,.275,.245,.30),primer);
    aeC=mix(aeC,vec4(steel*(.70+.6*w.b),.12),aeBare);
    aeRub=aeUse.y*hit*smoothstep(.46,.66,W.g+.25*(w.g-.5))*(.45+.55*smoothstep(.40,.60,w.g))*(1.-.6*aeBare);
    aeInk=mix(aeInk,vec3(.115,.030,.022),smoothstep(.55,.60,W.a)*step(1.,aeUse.y));
    aeRub=max(aeRub,aeUse.z*low*smoothstep(.60,.76,w.b+.35*u)*.8);
    aeGrease=aeHand*smoothstep(.15,.75,w.a+.3*aeHand);
  }
#endif
  diffuseColor.rgb=aeC.rgb*mix(vec3(1.),diffuseColor.rgb,max(step(.01,aeGrit),smoothstep(.42,.54,aeC.a)));
  float aeRaw=max(aeGrit,1.-smoothstep(.22,.42,aeC.a));
  vec4 aeF=textureGrad(aeFine,aeP*2.78,aeGx*2.78,aeGy*2.78),
    aeF2=textureGrad(aeFine,aeP.yx*.83+.3,aeGx.yx*.83,aeGy.yx*.83);
  diffuseColor.rgb*=1.+aeRaw*(1.15*(aeF.a-.46)+.45*(aeF2.a-.46));
  float aeBlot=texture2D(map,aeUv*.31+.4).a;
  float aeFilm=aeDust*clamp(.62*smoothstep(.62,.02,aeWorld.y+.35*(aeBlot-.5))+.34
    *smoothstep(.45,.95,aeSide.y/max(length(aeSide),1e-4))*(.5+aeBlot),0.,.85);
  vec3 aeSoil=vec3(.205,.150,.105);
#ifdef AE_MUD
  vec2 aeA=vec2(.30,.16),aeB=vec2(.95,.55);
  float drift=textureGrad(aeFine,aeP*aeA,aeGx*aeA,aeGy*aeA).a+.6
    *textureGrad(aeFine,aeP*aeB+.4,aeGx*aeB,aeGy*aeB).a,
    spot=textureGrad(aeFine,aeP*1.31+.2,aeGx*1.31,aeGy*1.31).a;
  float low=smoothstep(.98,.34,aeWorld.y+.55*(drift-.74));
  aeFilm=max(aeFilm,aeMud*clamp(low*(.45+.55*smoothstep(.40,.60,spot+.35*low)),0.,.9));
  aeSoil=mix(aeSoil,vec3(.300,.222,.155),low);
#endif
#ifdef AE_USED
  diffuseColor.rgb=mix(diffuseColor.rgb,aeInk,aeRub*.80);
  diffuseColor.rgb*=mix(vec3(1.),vec3(.52,.42,.31),aeGrease*.70);
#endif
  diffuseColor.rgb=mix(diffuseColor.rgb,aeSoil,aeFilm);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.105,.082,.060),aeLoam*smoothstep(.001,.004,aeSunk)*.7)
    *mix(1.,exp(-aeSunk*210.),.94);`
          )
          .replace(
            '#include <clearcoat_normal_fragment_maps>',
            '#include <clearcoat_normal_fragment_maps>\n#ifdef USE_CLEARCOAT\n clearcoatNormal=normalize(mix(clearcoatNormal,normal,.30));\n#endif'
          )
          .replace(
            '#include <roughnessmap_fragment>',
            'float roughnessFactor=mix(roughness*textureGrad(normalMap,aeUv,aeUx,aeUy).a,.92,max(aeFilm,smoothstep(.0004,.002,aeSunk)));\n#ifdef AE_WEAR\n roughnessFactor=mix(roughnessFactor,.90,aeFail);\n#endif\n#ifdef AE_USED\n roughnessFactor=mix(mix(mix(roughnessFactor,.80,aeBare),.50,aeRub*.7),.30,aeGrease*.55);\n#endif\n'
          )
          .replace(
            '#include <metalnessmap_fragment>',
            'float aeSound=smoothstep(.22,.46,aeC.a);float metalnessFactor=metalness*(1.-aeFilm)*mix(.15,1.,aeSound);'
          )
          .replace(
            '#include <lights_physical_fragment>',
            '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\n material.clearcoat*=aeSound*(1.-aeFilm);material.clearcoatRoughness=clamp(material.clearcoatRoughness+.55*smoothstep(.36,.52,roughnessFactor),.03,.7);\n#endif'
          )
          .replace(
            '#include <normal_fragment_maps>',
            `
    {vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);vec2 a0=aeUx,a1=aeUy;
     vec3 q1p=cross(q1,normal),q0p=cross(normal,q0);
     vec3 tan0=q1p*a0.x+q0p*a1.x,bit0=q1p*a0.y+q0p*a1.y;
     float det=max(dot(tan0,tan0),dot(bit0,bit0));float inv=det==0.?0.:inversesqrt(det);
     vec3 n1=textureGrad(normalMap,aeUv,aeUx,aeUy).xyz*2.-1.;
     #ifdef AE_DEEP
      n1=mix(n1,textureGrad(normalMap,aeUw,aeUx,aeUy).xyz*2.-1.,aeSwap);
     #endif
     #ifdef AE_WEAR
      n1=mix(n1,textureGrad(aeUnderN,aeP*aeWear.z,aeGx*aeWear.z,aeGy*aeWear.z).xyz*2.-1.,aeFail);
     #endif
     n1.xy*=normalScale;
     vec2 more=(aeF.xy*2.-1.)*aeRaw*.75+(aeF2.xy*2.-1.)*aeRaw*.35+aeLean;if(aeTurn>.5)more=more.yx;n1.xy+=more*max(n1.z,.3);
     normal=normalize(mat3(tan0*inv,bit0*inv,normal)*n1);}`
          )
    }
  )
}
