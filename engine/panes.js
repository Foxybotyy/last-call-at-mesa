import * as T from 'three'
import { patch, worldPoint } from './surfaces.js'
import { mirrorView } from './mirrors.js'

export function paneMirror(
  A,
  node,
  at,
  material,
  {
    x = [-2.6, 7],
    y = [0.6, 2.8],
    range = 34,
    one = false,
    share = 1,
    inside = false,
    lift = 1.5,
    name = 'Shop front'
  } = {}
) {
  const { cam } = A,
    view = mirrorView(A),
    P = new T.Vector3(),
    N = new T.Vector3(),
    frustum = new T.Frustum(),
    pv = new T.Matrix4(),
    box = new T.Box3()
  const u = {
    paneSeen: { value: view.rt.texture },
    paneMatrix: { value: view.matrix },
    paneOn: { value: 0 },
    paneBody: { value: new T.Vector2() }
  }
  let side = 1
  A.mirrors.push({
    name,
    view,
    see() {
      u.paneOn.value = 0
      if (A.cfg.reflection <= 0 || !A.props.get('Shop').visible || (inside && !A.indoors(cam.position)))
        return 0
      N.set(0, 0, 1).transformDirection(node.matrixWorld)
      P.set(0, 0, at).applyMatrix4(node.matrixWorld)
      const off = cam.position.clone().sub(P).dot(N),
        far = Math.abs(off)
      side = Math.sign(off) || 1
      if (far > range || (one && side < 0)) return 0
      box.makeEmpty()
      for (const X of x)
        for (const Y of y) box.expandByPoint(new T.Vector3(X, Y, at).applyMatrix4(node.matrixWorld))
      frustum.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse))
      if (!frustum.intersectsBox(box)) return 0
      u.paneOn.value = Math.min(1, (range - far) / 6)
      A.indoors(cam.position) ? u.paneBody.value.set(0.74, 4.6) : u.paneBody.value.set(0.56, 3.4)
      return far < 8 && view.him(P, N) ? 2 : 4
    },
    draw() {
      view.draw(P, N, side, A.indoors(cam.position) ? 0.36 : 0.5, 0.06, u.paneSeen)
    }
  })
  Object.assign(material, {
    blending: T.CustomBlending,
    blendSrc: T.SrcAlphaFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    blendSrcAlpha: T.ZeroFactor,
    blendDstAlpha: T.OneMinusSrcAlphaFactor
  })
  A.covering.push(material)
  patch(material, 'pane-mirror' + share, s => {
    Object.assign(s.uniforms, u)
    if (!s.vertexShader.includes('varying vec3 aeWorld'))
      s.vertexShader =
        'varying vec3 aeWorld;\n' + s.vertexShader.replace('#include <project_vertex>', worldPoint)
    s.fragmentShader =
      'varying vec3 aeWorld;uniform sampler2D paneSeen;uniform mat4 paneMatrix;uniform float paneOn;uniform vec2 paneBody;\n'
      + s.fragmentShader
        .replace(
          'float face=abs(dot(',
          `
  float him=0.;
  if(paneOn>0.){
    vec4 m=paneMatrix*vec4(aeWorld,1.);
    float sheet=floor((aeWorld.x+3.6)/1.9);
    vec2 uv=m.xy/m.w+.0035*vec2(sin(sheet*7.3),sin(sheet*4.1+1.))+.0011
      *vec2(sin(aeWorld.y*7.+aeWorld.x*2.1),sin(aeWorld.x*5.3+aeWorld.y*3.));
    vec3 seen=vec3(0.);
    vec2 px=.62/vec2(textureSize(paneSeen,0));
    for(int i=0;i<4;i++)seen+=.25
      *min(textureLod(paneSeen,clamp(uv+px*vec2(i<2?-1.:1.,(i&1)==0?-1.:1.),.001,.999),.35).rgb,vec3(9.));
    float g=abs(dot(normalize(vViewPosition),normal));
    him=smoothstep(.0,1.6,-textureLod(paneSeen,clamp(uv,.001,.999),.8).a);
    seen*=mix(${lift.toFixed(2)},1.,smoothstep(.25,1.6,dot(seen,vec3(.25,.63,.12))))*(1.+paneBody.y*him);
    reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,seen*(.080+.92*pow(1.-g,5.))*1.15
      *${share.toFixed(3)}/max(shine,.01),paneOn);
  }
  float face=abs(dot(`
        )
        .replace('coat+fres+smoke', 'coat+fres+smoke+paneBody.x*him*paneOn')
    if (!s.fragmentShader.includes('paneBody.x*him')) throw Error('Pane shader changed')
  })
}
