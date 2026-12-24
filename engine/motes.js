import * as T from 'three'
import { fieldGLSL } from './field.js'
import { rng } from './model.js'

export function motes(A, { count = 1100, box = [13, 5.2, 13] } = {}) {
  if (A.small) return
  const r = rng(515),
    p = new Float32Array(count * 3),
    q = new Float32Array(count * 2)
  for (let i = 0; i < count; i++) {
    p.set([r() * box[0], r() * box[1], r() * box[2]], i * 3)
    q.set([r(), r()], i * 2)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(p, 3))
  g.setAttribute('seed', new T.BufferAttribute(q, 2))
  const u = { ...A.field.u, clock: { value: 0 }, amount: { value: 1 }, high: { value: 1080 } }
  const m = new T.ShaderMaterial({
    uniforms: u,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `  ${fieldGLSL}
  attribute vec2 seed;
  uniform float clock,amount,high;
  varying vec3 lit;
  void main(){
    vec3 B=vec3(${box.map(v => v.toFixed(2)).join()}),w=position+clock*vec3(.055,-.006,.03)*(.5+seed.x)+.16
      *sin(clock*vec3(.31,.23,.27)*(.6+seed.y)+seed.xyx*40.);
    vec3 o=vec3(cameraPosition.x,0.,cameraPosition.z)-vec3(.5,0.,.5)*B;
    w=o+mod(w-o,B);
    w.y=mod(w.y,B.y)+.05;
    vec4 v=viewMatrix*vec4(w,1.);
    float d=-v.z;
    lit=vec3(0.);
    gl_Position=vec4(2.,2.,2.,1.);
    gl_PointSize=1.;
    if(d<.25||length(w.xz-cameraPosition.xz)>6.4)return;
    gl_Position=projectionMatrix*v;
    if(abs(gl_Position.x)>gl_Position.w||abs(gl_Position.y)>gl_Position.w)return;
    for(int j=0;j<aeCount;j++){
      int i=aeLive[j];
      vec3 l=aeLampAt[i].xyz-w;
      float d2=dot(l,l);
      if(d2>aeLampAt[i].w)continue;
      l*=inversesqrt(d2);
      float c=dot(l,normalize(w-cameraPosition)),k=aeLampLight(i,w,l,l,d2);
      if(k>0.)lit+=aeLampRgb[i]*k*(.10+.55*pow(max(0.,.5+.5*c),4.));
    }
    float real=(.0014+.0019*seed.y*seed.y)*projectionMatrix[1][1]*.5*high/d,size=max(real,1.4);
    gl_PointSize=size*1.5;
    lit*=amount*.42*min(1.,real*real/(size*size)*2.2)*(1.-smoothstep(4.,6.4,length(w.xz-cameraPosition.xz)))
      *smoothstep(.25,.7,d);
  }`,
    fragmentShader:
      'varying vec3 lit;void main(){vec2 d=gl_PointCoord*2.-1.;float k=1.-dot(d,d);if(k<=0.)discard;gl_FragColor=vec4(lit*k,0.);}'
  })
  const o = new T.Points(g, m)
  o.frustumCulled = false
  o.name = 'Dust in the air'
  o.raycast = () => {}
  o.renderOrder = 9
  A.scene.add(o)
  A.mirrorSkip?.(o)
  ;(A.nearby ??= []).push(() => {
    u.clock.value = A.time
    u.amount.value = A.cfg.dust
    o.visible = A.cfg.dust > 0
    u.high.value = A.renderer.domElement.height
  })
}
