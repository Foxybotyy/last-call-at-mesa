export const chargeGLSL = `
#if MODE == BLAST && STYLE == 2
  float chargeRadius(){
    return .035+.70*(1.-exp(-13.*t))+.40*(1.-exp(-.50*t));
  }
  float chargeLift(float R){
    return .20*R+.32*(1.-exp(-.42*t));
  }
  Medium charge(vec3 p,float age){
    float R=chargeRadius(),lift=chargeLift(R);
    p.x-=wind*age*(.35+.9*p.y);
    float ground=length(p.xz);
    bool surge=dustAmount>0.&&p.y<.42&&ground<1.75;
    vec3 c=vec3(p.x,p.y-lift,p.z);
    float far=length(c*vec3(1.,1.08,1.));
    bool cloud=far<R*1.75;
    if(!cloud&&!surge)return Medium(vec3(0.),0.);
    float fine=ss(30.,120.,steps);
    float late=ss(.22,.92,age);
    float k=0.;
    vec3 glow=vec3(0.);

    if(cloud){
      vec3 from=vec3(p.x,p.y-.05,p.z);
      vec3 dir=from/max(.001,length(from));
      float relax=ss(.12,2.4,t);
      vec4 broad=field(dir*2.1+seed*.13);
      vec4 sharp=field(dir*7.4+vec3(1.7,.4,2.9)+seed*.07);
      vec4 thin=field(dir*13.5+vec3(3.1,1.9,.2));
      float jet=ss(-.10,.32,broad.w)*.30+pow(ss(-.04,.33,sharp.w),2.)*.66+pow(ss(-.02,.32,thin.w),2.)*.34;
      jet*=1.-.72*relax;
      vec3 q=c/R;
      float along=dot(q,dir);
      vec3 v=mix(q-dir*along*.62,q,.25+.75*ss(.04,.7,t))*2.25-vec3(.03,.13,-.03)*t;
      vec4 wide=field(v*.9+vec3(4.1,.6,2.2));
      vec3 n=v+wide.xyz*.55*rough;
      vec4 one=blob(n+vec3(2.,5.,1.));
      vec4 two=blob(twist*n*2.25+.28*wide.xyz+vec3(.07*t,0.,3.));
      vec4 three=blob(n*5.1+.38*two.xyz);
      vec4 four=blob(twist*n*11.3+.45*three.xyz);
      float grain=field(n*19.+three.xyz*.6).w*fine;
      vec4 fray=blob(p*8.6+.5*three.xyz-vec3(0.,.2*t,0.));
      float billow=one.w*.46+two.w*.27+three.w*.15+four.w*.08*(.35+.65*fine);
      float f=.64+.80*jet-length(q*vec3(1.,mix(1.05,1.22,relax),1.))+rough
        *(.23*wide.w+.84*billow+.115*fray.w*(1.-.5*late)+.035*grain);
      f-=.32*late*late+late*.32*(wide.x+.35);
      float density=ss(-.02,mix(.05,.36,late),f);
      if(density>.0001){
        float heat=1.75*exp(-13.*t)+1.05*exp(-5.2*t)*ss(.02,.42,f)+rough*(-.75*billow+.45*wide.y)
          *ss(.02,.12,t)-.24;
        float fire=ss(.16,.40,heat);
        vec3 gas=power*flameColor(ss(.12,1.25,heat))*(.35+1.1*ss(-.24,.28,billow));
        gas+=power*mix(vec3(1.,.93,.82),vec3(1.,.46,.13),ss(.025,.085,t))*(.45+.9*ss(-.25,.2,billow))
          *exp(-38.*t)*34.;
        float thick=density*mix(smoke*mix(31.,4.6,late),20.,fire)/max(.34,R);
        k+=thick;
        glow+=thick*fire*gas;
        float earth=ss(.55,-.45,q.y+.9*wide.z);
        vec3 tone=mix(vec3(.120,.112,.106),vec3(.295,.235,.180),earth);
        tone=mix(tone,vec3(.30,.275,.25),.65*late);
        scatter+=thick*(1.-fire)*tone*(.44+.74*ss(-.28,.26,billow));
        smokeNormal=normalize(.46*dir+.80*one.xyz+.64*transpose(twist)*two.xyz+.46*three.xyz+.28
          *transpose(twist)*four.xyz+.40*fray.xyz);
      }
    }
    if(surge){
      vec2 way=p.xz/max(.001,ground);
      vec4 uneven=field(vec3(way*1.5,seed*.1+1.9));
      vec4 rays=field(vec3(way*6.4,.6));
      float reach=(.10+1.26*(1.-exp(-6.2*t))+.16*(1.-exp(-.6*t)))*(1.+.34*uneven.x+.26*rays.w*exp(-1.1*t));
      vec3 s=vec3(p.x*3.5,p.y*5.6-t*.3,p.z*3.5);
      s.xz*=1./(.5+.5*reach);
      vec4 warp=field(s*.6);
      vec4 a=blob(s+.6*warp.xyz);
      vec4 b=blob(twist*s*2.5+.35*a.xyz);
      vec4 d=blob(s*5.6+.35*b.xyz);
      float n=.12*a.w+.062*b.w+.03*d.w;
      float top=(.050+(.12+.13*uneven.z)*(1.-exp(-1.7*t)))*(.45+.55*ss(.0,.75,ground/max(.05,reach)));
      float f=min(top-p.y,(reach-ground)*.42)+rough*n;
      float dust=ss(-.008,mix(.05,.16,late),f)*ss(.0,.05,t)*fall(.46,.96,age);
      float thick=dust*mix(17.,3.4,ss(.03,.6,age))*dustAmount*smoke;
      k+=thick;
      scatter+=thick*vec3(.42,.335,.25)*(.52+.62*ss(-.24,.26,a.w+.5*b.w));
      vec3 bump=normalize(.5*vec3(way.x*.4,.8,way.y*.4)+.85*a.xyz+.6*transpose(twist)*b.xyz+.35*d.xyz);
      smokeNormal=normalize(mix(smokeNormal,bump,thick/max(.001,k)));
    }
    float fade=fall(.62,1.,age);
    scatter*=fade;
    return Medium(glow*fade,k*fade);
  }
#endif
`
