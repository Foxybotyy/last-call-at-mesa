export const fireballGLSL = `
#if MODE == BLAST && STYLE == 3
  float tankRadius(){
    return .07+.54*(1.-exp(-3.0*t))+.27*(1.-exp(-.42*t));
  }
  float tankLift(float R){
    return .60*R+.80*(1.-exp(-.36*t));
  }
  float tankReach(){
    return .10+.98*(1.-exp(-2.3*t));
  }
  Medium fireball(vec3 p,float age){
    float R=tankRadius(),lift=tankLift(R),reach=tankReach();
    p.x-=wind*age*(.3+.85*p.y);
    float ground=length(p.xz);
    vec3 q=vec3(p.x,p.y-lift,p.z)/R;
    bool ball=dot(q,q)<2.5;
    bool trunk=t>.12&&ground<.86&&p.y<lift+.12;
    bool surge=p.y<.44&&ground<reach*1.5;
    if(!ball&&!trunk&&!surge)return Medium(vec3(0.),0.);
    float fine=ss(30.,120.,steps);
    float late=ss(.34,.95,age);
    vec3 soot=mix(vec3(.050,.046,.045),vec3(.112,.107,.106),late);
    float k=0.;
    vec3 glow=vec3(0.);

    if(ball){
      float r=length(q.xz);
      float inner=ss(.0,.62,r);
      vec2 section=vec2(r-.58,q.y+.10);
      vec2 ring=rot(1.5*(1.-exp(-.42*t)))*section;
      float stretch=(ring.x+.58)/max(.08,r);
      vec3 rolled=mix(q,vec3(q.x*stretch,ring.y-.10,q.z*stretch),inner);
      vec3 v=rolled*2.25-vec3(.03,.24,-.03)*t;
      vec4 wide=field(v*.80+vec3(2.1,.7,3.4));
      vec3 n=v+wide.xyz*.60*rough;
      vec4 one=blob(n+vec3(4.,1.,2.));
      vec4 two=blob(twist*n*2.05+vec3(.09*t,1.,5.)+.30*wide.xyz);
      vec4 three=blob(n*4.35+.42*two.xyz+vec3(0.,-.18*t,1.));
      vec4 four=blob(twist*n*9.2+.5*three.xyz);
      float grain=field(n*18.+three.xyz*.6).w*fine;
      float billow=one.w*.47+two.w*.29+three.w*.155+four.w*.085*(.35+.65*fine);
      float cap=ss(.8,3.6,t);
      vec3 s=q;
      s.y*=mix(1.,1.24,cap);
      float f=lobes(s,.15)+rough*(.24*wide.w+.95*billow+.03*grain);
      f-=cap*.34*ss(.0,-.55,q.y)*ss(.30,.75,r);
      f-=.30*late*late+late*.30*(wide.x+.35);
      float density=ss(-.02,mix(.045,.32,late),f);
      if(density>.0001){
        smokeNormal=normalize(.40*normalize(q+vec3(0.,.001,0.))+.84*one.xyz+.66*transpose(twist)*two.xyz+.46
          *three.xyz+.27*transpose(twist)*four.xyz);
        float cooling=1.00*exp(-.25*t)-.40*ss(2.1,4.7,t);
        float broad=mix(.55,-.66,ss(.5,2.1,t))*one.w;
        float folds=mix(1.15,-1.22,ss(1.1,2.4,t))*(billow-.47*one.w);
        float heat=cooling+rough*(broad+folds+.58*wide.y+.12*grain)+.26*min(f,.8)-.23*q.y*ss(.3,1.8,t);
        float fire=ss(.21,.40,heat);
        float cell=mix(.85,.16+1.12*ss(-.26,.27,billow+.14*grain),ss(.03,.16,t));
        vec3 gas=power*flameColor(ss(.17,mix(1.85,1.45,ss(.3,1.6,t)),heat))*cell;
        gas+=power*vec3(1.,.78,.48)*exp(-15.*t)*8.;
        float thick=density*mix(smoke*mix(40.,7.,late),19.,fire)/max(.30,R);
        k+=thick;
        glow+=thick*fire*gas;
        scatter+=thick*(1.-fire)*soot*(.42+.80*ss(-.28,.26,billow));
      }
    }
    if(trunk){
      float sway=.09*sin(2.7*p.y-.6*t+seed)*p.y;
      vec2 axis=rot(1.4*p.y-.7*t)*vec2(p.x+sway,p.z);
      vec3 s=vec3(axis.x*3.7,p.y*2.7-t*1.25,axis.y*3.7);
      vec4 bend=field(s*.5);
      vec4 a=blob(s+.9*bend.xyz);
      vec4 b=blob(twist*s*2.3+.4*a.xyz);
      vec4 c=blob(s*5.2+.4*b.xyz);
      float neck=(.15+.10*ss(.3,1.6,t))+.25*exp2(-6.*p.y)+.20*sq(p.y/max(.3,lift));
      float f=neck-length(axis+.28*bend.xz)+rough*(.32*a.w+.19*b.w+.095*c.w);
      float column=ss(-.01,mix(.07,.26,late),f)*ss(.10,.45,t)*fall(lift-.18,lift+.12,p.y)*(1.-.75*late);
      float heat=1.12-.24*t-.24*p.y-.9*a.w-.62*b.w-.3*c.w+.9*f;
      float fire=ss(.26,.52,heat);
      float thick=column*mix(17.*smoke,11.,fire);
      k+=thick;
      glow+=thick*fire*power*flameColor(.70*heat)*(.30+1.05*ss(-.2,.3,b.w+c.w));
      vec3 tone=normalize(.5*vec3(p.x,.05,p.z)+a.xyz+.7*transpose(twist)*b.xyz+.5*c.xyz);
      smokeNormal=normalize(mix(smokeNormal,tone,thick/max(.001,k)));
      scatter+=thick*(1.-fire)*soot*(.6+.5*ss(-.25,.25,a.w));
    }
    if(surge){
      vec2 way=p.xz/max(.001,ground);
      vec4 uneven=field(vec3(way*1.45,seed*.1+2.7));
      float nose=reach*(1.+.46*uneven.x+.20*uneven.y);
      vec3 s=vec3(p.x*3.6,p.y*4.6-t*1.5,p.z*3.6);
      vec4 warp=field(s*.55);
      vec4 a=blob(s+.7*warp.xyz);
      vec4 b=blob(twist*s*2.4+.4*a.xyz);
      vec4 c=blob(s*5.5+.4*b.xyz);
      float n=.17*a.w+.09*b.w+.045*c.w;
      float top=(.10+.16*uneven.z+.10*exp(-1.6*t))*fall(.35,1.08,ground/max(.05,nose));
      float f=min(top-p.y,(nose-ground)*.45)+rough*n;
      float sheet=ss(-.005,mix(.05,.16,ss(1.,3.,t)),f)*ss(0.,.05,t)*fall(1.7,3.6,t)*dustAmount;
      float heat=1.02-.33*t-1.1*p.y-.8*a.w-.6*b.w-.3*c.w;
      float fire=ss(.24,.48,heat);
      float thick=sheet*mix(10.*smoke,12.,fire);
      k+=thick;
      glow+=thick*fire*power*flameColor(.78*heat)*(.35+1.*ss(-.2,.28,b.w+c.w));
      vec3 tone=normalize(vec3(way.x*.3,.6,way.y*.3)+a.xyz+.6*transpose(twist)*b.xyz);
      smokeNormal=normalize(mix(smokeNormal,tone,thick/max(.001,k)));
      scatter+=thick*(1.-fire)*soot*(.6+.5*ss(-.25,.25,a.w));
    }
    float fade=fall(.66,1.,age);
    scatter*=fade;
    return Medium(glow*fade,k*fade);
  }
#endif
`
