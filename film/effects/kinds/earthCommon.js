import * as T from 'three'

export const V = (x, y, z) => new T.Vector3(x, y, z)
export const tau = Math.PI * 2
export const smooth = (a, b, t) => T.MathUtils.smoothstep(t, a, b)
export const windowed = (t, a, b, c, d) => smooth(a, b, t) * (1 - smooth(c, d, t))

export function group(parent) {
  const g = new T.Group()
  parent.add(g)
  return g
}

export function mesh(parent, geometry, material) {
  const m = new T.Mesh(geometry, material)
  parent.add(m)
  return m
}

export function lamp(parent, x, y, z) {
  const m = new T.PointLight(0xff7820, 0)
  m.position.set(x, y, z)
  parent.add(m)
  return (s, watts) => {
    m.color.set(s.color)
    m.intensity = watts * s.power
    m.visible = !!s.light
  }
}

export const glslNoise = `
float sat(float m){return clamp(m,0.,1.);}
float hash(vec2 p){
  vec3 q=fract(vec3(p.xyx)*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 q){
  vec2 i=floor(q),f=fract(q);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
             mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
float fbm(vec2 q){
  mat2 m=mat2(1.81,-.96,.96,1.81);
  return .52*noise(q)+.264*noise(m*q+3.)+.137*noise(m*m*q)+.079*noise(m*m*m*q);
}
vec3 molten(float x,vec3 tint){
  return tint*tint*(.67+1.3*x)+tint*x*(1.5+2.*x)+sqrt(tint)*x*x*(1.+x*1.55)+
         vec3(1.,.89,.64)*pow(max(0.,x),6.);
}
`

export const finish = `
#include <tonemapping_fragment>
#include <colorspace_fragment>
`

export function uniforms() {
  return {
    time: { value: 0 },
    energy: { value: 1 },
    tint: { value: new T.Color() },
    wind: { value: 0 },
    seed: { value: 0 }
  }
}

export function drive(u, t, s, power = 1) {
  u.tint.value.set(s.color)
  u.time.value = t
  u.energy.value = s.power * power
  u.wind.value = s.wind
  u.seed.value = s.seed || 0
}

export function glow(parent, position, radius, grounded = false) {
  const u = { ...uniforms(), floorAt: { value: grounded ? -position.y : -1e5 } }
  const mat = new T.ShaderMaterial({
    uniforms: u,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      varying vec2 p;
      varying float clear;
      uniform float floorAt;
      void main(){
        p=position.xy;
        float size=length(modelMatrix[0].xyz);
        vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
        center.xy+=p*size;
        clear=(dot(center.xyz-(modelViewMatrix*vec4(0.,0.,0.,1.)).xyz,viewMatrix[1].xyz)-floorAt)/size;
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader: `
      varying vec2 p;
      varying float clear;
      uniform float energy;
      uniform vec3 tint;
      void main(){
        float d=length(p);
        float f=exp2(-8.7*d)+.087*exp2(-4.68*d*d);
        f*=smoothstep(0.,.10,clear);
        gl_FragColor=vec4(tint*energy*f,1.-smoothstep(.51,1.,d));
        ${finish}
      }`
  })
  const o = mesh(parent, new T.PlaneGeometry(2, 2), mat)
  o.position.copy(position)
  o.scale.setScalar(radius)
  o.renderOrder = 1
  return (s, p, r = radius) => {
    o.scale.setScalar(r)
    o.visible = p > 0.0001
    drive(u, 0, s, p)
  }
}

export function scorch(parent, size, stretch = 1) {
  const u = uniforms()
  const mat = new T.ShaderMaterial({
    uniforms: u,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    vertexShader: `varying vec2 p;
      void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 p;
      uniform float energy,time,seed;
      uniform vec3 tint;
      ${glslNoise}
      void main(){
        float r=length(p);
        float n=fbm(p*5.4+seed*.03);
        float grain=fbm(82.*p+seed*.075);
        float d=r+.33*(n-.5)+.13*(grain-.5);
        float front=.04+.85*smoothstep(0.,.65,time);
        float alpha=1.-smoothstep(front*.52,front,d);
        float vein=abs(fbm(p*15.+.52*n)-.51);
        float coals=exp2(-vein*72.)*smoothstep(.35,.79,grain)*(.34+.61*n);
        vec3 c=vec3(.005,.004,.005)*(.31+1.25*grain);
        c+=energy*tint*(.051*n+coals*1.69)*exp(-time*.55);
        gl_FragColor=vec4(c,alpha*.96*smoothstep(.0,.17,time));
        ${finish}
      }`
  })
  const m = mesh(parent, new T.PlaneGeometry(2, 2), mat)
  m.rotation.x = -Math.PI / 2
  m.position.y = 0.018
  m.scale.set(size * stretch, size, 1)
  m.renderOrder = -6
  return (t, s) => {
    m.visible = t > 0
    drive(u, t, s)
  }
}

export function relief(parent, radius, shape, source, u, resolution = 160, soft = false) {
  const N = resolution,
    M = Math.floor(0.5 * N),
    positions = [],
    indices = []
  for (let j = 0; j <= M; j++) {
    for (let i = 0; i < N; i++) {
      const a = (tau * i) / N,
        f = Math.max(0.0002, j / M)
      const r =
        radius
        * f
        * (1 + f * f * (0.025 * Math.sin(a * 9) + 0.018 * Math.cos(a * 14) + 0.024 * Math.sin(a * 5)))
      const x = r * Math.cos(a),
        z = r * Math.sin(a)
      positions.push(x, shape(x, z, r, a, f), z)
      if (j > 0) {
        const k = (j - 1) * N + i,
          l = (j - 1) * N + ((i + 1) % N)
        indices.push(k, l, k + N, l, l + N, k + N)
      }
    }
  }
  const geom = new T.BufferGeometry()
  geom.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geom.setIndex(indices)
  geom.computeVertexNormals()
  const mat = new T.ShaderMaterial({
    uniforms: u,
    side: soft ? T.FrontSide : T.DoubleSide,
    transparent: soft,
    vertexShader: `
      varying vec3 p,n,v;
      void main(){
        p=position;n=normal;
        v=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz-p;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec3 p,n,v;
      uniform float time,energy,seed;
      uniform vec3 tint;
      ${glslNoise}
      void main(){
        vec2 q=p.xz+vec2(.62,.28)*p.y;
        float rough=fbm(8.42*q);
        float grain=fbm(42.71*q);
        float ridges=abs(rough-.48)+.24*grain;
        vec3 N=normalize(n);
        vec3 dx=dFdx(p),dy=dFdy(p),s=cross(dy,N),t=cross(N,dx);
        float det=dot(s,dx),h=ridges*.059;
        N=normalize(N-sign(det)*(dFdx(h)*s+dFdy(h)*t)/max(.000001,abs(det)));
        float sun=sat(dot(N,normalize(vec3(-.53,.57,-.86))));
        float rim=pow(sat(1.-dot(normalize(v),N)),3.);
        vec3 basalt=(.22+1.41*rough)*(.38+grain)*(.51+2.2*ridges)*
            (vec3(.012,.013,.019)+sun*vec3(.053,.072,.095)+rim*.023);
        float coverage=1.;
        ${source}
        gl_FragColor=vec4(colorOut,coverage);
        ${finish}
      }`
  })
  return mesh(parent, geom, mat)
}

export function rocks(parent, random, count, detail = 0) {
  const shape = new T.IcosahedronGeometry(1, detail)
  const a = shape.attributes.position
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i),
      y = a.getY(i),
      z = a.getZ(i)
    const r =
      0.91 + 0.15 * Math.sin(7.2 * x + 4 * y) * Math.cos(z * 11) + 0.12 * Math.sin(8 * y - 4.1 * z + 3 * x)
    a.setXYZ(i, x * r + 0.11 * y, y * r, z * r)
  }
  shape.computeVertexNormals()
  const u = uniforms()
  const mat = new T.ShaderMaterial({
    uniforms: u,
    vertexShader: `
      varying vec3 p,n,c;
      void main(){
        p=position;
        n=normalize(mat3(instanceMatrix)*normal);
        c=instanceColor;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec3 p,n,c;
      uniform vec3 tint;
      uniform float time,energy;
      ${glslNoise}
      void main(){
        vec2 q=p.xy+p.z*vec2(.32,.71);
        float v=fbm(q*2.98+c.g*7.);
        float coal=exp2(-abs(v-.49)*38.);
        float k=sat(dot(normalize(n),normalize(vec3(-.41,.83,-.14))));
        vec3 col=vec3(.014,.015,.022)*(.39+2.*k)*(.18+v);
        float heat=max(0.,c.r*(.43+1.32*coal+.4*noise(q*32.)));
        col+=energy*molten(min(heat,1.),tint)*heat;
        gl_FragColor=vec4(col,1.);
        ${finish}
      }`
  })
  const m = new T.InstancedMesh(shape, mat, count)
  m.frustumCulled = false
  parent.add(m)
  const ob = new T.Object3D(),
    color = new T.Color()
  const glyph = Array.from({ length: count }, () => random())
  function set(i, x, y, z, r, w, d, spin, heat) {
    ob.position.set(x, y, z)
    ob.scale.set(Math.max(0.00001, r), Math.max(0.00001, w), Math.max(0.00001, d))
    ob.rotation.set(spin, spin * 0.48, spin * 1.24)
    ob.updateMatrix()
    m.setMatrixAt(i, ob.matrix)
    m.setColorAt(i, color.setRGB(heat, glyph[i], 0))
  }
  for (let i = 0; i < count; i++) set(i, 0, -0.4, 0, 0, 0, 0, 0, 0)
  return {
    mesh: m,
    set,
    flush(t, s) {
      drive(u, t, s)
      m.instanceMatrix.needsUpdate = true
      m.instanceColor.needsUpdate = true
    }
  }
}

export function streaks(parent, random, count, flight) {
  const u = uniforms()
  const geo = new T.InstancedBufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3))
  geo.setIndex([0, 1, 2, 2, 3, 0])
  geo.setAttribute(
    'rand',
    new T.InstancedBufferAttribute(
      Float32Array.from({ length: count * 2 * 4 }, () => random()),
      4
    )
  )
  const mat = new T.ShaderMaterial({
    uniforms: u,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `
      attribute vec4 rand;
      uniform float time,wind,seed;
      varying vec2 v;
      varying float alpha,hot;
      ${flight}
      void main(){
        float start=0.,end=0.,diameter=0.,width=0.;
        vec3 head=flight(time,start,diameter);
        vec3 tail=flight(time-.012-.028*rand.y,end,width);
        hot=rand.w;alpha=start;
        vec3 a=(modelViewMatrix*vec4(head,1.)).xyz;
        vec3 b=(modelViewMatrix*vec4(mix(head,tail,min(1.,end*4.)),1.)).xyz;
        vec2 d=a.xy-b.xy;
        vec2 axis=normalize(d+vec2(.00001,.00001));
        vec2 right=vec2(-axis.y,axis.x);
        v=position.xy;
        vec3 pos=mix(b,a,.5+.5*v.y);
        pos.xy+=diameter*(axis*v.y+right*v.x);
        gl_Position=projectionMatrix*vec4(pos,1.);
      }`,
    fragmentShader: `
      varying vec2 v;
      varying float alpha,hot;
      uniform vec3 tint;
      uniform float energy;
      void main(){
        float f=exp2(-11.*v.x*v.x-1.07*v.y*v.y)*smoothstep(-1.,.73,v.y);
        gl_FragColor=vec4((tint*5.+sqrt(tint)*2.84*hot+vec3(1.,.73,.45)*hot*hot)*energy,f*alpha);
        ${finish}
      }`
  })
  const m = mesh(parent, geo, mat)
  m.frustumCulled = false
  m.renderOrder = 2
  return (t, s, power = 1) => {
    geo.instanceCount = Math.min(count * 2, Math.max(0, Math.floor(count * (s.sparks ?? 1))))
    drive(u, t, s, power)
    m.visible = power > 0 && geo.instanceCount > 0
  }
}
