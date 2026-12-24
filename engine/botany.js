import { patch } from './surfaces.js'

export const TWIG = 0,
  BLADE = 1,
  LEAF = 2,
  DAGGER = 3,
  HUSK = 4

export const skinAt = (kind, across, along, stem) => [
  kind * 4 + 1 + across,
  (stem % 61) * 16 + Math.max(0, along)
]

export const plantGLSL = `
  float ph(vec2 p){
    vec3 q=fract(vec3(p.xyx)*.1031);
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float pn(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f*=f*(3.-2.*f);
    return mix(mix(ph(i),ph(i+vec2(1,0)),f.x),mix(ph(i+vec2(0,1)),ph(i+1.),f.x),f.y);
  }
  float psee(float px,float size){
    return 1.-smoothstep(.20,.60,px/size);
  }
  void plantSkin(vec2 at,float px,inout vec3 c,out float rough,out float thin,out float relief){
    float kind=floor(at.x/4.),x=at.x-4.*kind-1.,stem=floor(at.y/16.),y=at.y-16.*stem,s=ph(vec2(stem,3.7)),
      grey=dot(c,vec3(.3,.59,.11));
    relief=0.;
    if(kind<.5){
      float a=psee(px,.0011),fibre=pn(vec2(x*3.4+stem*7.,y*150.)),
        strip=smoothstep(.56,.74,pn(vec2(x*1.1+stem*3.,y*34.+s*9.)));
      float gap=.019+.022*s,j=abs(mod(y+gap*.45*pn(vec2(stem,floor(y/gap))),gap)-.5*gap),
        joint=1.-smoothstep(.0007,.0021,j),pore=smoothstep(.83,.93,pn(vec2(x*2.6+stem,y*620.)));
      c=mix(c,vec3(grey)*vec3(1.22,1.17,1.06),strip*.75);
      c*=mix(1.,(.66+.68*fibre)*(1.-.30*joint)*(1.+.55*pore),a);
      c*=mix(1.,1.12-.42*x*x*x*x,psee(px,.0025));
      relief=(fibre*.6+joint*.7+strip*.5)*a;
      rough=.90-.14*strip;
      thin=.10;
    } else if(kind<1.5){
      float a=psee(px,.0009),vein=.5+.5*cos(x*19.+s*3.),keel=exp(-x*x*34.),edge=smoothstep(.62,.95,abs(x)),
        spot=smoothstep(.70,.86,pn(vec2(x*1.3+stem*5.,y*95.))),band=pn(vec2(stem*2.3,y*13.));
      c*=mix(1.,.80+.24*vein+.34*keel+.20*edge,a);
      c*=.84+.32*band;
      c=mix(c,c*vec3(.62,.44,.30),spot*.7*psee(px,.004));
      relief=(vein*.5+keel)*a;
      rough=.52+.20*spot;
      thin=.62-.30*keel*a;
    } else if(kind<2.5){
      float a=psee(px,.0012),rib=exp(-x*x*50.),side=.5+.5*cos((y*1000.-abs(x)*2.2)*2.6),
        old=smoothstep(.62,.9,s+.3*pn(vec2(stem,y*400.)));
      c*=mix(1.,.86+.30*rib+.14*side,a);
      c=mix(c,vec3(grey)*vec3(1.35,1.,.62),old*.6);
      relief=(rib+.4*side)*a;
      rough=mix(.44,.80,old);
      thin=.42;
    } else if(kind<3.5){
      float a=psee(px,.0016),line=pn(vec2(x*9.+stem*3.,y*22.)),keel=exp(-x*x*22.),
        edge=smoothstep(.74,.96,abs(x)),tip=smoothstep(.17,.26,y+.03*s),
        wear=smoothstep(.55,.80,pn(vec2(x*1.4+stem*7.,y*30.)));
      c*=mix(1.,.78+.42*line-.20*keel,a);
      c=mix(c,vec3(.34,.25,.145),edge*.55*psee(px,.004)+.5*tip);
      c=mix(c,vec3(grey)*vec3(1.4,1.15,.8),wear*.45);
      relief=(line*.8+edge)*a;
      rough=.46+.26*wear;
      thin=.16;
    } else{
      c*=.80+.44*pn(vec2(x*3.+stem,y*900.));
      rough=.70;
      thin=.55;
    }
  }
  vec3 plantBump(vec3 n,vec3 view,float h,float amount){
    vec3 X=dFdx(view),Y=dFdy(view),a=cross(Y,n),b=cross(n,X);
    float d=dot(X,a);
    vec3 g=sign(d)*(dFdx(h)*a+dFdy(h)*b);
    return normalize(max(abs(d),1e-12)*n-amount*g);
  }
`

export const skinned = (m, tag = 'skin', lift) =>
  patch(m, 'plant-' + tag, s => {
    s.vertexShader =
      'varying vec2 vSkin;\n'
      + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSkin=uv;')
    s.fragmentShader =
      'varying vec2 vSkin;float leafRough=.8,leafThin=.3,leafRelief=0.;\n'
      + plantGLSL
      + s.fragmentShader
        .replace(
          '#include <color_fragment>',
          '#include <color_fragment>\n plantSkin(vSkin,length(fwidth(vViewPosition))*.7,diffuseColor.rgb,leafRough,leafThin,leafRelief);'
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=leafRough;')
        .replace(
          '#include <normal_fragment_begin>',
          'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;normal=plantBump(normal,-vViewPosition,leafRelief,.00022);'
        )
    lift?.(s)
  })
