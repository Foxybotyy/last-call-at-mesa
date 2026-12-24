export const soilGLSL = `
float gh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 gh2(vec2 p){return vec2(gh(p),gh(p+71.7));}
float gn(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+1.),f.x),f.y);}
void groundLitter(vec2 p,float px,float straw,float near,inout vec3 c,inout vec2 lean,inout float rough){
 int one=near>0.?1:0,three=one*3,five=one*5;
 float where_=gn(p*.9+7.)*.6+gn(p*2.7)*.4,grit=gn(p*310.);
 float crust=smoothstep(.52,.70,gn(p*1.3+31.)*.65+gn(p*4.1+3.)*.35)*near;
 if(crust>.01){vec2 q=p*13.+.55*vec2(gn(p*21.),gn(p*21.+9.)),i=floor(q),f=fract(q),r1=vec2(0.);float a=9.,b=9.;for(int y=-one;y<=one;y++)for(int x=-one;x<=one;x++){vec2 g=vec2(x,y),o=g+gh2(i+g)*.9-f;float d=dot(o,o);if(d<a){b=a;a=d;r1=o;}else if(d<b)b=d;}
  float e=sqrt(b)-sqrt(a),gap=1.-smoothstep(.02,.02+max(.05,px*13.),e),rim=smoothstep(.30,.04,e);c=mix(c,c*vec3(1.16,1.12,1.05),crust*.7);c*=1.-.62*gap*crust;lean+=normalize(r1+1e-4)*rim*.35*crust;}
 c*=1.+.26*(grit-.5)*near*(1.-smoothstep(.001,.004,px));
 for(int k=0;k<three;k++){
  float S=k==0?9.:k==1?27.:74.;float seen=near*(1.-smoothstep(.10,.34,px*S));if(seen<.01)continue;
  float full=k==0?.16:k==1?.34:.46;full*=.45+1.35*smoothstep(.28,.72,where_);vec2 q=p*S,i=floor(q),f=fract(q);float best=0.,shade=0.;vec2 tip=vec2(0.);vec3 tone=vec3(0.);float sheen=0.;
  for(int y=-one;y<=one;y++)for(int x=-one;x<=one;x++){vec2 g=vec2(x,y),id=i+g;float h=gh(id+float(k)*19.);if(h>full)continue;
   vec2 o=f-g-.18-.64*gh2(id+3.);float a=gh(id+5.)*6.283,R=mix(.16,.40,pow(gh(id+9.),1.6));vec2 u=mat2(cos(a),sin(a),-sin(a),cos(a))*o/R;u.x*=mix(1.,1.7,gh(id+13.));
   float d=0.;for(int s=0;s<five;s++){float b=float(s)*1.2566+gh(id+float(s)*3.1)*.9;d=max(d,dot(u,vec2(cos(b),sin(b)))*mix(.92,1.25,gh(id+float(s)*7.7)));}d=mix(d,length(u),.35)+.10*(gn(u*3.1+id)-.5);
   shade=max(shade,(1.-smoothstep(.85,1.55,d))*.62);
   float hgt=1.-smoothstep(.52,1.,d);if(d<1.&&hgt+.2>best){best=hgt+.2;float w=smoothstep(.45,1.,d);tip=(o/max(length(o),1e-3))*w*1.15+(vec2(gn(u*2.3+id*3.),gn(u*2.3+id*3.+9.))-.5)*.9;
    float t=gh(id+23.);tone=t<.30?vec3(.225,.160,.118):t<.52?vec3(.300,.262,.215):t<.68?vec3(.120,.092,.076):t<.82?vec3(.255,.150,.110):t<.93?vec3(.190,.180,.168):vec3(.52,.49,.44);tone*=.70+.60*gn(u*4.+id*5.)*(.8+.4*grit);tone=mix(tone,c*1.05,.30*(1.-hgt));sheen=t<.68&&t>.52?.30:0.;}}
  c*=1.-shade*seen*(best>0.?0.:1.);if(best>0.){c=mix(c,tone,seen);lean=mix(lean,tip,seen*.9);rough=mix(rough,.80-sheen,seen);}
 }
 if(straw>.02)for(int k=0;k<three;k++){float a=float(k)*1.31+.4,seen=near*(1.-smoothstep(.0011,.0050,px));if(seen<.01)break;vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*p*vec2(8.5,46.),i=floor(q);float h=gh(i+float(k)*37.);if(h>straw*.85)continue;vec2 f=fract(q)-.5;float t=gh(i+11.),line=f.y+(t-.5)*.6+f.x*(gh(i+17.)-.5)*1.7+.10*sin(f.x*5.+h*40.),half_=.045+.05*t+px*14.,on=(1.-smoothstep(half_*.6,half_,abs(line)))*smoothstep(.5,.40,abs(f.x)),dark=(1.-smoothstep(half_,half_*3.2,abs(line+.06)))*smoothstep(.5,.36,abs(f.x));
  c*=1.-.45*dark*seen;c=mix(c,mix(vec3(.36,.275,.155),vec3(.20,.150,.100),step(.62,t))*(.65+.7*gh(i+29.)),on*seen);lean=mix(lean,vec2(0.,line/half_)*.6,on*seen);rough=mix(rough,.6,on*seen);}
}
`
