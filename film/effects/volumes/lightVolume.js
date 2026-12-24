import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

const GRID = [48, 40, 36]

const voxelVertex = `
varying vec3 vSurface,vEye;
varying vec4 vClip;
void main(){
  vSurface=vEye=vec3(0.);
  vClip=gl_Position=vec4(position.xy,0.,1.);
}`

const gatherFragment = `
precision highp sampler3D;
uniform sampler3D density;
uniform vec3 grid,gridLow,gridSize,sunDir;
uniform float layer;
vec4 at(vec3 p){
  vec3 q=(p-gridLow)/gridSize;
  vec3 inside=step(vec3(0.),q)*step(q,vec3(1.));
  return texture(density,q)*inside.x*inside.y*inside.z;
}
float thickness(vec3 p,vec3 d,float first,float growth){
  float sum=0.,step=first,far=0.;
  for(int i=0;i<9;i++){
    sum+=at(p+d*(far+.5*step)).r*step;
    far+=step;step*=growth;
  }
  return sum;
}
void main(){
  vec3 p=gridLow+gridSize*vec3(gl_FragCoord.xy,layer+.5)/grid;
  float sun=thickness(p,sunDir,.052,1.24);
  float sky=.32*exp(-.55*thickness(p,vec3(0.,1.,0.),.07,1.25));
  for(int i=0;i<4;i++){
    float a=float(i)*1.5708+.6;
    sky+=.17*exp(-.55*thickness(p,vec3(.78*cos(a),.62,.78*sin(a)),.07,1.25));
  }
  vec3 glow=vec3(0.);
  for(int i=0;i<14;i++){
    float y=1.-2.*(float(i)+.5)/14.,a=2.39996*float(i);
    vec3 d=vec3(sqrt(1.-y*y)*vec2(cos(a),sin(a)),y).xzy;
    float far=.03,step=.06,through=1.;
    for(int j=0;j<6;j++){
      vec4 s=at(p+d*(far+.5*step));
      float pass=exp(-s.r*step*.42);
      glow.x+=through*s.g/max(.05,s.r)*(1.-pass);
      through*=pass;far+=step;step*=1.48;
    }
  }
  gl_FragColor=vec4(min(sun,60.),sky,glow.x/14.,1.);
}`

const grid3 = () => {
  const rt = new T.WebGL3DRenderTarget(...GRID, {
    type: T.HalfFloatType,
    format: T.RGBAFormat,
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
    depthBuffer: false
  })
  rt.texture.wrapS = rt.texture.wrapT = rt.texture.wrapR = T.ClampToEdgeWrapping
  return rt
}

const fallback = {
  direction: new T.Vector3(-0.53, 0.77, -0.28).normalize(),
  sun: new T.Color(0.34, 0.33, 0.32),
  sky: new T.Color(0.13, 0.16, 0.21),
  ground: new T.Color(0.05, 0.045, 0.04)
}

export function readLights(scene) {
  const out = {
    direction: new T.Vector3(),
    sun: new T.Color(0, 0, 0),
    sky: new T.Color(0, 0, 0),
    ground: new T.Color(0, 0, 0)
  }
  const from = new T.Vector3(),
    to = new T.Vector3(),
    c = new T.Color()
  let best = 0,
    found = false
  scene.traverseVisible(o => {
    if (!o.isLight) return
    if (o.isDirectionalLight) {
      found = true
      const power = o.intensity * (o.color.r + o.color.g + o.color.b)
      if (power <= best) return
      best = power
      out.sun.copy(o.color).multiplyScalar(o.intensity / Math.PI)
      out.direction
        .copy(from.setFromMatrixPosition(o.matrixWorld))
        .sub(to.setFromMatrixPosition(o.target.matrixWorld))
        .normalize()
    } else if (o.isHemisphereLight) {
      found = true
      out.sky.add(c.copy(o.color).multiplyScalar(o.intensity / Math.PI))
      out.ground.add(c.copy(o.groundColor).multiplyScalar(o.intensity / Math.PI))
    } else if (o.isAmbientLight) {
      found = true
      c.copy(o.color).multiplyScalar(o.intensity / Math.PI)
      out.sky.add(c)
      out.ground.add(c)
    }
  })
  if (!found) return null
  if (!best) out.direction.copy(fallback.direction)
  return out
}

export function lightUniforms() {
  return {
    selfShadow: { value: 1 },
    lightMap: { value: null },
    densityMap: { value: null },
    gridLow: { value: new T.Vector3() },
    gridSize: { value: new T.Vector3() },
    sunDir: { value: new T.Vector3(0, 1, 0) },
    sunColor: { value: new T.Color() },
    skyColor: { value: new T.Color() },
    groundColor: { value: new T.Color() }
  }
}

export class LightVolume {
  constructor(uniforms, material, half) {
    this.uniforms = uniforms
    this.material = material
    this.density = grid3()
    this.light = grid3()
    uniforms.densityMap.value = this.density.texture
    uniforms.lightMap.value = this.light.texture
    uniforms.gridLow.value.set(-half.x, 0, -half.z)
    uniforms.gridSize.value.set(2 * half.x, 2 * half.y, 2 * half.z)
    this.layer = { value: 0 }
    const grid = { value: new T.Vector3(...GRID) }
    this.voxels = new FullScreenQuad(
      new T.ShaderMaterial({
        name: 'Cinder / density grid',
        uniforms: { ...uniforms, layer: this.layer, grid },
        vertexShader: voxelVertex,
        fragmentShader: '',
        depthTest: false,
        depthWrite: false,
        blending: T.NoBlending
      })
    )
    this.voxels.material.uniforms.lightMap = { value: null }
    this.voxels.material.uniforms.densityMap = { value: null }
    this.gather = new FullScreenQuad(
      new T.ShaderMaterial({
        name: 'Cinder / smoke lighting',
        uniforms: {
          density: { value: this.density.texture },
          layer: this.layer,
          grid,
          gridLow: uniforms.gridLow,
          gridSize: uniforms.gridSize,
          sunDir: uniforms.sunDir
        },
        vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: gatherFragment,
        depthTest: false,
        depthWrite: false,
        blending: T.NoBlending
      })
    )
    this.inverse = new T.Matrix4()
    this.key = ''
  }
  aim(lighting, matrixWorld) {
    const u = this.uniforms,
      l = lighting || fallback
    u.sunDir.value.copy(l.direction).transformDirection(this.inverse.copy(matrixWorld).invert())
    u.sunColor.value.copy(l.sun)
    u.skyColor.value.copy(l.sky)
    u.groundColor.value.copy(l.ground || l.sky)
  }
  signature(renderer) {
    const m = this.voxels.material,
      parts = []
    for (const [name, { value: v }] of Object.entries(m.uniforms)) {
      if (
        name === 'layer'
        || name === 'sunColor'
        || name === 'skyColor'
        || name === 'groundColor'
        || name === 'viewport'
        || name === 'zNear'
        || name === 'zFar'
        || name === 'steps'
      )
        continue
      if (typeof v === 'number') parts.push(v)
      else if (v?.toArray) parts.push(v.toArray().join())
    }
    if (this.renderer !== renderer) {
      this.renderer = renderer
      this.key = ''
    }
    return parts.join('|')
  }
  update(renderer) {
    const source = this.material.fragmentShader,
      m = this.voxels.material
    if (this.source !== source) {
      this.source = source
      this.key = ''
      m.fragmentShader = source
      m.defines = { ...this.material.defines, VOXEL: 1 }
      for (const [name, u] of Object.entries(this.material.uniforms)) m.uniforms[name] ??= u
      m.needsUpdate = true
    }
    const key = this.signature(renderer)
    if (key === this.key) return
    this.key = key
    const target = renderer.getRenderTarget(),
      face = renderer.getActiveCubeFace(),
      mip = renderer.getActiveMipmapLevel()
    const auto = renderer.autoClear,
      xr = renderer.xr.enabled,
      shadows = renderer.shadowMap.autoUpdate
    renderer.autoClear = false
    renderer.xr.enabled = false
    renderer.shadowMap.autoUpdate = false
    try {
      for (const [pass, rt] of [
        [this.voxels, this.density],
        [this.gather, this.light]
      ])
        for (let i = 0; i < GRID[2]; i++) {
          this.layer.value = i
          renderer.setRenderTarget(rt, i)
          pass.render(renderer)
        }
    } finally {
      renderer.setRenderTarget(target, face, mip)
      renderer.autoClear = auto
      renderer.xr.enabled = xr
      renderer.shadowMap.autoUpdate = shadows
    }
  }
  dispose() {
    this.density.dispose()
    this.light.dispose()
    for (const q of [this.voxels, this.gather]) {
      q.material.dispose()
      q.dispose()
    }
  }
}
