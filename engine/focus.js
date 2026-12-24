import * as T from 'three'

const lens = `
uniform sampler2D depth,focus;uniform vec2 clipPlanes;uniform float opening,closeUp;
float farOf(vec2 uv){float n=clipPlanes.x,f=clipPlanes.y;return n*f/max(n,f-textureLod(depth,uv,0.).x*(f-n));}
float blurOf(float z,float s){float r=opening*(1./s-1./max(z,.05));return clamp(r<0.?r*closeUp:r,-15.,15.);}
`

const measure = `
  varying vec2 st;
  uniform sampler2D depth,last;
  uniform vec2 clipPlanes;
  uniform float ease,fixedAt;
  void main(){
    float n=clipPlanes.x,f=clipPlanes.y,s=0.,w=0.;
    for(int i=0;i<7;i++)for(int j=0;j<7;j++){
      vec2 o=(vec2(i,j)-3.)/3.;
      float k=exp(-1.6*dot(o,o));
      s+=k*(f-textureLod(depth,.5+o*vec2(.035,.055),0.).x*(f-n))/(n*f);
      w+=k;
    }
    float goal=fixedAt>0.?1./fixedAt:clamp(s/w,.004,3.5);
    gl_FragColor=vec4(mix(textureLod(last,vec2(.5),0.).x,goal,ease));
  }`

const shrink =
  lens
  + `
  varying vec2 st;
  uniform sampler2D frame;
  uniform vec2 pixel;
  void main(){
    float s=1./textureLod(focus,vec2(.5),0.).x;
    vec4 c=vec4(0.);
    float w=0.,b=99.;
    for(int i=0;i<4;i++){
      vec2 uv=st+(vec2(i&1,i>>1)-.5)*pixel;
      float r=blurOf(farOf(uv),s);
      vec3 v=min(textureLod(frame,uv,0.).rgb,vec3(40.));
      float k=1./(1.+.25*max(v.r,max(v.g,v.b)));
      c.rgb+=v*k;
      w+=k;
      if(abs(r)<abs(b)||r<-1.)b=r;
    }
    gl_FragColor=vec4(c.rgb/w,b*.5);
  }`

const gather = `
  varying vec2 st;
  uniform sampler2D small;
  uniform vec2 halfPixel;
  void main(){
    vec4 c=textureLod(small,st,0.);
    float mine=abs(c.a),turn=6.2831853*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),
      R=7.5;
    vec3 sum=c.rgb;
    float tot=1.,near=0.;
    for(int i=0;i<26;i++){
      float r=R*sqrt((float(i)+.6)/26.),a=float(i)*2.39996+turn;
      vec4 s=textureLod(small,st+vec2(cos(a),sin(a))*r*halfPixel,0.);
      float size=abs(s.a);
      if(s.a>c.a)size=min(size,mine*1.6);
      float m=smoothstep(r-.7,r+.7,size);
      sum+=s.rgb*m;
      tot+=m;
      if(s.a<0.)near+=m*(26./(max(size*size,1.)*.4622));
    }
    gl_FragColor=vec4(sum/tot,max(mine,min(near/26.,1.)*2.5));
  }`

const blend =
  lens
  + `
varying vec2 st;uniform sampler2D frame,soft;uniform vec2 halfPixel;
void main(){
 vec4 b=vec4(0.);for(int i=0;i<4;i++)b+=.25*textureLod(soft,st+(vec2(i&1,i>>1)*2.-1.)*halfPixel,0.);
 float own=abs(blurOf(farOf(st),1./textureLod(focus,vec2(.5),0.).x));
 gl_FragColor=vec4(mix(textureLod(frame,st,0.).rgb,b.rgb,smoothstep(.7,2.0,max(own,b.a>own?b.a*1.4-.6:0.))),1.);
}`

export function focusing(A, ortho, vertexShader, lit, u, f) {
  const { renderer: r, cam } = A,
    make = (type = T.HalfFloatType) => new T.WebGLRenderTarget(2, 2, { type, depthBuffer: false }),
    half = make(),
    disc = make(),
    out = make(),
    spot = [0, 1].map(() => new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false }))
  for (const t of [half, disc, out]) A.gpuTargets.add(t)
  const val = v => ({ value: v }),
    k = {
      focus: val(null),
      last: val(null),
      opening: val(0),
      closeUp: val(1),
      ease: val(1),
      fixedAt: val(0),
      halfPixel: val(new T.Vector2()),
      small: val(half.texture),
      soft: val(disc.texture),
      frame: val(lit.texture),
      depth: u.depth,
      clipPlanes: u.clipPlanes,
      pixel: u.pixel
    },
    plane = new T.PlaneGeometry(2, 2)
  const pass = fragmentShader => {
      const s = new T.Scene()
      s.add(
        new T.Mesh(
          plane,
          new T.ShaderMaterial({
            vertexShader,
            fragmentShader,
            uniforms: k,
            depthTest: false,
            depthWrite: false
          })
        )
      )
      return s
    },
    P = [measure, shrink, gather, blend].map(pass)
  let clock = null
  A.resetFocus = () => {
    clock = null
  }
  A.focusPass = () => {
    const c = A.cfg
    f.frame.value = lit.texture
    if (c.blur <= 0 || A.small) return
    const w = lit.width,
      h = lit.height,
      W = Math.ceil(w / 2),
      H = Math.ceil(h / 2)
    if (half.width !== W || half.height !== H || out.width !== w) {
      half.setSize(W, H)
      disc.setSize(W, H)
      out.setSize(w, h)
      k.halfPixel.value.set(1 / W, 1 / H)
    }
    const focal = 0.012 / Math.tan((cam.fov * Math.PI) / 360)
    k.opening.value = ((c.blur * focal * focal) / (2 * 2.8) / 0.024) * h
    const dt = clock === null ? 9 : Math.min(0.2, Math.abs(A.time - clock))
    k.ease.value = clock === null ? 1 : 1 - Math.exp(-dt * 7)
    clock = A.time
    const you = A.person?.root.visible && A.playing ? A.person.S : null
    k.fixedAt.value = c.focusAt || (you?.raise > 0.5 ? 0.5 : 0)
    k.closeUp.value = you ? 0.3 : 1
    const go = (s, t) => {
      r.setRenderTarget(t)
      r.render(s, ortho)
    }
    k.last.value = spot[0].texture
    go(P[0], spot[1])
    spot.reverse()
    k.focus.value = spot[0].texture
    go(P[1], half)
    go(P[2], disc)
    go(P[3], out)
    f.frame.value = out.texture
  }
  A.warmFocus = () => Promise.all(P.map(s => r.compileAsync(s, ortho)))
}
