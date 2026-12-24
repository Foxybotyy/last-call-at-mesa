import * as T from 'three'

const reduce = `
 uniform sampler2D frame;
 uniform vec2 pixel;
 varying vec2 st;
 vec3 bright(vec2 uv){
   vec3 v=max(textureLod(frame,uv,0.).rgb,vec3(0.));
   float peak=max(v.r,max(v.g,v.b));
   float knee=clamp(peak-.53,0.,.64);
   float hi=max(peak-.85,knee*knee*.78125);
   return v*(min(hi,6.)/max(.001,peak));
 }
 void main(){
   vec2 d=.5*pixel;
   vec3 c=bright(st+d)+bright(st-d)+bright(st+vec2(d.x,-d.y))+bright(st-vec2(d.x,-d.y));
   gl_FragColor=vec4(.25*c,1.);
 }`

const scatter = `
 uniform sampler2D source;
 varying vec2 st;
 vec3 tent(float level){
   vec2 d=.68/vec2(textureSize(source,int(level)));
   vec2 y=vec2(d.x,-d.y);
   vec3 c=textureLod(source,st,level).rgb*2.;
   c+=textureLod(source,st+d,level).rgb+textureLod(source,st-d,level).rgb;
   c+=textureLod(source,st+y,level).rgb+textureLod(source,st-y,level).rgb;
   return c/6.;
 }
 void main(){
   gl_FragColor=vec4(.44*tent(1.)+.34*tent(3.)+.22*tent(5.),1.);
 }`

export function makeLens(A, rt, cam, vertexShader, u) {
  const { renderer: r } = A
  const type = r.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType
  const source = new T.WebGLRenderTarget(32, 32, {
    type,
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter
  })
  const glow = new T.WebGLRenderTarget(4, 4, { type, depthBuffer: false })
  A.gpuTargets.add(source).add(glow)
  u.halation = { value: glow.texture }
  const plane = new T.PlaneGeometry(2, 2)
  function screen(fragmentShader, uniforms) {
    const scene = new T.Scene()
    scene.add(
      new T.Mesh(
        plane,
        new T.ShaderMaterial({ vertexShader, fragmentShader, uniforms, depthWrite: false, depthTest: false })
      )
    )
    return scene
  }
  const a = screen(reduce, { frame: u.frame, pixel: u.pixel }),
    b = screen(scatter, { source: { value: source.texture } })
  A.warmLens = () => Promise.all([r.compileAsync(a, cam), r.compileAsync(b, cam)])
  A.lensPass = () => {
    if (A.cfg.bloom <= 0) return
    source.setSize(Math.max(32, Math.ceil(rt.width / 2)), Math.max(32, Math.ceil(rt.height / 2)))
    glow.setSize(Math.ceil(rt.width / 4), Math.ceil(rt.height / 4))
    r.setRenderTarget(source)
    r.render(a, cam)
    r.setRenderTarget(glow)
    r.render(b, cam)
  }
}
