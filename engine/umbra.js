import * as T from 'three'

const filter = `
vec4 sunDepth(sampler2D tex, vec2 p) {
  ivec2 a=ivec2(floor(p));
  return vec4(unpackRGBAToDepth(texelFetch(tex,a,0)),
              unpackRGBAToDepth(texelFetch(tex,a+ivec2(1,0),0)),
              unpackRGBAToDepth(texelFetch(tex,a+ivec2(0,1),0)),
              unpackRGBAToDepth(texelFetch(tex,a+ivec2(1,1),0)));
}
vec4 sunWeight(vec2 p){
  vec2 f=fract(p);
  return vec4(1.-f.x,f.x,1.-f.x,f.x)*vec4(1.-f.y,1.-f.y,f.y,f.y);
}
vec2 sunSlope(vec3 stz){
  vec3 dx=dFdx(stz),dy=dFdy(stz);
  float det=dx.x*dy.y-dx.y*dy.x;
  vec2 s=vec2(dy.y*dx.z-dx.y*dy.z,dx.x*dy.z-dy.x*dx.z);
  return abs(det)>1e-9 ? clamp(s/det,vec2(-.00068),vec2(.00068)) : vec2(0.);
}
vec4 sunDelta(sampler2D tex,vec3 q,vec2 d,vec2 slope){
  vec2 p=q.xy+d;
  float base=q.z+dot(slope,d-fract(p));
  return vec4(base)+vec4(0.,slope.x,slope.y,slope.x+slope.y)-sunDepth(tex,p);
}
float filteredSun(sampler2D tex,vec3 coord,vec2 resolution,float scale) {
  vec3 q=vec3(coord.xy*resolution-.5,coord.z);
  vec2 slope=sunSlope(q);
  float pixelWidth=max(length(dFdx(q.xy)),length(dFdy(q.xy)));
  float extent=min(min(q.x,q.y),min(resolution.x-q.x,resolution.y-q.y));
  if(extent<2.1)return 1.;
  float spread=min(8.,extent-1.1);
  float search=min(spread,clamp(.05*scale,1.12,2.15));
  float pen=0.,coverage=0.;
  for(int k=0;k<9;k++){
    vec2 d=(vec2(k%3,k/3)-1.)*search;
    vec4 dz=sunDelta(tex,q,d,slope);
    vec4 w=sunWeight(q.xy+d)*smoothstep(vec4(.00006),vec4(.00038),dz);
    pen+=dot(w,clamp(dz*scale,0.,spread));
    coverage+=dot(w,vec4(1.));
  }
  float base=clamp(1.16+.34*pixelWidth,1.18,2.27);
  float width=pen/max(coverage,1.12);
  float radius=min(spread,sqrt(base*base+width*width));
  float visibility=0.;
  int taps=pixelWidth<.52 && scale>16. ? 25 : 13;
  for(int k=0;k<taps;k++){
    float a=float(k)*2.39996323;
    float r2=float(k)/float(taps);
    vec2 d=vec2(cos(a),sin(a))*sqrt(r2)*radius;
    vec4 diff=sunDelta(tex,q,d,slope);
    visibility+=(1.-.65*r2)*dot(sunWeight(q.xy+d),1.-smoothstep(vec4(-.000035),vec4(.000035),diff));
  }
  return mix(1.,visibility/(.675*float(taps)+.325),smoothstep(2.1,9.1,extent));
}
`

export const waterShadow =
  filter
  + `
uniform float softDisc;
float parkSun(sampler2D tex,vec3 coord){
 vec2 size=vec2(textureSize(tex,0));
 return filteredSun(tex,coord-vec3(0.,0.,.00017),size,size.x*softDisc);
}
`

export function installUmbra() {
  const s = T.ShaderChunk.shadowmap_pars_fragment
  if (s.includes('float filteredSun(')) return
  const at = '#elif defined( SHADOWMAP_TYPE_PCF_SOFT )'
  const start = s.indexOf(at),
    end = s.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )', start)
  if (start < 0 || end < 0) throw Error('Unsupported shadow shader')
  const lamp = `
  float filteredLamp(sampler2D tex,vec2 size,float bias,float radius,vec4 at){
    vec3 c=at.xyz/at.w;
    c.z+=bias;
    if(c.x<=0.||c.x>=1.||c.y<=0.||c.y>=1.||c.z>1.)return 1.;
    vec2 q=c.xy*size-.5;
    float wide=1.35;
    if(radius<0.){
      float gap=0.,hit=0.;
      for(int k=0;k<8;k++){
        float a=float(k)*2.39996;
        vec2 d=vec2(cos(a),sin(a))*sqrt((float(k)+.5)/8.)*7.;
        float z=unpackRGBAToDepth(texelFetch(tex,ivec2(q+d+.5),0));
        if(z<c.z-.0002){
          gap+=c.z-z;
          hit++;
        }
      }
      if(hit<.5)return 1.;
      wide=clamp(1.2+gap/hit*-radius*size.x*.62,1.35,7.);
    }
    float lit=0.;
    for(int k=0;k<14;k++){
      float a=float(k)*2.39996;
      vec2 d=vec2(cos(a),sin(a))*sqrt((float(k)+.3)/14.)*wide;
      vec4 z=sunDepth(tex,q+d);
      lit+=dot(sunWeight(q+d),step(vec4(c.z),z));
    }
    return lit/14.;
  }
`
  const begin = T.ShaderChunk.lights_fragment_begin,
    call =
      'getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] )'
  if (!begin.includes(call)) throw Error('Unsupported lamp shadow shader')
  T.ShaderChunk.lights_fragment_begin = begin.replace(
    call,
    'filteredLamp( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] )'
  )
  T.ShaderChunk.shadowmap_pars_fragment =
    filter
    + lamp
    + s.substring(0, start)
    + at
    + `
      shadow=filteredSun(shadowMap,shadowCoord.xyz,shadowMapSize,max(0.,-shadowRadius)*shadowMapSize.x);
    `
    + s.substring(end)
}

export function setSunRadius(sun, disc) {
  const cam = sun.shadow.camera
  sun.shadow.radius =
    disc > 0 ? (-(cam.far - cam.near) / (cam.right - cam.left)) * Math.tan((0.011 * disc) / 100) : 1
}
