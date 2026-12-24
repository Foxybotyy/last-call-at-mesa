import * as T from 'three'
import { depthChunk } from './volume.js'
import { seeded } from './noise.js'

const vertex = `
attribute vec4 randoms;
uniform float t, wind, seed;
uniform vec2 viewport;
varying vec4 vClip;
varying vec2 local;
varying float brightness,white;
vec3 flight(float u, float theta, float spread) {
  float radius=.82*spread;
  vec2 xz=vec2(cos(theta),sin(theta))*radius;
  #if MODE == 6
    float height=(.33+.87*randoms.w)*u;
    float curling=theta+3.85*u+.17*sin(7.*u+theta);
    float distance=(.099+.312*spread)*(.95-.34*sin(3.8*u)+smoothstep(.52,.91,height));
    return vec3(cos(curling)*distance+wind*height*.8,height,sin(curling)*distance);
  #elif MODE == 1
    float e=randoms.z;
    float speed=.78+randoms.w*2.81;
    float distance=(1.-exp(-2.4*u))*speed*(1.11-e*.67);
    xz=vec2(cos(theta),sin(theta))*distance;
    float y=max(0.,u*((.69+e*1.54)*speed*.55-1.77*u));
    return vec3(xz.x+wind*u*.38,y+.005,xz.y);
  #elif MODE == 4
    float a=theta+4.6*u+.36*sin(u*13.+theta);
    xz=vec2(cos(a),sin(a))*radius*(1.17-.63*u);
  #else
    xz+=vec2(sin(u*13.+theta),cos(u*9.+theta*3.))*(.038+.12*u);
    xz*=.73+.4*u;
  #endif
  float rise=u*(.65+randoms.w*.94);
  return vec3(xz.x+rise*wind,rise,xz.y);
}
void main(){
  float theta=randoms.x*6.283185+seed;
  float rate=.35+.44*randoms.w;
  float u=fract(t*rate+randoms.z);
  float interval=.016*rate;
  float extent=sqrt(randoms.y);
  float flicker=.56+.44*sin(24.*t+theta*3.+u*8.);
  brightness=smoothstep(.0,.15,u)*(1.-smoothstep(.38,1.,u))*(.36+.64*flicker);
  white=1.-u;
  #if MODE == 1
    u=t-.11*randoms.y;
    interval=.009+.044*randoms.y*randoms.y;
    brightness=step(0.,u)*(1.-smoothstep(.16+randoms.w*.14,.6+randoms.w*.85,u));
    white=max(0.,1.-u*1.58);
  #endif
  #if MODE == 6
    u=fract(t*(.175+.155*randoms.w)+randoms.z);
    interval=.002;
    brightness*=smoothstep(.06,1.44,t)*(1.-smoothstep(3.17,6.12,t))*smoothstep(.0,.24,u)*(1.-smoothstep(.68,1.,u));
    white=1.-u;
  #endif
  vec3 p=flight(u,theta,extent);
  vec3 q=flight(max(.0,u-interval),theta,extent);
  #if MODE == 1
    brightness*=smoothstep(.004,.038,p.y);
  #endif
  vec4 head=projectionMatrix*modelViewMatrix*vec4(p,1.);
  vec4 tail=projectionMatrix*modelViewMatrix*vec4(q,1.);
  vec2 span=(head.xy/max(.01,head.w)-tail.xy/max(.01,tail.w))*viewport*.5;
  float size=(.39+pow(randoms.w,6.)*.72)*clamp(viewport.y/720.,.72,2.4);
  vec2 tangent=normalize(span+vec2(.0001,0.));
  vec2 normal=vec2(tangent.y,-tangent.x);
  local=position.xy;
  float trail=clamp(length(span),size,90.);
  vec2 px=tangent*((local.y-1.)*.50*trail+local.y*size*1.8)+normal*local.x*size*2.65;
  head.xy+=2.*px*head.w/viewport;
  vClip=gl_Position=head;
}
`

const fragment = `
uniform float power;
uniform vec3 tint;
varying vec2 local;
varying float brightness,white;
${depthChunk}
void main() {
  if (brightness<=.0001 || (useDepth && depthAt(screenUV())<surfaceDepth()))discard;
  float r=length(vec2(local.x,local.y*.58));
  float tail=.2+.8*smoothstep(-1.,.61,local.y);
  float alpha=exp2(-19.*r*r)*.9+.105*exp2(-4.*r*r);
  vec3 col=(tint*7.+sqrt(tint)*white*2.+.14*white)*power;
  gl_FragColor=vec4(col,brightness*tail*alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export function embers(uniforms, mode) {
  const data = new Float32Array(768 * 4)
  const rand = seeded(9147)
  for (let i = 0; i < data.length; i++) data[i] = rand()
  const geometry = new T.InstancedBufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3))
  geometry.setIndex([0, 1, 2, 2, 3, 0])
  geometry.setAttribute('randoms', new T.InstancedBufferAttribute(data, 4))
  const mesh = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      uniforms,
      defines: { MODE: mode },
      vertexShader: vertex,
      fragmentShader: fragment,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      forceSinglePass: true
    })
  )
  mesh.name = 'Cinder / sparks'
  mesh.frustumCulled = false
  mesh.renderOrder = 3
  return mesh
}

export function pressure(uniforms, mode) {
  const geometry = new T.PlaneGeometry(2, 2, 96, 96)
  geometry.rotateX(-Math.PI / 2)
  const material = new T.ShaderMaterial({
    uniforms,
    defines: { MODE: mode },
    side: T.DoubleSide,
    forceSinglePass: true,
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    vertexShader: `
      uniform float t;
      varying vec4 vClip;
      varying vec2 q;
      void main(){
        q=position.xz;
        vec3 p=position;
        float r=length(q);
        p.y+=.029*exp(-60.*(r-.63)*(r-.63))*(1.-exp(-t*7.));
        vClip=gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }
    `,
    fragmentShader: `
      precision highp sampler3D;
      uniform sampler3D flow;
      uniform sampler2D sceneColor;
      uniform bool useColor;
      uniform float t,power,haze;
      uniform vec3 tint;
      varying vec2 q;
      ${depthChunk}
      void main(){
        vec2 uv=screenUV();
        if(useDepth && depthAt(uv)<surfaceDepth()) discard;
        float radius=length(q);
        if(radius>.97 || radius<.14) discard;
        vec3 n=texture(flow,vec3(q*.86,t*.29)).xyz;
        float f=radius-.77+(n.x-.5)*.094;
        #if MODE==6
          float life=1.-smoothstep(.56,3.3,t);
        #else
          float life=1.-smoothstep(.02,.94,t);
        #endif
        float edge=exp2(-abs(f)*44.);
        float patchy=smoothstep(.30,.72,n.z)*smoothstep(.2,.65,n.y);
        float dust=exp2(-abs(f+.10)*11.)*patchy;
        float alpha=life*(.17*dust+.05*edge);
        vec3 col=mix(vec3(.21,.19,.17),tint*power*.55,.55*exp(-4.6*t));
        #if MODE==6
          alpha*=.8;
          col=mix(vec3(.24,.18,.14),tint*power*.9,.6*exp(-1.6*t));
        #endif
        vec3 refractColor=vec3(0.);
        if(useColor){
          vec2 shift=vec2(q.x,q.y*.29)*haze*life*(edge*.021+dust*.007);
          refractColor=(texture2D(sceneColor,uv+shift).rgb-texture2D(sceneColor,uv).rgb)*(1.-alpha);
        }
        gl_FragColor=vec4(col,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb=gl_FragColor.rgb*alpha+refractColor;
      }
    `
  })
  const ring = new T.Mesh(geometry, material)
  ring.name = 'Cinder / shock front'
  ring.position.y = 0.012
  ring.renderOrder = -1
  return ring
}

export function shockwave(uniforms, mode) {
  const geometry = new T.SphereGeometry(1, 64, 24, 0, Math.PI * 2, 0, Math.PI * 0.5)
  const material = new T.ShaderMaterial({
    uniforms,
    defines: { MODE: mode },
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    vertexShader: `
      varying vec4 vClip;
      varying vec3 n,view;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        n=normalMatrix*position;view=-p.xyz;
        vClip=gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      uniform sampler2D sceneColor;
      uniform bool useColor;
      uniform float t,power,haze,waveGain;
      varying vec3 n,view;
      ${depthChunk}
      void main(){
        vec2 uv=screenUV();
        if(useDepth&&depthAt(uv)<surfaceDepth())discard;
        vec3 N=normalize(n);
        float graze=1.-abs(dot(N,normalize(view)));
        float shell=smoothstep(.62,.93,graze)*(1.-smoothstep(.965,1.,graze));
        #if MODE==6
          float life=(1.-smoothstep(.5,2.6,t))*smoothstep(0.,.12,t);
        #else
          float life=(1.-smoothstep(.12,.62,t))*smoothstep(0.,.03,t);
        #endif
        float k=shell*life*min(1.,power);
        vec3 bent=vec3(0.);
        if(useColor){
          vec2 shift=-normalize(N.xy+vec2(.00001))*k*haze*.017*min(1.7,waveGain);
          vec2 other=clamp(uv+shift,0.,1.);
          bent=vec3(texture2D(sceneColor,uv+shift*.94).r,texture2D(sceneColor,other).g,texture2D(sceneColor,uv+shift*1.06).b)
            -texture2D(sceneColor,uv).rgb;
        }
        float vapour=k*k*.022*waveGain*waveGain;
        if(k<.002)discard;
        gl_FragColor=vec4(vec3(.62,.66,.70)*vapour+bent,vapour);
      }`
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.name = 'Cinder / pressure wave'
  mesh.position.y = 0.01
  mesh.renderOrder = -1
  return mesh
}

export function groundShadow(uniforms, half) {
  const geometry = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform vec3 gridSize;
      varying vec4 vClip;
      varying vec3 ground;
      void main(){
        ground=vec3(position.x*gridSize.x*1.2,0.,position.z*gridSize.z*1.2);
        vClip=gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      precision highp sampler3D;
      uniform sampler3D densityMap;
      uniform vec3 gridLow,gridSize,sunDir,sunColor,skyColor;
      uniform float shade,selfShadow;
      varying vec3 ground;
      ${depthChunk}
      float smokeAt(vec3 p){
        vec3 q=(p-gridLow)/gridSize;
        vec3 inside=step(vec3(0.),q)*step(q,vec3(1.));
        return texture(densityMap,q).r*inside.x*inside.y*inside.z;
      }
      void main(){
        if(useDepth&&depthAt(screenUV())<surfaceDepth()*.9985)discard;
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        float climb=max(.12,sunDir.y);
        float reach=min(4.5,gridSize.y/climb),stepSize=reach/20.;
        float depth=0.,over=0.;
        for(int i=0;i<20;i++)depth+=smokeAt(ground+vec3(0.,.02,0.)+sunDir*(float(i)+grain)*stepSize)*stepSize;
        for(int i=0;i<8;i++)over+=smokeAt(ground+vec3(0.,.02+(float(i)+grain)*gridSize.y/8.,0.))*gridSize.y/8.;
        vec3 w=vec3(.2126,.7152,.0722);
        float sun=dot(sunColor,w)*climb,sky=dot(skyColor,w);
        float left=(sun*exp(-depth*.8)+sky*(.38+.62*exp(-over*.45)))/max(.0001,sun+sky);
        vec2 edge=abs(ground.xz)/(gridSize.xz*1.2);
        float fade=1.-smoothstep(.72,1.,length(edge));
        float alpha=(1.-left)*shade*fade*min(1.,selfShadow);
        if(alpha<.003)discard;
        gl_FragColor=vec4(vec3(0.),alpha);
      }`
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.name = 'Cinder / smoke shadow'
  mesh.position.y = 0.014
  mesh.renderOrder = -3
  return mesh
}
