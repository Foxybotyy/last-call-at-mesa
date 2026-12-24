import * as T from 'three'

export const smooth = (a, b, t) => T.MathUtils.smoothstep(t, a, b)
export const fall = (a, b, t) => 1 - smooth(a, b, t)
export const pi = Math.PI,
  tau = 2 * pi
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)

export function attach(parent, obj, x = 0, y = 0, z = 0) {
  obj.position.set(x, y, z)
  parent.add(obj)
  return obj
}

export const group = (parent, ...xyz) => attach(parent, new T.Group(), ...xyz)
export const mesh = (parent, g, m, ...xyz) => attach(parent, new T.Mesh(g, m), ...xyz)
export const lamp = (parent, color, ...xyz) => attach(parent, new T.PointLight(color, 0), ...xyz)

export function shine(light, s, value, color = s.color) {
  light.visible = !!s.light
  light.color.set(color)
  light.intensity = Math.max(0, value) * s.power
}

export function streaks(ctx, parent, count, path, fragment, additive = true) {
  const geom = new T.InstancedBufferGeometry()
  const quad = new T.PlaneGeometry(2, 2)
  geom.setAttribute('position', quad.getAttribute('position'))
  geom.setIndex(quad.index)
  const seeds = new Float32Array(count * 4)
  for (let i = 0; i < seeds.length; i++) seeds[i] = ctx.random()
  geom.setAttribute('randoms', new T.InstancedBufferAttribute(seeds, 4))
  geom.instanceCount = count
  const uniforms = {
    clock: { value: 0 },
    power: { value: 1 },
    wind: { value: 0 },
    glow: { value: new T.Color() },
    variation: { value: 0 },
    sizeScale: { value: 1 }
  }
  const shared = `
    uniform float clock,power,wind,variation,sizeScale;
    uniform vec3 glow;
    varying vec2 local;
    varying vec4 ran;
    varying float alpha;
    const float tau=6.2831853;
    float sq(float a){return a*a;}
    float fall(float lo,float hi,float t){return 1.-smoothstep(lo,hi,t);}
    float sat(float v){return clamp(v,.0,1.);}
  `
  const mat = new T.ShaderMaterial({
    depthWrite: false,
    transparent: true,
    side: T.DoubleSide,
    forceSinglePass: true,
    premultipliedAlpha: true,
    uniforms,
    blending: additive ? T.AdditiveBlending : T.NormalBlending,
    vertexShader:
      shared
      + `
      attribute vec4 randoms;
      void main(){
        ran=fract(randoms+fract(variation*vec4(.371,.521,.109,.613)));
        vec3 head=vec3(0.),tail=vec3(0.);float width=.001;
        alpha=1.;
        { ${path} }
        local=position.xy;
        vec4 a=modelViewMatrix*vec4(head,1.);
        vec4 b=modelViewMatrix*vec4(tail,1.);
        vec2 axis=normalize(a.xy-b.xy+vec2(.000001,0.));
        float w=width*sizeScale*length(modelMatrix[0].xyz);
        vec4 p=mix(a,b,.5-.5*position.x);
        p.xy+=w*(axis*position.x+vec2(-axis.y,axis.x)*position.y);
        gl_Position=alpha>.00005?projectionMatrix*p:vec4(2.,2.,2.,1.);
      }
    `,
    fragmentShader:
      shared
      + `
      void main(){
        vec3 tint=vec3(1.);
        float opacity=alpha;
        ${fragment}
        opacity=clamp(opacity,0.,1.);
        if(opacity<.001)discard;
        gl_FragColor=vec4(tint,opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb*=opacity;
      }
    `
  })
  const obj = mesh(parent, geom, mat)
  obj.frustumCulled = false
  obj.renderOrder = 2
  return (t, s, scale = 1, density = s.sparks) => {
    uniforms.clock.value = t
    uniforms.power.value = s.power
    uniforms.wind.value = s.wind
    uniforms.variation.value = s.seed
    uniforms.glow.value.set(s.color)
    uniforms.sizeScale.value = scale
    geom.instanceCount = Math.min(count, Math.round(count * 0.55 * density))
    obj.visible = geom.instanceCount > 0
    return obj
  }
}

export const hotTrail = `
  float core=exp2(-9.*sq(local.y))*(.52+.48*local.x);
  opacity*=core*fall(.73,1.,abs(local.x));
  tint=power*mix(glow,vec3(1.,.83,.64),.32*ran.y+.34*core)*(2.1+3.3*ran.x);
`
