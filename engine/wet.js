import * as T from 'three'
import { patch, worldPoint, noise } from './surfaces.js'
import { FIRE } from './pipeline.js'

export function wetFloor(A, material, { height = 0, mask }) {
  const { renderer: r, cam, scene } = A
  const rt = new T.WebGLRenderTarget(4, 4, {
    type: T.HalfFloatType,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
    depthBuffer: true
  })
  A.gpuTargets.add(rt)
  const eye = new T.PerspectiveCamera(),
    matrix = new T.Matrix4(),
    clip = new T.Vector4(),
    plane = new T.Plane(),
    q = new T.Vector4()
  const u = {
    mirror: { value: rt.texture },
    mirrorMatrix: { value: matrix },
    wetness: { value: 1 },
    puddles: { value: 0.5 },
    ripple: { value: new T.Vector4(0, 0, -1, 0) },
    wetClock: { value: 0 }
  }
  const hidden = []
  const look = new T.Vector3(),
    up = new T.Vector3()
  A.settings.push([
    'Wet ground',
    ['wetness', 'Damp asphalt', 0, 1, 0.01, 0.62],
    ['puddles', 'Puddles', 0, 1, 0.01, 0.56],
    ['reflection', 'Reflections', 0, 1.5, 0.02, 1]
  ])
  A.mirrorSkip = o => hidden.push(o)
  A.mirrorPass = () => {
    const c = A.cfg
    u.wetness.value = c.wetness
    u.puddles.value = c.puddles
    u.wetClock.value = A.time
    if (cam.position.y <= height + 0.01 || c.reflection <= 0 || c.wetness + c.puddles <= 0) {
      u.reflection.value = 0
      return
    }
    u.reflection.value = c.reflection
    const part = A.indoors?.(cam.position) ? 0.25 : 0.5,
      w = Math.ceil(r.domElement.width * part),
      h = Math.ceil(r.domElement.height * part)
    if (rt.width !== w || rt.height !== h) rt.setSize(w, h)
    eye.position.copy(cam.position)
    eye.position.y = 2 * height - cam.position.y
    look.set(0, 0, -1).applyQuaternion(cam.quaternion).add(cam.position)
    look.y = 2 * height - look.y
    up.set(0, 1, 0).applyQuaternion(cam.quaternion)
    up.y *= -1
    eye.up.copy(up)
    eye.lookAt(look)
    eye.near = cam.near
    eye.far = cam.far
    eye.projectionMatrix.copy(cam.projectionMatrix)
    eye.updateMatrixWorld()
    matrix
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(eye.projectionMatrix)
      .multiply(eye.matrixWorldInverse)
    plane.setComponents(0, 1, 0, -height + 0.004).applyMatrix4(eye.matrixWorldInverse)
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant)
    const p = eye.projectionMatrix,
      e = p.elements
    q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14])
    clip.multiplyScalar(2 / clip.dot(q))
    e[2] = clip.x
    e[6] = clip.y
    e[10] = clip.z + 1
    e[14] = clip.w
    eye.projectionMatrixInverse.copy(p).invert()
    const shown = hidden.map(o => o.visible)
    hidden.forEach(o => (o.visible = false))
    const sh = r.shadowMap.autoUpdate
    r.shadowMap.autoUpdate = false
    try {
      A.briefLight(true)
      eye.layers.set(0)
      A.person?.inMirror(eye)
      if (A.fire?.active) {
        A.fire.mirror()
        eye.layers.enable(FIRE)
      }
      r.setRenderTarget(rt)
      r.render(scene, eye)
    } finally {
      A.briefLight(false)
      r.setRenderTarget(null)
      r.shadowMap.autoUpdate = sh
      hidden.forEach((o, i) => (o.visible = shown[i]))
      A.person?.offMirror()
    }
  }
  u.reflection = { value: 1 }
  A.floorWater = on => {
    u.reflection.value = on ? A.cfg.reflection : 0
  }
  A.ripple = (p, age) => u.ripple.value.set(p.x, p.z, age, 1)
  patch(material, 'wet-floor', s => {
    Object.assign(s.uniforms, u)
    if (!s.vertexShader.includes('varying vec3 aeWorld'))
      s.vertexShader =
        'varying vec3 aeWorld;\n' + s.vertexShader.replace('#include <project_vertex>', worldPoint)
    const head = s.fragmentShader.includes('varying vec3 aeWorld') ? '' : 'varying vec3 aeWorld;\n'
    s.fragmentShader =
      head
      + `uniform sampler2D mirror;uniform mat4 mirrorMatrix;uniform float wetness,puddles,reflection,wetClock;uniform vec4 ripple;
  ${noise}
  float pool=0.,damp=0.;vec2 waves=vec2(0.);
  ${mask}
  `
      + s.fragmentShader
        .replace(
          '#include <normal_fragment_maps>',
          '#include <normal_fragment_maps>\n'
            + `
   {
    vec2 w=poolMask(aeWorld.xz);pool=w.x;damp=w.y;
    diffuseColor.rgb*=mix(1.,.50,max(damp*.72,pool));
    roughnessFactor=mix(mix(roughnessFactor,.34,damp*.75),.035,pool);
    vec2 p=aeWorld.xz;float t=wetClock;
    waves=.0045*vec2(cos(p.x*9.+p.y*3.+t*1.9)+cos(p.y*13.-p.x*5.-t*2.3),cos(p.y*8.-p.x*4.+t*1.6)+cos(p.x*15.+p.y*6.+t*2.7));
    vec2 out2=p-ripple.xy;float far=length(out2),front=ripple.z*46.-far;out2/=max(far,.01);
    if(ripple.w>.5&&front>0.){
     float gust=vn(p*2.3+t*1.7,4096.)-.5,chop=vn(p*7.1-t*3.1,4096.)-.5;
     waves+=exp(-ripple.z*.55-far*.03)*(out2*.050*sin(front*5.2+gust*5.)+.075*vec2(gust,chop));
    }
    vec3 level=normalize((viewMatrix*vec4(waves.x,1.,waves.y,0.)).xyz);
    normal=normalize(mix(normal,level,pool*.985+(1.-pool)*damp*.35));
   }`
        )
        .replace(
          '#include <opaque_fragment>',
          `
   outgoingLight-=reflectedLight.directSpecular*pool*step(.001,reflection);
   if(reflection>0.){
    vec4 mp=mirrorMatrix*vec4(aeWorld,1.);
    vec3 nw=inverseTransformDirection(normal,viewMatrix);
    vec3 toEye=normalize(cameraPosition-aeWorld);
    float gloss=max(pool,damp*.26),sharp=mix(5.2,.95,pool);
    vec2 uv=mp.xy/mp.w+nw.xz*vec2(.42,.30)*mix(.55,1.,pool);
    vec3 seen=vec3(0.);float smear=mix(.030,.0016,pool);
    for(int i=0;i<5;i++)seen+=textureLod(mirror,clamp(uv+vec2(0.,(float(i)-2.)*smear),.001,.999),sharp).rgb;
    seen=min(seen*.2,vec3(30.));
    float f=.02+.98*pow(1.-clamp(dot(toEye,mix(vec3(0.,1.,0.),nw,.5)),0.,1.),5.);
    f=mix(f*.52,f,pool);
    outgoingLight=mix(outgoingLight,outgoingLight*(1.-f)+seen*f,gloss*reflection*step(0.,mp.w));
   }
   #include <opaque_fragment>`
        )
  })
  return u
}
