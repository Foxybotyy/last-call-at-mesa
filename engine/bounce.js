import * as T from 'three'

const transport = `
varying vec2 st;
uniform sampler2D depth,frame;
uniform vec2 clipPlanes,pixel,lensScale;
uniform float reach;
vec3 at(vec2 uv){
 float n=clipPlanes.x,f=clipPlanes.y;
 float z=n*f/max(n,f-textureLod(depth,uv,0.).x*(f-n));
 return vec3((uv*2.-1.)*lensScale,-1.)*z;
}
vec3 along(vec3 o,vec2 uv,vec2 d){
 vec3 a=o-at(uv-d),b=at(uv+d)-o;
 return abs(a.z)<abs(b.z)?a:b;
}
void main(){
 vec2 uv=(floor(st/pixel)+.5)*pixel;
 vec3 center=at(uv);
 float z=-center.z;
 if(z>64.){gl_FragColor=vec4(0.,0.,0.,1.);return;}
 vec3 v=cross(along(center,uv,vec2(pixel.x,0.)),along(center,uv,vec2(0.,pixel.y)));
 vec3 n=v*inversesqrt(max(dot(v,v),1.e-24));
 float phase=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 float scale=max(.00005,pixel.y*2.*lensScale.y*z);
 float range=min(reach,scale*151.);
 float rad=max(5.,range/scale);
 vec3 bounced=vec3(0.);
 float blocked=0.;
 for(int i=0;i<8;i++){
   float theta=(float(i)+phase)*.785398163;
   vec2 axis=vec2(cos(theta),sin(theta));
   float horizon=.042;
   for(int j=0;j<4;j++){
     float t=(float(j)+.6+.46*fract(phase*3.71+float(i)*.61))*.25;
     vec2 p=uv+round(axis*(1.7+rad*t*t*t))*pixel;
     if(any(lessThan(p,pixel))||any(greaterThan(p,1.-pixel)))break;
     vec3 d=at(p)-center;
     float d2=dot(d,d);
     float limit=1.-smoothstep(.014,1.,d2/(range*range));
     float altitude=clamp((dot(d,n)-.36*scale)*inversesqrt(.0000001+d2),0.,1.);
     float w=max(0.,altitude-horizon)*limit;
     if(w>.0005){
      horizon+=w;
      blocked+=w;
      vec3 rgb=max(textureLod(frame,p,0.).rgb,vec3(0.));
      bounced+=w*rgb/(1.+.57*max(max(rgb.x,rgb.y),rgb.z));
     }
   }
 }
 float fade=1.-smoothstep(28.,64.,z);
 gl_FragColor=vec4(bounced*fade*.125,clamp(1.-blocked*.125*fade,0.,1.));
}`

export const localResolve = `
uniform sampler2D transportTex;
uniform vec2 halfPixel;
uniform float bleed;
vec3 resolveBounce(vec3 inputLight,vec2 uv){
 float z=linearZ(uv);
 if(z>64.||(contacts+bleed)<.001)return inputLight;
 vec2 base=uv/halfPixel-.5;
 vec2 grid=floor(base+.5);
 vec4 gathered=vec4(0.);
 float weight=0.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
   vec2 k=grid+vec2(float(x),float(y));
   vec2 coord=(k+.5)*halfPixel;
   float zs=linearZ((floor(coord/pixel)+.5)*pixel);
   vec2 offset=k-base;
   float sep=(zs-z)/(.014+.012*z);
   float factor=exp2(-1.17*dot(offset,offset))/(1.+sep*sep*2.);
   weight+=factor;
   gathered+=textureLod(transportTex,coord,0.)*factor;
 }
 vec4 s=gathered/max(weight,.0001);
 float valid=smoothstep(.04,.52,weight);
 float shade=clamp(1.-s.a,0.,.82);
 float y=dot(inputLight,vec3(.2126,.7152,.0722));
 float vis=exp2(-3.48*contacts*shade/(1.+.9*y));
 vec3 fill=s.rgb*clamp(.035+inputLight*1.28,vec3(.035),vec3(.78));
 return mix(inputLight,inputLight*vis+fill*bleed*.76,valid);
}`

export function makeBounce(A, ortho, vertexShader, u) {
  const { renderer: r, cam } = A
  const buffer = new T.WebGLRenderTarget(2, 2, {
    depthBuffer: false,
    type: r.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType
  })
  A.gpuTargets.add(buffer)
  const s = new T.Scene()
  Object.assign(u, {
    transportTex: { value: buffer.texture },
    halfPixel: { value: new T.Vector2() },
    lensScale: { value: new T.Vector2() },
    reach: { value: 1 },
    bleed: { value: 1 }
  })
  const params = {}
  for (const key of ['depth', 'frame', 'clipPlanes', 'pixel', 'lensScale', 'reach']) params[key] = u[key]
  const mat = new T.ShaderMaterial({
    uniforms: params,
    vertexShader,
    fragmentShader: transport,
    depthTest: false,
    depthWrite: false
  })
  s.add(new T.Mesh(new T.PlaneGeometry(2, 2), mat))
  A.indirectPass = () => {
    const { width: w, height: h } = r.domElement
    const p = cam.projectionMatrix.elements
    u.lensScale.value.set(1 / p[0], 1 / p[5])
    u.bleed.value = A.cfg.bleed
    u.reach.value = A.cfg.reach
    buffer.setSize(Math.ceil(w * 0.5), Math.ceil(h * 0.5))
    u.halfPixel.value.set(1 / buffer.width, 1 / buffer.height)
    if (A.cfg.contacts + A.cfg.bleed > 0.001) {
      r.setRenderTarget(buffer)
      r.render(s, ortho)
    }
  }
  A.warmBounce = () => r.compileAsync(s, ortho)
}
