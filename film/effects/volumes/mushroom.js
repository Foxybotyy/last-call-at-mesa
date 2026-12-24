export const mushroomGLSL = `
#if MODE == NUCLEAR
uniform vec4 cloud;
uniform vec4 cloudShape;
Medium mushroom(vec3 p) {
  scatter=vec3(0.);smokeNormal=vec3(0.,1.,0.);
  float rise=cloud.x, size=cloud.y, roll=cloud.z;
  float wide=mix(1.,cloudShape.x,roll);
  float y=p.y;
  p.x-=wind*y*.67;
  float r=length(p.xz);
  float rr=r/(size*wide);
  float hh=(y-rise)*1.405/size;
  float axis=sat(y/rise);
  float dustRadius=.04+1.28*(1.-exp(-.815*t));
  float stemRadius=(.187+.462*sq(1.-axis)+.083*ss(.6,.91,axis))*cloudShape.y;
  stemRadius*=size;
  float capHeight=1.07-.508*roll;
  float outer=length(vec2(rr,hh/capHeight));
  bool cap=outer<1.43 && abs(hh)<1.37*capHeight;
  bool stem=(y<rise+.11 && r<stemRadius+.23 && t>.14);
  bool dust=(y<.26 && r<dustRadius+.35);
  bool mist=cloudShape.z>.5 && t>.76 && t<5.45 && rr>.66 && rr<1.61 && hh>-.57 && hh<-.09;
  if(!(cap||stem||dust||mist))return Medium(vec3(0.),0.);

  float detailLevel=ss(34.,144.,steps);
  float cooling=fall(2.43,6.46,t);
  float ignition=exp(-2.65*t)*cloudShape.w;
  float entry=mix(cloudShape.w,1.,ss(.0,.81,t));
  float light=power*cooling*entry;
  float k=0.;
  vec3 outputLight=vec3(0.);
  vec3 amber=mix(base,sqrt(base),.31);
  if(cap||stem){
    vec3 q=vec3(p.x/(size*wide),hh,p.z/(size*wide));
    float crown=(1.-length(vec3(q.x,q.y/capHeight,q.z)))*capHeight;
    float torus=.386-length(vec2(rr-.641,hh+.022)*vec2(.95,1.13));
    crown=mix(crown,joinD(crown-.044,torus,.169),roll);
    vec4 swell=field(vec3(q.x*2.93,q.y*3.36-t*.41,q.z*2.93));
    float rimLobes=ss(.26,.71,rr)*fall(.99,1.32,rr);
    crown+=rough*roll*rimLobes*(.178*swell.w+.083*swell.x);
    float flutes=rough*field(vec3(p.x*7.31,y*2.76-t*.73,p.z*7.31)).a;
    float column=(stemRadius-r+.092*flutes)/size-2.6*max(.0,y-rise);
    float feed=ss(.10,.71,t);
    column-=(1.-feed)*.56;
    float cloudSide=ss(-.14,.14,crown-column);
    float largeScale=joinD(crown,column,.13);
    if(largeScale>-.267){
      vec2 edge=vec2(rr-.642,hh+.026);
      float swirl=ss(.28,.69,rr)*fall(.418,.908,length(edge));
      vec2 spun=rot((.05+.323*roll+.174*t)*swirl)*edge;
      vec3 flowCap=vec3(q.xz*((spun.x+.642)/max(.0001,rr)),spun.y-.026).xzy;
      flowCap=mix(q,flowCap,.547*roll);
      vec3 drift=vec3(.096*t,-.226*t,.042*t);
      vec3 advected=flowCap*4.37+drift;
      vec3 trunk=vec3(p.x*5.13,(y-rise)*6.26-.31*t,p.z*5.13);
      vec3 coord=mix(trunk,advected,ss(-.96,-.198,hh));
      vec4 n1=field(coord*.684+vec3(2.1,4.,7.33));
      vec4 n2=field(twist*(coord*2.116+n1.xyz));
      vec3 z=coord+(n1.xyz*.314+n2.xyz*.132)*rough;
      vec4 a=blob(z+vec3(3.,1.18,6.));
      vec4 b=blob(twist*z*2.39+.49*n2.xyz+vec3(.12*t,3.,2.));
      vec4 c=blob(z*5.54+n2.xyz*.647+.29*b.xyz);
      vec4 d=blob(twist*z*11.24+n2.xyz*1.38+.57*c.xyz);
      float fine=field(z*19.4+.34*d.xyz).w;
      float scallops=a.w*.338+b.w*.157+c.w*.081+d.w*.043*(.35+.65*detailLevel);
      float eddies=n1.w*.108+n2.w*.043+fine*.018*detailLevel;
      float variance=mix(.75,1.,cloudSide)*mix(.85,1.,detailLevel);
      float f=largeScale+rough*variance*(scallops+eddies);
      float density=ss(-.032,.054,f)*ss(-.10,.12,largeScale+.13);
      if(density>.0001){
        vec2 radial=p.xz/max(r,.00001);
        vec3 normal=vec3(radial.x*(rr-.47),hh*1.92,radial.y*(rr-.47));
        normal=mix(vec3(radial.x,.04,radial.y),normal,cloudSide);
        normal=normalize(.57*normal+.83*a.xyz+.56*transpose(twist)*b.xyz+.39*c.xyz+.21*transpose(twist)*d.xyz);
        float skyLight=ss(-.52,1.,dot(normal,normalize(vec3(-.43,.89,-.34))));
        float facing=ss(-.67,.51,-normal.y);
        float exposed=exp2(-6.*max(.0,f));
        float cracks=.44*n1.x+.32*n2.z+.19*n1.y-.66*scallops-.25*c.w-.16*d.w+.154*fine*detailLevel;
        float core=.48*max(.0,largeScale)+.71*f;
        float heightHeat=cloudSide*(.215+.204*q.y-.115*rr)+.036*(1.-cloudSide);
        float heat=.022+1.09*ignition+heightHeat+.345*fall(1.52,5.47,t)+core+1.32*rough*cracks;
        heat+=.071*ss(.15,.57,q.y)*cloudSide+.128*(1.-cloudSide)*fall(.0,.44,y);
        heat-=.31*ss(3.23,6.09,t);
        float hot=ss(.196,.937,heat)*cooling;
        float fire=ss(.261,.589,heat)*cooling;
        float detail=.78+.57*a.w+.46*b.w+.33*c.w+.18*d.w;
        vec3 ash=mix(vec3(.17,.148,.135),vec3(.30,.275,.262),ss(2.2,7.5,t));
        ash*=(.40+.74*detail*exposed)*mix(.86,1.08,skyLight);
        vec3 firelight=flameColor(hot)*(.50+.62*detail)*(1.+2.2*ignition);
        firelight+=vec3(1.,.86,.58)*exp(-6.2*t)*12.*cloudShape.w;
        float optical=density*mix(smoke*43.,21.,fire)/max(.124,size);
        k+=optical;
        outputLight+=optical*fire*firelight*power*entry;
        scatter+=optical*(1.-fire)*ash;
        smokeNormal=normal;
      }
    }
  }

  if(dust){
    vec3 at=vec3(p.x*5.47,y*7.95-.492*t,p.z*5.47);
    at.xz*=1./(.37+dustRadius*.59);
    vec4 a=field(at*.583);
    vec3 warped=at+.421*a.xyz;
    vec4 particle=blob(warped);
    vec4 b=blob(twist*warped*2.41+.25*particle.xyz);
    vec4 c=blob(warped*5.4+.361*b.xyz+a.xyz);
    float n=rough*(.074*a.w+.139*particle.w+.073*b.w+.032*c.w);
    float thickness=.085+.074*ss(.31,3.66,t);
    float under=fall(.0,dustRadius,r)*.15;
    float bank=thickness-length(vec2((r-.652*dustRadius)*.293,(y-.014)*1.36));
    bank=joinD(bank,.056+under-y*1.06-.233*max(.0,r-dustRadius),.056);
    float prop=ss(-.094,.227,dustRadius+.113-r+n*1.94);
    float dustK=ss(-.046,.066,bank+n)*prop*smoke*ss(.08,.74,t)*29.*fall(4.77,9.11,t);
    vec3 nor=normalize(vec3(0.,.18,0.)+particle.xyz+.72*transpose(twist)*b.xyz+.48*c.xyz);
    float rim=ss(-.47,.82,dot(nor,normalize(vec3(-p.x,.76,-p.z))));
    float cavity=exp2(-19.*max(.0,bank+n))*(.65+.51*particle.w+.43*b.w+.29*c.w);
    float glowDust=.083+1.34*exp2(-4.31*r)+1.68*exp(-t*2.07);
    vec3 soil=vec3(.40,.30,.225)*(.42+.80*cavity);
    scatter+=dustK*soil;
    smokeNormal=normalize(mix(smokeNormal,nor,dustK/max(.001,k+dustK)));
    outputLight+=dustK*soil*light*amber*(.10+.62*exp2(-3.4*r)+1.5*exp(-t*2.07))*rim;
    k+=dustK;
    float hem=exp2(-y*39.-abs(r-dustRadius)*6.)*fall(.0,.33,r-dustRadius);
    float floating=hem*smoke*ss(.0,.64,t)*6.1*fall(3.74,8.95,t);
    k+=floating;
    scatter+=floating*vec3(.36,.27,.20);
    outputLight+=floating*light*amber*.06;
  }

  if(mist){
    float radius=.89+.112*t;
    vec3 at=vec3(p.x*3.81,y*11.83,p.z*3.81);
    vec4 n=field(at-vec3(.0,.37*t,.0));
    vec4 grain=field(at*3.76+n.xyz);
    float belt=hh+.281+.082*(rr-1.)+.193*sq(rr-.88);
    belt+=rough*(n.y*.084+grain.x*.04);
    float profile=exp2(-sq(belt*(38.+18.*n.w))-sq((rr-radius+.14*n.x)*4.68));
    float phase=ss(.76,1.87,t)*fall(2.86,5.31,t);
    float cloudK=profile*max(.0,.86+3.7*n.z+2.1*grain.z)*phase*2.27*smoke*fall(1.42,1.608,rr);
    scatter+=cloudK*vec3(.86,.84,.82);
    outputLight+=cloudK*light*amber*.22;
    k+=cloudK;
  }
  float fade=cloud.w*cloud.w*mix(cloudShape.w,1.,ss(.0,.32,t));
  scatter*=fade;
  return Medium(outputLight*fade,k*fade);
}
#endif
`
