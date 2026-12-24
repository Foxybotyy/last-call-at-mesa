import * as T from 'three'

export const TILE = { denim: [24, 0.2], jersey: [15, 0.26], canvas: [11, 0.21], crease: [260, 2.3] }

const frag = `  precision highp float;
  uniform int uKind;
  uniform float uSize,uTall;
  in vec2 vU;
  out vec4 o;
  float h21(vec2 p){
    vec3 q=fract(vec3(p.xyx)*.1031);
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float tn(vec2 p,vec2 n){
    vec2 i=floor(p),f=fract(p);
    f*=f*(3.-2.*f);
#define C(a,b) h21(mod(i+vec2(a,b),n)+n*.37)
    return mix(mix(C(0,0),C(1,0),f.x),mix(C(0,1),C(1,1),f.x),f.y);
  }
  float dome(float a){
    return sqrt(max(0.,1.-a*a));
  }
  vec2 denim(vec2 p){
    vec2 n=vec2(48.,32.);
    p+=vec2(.0032,.0030)*(vec2(tn(p*vec2(48.,16.),vec2(48.,16.)),tn(p*vec2(16.,32.)+7.,vec2(16.,32.)))-.5);
    float x=p.x*n.x,y=p.y*n.y,i=floor(x),j=floor(y),a=(fract(x)-.5)*2.,b=(fract(y)-.5)*2.;
    float fat=.86+.30*tn(vec2(i,p.y*20.),vec2(48.,20.)),thin=.84+.30*tn(vec2(p.x*20.,j),vec2(20.,32.));
    float d=mod(y-.5-i+2.,4.)-2.,e=mod(x-.5-j+2.,4.)-2.;
    float w=mix(-.62,.50,smoothstep(.30,1.15,abs(d)))+.8*fat*dome(a/fat)+.07*sin(6.283*(y*1.35+a*.75))+.10
      *(tn(p*vec2(192.,64.),vec2(192.,64.))-.5);
    float f=mix(.52,-.62,smoothstep(.30,1.05,abs(e)))+.8*thin*dome(b/thin)+.07*sin(6.283*(x*1.1+b*.75))+.10
      *(tn(p*vec2(64.,192.)+3.,vec2(64.,192.))-.5);
    return vec2(max(w,f),smoothstep(-.06,.06,w-f));
  }
  vec2 jersey(vec2 p){
    vec2 n=vec2(16.,20.);
    p+=.0035*(vec2(tn(p*16.,vec2(16.)),tn(p*16.+5.,vec2(16.)))-.5);
    float x=p.x*n.x,y=p.y*n.y,i=floor(x),a=(fract(x)-.5)*2.,h=-.6,m=0.;
    for(int k=-2;k<=1;k++){
      float j=floor(y)+float(k),t=y-j;
      for(int s=-1;s<=1;s+=2){
        float z=float(s),u=clamp((t-.02)/1.42,0.,1.),c=z*mix(.13,.70,u*u*(3.-2.*u)),
          r=.36+.07*h21(vec2(i,mod(j,20.))+float(s)*3.);
        vec2 q=vec2((a-c)/r,(t-clamp(t,.02,1.44))/.42);
        float l=dot(q,q);
        if(l<1.){
          float g=sqrt(1.-l)*.9+.85*sin(3.1416*clamp(t/1.46,0.,1.))-.35+.07*sin((t*3.2+z*(a-c)*2.6)*6.283);
          if(g>h){
            h=g;
            m=.5+.5*sin(t*9.+z);
          }
        }
      }
    }
    return vec2(h,m);
  }
  vec2 canvas(vec2 p){
    vec2 n=vec2(16.);
    p+=.006*(vec2(tn(p*16.,vec2(16.)),tn(p*16.+5.,vec2(16.)))-.5);
    float x=p.x*16.,y=p.y*16.,i=floor(x),j=floor(y),a=(fract(x)-.5)*2.,b=(fract(y)-.5)*2.,
      fat=.90+.22*tn(vec2(i,p.y*8.),vec2(16.,8.)),thin=.90+.22*tn(vec2(p.x*8.,j),vec2(8.,16.));
    float w=.48*cos(3.14159*(y-.5+i))+.85*fat*dome(a/fat)+.08*sin(6.283*(y*2.3+a)),f=-.48*cos(3.14159*(x-.5+j))
      +.85*thin*dome(b/thin)+.08*sin(6.283*(x*2.3+b));
    return vec2(max(w,f),smoothstep(-.06,.06,w-f));
  }
  float gn(vec2 p,vec2 n){
    vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);
#define G(a,b) dot(vec2(cos(6.283*C(a,b)),sin(6.283*C(a,b))),f-vec2(a,b))
    return mix(mix(G(0,0),G(1,0),u.x),mix(G(0,1),G(1,1),u.x),u.y);
  }
  vec2 crease(vec2 p){
    p+=.050*vec2(gn(p*4.,vec2(4.)),gn(p*4.+2.,vec2(4.)));
    float h=0.,a=.62,s=3.;
    for(int k=0;k<4;k++){
      float g=gn(p*s+float(k)*3.,vec2(s)),r=max(0.,1.15-sqrt(g*g*7.+.045));
      h+=a*r*(.25+1.4*smoothstep(-.25,.35,gn(p*3.+float(k),vec2(3.))));
      a*=.44;
      s*=2.;
      p+=.010*vec2(gn(p*s,vec2(s)),gn(p*s+5.,vec2(s)));
    }
    return vec2(h*1.2-.3,.5);
  }
  vec2 at(vec2 p){
    return uKind==0?denim(p):uKind==1?jersey(p):uKind==2?canvas(p):crease(p);
  }
  void main(){
    float e=1./1024.;
    vec2 c=at(vU);
    float k=uTall/(2.*e*uSize);
    vec2 g=vec2(at(vU+vec2(e,0.)).x-at(vU-vec2(e,0.)).x,at(vU+vec2(0.,e)).x-at(vU-vec2(0.,e)).x)*k;
    o=vec4(.5+g/3.,c.y,clamp(.5+c.x*.36,0.,1.));
  }`

let loom = null

export function warmWeave(renderer) {
  const cam = new T.Camera(),
    scene = new T.Scene(),
    m = new T.RawShaderMaterial({
      glslVersion: T.GLSL3,
      depthTest: false,
      depthWrite: false,
      uniforms: { uKind: { value: 0 }, uSize: { value: 1 }, uTall: { value: 1 } },
      vertexShader:
        'in vec3 position;out vec2 vU;void main(){vU=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: frag
    })
  const g = new T.BufferGeometry().setAttribute(
      'position',
      new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)
    ),
    q = new T.Mesh(g, m)
  q.frustumCulled = false
  scene.add(q)
  renderer.compile(scene, cam)
  loom = { cam, scene, m, g }
}

export function weave(renderer, size = 1) {
  if (!loom) warmWeave(renderer)
  const out = {},
    { cam, scene, m, g } = loom,
    was = renderer.getRenderTarget(),
    big = renderer.capabilities.getMaxAnisotropy()
  Object.entries(TILE).forEach(([n, [w, h]], i) => {
    const t = new T.WebGLRenderTarget(512 * size, 512 * size, {
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
      magFilter: T.LinearFilter,
      wrapS: T.RepeatWrapping,
      wrapT: T.RepeatWrapping,
      anisotropy: Math.min(8, big)
    })
    m.uniforms.uKind.value = i
    m.uniforms.uSize.value = w
    m.uniforms.uTall.value = h
    renderer.setRenderTarget(t)
    renderer.render(scene, cam)
    out[n] = t.texture
  })
  renderer.setRenderTarget(was)
  g.dispose()
  m.dispose()
  loom = null
  return out
}
