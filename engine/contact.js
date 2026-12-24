import * as T from 'three'

const look = `
  varying vec2 st;
  uniform sampler2D depth;
  uniform vec2 clipPlanes,pixel,lensScale;
  vec3 at(vec2 uv){
    float n=clipPlanes.x,f=clipPlanes.y,z=n*f/max(n,f-textureLod(depth,uv,0.).x*(f-n));
    return vec3((uv*2.-1.)*lensScale,-1.)*z;
  }
  vec3 along(vec3 o,vec2 uv,vec2 d){
    vec3 a=o-at(uv-d),b=at(uv+d)-o;
    return abs(a.z)<abs(b.z)?a:b;
  }
  void main(){
    vec3 o=at(st);
    float z=-o.z;
    if(z>45.){
      gl_FragColor=vec4(0.);
      return;
    }
    vec3 v=cross(along(o,st,vec2(pixel.x,0.)),along(o,st,vec2(0.,pixel.y)));
    vec3 n=v*inversesqrt(max(dot(v,v),1e-24));
    float unit=pixel.y*2.*lensScale.y*z,R=clamp(7.*unit,.055,.34);
    ivec2 c=ivec2(gl_FragCoord.xy)&3;
    float turn=float((c.x*5+c.y*11+((c.x^c.y)&1)*8)&15)/16.,sum=0.;
    for(int i=0;i<8;i++){
      float r=pow((float(i)+.35+.6*fract(turn*7.))/8.,.8),a=(float(i)*2.39996)+turn*6.2831853;
      vec3 d=at(st+vec2(cos(a),sin(a))*r*(R/unit)*pixel)-o;
      float l=length(d);
      sum+=max(0.,dot(d,n)/max(l,1e-5)-.10-.55*unit/max(l,1e-5))*(1.-smoothstep(R*.35,R*1.5,l));
    }
    gl_FragColor=vec4(clamp(sum*.30,0.,1.)*(1.-smoothstep(25.,45.,z)));
  }`

export const contactResolve = `
  uniform sampler2D lineTex;
  uniform float lineGain;
  float contactLine(vec2 uv,float z){
    if(lineGain<.01||z>45.)return 1.;
    float s=0.,w=.0001;
    for(int i=0;i<4;i++){
      vec2 q=uv+(vec2(i&1,i>>1)*2.-.5)*pixel;
      float k=1./(1.+pow((linearZ(q)-z)/(.006+.006*z),2.));
      s+=textureLod(lineTex,q,0.).r*k;
      w+=k;
    }
    return exp2(-4.7*lineGain*s/w);
  }`

export function contact(A, ortho, vertexShader, u) {
  const { renderer: r } = A,
    rt = new T.WebGLRenderTarget(2, 2, { depthBuffer: false, format: T.RedFormat, type: T.UnsignedByteType }),
    s = new T.Scene(),
    share = {}
  for (const k of ['depth', 'clipPlanes', 'pixel', 'lensScale']) share[k] = u[k]
  A.gpuTargets.add(rt)
  Object.assign(u, { lineTex: { value: rt.texture }, lineGain: { value: 1 } })
  s.add(
    new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms: share,
        vertexShader,
        fragmentShader: look,
        depthTest: false,
        depthWrite: false
      })
    )
  )
  A.contactPass = () => {
    u.lineGain.value = A.cfg.line
    if (A.cfg.line < 0.01) return
    const { width: w, height: h } = r.domElement
    if (rt.width !== w || rt.height !== h) rt.setSize(w, h)
    r.setRenderTarget(rt)
    r.render(s, ortho)
  }
  A.warmContact = () => r.compileAsync(s, ortho)
}
