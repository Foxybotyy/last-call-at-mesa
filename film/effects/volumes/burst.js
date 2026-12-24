export const litGLSL = `
#if MODE == BLAST || MODE == NUCLEAR
#define LIT
uniform sampler3D lightMap;
uniform vec3 gridLow,gridSize,sunDir,sunColor,skyColor,groundColor;
uniform float selfShadow;
vec3 scatter;
vec3 smokeNormal;
vec3 flameColor(float h){
  h=sat(h);
  vec3 bright=sqrt(base);
  vec3 c=.34*pow(base,vec3(1.25))*ss(0.,.22,h);
  c=mix(c,1.45*mix(base,bright,.30),ss(.12,.46,h));
  c=mix(c,3.1*mix(bright,vec3(1.,.62,.24),.34),ss(.42,.76,h));
  return mix(c,6.8*mix(bright,vec3(1.,.80,.52),.70),ss(.74,1.,h));
}
float lobe(float mu,float g){
  return (1.-g*g)/pow(max(.02,1.+g*g-2.*g*mu),1.5);
}
vec3 smokeLight(vec3 p,vec3 ray){
  vec4 map=texture(lightMap,(p+.045*smokeNormal-gridLow)/gridSize);
  map.x*=selfShadow;map.y=mix(1.,map.y,min(1.,selfShadow));
  float mu=dot(ray,sunDir);
  float direct=exp(-map.x)*(.62*lobe(mu,.62)+.38*lobe(mu,-.18));
  direct=.56*min(direct,3.2)+.30*exp(-.31*map.x)*lobe(mu,.22)+.14*exp(-.09*map.x);
  float facing=.5+.5*dot(smokeNormal,sunDir);
  direct*=mix(.30,1.42,facing);
  float up=.5+.5*smokeNormal.y;
  vec3 light=sunColor*direct;
  light+=skyColor*map.y*mix(.55,1.2,up);
  light+=groundColor*(1.-up)*.6*exp(-1.2*max(0.,p.y));
  vec3 amber=mix(base,sqrt(base),.36*sat(map.z*1.6));
  return light+amber*map.z*2.3;
}
#endif
`

export const burstGLSL = `
#if MODE == BLAST
  uniform float life,dustAmount;
  float lobes(vec3 q,float s){
    float d=.63-length(q*vec3(1.,1.06,1.));
    vec3 c=q;
    c.xz=rot(seed*2.399)*c.xz;
    d=joinD(d,.44-length(c-vec3(-.36,.36,.16)),s);
    d=joinD(d,.40-length(c-vec3(.43,.24,.26)),s);
    d=joinD(d,.37-length(c-vec3(.05,.52,-.18)),s);
    d=joinD(d,.42-length(c-vec3(-.38,-.12,-.40)),s);
    d=joinD(d,.38-length(c-vec3(.40,-.14,-.36)),s);
    return joinD(d,.36-length(c-vec3(-.02,-.10,.60)),s);
  }
  Medium burst(vec3 p,float expansion,float age){
    scatter=vec3(0.);
    smokeNormal=vec3(0.,1.,0.);
    float lift=blastLift(expansion);
    p.x-=wind*age*(.35+.9*p.y);
    vec3 q=vec3(p.x,(p.y-lift)*1.42,p.z)/expansion;
    float r=length(q.xz);
    float ground=length(p.xz);
    bool ball=dot(q,q)<2.25;
    bool stem=t>.18&&ground<.95&&p.y<lift+.2;
    bool skirt=dustAmount>0.&&p.y<.36&&ground<1.7;
    if(!ball&&!stem&&!skirt)return Medium(vec3(0.),0.);

    float fine=ss(30.,120.,steps);
    vec2 section=vec2(r-.56,q.y+.04);
    float turn=1.15*(1.-exp(-.55*t))*fall(.10,.62,length(section))*ss(.10,.42,r);
    vec2 ring=rot(turn)*section;
    float stretch=(ring.x+.56)/max(.08,r);
    vec3 rolled=mix(q,vec3(q.x*stretch,ring.y-.04,q.z*stretch),ss(.10,.42,r));
    vec3 v=rolled*1.86-vec3(.05,.17,-.04)*t;
    vec4 wide=field(v*.92+vec3(.1,3.12,1.37));
    vec3 n=v+wide.xyz*.46*rough;
    vec4 one=blob(n+vec3(1.,3.,6.));
    vec4 two=blob(twist*n*2.17+vec3(.10*t,2.,1.)+.22*wide.xyz);
    vec4 three=blob(n*4.73+.35*two.xyz+vec3(0.,-.21*t,3.));
    vec4 four=blob(twist*n*10.1+.45*three.xyz);
    float grain=field(n*17.+three.xyz*.6).w*fine;
    float billow=one.w*.50+two.w*.265+three.w*.135+four.w*.070*(.35+.65*fine);
    smokeNormal=normalize(.42*normalize(q+vec3(0.,.001,0.))+.80*one.xyz+.62*transpose(twist)*two.xyz+.44
      *three.xyz+.26*transpose(twist)*four.xyz);

    float late=ss(.30,.95,age);
    vec3 soot=mix(vec3(.118,.108,.104),vec3(.205,.196,.192),late);
    float emberSum=0.,k=0.;
    vec3 glow=vec3(0.);

    if(ball){
      float f=lobes(q,.13)+rough*(.21*wide.w+.86*billow+.030*grain);
      f-=.30*late*late+late*.30*(wide.x+.38);
      float density=ss(-.02,mix(.055,.34,late),f);
      if(density>.0001){
        float cooling=.93*exp(-.62*t)-.36*ss(1.0,2.7,t);
        float broad=mix(.62,-.60,ss(.35,1.3,t))*one.w;
        float folds=mix(1.25,-1.15,ss(1.15,1.9,t))*(billow-.50*one.w);
        float heat=cooling+rough*(broad+folds+.46*wide.y+.12*grain)+.30*min(f,.75)-.24*q.y*ss(.2,1.,t);
        float fire=ss(.20,.41,heat);
        float hot=ss(.16,1.52,heat);
        float cell=mix(.8,.24+1.16*ss(-.26,.28,billow+.14*grain),ss(.02,.14,t));
        vec3 gas=power*flameColor(hot)*cell;
        gas+=power*vec3(1.,.82,.56)*exp(-24.*t)*13.;
        float thick=density*mix(smoke*mix(30.,5.5,late),19.,fire)/max(.30,expansion);
        k+=thick;
        glow+=thick*fire*gas;
        float cavity=.46+.70*ss(-.28,.26,billow);
        scatter+=thick*(1.-fire)*soot*cavity;
      }
    }
    if(stem){
      float sway=.10*sin(3.1*p.y-.7*t+seed)*p.y;
      vec3 s=vec3((p.x+sway)*3.4,p.y*3.1-t*.95,p.z*3.4);
      vec4 bend=field(s*.52);
      vec4 a=blob(s+.9*bend.xyz);
      vec4 b=blob(twist*s*2.3+.4*a.xyz);
      vec4 c=blob(s*5.1+.4*b.xyz);
      float neck=.13+.12*ss(.3,1.8,t)+.24*exp2(-7.*p.y)+.16*sq(p.y/max(.3,lift));
      float f=neck-length(vec2(p.x+sway,p.z)+.30*bend.xz)+rough*(.30*a.w+.17*b.w+.085*c.w);
      float column=ss(-.01,mix(.09,.26,late),f)*ss(.16,.7,t)*fall(lift-.16,lift+.16,p.y)*(1.-.8*late);
      float heat=.92-.42*t-.40*p.y-.9*a.w-.6*b.w-.3*c.w+.9*f;
      float fire=ss(.26,.52,heat);
      float thick=column*mix(11.*smoke,10.,fire);
      k+=thick;
      glow+=thick*fire*power*flameColor(.66*heat)*(.35+.95*ss(-.2,.3,b.w+c.w));
      vec3 tone=normalize(.5*vec3(p.x,.05,p.z)+a.xyz+.7*transpose(twist)*b.xyz+.5*c.xyz);
      smokeNormal=ball?normalize(mix(smokeNormal,tone,thick/max(.001,k))):tone;
      scatter+=thick*(1.-fire)*soot*(.6+.5*ss(-.25,.25,a.w));
    }
    if(skirt){
      vec2 way=p.xz/max(.001,ground);
      vec4 uneven=field(vec3(way*1.3,seed*.1+.4));
      float reach=(.12+1.22*(1.-exp(-2.7*t)))*(1.+.42*uneven.x+.16*uneven.y);
      vec3 s=vec3(p.x*3.4,p.y*6.2-t*.35,p.z*3.4);
      s.xz*=1./(.55+.45*reach);
      vec4 a=blob(s+.5*field(s*.6).xyz);
      vec4 b=blob(twist*s*2.6+.3*a.xyz);
      float bank=.052+(.085+.12*uneven.z)*(1.-exp(-1.3*t))-length(vec2((ground-reach*.80)*.36,p.y*.92));
      bank+=rough*(.105*a.w+.052*b.w);
      float dust=ss(-.01,.10,bank)*ss(.02,.16,t)*fall(.38,.92,age);
      float thick=dust*7.5*dustAmount*smoke*exp(-1.1*age);
      k+=thick;
      vec3 tone=normalize(vec3(p.x,.5,p.z)*.5+a.xyz+.5*transpose(twist)*b.xyz);
      smokeNormal=ball||stem?normalize(mix(smokeNormal,tone,thick/max(.001,k))):tone;
      scatter+=thick*vec3(.40,.335,.27)*(.62+.5*ss(-.25,.25,a.w));
    }
    float fade=fall(.66,1.,age);
    scatter*=fade;
    return Medium(glow*fade,k*fade);
  }

#if STYLE == 1
  uniform vec2 heading;
  Medium impact(vec3 p,float expansion,float age){
    p.x-=wind*age*(.2+p.y);
    float r=length(p.xz);
    float push=1.-exp(-2.5*t),settle=ss(.10,.60,age);
    vec2 dir=p.xz/max(r,.001);
    float down=dot(dir,heading);
    float fine=ss(30.,120.,steps);
    float k=0.;
    vec3 glow=vec3(0.),light=vec3(0.),tone=vec3(0.,1.,0.);

    float sunk=.40*t*t;
    float foot=.08+.27*(1.-exp(-5.*t))+.16*(1.-exp(-.9*t));
    vec4 rays=field(vec3(dir*2.3,.7+seed*.1));
    float slope=.78+.24*down+.34*rays.x;
    float wall=foot+(p.y+sunk)*slope;
    float thickness=.030+.060*p.y+.10*settle;
    if(p.y<1.75&&abs(r-wall)<thickness*2.+.20+.16*p.y){
      vec4 fingers=field(vec3(dir*7.5,2.3+seed*.1)+rays.xyz*.5);
      vec4 threads=field(vec3(dir*19.,p.y*1.1-t*.5));
      float speed=.80+.75*rays.w+1.05*fingers.w+.60*threads.w+.22*down;
      float crown=(.10+1.06*push)*max(.12,speed)-sunk*1.35;
      if(crown>.02){
        float s=p.y/max(.02,crown);
        vec3 flow=vec3(dir.x*3.2,(p.y*1.7-1.5*push)*mix(1.,1.6,settle),dir.y*3.2)*mix(1.,1.15,settle);
        flow+=vec3(p.x,0.,p.z)*mix(.7,2.4,settle);
        vec4 warp=field(flow*.8);
        vec4 a=blob(flow+warp.xyz*.6);
        vec4 b=blob(twist*flow*2.3+.35*a.xyz);
        vec4 c=blob(flow*5.2+.35*b.xyz);
        float grain=field(p*26.+c.xyz).w*fine;
        float n=.44*a.w+.29*b.w+.17*c.w+.05*grain;
        float sheet=thickness*(1.-.55*sat(s))-abs(r-wall)+rough*(.17+.44*p.y+.16*settle)*n;
        float density=ss(-.012,mix(.035,.20,settle),sheet);
        float gaps=ss(-.20,.16,fingers.w+.95*threads.w+.6*n-.50*(s-.50));
        density*=mix(1.,gaps,ss(.02,.50,s))*fall(.72,1.08,s+.25*n)*ss(0.,.03,t);
        float thick=density*mix(30.,4.8,settle)*smoke*(1.-.45*ss(.2,1.,s)*(1.-settle));
        if(thick>.0001){
          vec3 soil=mix(vec3(.150,.112,.086),vec3(.36,.295,.23),settle)*(.50+.75*ss(-.26,.26,n));
          vec3 bump=normalize(.5*vec3(dir.x*sign(r-wall),.35,dir.y*sign(r-wall))+a.xyz*.85+.65*transpose(twist)
            *b.xyz+.45*c.xyz);
          k+=thick;
          light+=thick*soil;
          tone=bump;
          glow+=thick*power*flameColor(.62)*exp(-7.*t)*ss(.5,0.,s)*1.4;
        }
      }
    }

    float height=.10+.68*(1.-exp(-2.1*t))+.26*(1.-exp(-.35*t));
    float size=.09+.29*(1.-exp(-5.5*t))+.24*(1.-exp(-.60*t));
    vec3 q=vec3(p.x-heading.x*.10*push,p.y,p.z-heading.y*.10*push);
    float bulb=length(vec3(q.x,(p.y-height*.80)*.86,q.z))/size;
    float neck=length(q.xz)/(size*(.62+.5*exp(-5.*p.y)));
    if(bulb<1.8||(neck<1.8&&p.y<height)){
      vec3 v=q*vec3(4.6,4.2,4.6)/(.55+size)-vec3(0.,1.15*t+1.2*push,0.);
      vec4 wide=field(v*.7);
      vec4 a=blob(v+.8*wide.xyz);
      vec4 b=blob(twist*v*2.2+.45*a.xyz);
      vec4 c=blob(v*4.9+.4*b.xyz);
      vec4 d=blob(twist*v*10.+.4*c.xyz);
      float n=.48*a.w+.29*b.w+.16*c.w+.08*d.w*(.4+.6*fine);
      float f=max(1.-bulb,1.-neck-3.*ss(height*.55,height*1.05,p.y))+rough*(1.05*n+.3*wide.w);
      f-=.42*ss(.30,.95,age);
      float density=ss(-.03,mix(.09,.55,settle),f)*ss(0.,.04,t);
      float heat=1.12*exp(-1.55*t)-.10-.30*p.y+rough*(.62*wide.y-1.05*(n-.4*a.w))*ss(.05,.5,t)+.25*min(f,.8);
      float fire=ss(.20,.42,heat);
      vec3 gas=power*flameColor(ss(.15,1.35,heat))*(.30+1.15*ss(-.25,.27,n));
      gas+=power*vec3(1.,.84,.62)*exp(-26.*t)*18.;
      float thick=density*mix(smoke*mix(24.,4.2,settle),17.,fire);
      k+=thick;
      glow+=thick*fire*gas;
      vec3 ash=mix(vec3(.105,.088,.076),vec3(.31,.26,.21),settle)*(.45+.75*ss(-.28,.26,n));
      light+=thick*(1.-fire)*ash;
      vec3 bump=normalize(.45*vec3(q.x,.2,q.z)/size+a.xyz*.85+.65*transpose(twist)*b.xyz+.45*c.xyz+.27
        *transpose(twist)*d.xyz);
      tone=normalize(mix(tone,bump,thick/max(.001,k)));
    }

    if(p.y<.34&&dustAmount>0.){
      vec4 uneven=field(vec3(dir*1.7,seed*.1+.9));
      float reach=(.12+1.18*(1.-exp(-1.75*t)))*(1.+.34*uneven.x+.20*down);
      vec3 s=vec3(p.x*3.9,p.y*6.-t*.28,p.z*3.9);
      vec4 a=blob(s+.6*field(s*.6).xyz);
      vec4 b=blob(twist*s*2.5+.35*a.xyz);
      float top=(.035+(.10+.13*uneven.z)*(1.-exp(-1.2*t)))*(.4+.6*ss(.0,.8,r/max(.05,reach)));
      float f=min(top-p.y,(reach-r)*.42)+rough*(.105*a.w+.055*b.w);
      float thick=ss(-.008,mix(.05,.16,settle),f)*ss(.03,.16,t)*mix(12.,3.1,settle)*dustAmount*smoke;
      k+=thick;
      light+=thick*vec3(.38,.31,.235)*(.52+.62*ss(-.24,.26,a.w+.5*b.w));
      vec3 bump=normalize(vec3(dir.x*.2,.45,dir.y*.2)+a.xyz*.85+.6*transpose(twist)*b.xyz);
      tone=normalize(mix(tone,bump,thick/max(.001,k)));
    }
    float fade=fall(.52,1.,age);
    scatter=light*fade;
    smokeNormal=tone;
    return Medium(glow*fade,k*fade);
  }
#endif
#endif
`
