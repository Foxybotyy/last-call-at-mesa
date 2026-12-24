import * as T from 'three'
import { patch } from './surfaces.js'
import { mirrorView } from './mirrors.js'

export function polishedFloor(A, node, y, box, material) {
  const { cam } = A,
    view = mirrorView(A, { depth: true }),
    P = new T.Vector3(),
    N = new T.Vector3(),
    frustum = new T.Frustum(),
    pv = new T.Matrix4(),
    bounds = new T.Box3(box.min.clone(), box.max.clone())
  const u = {
    waxSeen: { value: view.rt.texture },
    waxDepth: { value: view.rt.depthTexture },
    waxMatrix: { value: view.matrix },
    waxBack: { value: view.back },
    waxOn: { value: 0 },
    waxFocal: { value: 1 },
    wax: { value: 1 }
  }
  A.settings.push(['Shop floor', ['wax', 'Floor polish', 0, 1.5, 0.02, 1]])
  A.mirrors.push({
    name: 'Shop floor',
    view,
    see() {
      const at = cam.position,
        far = Math.hypot(
          Math.max(box.min.x - at.x, 0, at.x - box.max.x),
          Math.max(box.min.z - at.z, 0, at.z - box.max.z)
        )
      u.wax.value = A.cfg.wax
      P.set(0, y, 0).applyMatrix4(node.matrixWorld)
      if (A.cfg.wax <= 0 || !A.props.get('Shop').visible || far > 13 || at.y < P.y + 0.02) {
        u.waxOn.value = 0
        return 0
      }
      frustum.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse))
      if (!frustum.intersectsBox(bounds)) {
        u.waxOn.value = 0
        return 0
      }
      N.set(0, 1, 0)
      u.waxOn.value = Math.min(1, (13 - far) / 4)
      u.waxFocal.value = cam.projectionMatrix.elements[5] * 0.5
      return A.indoors(at) || view.him(P, N) ? 2 : 4
    },
    draw() {
      const d = u.waxDepth.value
      u.waxDepth.value = null
      view.draw(P, N, 1, A.indoors(cam.position) ? 0.34 : 0.25, 0.004, u.waxSeen)
      u.waxDepth.value = d
    }
  })
  patch(material, 'waxed', s => {
    Object.assign(s.uniforms, u)
    s.fragmentShader =
      'uniform sampler2D waxSeen;uniform highp sampler2D waxDepth;uniform mat4 waxMatrix,waxBack;uniform float waxOn,waxFocal,wax;\n'
      + s.fragmentShader.replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
  if(waxOn>0.){
    vec4 m=waxMatrix*vec4(aeWorld,1.);
    vec3 nw=inverseTransformDirection(normal,viewMatrix),toEye=cameraPosition-aeWorld;
    float away=length(toEye);
    toEye/=away;
    vec2 cell=floor(aeUv*8.);
    vec2 tip=fract(sin(vec2(dot(cell,vec2(127.1,311.7)),dot(cell,vec2(269.5,183.3))))*43758.5)-.5;
    vec2 lean=nw.xz*.35+tip*.0085,size=vec2(textureSize(waxSeen,0));
    vec2 uv=m.xy/m.w+vec2(dot(lean,vec2(viewMatrix[0][0],viewMatrix[2][0])),
      dot(lean,vec2(viewMatrix[0][2],viewMatrix[2][2]))*-.8)*.9;
    vec2 q=clamp(uv,.002,.998);
    float z=texture2D(waxDepth,q).r;
    vec4 h=waxBack*vec4(q*2.-1.,z*2.-1.,1.);
    float drop=clamp(length(h.xyz/h.w-aeWorld),0.,14.);
    float dull=clamp(roughnessFactor,.16,.9),spread=(.005+.17*dull*dull)*drop/(drop+away)*waxFocal,
      px=spread*size.y;
    vec3 seen=vec3(0.);
    float lod=clamp(log2(max(px*.55,1.)),0.,6.),W=0.;
    for(int i=0;i<9;i++){
      float a=float(i)*2.39996,k=sqrt((float(i)+.2)/9.);
      vec2 o=vec2(cos(a)*size.y/size.x,sin(a)*1.7)*k*spread;
      float w=exp(-1.6*k*k);
      seen+=w*min(textureLod(waxSeen,clamp(q+o,.002,.998),lod).rgb,vec3(30.));
      W+=w;
    }
    seen/=W;
    float g=clamp(dot(nonPerturbedNormal,normalize(vViewPosition)),0.,1.),fr=(.055+.945*pow(1.-g,5.))
      *mix(1.,.34,smoothstep(.24,.62,dull));
    vec3 wet=seen*fr*wax*3.0;
    reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,wet,waxOn);
    reflectedLight.directDiffuse*=1.-.6*fr*waxOn;
    reflectedLight.indirectDiffuse*=1.-.6*fr*waxOn;
    reflectedLight.directSpecular*=1.-.85*waxOn;
  }`
      )
  })
}
