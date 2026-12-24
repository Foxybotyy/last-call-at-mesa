import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { bake, stack, patch, worldPoint, noise, faults, fineGrain } from '../engine/surfaces.js'
import { wetFloor } from '../engine/wet.js'
import { soilGLSL } from '../engine/soil.js'

export const LOT = { x0: -34, x1: 36, z0: -24, z1: 24 },
  ROAD = { z0: 26, z1: 35 }

export function materials(r, size = 2048) {
  const layers = stack(size, 6),
    order = ['asphalt', 'concrete', 'dirt', 'macro', 'grit', 'slab']
  const lay = (name, o) => bake(r, { ...o, size, stack: layers, layer: order.indexOf(name) })
  lay('asphalt', {
    metres: 2.6,
    relief: 0.005,
    glsl: `
  float wide=fb(uv*3.,3.,5),mid=fb(uv*17.,17.,4),worn=smoothstep(.36,.62,wide*.55+mid*.45);
  vec2 w=uv+.0011*wob(uv,260.,2);
  vec3 g=cells(w*158.,158.),g2=cells(w*310.+3.,310.),g3=cells(uv*690.+7.,690.);
  float r1=mix(.03,.17,fract(g.z*17.1)),r2=mix(.04,.16,fract(g2.z*11.3));
  float a=smoothstep(r1,r1+.085,g.y)*step(.46,g.z),b=smoothstep(r2,r2+.13,g2.y)*step(.24,g2.z)*(1.-a),
    fine=smoothstep(.02,.22,g3.y)*g3.z;
  float gone=step(.925,fract(g.z*41.7))*a,bare=smoothstep(1.-1.10*worn,1.18-1.10*worn,fract(g.z*5.3)),
    bare2=smoothstep(1.-1.05*worn,1.25-1.05*worn,fract(g2.z*7.9));
  float ravel=smoothstep(.57,.72,fb(uv*7.+41.,7.,6));
  height=.40+.27*a*(.75+.25*fract(g.z*9.1))+.17*b*(.6+.4*g2.z)+.08*fine*(1.-a)*(1.-b)+.10*(wide-.5)-.50*gone-.16
    *ravel*(1.-a);
  vec3 tar=mix(vec3(.050,.048,.046),vec3(.122,.114,.102),worn*.8+.2*mid)*(.70+.55*fine);
  float t=fract(g.z*23.7),t2=fract(g2.z*19.3);
#define TONE(t) (t<.34?vec3(.135,.133,.130):t<.56?vec3(.225,.208,.180):t<.74?vec3(.075,.074,.076):t<.88?vec3(.300,.280,.245):t<.95?vec3(.205,.138,.105):vec3(.42,.405,.37))
  colour=mix(tar,TONE(t2)*(.82+.36*fine),b*(.30+.62*bare2));
  colour=mix(colour,TONE(t)*(.86+.24*mid),a*(.26+.70*bare)*(1.-gone));
  colour*=mix(1.,.45,gone);
  colour=mix(colour,vec3(.185,.145,.105)*(.6+.7*fine),ravel*(1.-a)*.55);
  rough=.93-.16*a*bare-.10*(1.-worn);`
  })
  lay('macro', {
    metres: 13,
    glsl: `
  vec2 bend=.085*wob(uv,5.,3)+.0085*wob(uv,41.,4)+.0011*wob(uv,430.,2);
  float vary=fb(uv*9.+3.,9.,4),weak=smoothstep(.555,.63,fb(uv*3.+21.,3.,5));
  vec2 a=seams((uv+bend)*4.,4.,.78),b=seams((uv+bend*.7)*40.+.5,40.,.97),c=seams((uv+bend*.5)*112.+.5,112.,.95);
  float d=a.x*13./4.,w=(.0060+.0140*a.y)*smoothstep(.26,.44,vary)*(.75+.5*fb(uv*150.,150.,3)),s=shut(d,w);
  float d1=b.x*13./40.,near=smoothstep(.55,.05,d),
    w1=(.0012+.0042*b.y*b.y+.0022*smoothstep(.45,.7,fb(uv*70.,70.,3)))
    *max(weak,near*.50*step(.70,b.y)*smoothstep(.46,.60,fb(uv*22.,22.,3))),s1=shut(d1,w1);
  float d2=c.x*13./112.,w2=(.0008+.0020*c.y)*smoothstep(.60,.65,fb(uv*3.+21.,3.,5)+.05*(fb(uv*30.,30.,3)-.5)),
    s2=shut(d2,w2);
  if(s1<s){
    s=s1;
    w=w1;
  }
  if(s2<s){
    s=s2;
    w=w2;
  }
  vec4 k=crackData(s,w,smoothstep(.40,.68,fb(uv*31.+7.,31.,4)));
  colour=k.rgb;
  vec2 q=uv*3.,i=floor(q),f=fract(q)-.5+.010*wob(uv,90.,3);
  vec2 half2=.12+.22*h22(i+2.);
  float e=max(abs(f.x)-half2.x,abs(f.y)-half2.y);
  height=step(.70,h21(i+5.))*smoothstep(.003,-.003,e);
  rough=1.;`
  })
  lay('slab', {
    metres: 6,
    glsl: `
  vec2 bend=.12*wob(uv,4.,3)+.0125*wob(uv,38.,4)+.0016*wob(uv,300.,3);
  float vary=fb(uv*8.+3.,8.,4);vec2 a=seams((uv+bend)*3.,3.,.74),b=seams((uv+bend)*10.+.5,10.,.62);
  float d=a.x*2.,w=(.0018+.0085*a.y*a.y)*smoothstep(.30,.47,vary),s=shut(d,w);
  float d1=b.x*.6,w1=(.0009+.0034*b.y)*smoothstep(.55,.04,d)*smoothstep(.38,.52,fb(uv*17.,17.,4)),s1=shut(d1,w1);
  if(s1<s){s=s1;w=w1;}
  vec4 k=crackData(s,w,smoothstep(.42,.70,fb(uv*27.+7.,27.,4)));colour=k.rgb;height=0.;rough=1.;`
  })
  lay('grit', {
    metres: 1.5,
    relief: 0.0042,
    glsl: `
  vec3 g=cells(uv*116.,116.),g2=cells(uv*300.+3.,300.),g3=cells(uv*50.+5.,50.);float fine=fb(uv*440.,440.,3);
  float a=smoothstep(.60,.30,g.x),b=smoothstep(.55,.25,g2.x),c=smoothstep(.58,.36,g3.x)*step(.6,g3.z);
  height=.25+.42*a*(.5+.5*g.z)+.14*b+.38*c+.07*fine;
  float t=.30+.46*a*(.35+.9*g.z)+.14*b*g2.z+.34*c*(.5+.6*fract(g3.z*9.))+.10*fine;colour=vec3(t);rough=.82-.22*max(a,c)+.1*fine;`
  })
  const slab = {
    metres: 4,
    relief: 0.0026,
    glsl: `
  float wide=fb(uv*3.,3.,7),mid=fb(uv*13.+5.,13.,6),fine=fb(uv*120.,120.,4),cloud=fb(uv*5.+31.,5.,6);
  float sand=h21(floor(uv*2048.)),sand2=vn(uv*1100.,1100.);
  float wear=smoothstep(.40,.74,wide*.42+mid*.38+fine*.20);
  vec3 g=cells(uv*250.,250.),g2=cells(uv*540.+3.,540.),g3=cells(uv*128.+7.,128.);
  float s1=smoothstep(.50,.30,g.x+.12*(fine-.5))*smoothstep(1.-.80*wear,1.-.80*wear+.18,g.z),
    s2=smoothstep(.52,.28,g2.x)*smoothstep(1.-.9*wear,1.-.9*wear+.25,g2.z);
  float s3=smoothstep(.46,.30,g3.x+.10*(fine-.5))*smoothstep(.90,.96,g3.z+.10*wear);
  vec3 tone=mix(vec3(.13,.125,.12),vec3(.40,.345,.27),fract(g.z*17.3));
  tone=mix(tone,vec3(.20,.13,.095),step(.82,fract(g.z*31.7)));
  tone=mix(vec3(.27,.25,.22),tone,.6);
  vec3 tone3=mix(vec3(.15,.145,.14),vec3(.36,.32,.26),fract(g3.z*23.3));
  float broom=fb(vec2(uv.x*9.,uv.y*520.),520.,2)*.6+fb(vec2(uv.x*31.,uv.y*260.),260.,2)*.4;
  broom=(broom-.5)*(1.-wear)*smoothstep(.35,.6,cloud);
  vec3 pc=cells(uv*88.+1.,88.),pd=cells(uv*300.+1.,300.);
  float pr=.05+.16*fract(pc.z*91.),pit=smoothstep(pr,pr*.45,pc.x+.07*(fine-.5))*step(.90,pc.z);
  pit=max(pit,smoothstep(.22,.08,pd.x)*step(.955,pd.z));
  height=.60+.10*(fine-.5)+.05*(sand2-.5)+.26*broom+.16*(wide-.5)-.17*wear+.13*s1+.05*s2+.12*s3*wear-.55*pit;
  colour=mix(vec3(.262,.250,.228),vec3(.372,.355,.322),smoothstep(.28,.70,wide*.55+cloud*.45));
  colour*=.93+.14*mid;
  colour*=1.+.20*(sand-.5)+.16*(sand2-.5)+.55*broom;
  colour=mix(colour,colour*vec3(.80,.765,.71),wear*.55);
  colour=mix(colour,tone,s1*.40);
  colour*=1.+.35*s2*(g2.z-.55);
  colour=mix(colour,tone3,s3*.30);
  float oil=smoothstep(.52,.80,fb(uv*4.+17.,4.,7)),drop=smoothstep(.60,.76,fb(uv*19.+3.,19.,5)*.7+mid*.3),
    tide=fb(uv*3.+47.,3.,6);
  colour*=1.-.42*oil;
  colour*=1.-.24*drop;
  colour*=1.-.13*smoothstep(.50,.56,tide)+.08*smoothstep(.030,.0,abs(tide-.5));
  colour=mix(colour,colour*vec3(1.10,.86,.62),smoothstep(.60,.80,fb(uv*6.+71.,6.,6))*.45);
  colour*=1.-.60*pit;
  rough=.80+.10*(fine-.5)+.08*wear-.20*oil;`
  }
  lay('concrete', slab)
  layers.concrete = bake(r, { ...slab, size: 1024 })
  lay('dirt', {
    metres: 6,
    relief: 0.03,
    glsl: `
  float wide=fb(uv*6.,6.,6),fine=fb(uv*64.,64.,4);vec3 g=cells(uv*46.,46.),g2=cells(uv*130.,130.);
  float peb=smoothstep(.42,.16,g.x)*step(.68,g.z),grit=smoothstep(.5,.2,g2.x)*step(.4,g2.z);
  height=.4+.3*wide+.12*fine+.30*peb+.09*grit;
  colour=mix(vec3(.155,.098,.062),vec3(.31,.215,.142),wide*.75+fine*.35);
  colour=mix(colour,vec3(.24,.20,.17)*(.55+.7*g.z),peb*.85);colour*=.84+.3*grit*g2.z;
  rough=.93-.08*peb;`
  })
  return layers
}

const sandGrain = `
  void sandAt(vec2 p,inout vec3 c,inout vec2 lean){
    vec4 a=texture(gFine,p*1.63),b=texture(gFine,p.yx*.57+.3),e=texture(gFine,mat2(.8,.6,-.6,.8)*p*.19+.7),
      k=texture(gMap,vec3(p*.41+.2,4.)),kn=texture(gNor,vec3(p*.41+.2,4.));
    float lag=smoothstep(.47,.60,e.a+.10*(b.a-.46));
    c*=1.+.95*(a.a-.46)+.75*(b.a-.46)+.55*(e.a-.46);
    c*=mix(1.,.62+.95*k.r,lag*.75);
    c=mix(c,vec3(dot(c,vec3(.33)))*vec3(1.12,1.,.88),lag*smoothstep(.45,.8,k.r)*.55);
    lean=lean*.35+(a.xy*2.-1.)*.42+(b.xy*2.-1.)*.50+(e.xy*2.-1.)*.30+(kn.xy*2.-1.)*.62*lag;
  }`

export function land(x, z) {
  const s = T.MathUtils.smoothstep,
    ax = Math.max(LOT.x0 - 4 - x, x - LOT.x1 - 4, 0),
    az = Math.max(LOT.z0 - 3 - z, z - ROAD.z1 - 2, 0)
  const inRoad = z > ROAD.z0 - 1 && z < ROAD.z1 + 1,
    d = inRoad ? 0 : Math.hypot(z > LOT.z1 && z < ROAD.z1 ? 0 : ax, az),
    far = Math.hypot(x, z)
  const n = (a, b) =>
    Math.sin(x * a + 1.7 * Math.sin(z * b * 0.73 + 2.1)) * Math.cos(z * b + 1.3 * Math.sin(x * a * 0.61))
  let h = s(d, 0, 26) * (0.55 * n(0.071, 0.083) + 0.28 * n(0.19, 0.17) + 0.12 * n(0.43, 0.51) + 0.35)
  h +=
    s(far, 70, 190)
    * (5 + 7 * n(0.021, 0.018) + 3.4 * n(0.052, 0.047) + 1.1 * n(0.13, 0.12))
    * s(-z + 0.55 * Math.abs(x), -20, 90)
  return Math.max(-0.02, h) * (inRoad ? 0 : 1) - (d <= 0 ? 0.06 : 0.02)
}

export function ground(A) {
  A.soilU = { fill: { value: 2 }, soilMap: { value: null } }
  const { scene, renderer } = A,
    tex = materials(renderer, A.small ? 1024 : 2048)
  const material = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1 })
  material.defines = { ...material.defines }
  const u = {
    gMap: { value: tex.map.texture },
    gNor: { value: tex.normalMap.texture },
    gFine: { value: fineGrain(renderer).maps.normalMap }
  }
  patch(material, 'station-ground', s => {
    Object.assign(s.uniforms, u, A.soilU)
    s.vertexShader =
      'varying vec3 aeWorld;\n' + s.vertexShader.replace('#include <project_vertex>', worldPoint)
    s.fragmentShader =
      `varying vec3 aeWorld;uniform float fill;
  uniform mediump sampler2DArray gMap,gNor;uniform sampler2D gFine;
  ${sandGrain}
  ${soilGLSL}
  #define FAULT gMap
  ${faults}
  float seal=0.;bool pits=false;
  float pot0=9.;vec2 potG=vec2(0.),potP=vec2(0.);
  float potDrop(vec2 p){float e=pot0+dot(potG,p-potP);return .021*(1.-smoothstep(.90,.975,e))+.030*(1.-smoothstep(.15,.92,e));}
  vec3 breakAt(vec2 q,vec3 at,vec2 gx,vec2 gy,bool slab){
   vec3 k=faultAt(q,at,gx,gy);if(!slab)return seal>.5&&k.y>.0050?vec3(.05,0.,0.):k;
   float a=abs(mod(q.x+17.75,4.3)-2.15),b=min(abs(q.y-.1),min(abs(q.y+5.6),abs(q.y-5.8)));
   float s=min(a,b)-.0062+.0011*sin(q.x*31.+q.y*23.)*sin(q.x*13.-q.y*47.);
   return s<k.x?vec3(s,.0115,.45+.4*sin(q.x*3.1+q.y*2.3)):k;
  }
  float line(float v,float c,float w){return 1.-smoothstep(w-.012,w+.012,abs(v-c));}
  float inside(vec2 p,vec4 b){vec2 a=smoothstep(b.xy-.02,b.xy+.02,p)*(1.-smoothstep(b.zw-.02,b.zw+.02,p));return a.x*a.y;}
  `
      + s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
  vec2 p=aeWorld.xz;
  vec3 eyeWay=normalize(cameraPosition-aeWorld);
  float eyeFar=length(cameraPosition-aeWorld);
  vec3 litC=vec3(1.);
  vec2 litN=vec2(0.);
  float litR=.93,litPx=length(fwidth(p))*.7;
#ifdef LITTER
  {
    float near=1.-smoothstep(8.,14.,eyeFar),
      e=max(max(min(min(p.x-(${LOT.x0}.),${LOT.x1}.-p.x),min(p.y-(${LOT.z0}.),${LOT.z1}.-p.y)),min(p.y-${ROAD.z0}.,${ROAD.z1}.-p.y)),
      max(min(4.5-abs(p.x+14.),3.-abs(p.y-25.)),min(4.5-abs(p.x-16.),3.-abs(p.y-25.))));
    vec2 step_=abs(p-vec2(-1.2,-14.))-vec2(7.62,4.95);
    float house=max(step_.x,step_.y),rim=min(min(p.x+15.6,1.6-p.x),min(p.y+5.6,5.8-p.y));
    if(near>0.&&house>-.1&&(e<3.2||house<1.||abs(rim)<.7)){
      vec3 c=vec3(.215,.165,.122);
      groundLitter(p,litPx,.42,near,c,litN,litR);
      litC=c/vec3(.215,.165,.122);
    }
  }
#endif
  vec2 dx0=dFdx(p),dy0=dFdy(p),gx=dx0*.25,gy=dy0*.25,ga=dx0/2.6,gb=dy0/2.6;
  float px=max(length(dx0),length(dy0));
  vec2 ragged=(vec2(fb(p*2.3,4096.,4),fb(p*2.3+9.,4096.,4))-.5)*.075;
  float bite=smoothstep(.60,.74,fb(p*1.35+61.,4096.,5));
  float rimPad=min(min(p.x+15.6,1.6-p.x),min(p.y+5.6,5.8-p.y))+ragged.x-bite*.20;
  pad=smoothstep(-.012,.012,rimPad);
  bool slab=pad>.5;
  vec3 at=slab?vec3(1./6.,5.,1.):vec3(1./13.,3.,1.);
  float most=slab?.026:.030,skin=slab?.0035:.0062;
  vec3 raw=slab?vec3(.05,0.,0.):faultAt(p,at,dx0,dy0);
  seal=slab?0.:smoothstep(.565,.58,fb(p*.13+19.,4096.,3));
  float pore0=textureGrad(gFine,p*2.78,dx0*2.78,dy0*2.78).a,tar=seal*step(.0050,raw.y)
    *(1.-smoothstep(.85,1.,
    (abs(raw.x)+.016*(fb(p*5.,4096.,3)-.5)+.004*(pore0-.46))/(.003+.024*smoothstep(.0050,.0085,raw.y))));
  if(!slab){
    pot0=potAt(p);
    pits=pot0<1.6;
    if(pits){
      potP=p;
      float e=max(.004,px*.8);
      potG=clamp(vec2(potAt(p+vec2(e,0.)),potAt(p+vec2(0.,e)))-pot0,-.3,.3)/e;
    }
  }
#define GRIT(q) textureGrad(gFine,(q)*2.78,dx0*2.78,dy0*2.78).a
#define SKIN(q) ((1.-(slab?textureGrad(gMap,vec3((q)*.25,1.),gx,gy).a:textureGrad(gMap,vec3((q)/2.6,0.),ga,gb).a))*skin+(pits?potDrop(q):0.))
  vec3 fk=breakAt(p,at,dx0,dy0,slab);
  vec2 slant=eyeWay.xz/max(eyeWay.y,.20);
  float sunk=0.;
  vec2 lean=vec2(0.);
  if(eyeFar<11.){
    float z=0.;
    vec2 q=p;
    for(int i=0;i<24;i++){
      fk=breakAt(q,at,dx0,dy0,slab);
      float h=SKIN(q)+faultDepth(fk,GRIT(q),most);
      if(z>=h-.0002)break;
      z+=max(.0008,(h-z)*.34);
      q=p-slant*z;
    }
    p=mix(q,p,smoothstep(8.,11.,eyeFar));
  }
  if(px<.05){
    fk=breakAt(p,at,dx0,dy0,slab);
    float h0=faultDepth(fk,GRIT(p),most),e=max(.0012,px*.7);
    if(fk.x<.03){
      vec2 qx=p+vec2(e,0.),qy=p+vec2(0.,e);
      lean=clamp(vec2(faultDepth(breakAt(qx,at,dx0,dy0,slab),GRIT(qx),most)-h0,
        faultDepth(breakAt(qy,at,dx0,dy0,slab),GRIT(qy),most)-h0)/e,-2.2,2.2);
    }
    sunk=h0*clamp(fk.y*2./px+.15,0.,1.);
  }
  vec2 q=mat2(.8,.6,-.6,.8)*p;
  float blend=smoothstep(.35,.65,fb(p*.21+40.,4096.,3));
  vec4 a0=mix(textureGrad(gMap,vec3(p/2.6,0.),ga,gb),texture(gMap,vec3(q*.31+.37,0.)),blend*step(9.,eyeFar)
    *smoothstep(9.,16.,eyeFar)),an=mix(textureGrad(gNor,vec3(p/2.6,0.),ga,gb),texture(gNor,vec3(q*.31+.37,0.)),
    blend*smoothstep(9.,16.,eyeFar));
  vec4 m0=texture(gMap,vec3(p/13.,3.));
  float near0=1.-smoothstep(3.5,11.,eyeFar);
  vec4 grit0=texture(gMap,vec3(p*.66667,4.)),gritN=texture(gNor,vec3(p*.66667,4.));
  vec4 c0=texture(gMap,vec3(p*.25,1.)),cn=texture(gNor,vec3(p*.25,1.)),
    d0=mix(texture(gMap,vec3(p*.166,2.)),texture(gMap,vec3(q*.071,2.)),.4),dn=texture(gNor,vec3(p*.166,2.));
  float broad=fb(p*.085+12.,4096.,5),worn=fb(p*1.7,4096.,5);
  float lot=min(min(p.x-(${LOT.x0}.),${LOT.x1}.-p.x),min(p.y-(${LOT.z0}.),${LOT.z1}.-p.y));
  float road=min(p.y-${ROAD.z0}.,${ROAD.z1}.-p.y),
    drive=max(min(4.5-abs(p.x+14.),3.-abs(p.y-25.)),min(4.5-abs(p.x-16.),3.-abs(p.y-25.)));
  float edge=max(max(lot,road),drive)+(fb(p*.55,4096.,5)-.56)*4.6;
  soil=smoothstep(.35,-.55,edge+(a0.a-.5)*.8);
  float drift=smoothstep(.60,.80,fb(p*.24+77.,4096.,5)+.16*smoothstep(7.,0.,max(lot,road)))*.75;
  float kerbD=length(vec2(max(abs(p.x+7.)-4.42,0.),abs(p.y)-2.3))-.60,
    stepD=length(max(abs(p-vec2(-1.2,-14.))-vec2(7.62,4.95),0.)),loose=fb(p*1.1+23.,4096.,5),
    gust=fb(p*.33+5.,4096.,4);
  float bank=max(smoothstep(.55,.02,abs(rimPad+.10))*smoothstep(.44,.66,gust)*.9,
    max(smoothstep(.42,.0,kerbD)*smoothstep(.42,.70,gust+.12),smoothstep(1.0,.02,stepD)
    *smoothstep(.34,.62,gust+.10)));
  bank*=smoothstep(.30,.62,loose+.42*bank);
  float seam=pad*max(max(line(mod(p.x+15.6,4.3),0.,.018),line(mod(p.x+15.6,4.3),4.3,.018)),
    max(line(p.y,.1,.018),max(line(p.y,-5.6,.03),line(p.y,5.8,.03))));
  vec3 road0=a0.rgb*(.62+.80*broad)*(.88+.26*worn);
  vec4 pore=textureGrad(gFine,p*2.78,dx0*2.78,dy0*2.78);
  road0*=1.+.75*(pore.a-.46)*near0;
  vec3 roadN=an.xyz;
  roadN.xy+=(pore.xy-.5)*.42*near0;
  float mend=smoothstep(.35,.65,m0.a),hem=textureLod(gMap,vec3(p/13.,3.),3.4).a;
  hem=4.*hem*(1.-hem);
  road0=mix(road0,road0*.36+vec3(.010),mend*.85);
  an.a=mix(an.a,.80,mend*.5);
  tar=max(tar,smoothstep(.62,.80,hem+.75*(fb(p*2.6,4096.,5)-.5)+.22*(pore0-.46))*.8);
  vec4 f0=textureGrad(gFine,p*2.78,dx0*2.78,dy0*2.78),f1=textureGrad(gFine,p.yx*.83+.3,dx0.yx*.83,dy0.yx*.83);
  c0.rgb*=1.+1.05*(f0.a-.46)+.50*(f1.a-.46);
  cn.xy+=(f0.xy-.5)*.62+(f1.xy-.5)*.30;
  float pe=pits?pot0+dot(potG,p-potP):9.;
  if(pe<1.3){
    float in2=1.-smoothstep(.93,.985,pe),rim=smoothstep(1.22,.99,pe)*(1.-in2);
    vec3 base=d0.rgb*(.50+.85*grit0.r)*(.72+.5*pore.a);
    road0=mix(road0*(1.-.35*rim*pore.a),mix(vec3(.030,.028,.026),base,smoothstep(.965,.80,pe)),in2);
    vec2 e2=vec2(max(.006,px),0.);
    float h1=potDrop(p);
    vec2 tip=vec2(potDrop(p+e2)-h1,potDrop(p+e2.yx)-h1)/e2.x;
    roadN.xy=mix(roadN.xy,.5+(gritN.xy-.5)*1.3,in2)+clamp(tip,-1.4,1.4)*.36;
    an.a=mix(an.a,.95,in2);
    tar*=1.-in2;
  }
  tar*=1.-pad;
  road0=mix(road0,vec3(.0135,.0130,.0128)*(.8+.5*pore.a),tar*.96);
  roadN.xy=mix(roadN.xy,vec2(.5)+(vec2(fb(p*13.,4096.,3),fb(p*13.+5.,4096.,3))-.5)*.16+(roadN.xy-.5)*.35,tar);
  an.a=mix(an.a,.66+.20*worn,tar);
  vec3 ground=mix(road0,c0.rgb*(.72+.42*broad),pad);
  nmap=mix(roadN,cn.xyz,pad);
  rough0=mix(an.a,cn.a,pad);
  bed=mix(a0.a,.62+c0.a*.2,pad);
  ground*=1.-.16*seam;
  float oil=0.;
  for(int i=0;i<4;i++){
    vec2 o=p-vec2(i<2?-10.:-4.6,mod(float(i),2.)<.5?3.9:-3.8);
    oil+=smoothstep(1.35,.1,length(o*vec2(.55,1.))+(worn-.5)*1.3)*.6;
  }
  for(int i=0;i<4;i++){
    vec2 o=p-vec2(7.6+float(i)*3.,-9.6);
    oil+=smoothstep(.95,.05,length(o)+(worn-.5)*1.4)*.62;
  }
  {
    float along=fb(vec2(p.x*.35,p.y*5.),4096.,4),lanes=0.;
    for(int i=0;i<3;i++){
      float z=float(i-1)*4.05;
      lanes+=smoothstep(.30,.05,abs(abs(p.y-z)-.74)+.10*(along-.5));
    }
    float reach2=smoothstep(-19.,-14.,p.x)*smoothstep(5.,0.,p.x);
    ground*=1.-.34*lanes*reach2*smoothstep(.30,.62,along);
    float arcs=0.;
    for(int i=0;i<4;i++){
      vec2 c=vec2(-19.+float(i)*7.3,14.+3.*sin(float(i)*2.));
      float R=9.6+float(i)*1.3,a=length(p-c);
      arcs+=smoothstep(.13,.05,abs(abs(a-R)-.72))
        *smoothstep(.45,.62,fb(vec2(atan(p.y-c.y,p.x-c.x)*3.+float(i)*5.,a*.2),4096.,4));
    }
    ground*=1.-.42*min(1.,arcs)*smoothstep(.25,.6,along+.2);
    float z0=(smoothstep(1.2,.1,abs(abs(p.y)-4.0))+smoothstep(1.1,.1,abs(p.y)))*reach2,
      crowd=smoothstep(.50,.70,fb(p*vec2(.55,1.1)+81.,4096.,4)),dr=0.;
    vec2 wob2=.10*(vec2(fb(p*9.,4096.,3),fb(p*9.+5.,4096.,3))-.5);
    for(int i=0;i<2;i++){
      float sc=i<1?3.1:11.;
      vec2 g=(p+wob2*(i<1?1.:.35))*sc+float(i)*7.3,gi=floor(g);
      float h=h21(gi+3.),R=.05+.22*h*h;
      vec2 e=fract(g)-.5+.6*(h22(gi)-.5);
      dr=max(dr,smoothstep(R,R*.45,length(e))*step(h21(gi+17.),(i<1?.55:.40)*z0*crowd)*(.35+.65*h21(gi+29.)));
    }
    ground*=1.-.62*dr;
    oil+=dr*.5;
    ground*=1.-.40*smoothstep(.34,.0,kerbD+.12*(loose-.5))*step(0.,kerbD);
    ground*=1.-.5*smoothstep(.05,.012,abs(rimPad))*(1.-bank);
  }
  ground*=1.-min(.72,oil);
  rough0=mix(rough0,.42,min(.7,oil));
  float paint=0.;
  float lane=step(26.4,p.y)*step(p.y,34.6);
  ground*=1.+lane*.22*(cos((p.y-26.5)*3.1416*2./2.0)*.5+.5)-lane*.05;
  for(int i=0;i<6;i++)paint+=line(p.x,6.1+float(i)*3.,.055)*step(-12.6,p.y)*step(p.y,-7.2);
  paint+=line(p.y,30.5,.06)*step(.5,fract(p.x*.083));
  paint+=line(p.y,26.6,.06)+line(p.y,34.4,.06);
  paint*=smoothstep(.36,.62,worn+.25*a0.a)*.8;
  paint*=smoothstep(.30,.62,a0.a+.22*grit0.r*near0);
  ground=mix(ground,vec3(.50,.475,.41),paint);
  rough0=mix(rough0,.72,paint);
  float sand=max(max(soil,bank*.92),drift*(1.-pad*.6)*(.55+.45*step(a0.a,.55)));
  vec3 dc=d0.rgb*mix(.72,1.05,broad);
  vec2 dl=dn.xy*2.-1.;
  sandAt(p,dc,dl);
  float litK=smoothstep(.45,.95,sand),sr=mix(.93,litR,litK);
  dc*=mix(vec3(1.),litC,litK);
  dl+=litN*litK;
  ground=mix(ground,dc*mix(.82,1.,soil),sand);
  nmap=mix(nmap,vec3(dl*.5+.5,1.),max(soil,sand*.6));
  rough0=mix(rough0,sr,sand);
  float drop=sunk*(1.-soil);
  ground=mix(ground,vec3(.105,.082,.060),fk.z*smoothstep(.001,.005,drop)*.65)*mix(1.,exp(-drop*200.),.95);
  nmap.xy+=lean*.5*(1.-soil);
  rough0=mix(rough0,.95,smoothstep(.0005,.003,drop));
  ${A.film ? A.film.ground : ''}diffuseColor.rgb=ground;`
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rough0;')
        .replace(
          '#include <normal_fragment_maps>',
          `
   {vec3 n=nmap*2.-1.;n.xy*=mix(1.,.5,smoothstep(18.,60.,length(vViewPosition)));
    normal=normalize((viewMatrix*vec4(n.x,n.z,n.y,0.)).xyz);}
   #include <normal_fragment_maps>`
        )
        .replace(
          '#include <lights_fragment_maps>',
          '#include <lights_fragment_maps>\n {vec2 z=aeWorld.xz;float pd=min(length(max(abs(z+vec2(7.,0.))-vec2(9.5,7.5),0.)),length(max(abs(z-vec2(-1.2,-14.))-vec2(8.5,6.5),0.)));iblIrradiance*=mix(mix(vec3(1.),fill*vec3(1.75,1.42,1.05),smoothstep(3.,17.,pd)),fill*vec3(3.1,2.35,1.45),smoothstep(.35,1.,soil));}'
        )
  })
  if (A.film) Object.assign(u, A.film.uniforms)
  wetFloor(A, material, {
    mask:
      (A.film ? A.film.glsl : '')
      + `
  float bed=.5,rough0=.9,pad=0.,soil=0.,burnt=0.;
  vec3 nmap=vec3(0.,0.,1.);
  const vec3 POTS[7]=vec3[7](vec3(-5.9,10.4,.44),vec3(4.4,13.2,.78),vec3(-19.6,3.6,.66),vec3(-11.2,14.6,.92),
    vec3(19.2,11.6,.74),vec3(24.,-2.6,.58),vec3(-1.6,18.4,.62));
  float potAt(vec2 p){
    float m=9.,s=0.;
    for(int i=0;i<7;i++){
      vec2 d=p-POTS[i].xy;
      float R=POTS[i].z,q=dot(d,d);
      if(q<R*R*3.6){
        s=float(i);
        m=length(d*vec2(1.,1.22+.2*sin(s*2.)))/R;
      }
    }
    return m>8.?m:m+1.05*(fb(p*2.7+s*3.,4096.,5)-.5)+.20*(fb(p*17.,4096.,4)-.5);
  }
  vec2 poolMask(vec2 p){
    float shelter=smoothstep(1.2,-1.,max(abs(p.x+7.)-8.,abs(p.y)-5.2)+(fb(p*.9+3.,4096.,4)-.5)*2.6);
    float basin=.44*fb(p*vec2(.13,.21)+7.3,4096.,3)+.42*fb(p*vec2(.30,.52)+2.1,4096.,4)+.14*fb(p*2.1,4096.,4);
    float level=mix(.30,.52,puddles)-shelter*.4-soil*.5-burnt*.12;
    float rim=basin+(bed-.5)*.09;
    float w=smoothstep(level+.004,level-.010,rim)*step(.001,puddles);
    float pe=potAt(p);
    if(pe<1.3)w=max(w*smoothstep(.95,1.05,pe),smoothstep(.62,.50,pe+.10*(bed-.5))*step(.001,puddles));
    float wetRim=max(smoothstep(level+.15,level-.005,rim),smoothstep(1.0,.6,pe))*(1.-soil*.7);
    float film=wetness*(1.-shelter*.92)*(1.-soil*.62)*(1.-burnt*.7)
      *smoothstep(.30,.60,fb(p*.16+51.,4096.,4)+.16);
    ${A.film ? 'float fuel=fuelAt(p);w=max(w,fuel*.96);film=max(film,fuel);' : ''}return vec2(w,clamp(max(film,wetRim*min(1.,wetness*1.5)),0.,1.));
  }`
  })
  const lot = new T.Mesh(
    new T.PlaneGeometry(LOT.x1 - LOT.x0 + 16, ROAD.z1 - LOT.z0 + 12).rotateX(-Math.PI / 2),
    material
  )
  lot.position.set((LOT.x0 + LOT.x1) / 2, 0, (LOT.z0 + ROAD.z1) / 2)
  lot.receiveShadow = true
  lot.name = 'Asphalt'
  scene.add(lot)
  A.mirrorSkip(lot)
  const west = LOT.x0 - 7.6,
    east = LOT.x1 + 7.6,
    wide = ROAD.z1 - ROAD.z0 + 3,
    half = x0 => x1 => new T.PlaneGeometry(x1 - x0, wide).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, 0)
  const strip = new T.Mesh(mergeGeometries([half(-900)(west), half(east)(900)]), material)
  lot.renderOrder = strip.renderOrder = 6
  strip.position.set(0, -0.012, (ROAD.z0 + ROAD.z1) / 2)
  strip.receiveShadow = true
  strip.name = 'Highway'
  scene.add(strip)
  A.mirrorSkip(strip)
  const detail = on => {
    if (on === !!material.defines.LITTER) return
    if (on) material.defines.LITTER = 1
    else delete material.defines.LITTER
    material.needsUpdate = true
  }
  ;(A.nearby ??= []).push(p => {
    const { x, z } = p,
      e = Math.max(
        Math.min(x - LOT.x0, LOT.x1 - x, z - LOT.z0, LOT.z1 - z),
        Math.min(z - ROAD.z0, ROAD.z1 - z),
        Math.min(4.5 - Math.abs(x + 14), 3 - Math.abs(z - 25)),
        Math.min(4.5 - Math.abs(x - 16), 3 - Math.abs(z - 25))
      )
    detail(!A.small && p.y < 14 && e < 17.2 && !A.indoors?.(p))
  })
  A.warmDetail = () => {
    const was = !!material.defines.LITTER,
      jobs = []
    for (const on of [!was, was]) {
      detail(on)
      jobs.push(renderer.compileAsync(lot, A.cam, scene))
    }
    return Promise.all(jobs)
  }
  const rings = 150,
    spokes = 300,
    pos = [],
    idx = []
  for (let i = 0; i <= rings; i++)
    for (let j = 0; j <= spokes; j++) {
      const r = 4 + 1000 * Math.pow(i / rings, 2.6),
        a = (j / spokes) * Math.PI * 2,
        x = 1 + r * Math.cos(a),
        z = r * Math.sin(a)
      pos.push(x, land(x, z), z)
    }
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < spokes; j++) {
      const a = i * (spokes + 1) + j,
        b = a + spokes + 1
      idx.push(a, a + 1, b, b, a + 1, b + 1)
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  const sand = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1 })
  patch(sand, 'desert', s => {
    Object.assign(s.uniforms, u, A.soilU)
    s.vertexShader =
      'varying vec3 aeWorld;\n' + s.vertexShader.replace('#include <project_vertex>', worldPoint)
    s.fragmentShader =
      'varying vec3 aeWorld;uniform float fill;uniform mediump sampler2DArray gMap,gNor;uniform sampler2D gFine,soilMap;\n'
      + noise
      + sandGrain
      + soilGLSL
      + 'vec2 tilt;float soilRough=1.;\n'
      + s.fragmentShader
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=soilRough;')
        .replace(
          '#include <map_fragment>',
          `  vec2 p=aeWorld.xz;
  vec2 q=mat2(.8,.6,-.6,.8)*p;
  vec3 d0=mix(texture(gMap,vec3(p*.166,2.)).rgb,texture(gMap,vec3(q*.031,2.)).rgb,.5);
  float broad=fb(p*.05+12.,4096.,5),brush=smoothstep(.34,.62,fb(p*.16,4096.,5))*smoothstep(110.,330.,length(p));
  d0=mix(d0*mix(.62,1.05,broad),vec3(.115,.092,.056)*(.6+.9*fb(p*1.3,4096.,3)),brush*.8);
  {
    vec2 l=texture(gNor,vec3(p*.166,2.)).xy*2.-1.;
    sandAt(p,d0,l);
    tilt=l;
  }
  vec2 under=texture(soilMap,(p-vec2(1.,3.))/230.+.5).rg*step(max(abs(p.x-1.),abs(p.y-3.)),114.);
  d0=mix(d0,vec3(.225,.172,.104)*(.45+1.1*texture(gFine,p*vec2(1.9,1.3)).a),under.y*.55);
  float litPx=length(fwidth(p))*.7;
  {
    float eye=length(vViewPosition),near=1.-smoothstep(9.,15.,eye);
    if(near>0.)groundLitter(p,litPx,.10+.75*under.y,near,d0,tilt,soilRough);
  }
  d0*=1.-.76*under.x;
  diffuseColor.rgb=d0;`
        )
        .replace(
          '#include <normal_fragment_maps>',
          `normal=normalize(normal+(viewMatrix*vec4(tilt.x,0.,tilt.y,0.)).xyz*(1.-smoothstep(20.,90.,length(vViewPosition))));`
        )
        .replace(
          '#include <lights_fragment_maps>',
          '#include <lights_fragment_maps>\n iblIrradiance*=mix(vec3(1.),fill*vec3(3.1,2.35,1.45),smoothstep(0.,2.5,max(max(-38.-aeWorld.x,aeWorld.x-40.),max(-27.-aeWorld.z,aeWorld.z-37.))));'
        )
  })
  const desert = new T.Mesh(geo, sand)
  desert.receiveShadow = true
  desert.name = 'Desert'
  desert.renderOrder = 7
  scene.add(desert)
  A.ground = (x, z) =>
    x > LOT.x0 - 4 && x < LOT.x1 + 4 && z > LOT.z0 - 3 && z < ROAD.z1 + 2 ? 0 : land(x, z)
  return tex
}
