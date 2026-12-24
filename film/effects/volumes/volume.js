import { mushroomGLSL } from './mushroom.js'
import { litGLSL, burstGLSL } from './burst.js'
import { chargeGLSL } from './charge.js'
import { fireballGLSL } from './fireball.js'

export const vertexShader = `
varying vec3 vSurface, vEye;
varying vec4 vClip;
void main() {
  vSurface=position;
  if(isOrthographic){
    vec4 view=modelViewMatrix*vec4(position,1.);
    vEye=(inverse(modelViewMatrix)*vec4(view.xy,0.,1.)).xyz;
  }else{
    vEye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
  }
  vClip=projectionMatrix*modelViewMatrix*vec4(position,1.);
  gl_Position=vClip;
}`

export const depthChunk = `
uniform sampler2D sceneDepth;
uniform bool useDepth;
uniform float zNear, zFar;
varying vec4 vClip;
float depthAt(vec2 uv) {
  float z=texture2D(sceneDepth,uv).x;
  return isOrthographic?mix(zNear,zFar,z):(zFar*zNear)/(zFar-z*(zFar-zNear));
}
float surfaceDepth(){
  return isOrthographic?mix(zNear,zFar,gl_FragCoord.z):vClip.w;
}
vec2 screenUV() {
  return .5+.5*vClip.xy/vClip.w;
}
`

export const fragmentShader = `
  precision highp sampler3D;
  uniform sampler3D flow;
  uniform sampler2D sceneColor;
  uniform bool useColor, directDisplay;
  uniform float t,wind,rough,smoke,power,steps,seed,haze;
  uniform vec3 tint,halfBox;
  varying vec3 vSurface, vEye;
  ${depthChunk}
#define CAMP 0
#define BLAST 1
#define WICK 2
#define PLUME 3
#define WISP 4
#define FRONT 5
#define NUCLEAR 6
#define sat(a) clamp(a,0.,1.)
  float sq(float a){
    return a*a;
  }
  float ss(float a, float b, float x){
    return smoothstep(a,b,x);
  }
  float fall(float a, float b, float x){
    return 1.-smoothstep(a,b,x);
  }
  mat2 rot(float r){
    float s=sin(r), c=cos(r);
    return mat2(c,-s,s,c);
  }
  vec4 field(vec3 p){
    return texture(flow,p*.0625+fract(vec3(.41421356,.73205081,.61803399)*seed))-.5;
  }
  const mat3 twist=mat3(.00, .80, .60, -.80, .36,-.48, -.60,-.48, .64);
  struct Medium {
    vec3 emission;
    float extinction;
  };
  vec3 base;
  vec3 radiation(float h) {
    h=sat(h);
    float h2=h*h;
    vec3 deep=base*base;
    vec3 amber=mix(deep,base,ss(.02,.54,h));
    return (.24+1.9*h+2.2*h2)*amber+sqrt(base)*h2*h*1.33+vec3(1.,.71,.29)*h2*h2*h2*1.4;
  }

#if MODE == CAMP || MODE == WISP || MODE == FRONT
  float ribbon(float x, float y, float sharp){
    x*=sharp;
    y*=sharp;
    float u=x*inversesqrt(1.+x*x), v=y*inversesqrt(1.+y*y);
    if(abs(x-y)<.002) return pow(1.+x*x,-1.5);
    return (u-v)/(x-y);
  }
  Medium flame(vec3 p,inout float previous){
    float y=p.y;
    p.x-=wind*y;
    float band=fall(.93,1.14,length(p.xz));
    if (band<.001) {
      previous=-.55;
      return Medium(vec3(0.),0.);
    }
    float h=y;
    float spread=1.;
#if MODE == FRONT
    spread=3.95;
    h*=1.0+.104*sin(p.x*9.+t*.8)+.061*cos(p.x*17.-t*1.66);
#elif MODE == WISP
    p.xz=rot(2.8*y-t*.86)*p.xz;
    p.xz+=vec2(sin(y*7.-t*1.6),cos(y*7.-t*1.6))*.16*y;
#endif
    vec3 a=vec3(p.x*spread*1.92,y*3.55-t*2.07,p.z*(spread*.84+.16)*1.92);
    vec4 drift=field(a+vec3(1.,2.,4.));
    vec3 b=vec3(p.x*spread*3.55,y*5.25-t*3.54,p.z*(spread*.84+.16)*3.55);
    b+=rough*(drift.xyz*1.44+vec3(0.,.32*sin(4.*y+t),0.));
    vec4 curl=field(b);
    vec4 small=field(twist*(b*2.12+curl.xyz*.82)-vec3(.41*t,0,0));
    vec4 ripple=field(twist*b*5.08+small.xyz+curl.xyz*1.5);
    float crisp=ripple.a;
    vec2 offset=(drift.xz*.78+curl.xz*.54+small.xz*.13);
    vec2 q=p.xz+offset*rough*(.36+.93*h);
#if MODE!=WISP
    vec4 torn=field(twist*(b*9.4+small.xyz*2.+curl.xyz*3.+ripple.xyz*1.6));
    q+=rough*(.19+.88*h)*(.073*ripple.xz+.031*torn.xz+.093*small.xz);
    h+=rough*y*(.18*curl.z+.16*small.y+.05*ripple.x);
#endif
    float r=length(q);
    float mask=1.;
    float fuel;
#if MODE == FRONT
    vec2 bed=p.xz+offset*rough*(.13+.62*h);
    float depth=bed.y+.15*sin(5.31*bed.x+.2)+.172*cos(7.4*bed.x+.63)-.23*sq(bed.x);
    float tongue=.14*cos(bed.x*18.+h*2.8-t*.75)+.069*sin(31.*bed.y+t);
    float mainFront=.397-abs(depth)*1.93-h*.59-tongue;
    float back=.332-abs(depth+.43+.104*cos(11.*bed.x))*1.71-h*.43+.12*sin(16.*bed.x);
    float spot=.397-min(length(bed-vec2(.31,.38)),length(bed-vec2(-.46,.28)))*1.44-h*.49;
    mask=fall(.79,1.03,abs(p.x));
    r=1.27*min(abs(depth),abs(depth+.42));
    fuel=max(mainFront,max(back,spot))+.13*drift.x;
#elif MODE == WISP
    float arms=min(length(q-vec2(.38,.0)),length(q+vec2(.38,.0)));
    fuel=.61-.60*r-.66*h-.62*arms;
#else
    float lobes=min(length(q-vec2(-.42,-.14)),min(length(q-vec2(.38,.10)),length(q-vec2(-.12,.39))));
    fuel=max(.446-r*1.2-h*.568,.291-lobes*1.27-h*.437);
    fuel-=.096*ss(.24,.45,h)*fall(.45,.59,h)*curl.x;
#endif
    float turbulence=rough*(.37*drift.w+.28*curl.w+.105*small.w+.038*crisp);
#if MODE!=WISP
    turbulence+=rough*(.112*small.w+.041*crisp+.026*torn.y)*(.52+.63*y);
#endif
    float f=fuel+turbulence;
    float root=ss(-.014,.092,y);
    float flameFade=fall(.85,1.25,h)*mask*root;
    float body=ss(.02,.21,f);
    float mixFlame=sat(.37+1.06*curl.x+.41*small.x+.43*drift.z+.32*crisp);
    float last=previous;
    float sheet=ribbon(f,previous,23.);
    float line=ribbon(f,previous,53.);
    previous=f;
    float hot=sat(.56+f*.92-.47*h+.50*curl.y+.17*small.y);
    vec3 emit=radiation(hot)*body*(.21+.56*hot)*(.31+mixFlame);
    emit+=radiation(sat(hot+.06))*(1.6*sheet+4.6*line)*(.2+1.97*mixFlame);
#if MODE!=WISP
    float breakup=ss(-.26,.38,small.z+.52*curl.x+.27*ripple.z+.08*torn.w);
    float edge=ss(.17,.68,y);
    float light=sat(.83-.81*h+.29*curl.z+.21*small.x);
    float core=ribbon(f-.115,last-.115,34.)*ss(.14,.85,breakup);
    emit*=mix(1.05,.25+1.33*breakup,.57+.39*edge);
    emit+=radiation(light)*core*(.75+8.2*breakup)*fall(.25,.84,y);
#else
    emit*=.51;
    emit+=sqrt(base)*2.45*line;
    emit+=base*exp2(-abs(f+.15)*9.)*.45;
#endif
    float extinction=(body*1.08+sheet*.62)*flameFade*min(1.,power);
    float smokeMask=ss(.16,.59,h)*fall(1.07,1.77,h);
    float cloud=.47-r*.67+drift.y*.65+curl.w*.34+small.w*.17+crisp*.08;
    float ash=ss(.025,.59,cloud)*smokeMask*smoke*mask*fall(-.14,.08,f);
#if MODE==FRONT
    ash*=2.68;
    emit*=.81;
#endif
#if MODE==CAMP
    float contour=exp2(-abs(f-.062)*55.)*ss(.0,.31,small.z+.55*curl.y);
    emit+=radiation(sat(.97-.68*y))*contour*2.3;
    emit+=vec3(.09,.26,1.17)*line*fall(.07,.22,y)*1.53;
    emit*=.88+.26*ss(.12,.47,y);
#endif
    vec3 grey=vec3(.049,.054,.065)*(.68+.85*drift.y+.3*h);
#if MODE==FRONT
    grey=vec3(.035,.024,.027)*(.64+drift.y+.41*h);
#endif
    grey+=base*power*exp2(-5.5*h)*(.50+.4*curl.y);
    return Medium(band*(power*flameFade*emit+grey*ash),band*(extinction+ash));
  }
#endif

#if MODE == WICK
  Medium candle(vec3 p){
    float y=p.y;
    float clock=t+seed*.037;
    float flick=sin(clock*3.7)+.42*sin(clock*7.1)+.25*sin(clock*13.);
    p.x-=y*wind+1.03*rough*y*y*(flick+.42*sin(7.*y-t*4.));
    p.z+=rough*y*.42*sin(6.*y-t*5.);
    float h=y*(1.-.19*flick*rough);
    float r=length(p.xz);
    float radius=.625*pow(max(0.,1.-h),.84)*sqrt(ss(-.079,.22,h));
    radius*=1.+rough*.08*sin(18.*h-t*6.);
    float a=r-radius, edge=exp2(-sq(a*24.));
    float fill=fall(-.058,.025,a);
    float flame=ss(-.015,.088,h)*fall(.88,1.015,h);
    float core=ss(.218,.452,h+r*.255+.016*flick);
    float dark=ss(.04,.22,r+.18*h);
    float blue=fall(.128,.374,h+r*.175);
    vec3 outLight=vec3(.044,.138,1.)*blue*(edge*1.87+.106*fill)*dark;
    outLight+=radiation(.515+.37*core)*((.012+.90*core)*edge*2.4+fill*core*.49);
    outLight+=vec3(1.86,.38,.045)*edge*ss(.13,.32,h)*fall(.27,.58,h)+vec3(1.3,1.02,.55)*core*fill
      *fall(.64,1.,h);
    float alpha=flame*(.33*edge+fill*core*.92);
    float wisp=0.;
    if(smoke>.0){
      vec3 drift=field(vec3(p.x*3.,4.*p.y-2.3*t,p.z*3.)).xyz;
      float rr=length(p.xz+.24*drift.xz);
      wisp=smoke*ss(.60,.99,h)*fall(1.06,1.7,h)*fall(.02,.255,rr);
    }
    return Medium(outLight*flame*power*.76+vec3(.09,.098,.11)*wisp,alpha*min(1.,power)+wisp);
  }
#endif

#if MODE == PLUME
  Medium jet(vec3 p){
    float y=p.y;
    p.x-=wind*y;
    vec3 q=vec3(p.x*5.6,3.7*y-10.3*t,p.z*5.6);
    vec4 a=field(q*.46);
    vec4 b=field(q+a.xyz*.91);
    vec4 c=field(twist*(2.32*q+b.xyz*1.68));
    vec4 d=field(6.04*q+1.77*c.xyz+2.4*b.xyz);
    float mixAir=ss(.012,1.12,y);
    vec2 shear=rough*(.49*a.xz+.25*b.xz+.134*c.xz+.081*d.xz);
    float r=length(p.xz+shear*(.049+mixAir*.98));
    float f=rough*(.48*a.w+.31*b.w+.21*c.x+.161*d.w);
    float axial=4.17*log(1.+1.26*y)+(.016+.116*mixAir)*f+.009*sin(t*23.);
    float h=fract(axial);
    float edge=.91-.264*ss(.0,.22,y)+.21*y+.067*sin(6.283*axial)*fall(.0,.93,y);
    float dist=edge-r+(.08+1.22*mixAir)*f;
    float gas=ss(-.034,.093,dist);
    float flame=fall(.12,1.41,y+.26*mixAir*f);
    float clear=fall(.0,1.05,y);
    float strands=ss(-.11,.3,b.y+.62*c.w+.48*d.y);
    float filament=exp2(-sq((dist-.025)*(24.-12.*mixAir)));
    float slope=.66-.23*y;
    float cone=min(abs(r-h*slope),abs(r-(1.-h)*slope));
    float oblique=exp2(-sq(cone*(25.-13.*y)))*clear;
    float disk=exp2(-sq((h-.519)*18.)-sq(4.24*r))*clear;
    float core=exp2(-sq(r/(.14+.64*abs(h-.5)+.24*y)))*clear;
    vec3 ion=mix(base,vec3(.14,.49,1.),.37);
    vec3 violet=mix(base,vec3(.59,.061,.54),.49);
    vec3 radiant=mix(ion,vec3(1.,.97,.96),.76);
    vec3 emit=ion*(.54+1.97*exp2(-y*10.))*gas;
    emit+=radiant*(2.18*core+oblique*1.17+disk*22.);
    emit+=vec3(1.,.41,.16)*(.34+.94*strands)*gas*mixAir;
    emit+=(violet*filament*2.18+ion*gas*.79)*(.31+strands);
    emit+=vec3(1.,.48,.29)*exp2(-sq((dist+.054)*21.))*(.08+1.64*strands)*(.36+mixAir);
    emit+=radiant*gas*exp(-21.*y)*2.51;
    float stream=field(vec3(q.x*7.,q.y*1.48,q.z*7.)+c.xyz*3.42+b.xyz*4.73).x;
    float wisps=ss(.19,.61,.6*c.x+.65*b.y+.51*d.z+.51*stream);
    float rim=exp2(-sq((dist+.031)*(12.-mixAir*5.)));
    emit*=vec3(.47,.63,.89)*(.37+.54*strands+.48*wisps);
    emit+=vec3(.47,.81,1.)*oblique*1.06;
    emit+=vec3(1.,.55,.27)*rim*wisps*(2.71+mixAir*9.47);
    emit+=radiant*gas*exp(-16.*y)*.74;
    emit+=vec3(.64,.37,.85)*gas*mixAir*wisps*2.41;
    float exhaust=smoke*gas*ss(.32,.91,y)*fall(1.14,1.75,y);
    return Medium(power*emit*flame*.32+vec3(.155,.174,.218)*exhaust,gas*flame*.18*min(1.,power)+exhaust);
  }
#endif

  ${litGLSL}
#if MODE == BLAST || MODE == NUCLEAR
  uniform sampler3D cells;
  vec4 blob(vec3 p){
    return texture(cells,p*.125+fract(vec3(.41421356,.73205081,.61803399)*seed))-.5;
  }
  float joinD(float a,float b,float k) {
    float h=max(k-abs(a-b),0.)/k;
    return max(a,b)+h*h*k*.25;
  }
#endif
#if MODE == BLAST
  float blastRadius(){
    return .05+.86*(1.-exp(-5.6*t))+.36*(1.-exp(-.62*t));
  }
  float blastLift(float expansion){
    return .42*expansion+.50*(1.-exp(-.50*t));
  }
#endif
  ${mushroomGLSL}
  ${burstGLSL}
  ${chargeGLSL}
  ${fireballGLSL}
#ifdef VOXEL
  uniform vec3 grid;
  uniform float layer;
#endif

  void main() {
#ifndef VOXEL
    vec3 dir=normalize(vSurface-vEye);
    vec3 inv=1./(sign(dir)*max(abs(dir),vec3(.000001))+vec3(equal(dir,vec3(0.)))*.000001);
    vec3 low=(vec3(-halfBox.x,0.,-halfBox.z)-vEye)*inv;
    vec3 high=(vec3(halfBox.x,2.*halfBox.y,halfBox.z)-vEye)*inv;
    vec3 a=min(low,high), b=max(low,high);
    float begin=max(0.,max(a.x,max(a.y,a.z)));
    float finish=min(b.x,min(b.y,b.z));
    vec2 uv=screenUV();
    if(useDepth) finish=min(finish,depthAt(uv)*length(vSurface-vEye)/surfaceDepth());
    if(finish<=begin)discard;
    vec3 dirPlanar=vec3(dir.x,0.,dir.z);
    float mid=clamp(-dot(dirPlanar,vEye)/max(.0001,dot(dirPlanar,dirPlanar)),begin,finish);
    vec3 center=vEye+mid*dir;
#else
    vec3 dir=vec3(0.);
#endif
#if MODE==BLAST
    float age=t/life,expansion=blastRadius();
#endif
    base=tint/max(.001,max(tint.r,max(tint.g,tint.b)));
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    float previous=-.55;
#ifndef VOXEL
#if MODE==BLAST
    jitter=.5+(jitter-.5)*(directDisplay?.102:mix(.129,.46,ss(80.,148.,steps)));
#elif MODE==NUCLEAR
    jitter=.5+(jitter-.5)*mix(.056,.31,ss(36.,154.,steps));
#else
    jitter=.41+jitter*.18;
#endif
#if MODE==BLAST
    float lift=blastLift(expansion);
    float rad=max(expansion*1.32,.30+1.30*(1.-exp(-2.7*t)));
#if STYLE==1
    rad=max(rad,1.62);
#endif
    float top=max(lift+expansion*1.12,.42);
#if STYLE==1
    top=.24+1.75*(1.-exp(-2.7*t));
#endif
#if STYLE==2
    float shell=chargeRadius();
    rad=max(shell*1.62,.2+1.5*(1.-exp(-6.2*t)));
    top=max(chargeLift(shell)+shell*1.55,.44);
#endif
#if STYLE==3
    float shell=tankRadius();
    rad=max(shell*1.48,tankReach()*1.42);
    top=max(tankLift(shell)+shell*1.42,.46);
#endif
    float cut=(top-vEye.y)*inv.y;
    if(dir.y>0.)finish=min(finish,cut);
    else if(dir.y<0.)begin=max(begin,cut);
    if(finish<=begin)discard;
    vec2 lean=vec2(wind*age*.9,0.);
    vec2 v=dir.xz-lean*dir.y;
    vec2 a0=vEye.xz-lean*vEye.y-vec2(wind*age*.35,0.);
    float qa=dot(v,v),qb=dot(a0,v),qc=dot(a0,a0)-rad*rad;
    float disc=qb*qb-qa*qc;
    if(disc<0.)discard;
    if(qa>.00001){
      begin=max(begin,(-qb-sqrt(disc))/qa);
      finish=min(finish,(-qb+sqrt(disc))/qa);
    }
    if(finish<=begin)discard;
#endif
#if MODE==NUCLEAR
    float roof=cloud.x+cloud.y*(.94-.33*cloud.z);
    float top=(roof-vEye.y)*inv.y;
    if(dir.y>0.)finish=min(finish,top);
    else if(dir.y<0.)begin=max(begin,top);
    if(finish<=begin)discard;
    vec2 drift=vec2(.67*wind,0.);
    vec2 eye2=vEye.xz-drift*vEye.y;
    vec2 ray2=dir.xz-drift*dir.y;
    float radius=max(cloud.y*max(1.,cloudShape.x)*1.62,.08+1.63*(1.-exp(-t*1.09)));
    float qa=dot(ray2,ray2),qb=dot(eye2,ray2),qc=dot(eye2,eye2)-radius*radius;
    float disc=qb*qb-qa*qc;
    if(disc<0.)discard;
    if(qa>.00001) {
      float root=sqrt(disc);
      begin=max(begin,(-qb-root)/qa);
      finish=min(finish,(-qb+root)/qa);
    }
    if(finish<=begin)discard;
#endif
    float ds=(finish-begin)/steps;
    vec3 p=vEye+dir*(begin+ds*jitter);
#else
    float ds=1.;
    vec3 p=gridLow+gridSize*vec3(gl_FragCoord.xy,layer+.5)/grid;
    vec4 voxel=vec4(0.);
#endif
    vec3 color=vec3(0.);
    float trans=1.;
    for(int i=0;i<160;i++,p+=dir*ds) {
      if(float(i)>=steps || trans<.005)break;
      Medium s;
#ifdef LIT
      scatter=vec3(0.);
      smokeNormal=vec3(0.,1.,0.);
#endif
#if MODE==BLAST
#if STYLE==1
      s=impact(p,expansion,age);
#elif STYLE==2
      s=charge(p,age);
#elif STYLE==3
      s=fireball(p,age);
#else
      s=burst(p,expansion,age);
#endif
#elif MODE==NUCLEAR
      s=mushroom(p);
#elif MODE==WICK
      s=candle(p);
#elif MODE==PLUME
      s=jet(p);
#else
      s=flame(p,previous);
#endif
      float raw=s.extinction;
#if MODE==NUCLEAR
      float fade=fall(1.51,1.748,abs(p.z))*fall(1.86,2.096,abs(p.x))*fall(1.64,1.875,p.y);
#elif MODE==BLAST
      float fade=fall(halfBox.z*.86,halfBox.z,abs(p.z))*fall(halfBox.x*.86,halfBox.x,abs(p.x))
        *fall(halfBox.y*1.78,halfBox.y*2.,p.y);
#else
      float fade=fall(1.04,1.275,abs(p.z))*fall(1.31,1.64,abs(p.x))*fall(1.43,1.795,p.y);
#endif
      float delta=ds*fade;
#ifdef VOXEL
      voxel=vec4(s.extinction,max(s.emission.r,max(s.emission.g,s.emission.b)),0.,1.)*vec4(vec2(fade),1.,1.);
      break;
#endif
#if defined(LIT) && !defined(VOXEL)
      if(raw>.0005)s.emission+=scatter*(s.extinction/raw)*smokeLight(p,dir);
#endif
      float tau=delta*s.extinction;
      float pass=exp(-tau);
      color+=trans*s.emission*(tau>.0001 ? (1.-pass)/max(.00001,s.extinction):delta);
      trans*=pass;
    }
#ifdef VOXEL
    gl_FragColor=min(voxel,vec4(4000.));
#else
    vec3 offset=vec3(0.);
    if(useColor && haze>.0 && power>.0) {
      float y=center.y;
      float strength=ss(0.,.33,y)*fall(1.0,1.76,y);
      float r=length(center.xz-vec2(wind*y,0.));
      strength*=fall(.17,1.06,r);
#if MODE==BLAST
      strength=fall(.45,1.45,length(center*vec3(1.,1.32,1.)))*fall(.11,1.31,t);
#endif
#if MODE==NUCLEAR
      strength=fall(.16,1.22,r)*fall(cloud.x+.12,cloud.x+.48,center.y)*fall(.4,4.6,t)*.58;
#endif
      vec2 wave=field(center*vec3(5.,9.,5.)-vec3(0.,t*6.,0.)).xy;
      vec2 shift=wave*strength*.012*haze*min(1.,power)*ss(.0,.4,finish-begin);
      vec2 other=clamp(uv+shift,0.,1.);
      if(!useDepth || depthAt(other)>begin*surfaceDepth()/length(vSurface-vEye)) offset=trans
        *(texture2D(sceneColor,other).rgb-texture2D(sceneColor,uv).rgb);
    }
    float alpha=1.-trans;
    if(alpha<.0004 && dot(abs(color)+abs(offset),vec3(1.))<.0007)discard;
    if (directDisplay) {
      alpha=max(alpha,ss(.0,.92,max(color.r,max(color.b,color.g))));
      gl_FragColor=vec4(color/max(.001,alpha),alpha);
#include <tonemapping_fragment>
#include <colorspace_fragment>
      gl_FragColor.rgb*=alpha;
    } else {
      gl_FragColor=vec4(color+offset,alpha);
    }
#endif
  }`
