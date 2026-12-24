import * as T from 'three'
import { bake, dress, patch, noise } from '../engine/surfaces.js'
import { std, basic } from '../engine/model.js'

export function finishes(r, small = false, fault) {
  const size = n => (small ? n / 2 : n)
  const failing = (k, lo) => `
  float wide=fb(uv*4.,4.,5),mid=fb(uv*21.,21.,4),fine=fb(uv*160.,160.,3);
  float loose=wide*.54+mid*.22+lfb(uv*${k * 13}.,${k * 13}.,4)*.16+lfb(uv*${k * 61}.,${k * 61}.,3)*.08,T=${lo}+.035;
  vec3 pk=cells(uv*${k * 34}.,${k * 34}.);
  float peck=smoothstep(.02,.0,pk.x-.30*fract(pk.z*57.)*lfb(uv*${k * 90}.,${k * 90}.,3))
    *step(.90-.35*smoothstep(T-.05,T,loose),pk.z)*smoothstep(T-.075,T-.02,loose);
  float open=max(smoothstep(T,T+.004,loose),peck),chip=max(smoothstep(T+.009,T+.014,loose),peck*.85),
    lip=smoothstep(T-.020,T,loose)*(1.-open),halo=smoothstep(T-.095,T,loose)*(1.-chip);
  float runs=runny(uv,84.,3.,4),drip=smoothstep(.50,.80,runs)*smoothstep(.36,.62,wide);
  float bump;
  vec3 rust=rustAt(uv*${k}.,bump)*(1.-.45*smoothstep(T+.05,T+.012,loose)*chip);
  rust=mix(vec3(.21,.185,.165)*(.7+.5*fine),rust,chip);
  chip=open;`
  const paint = bake(r, {
    size: size(2048),
    metres: 4,
    relief: 0.0016,
    glsl:
      failing(4, '.625')
      + `
  height=.62+.05*fine+.10*lip-(.40-.16*bump)*chip+.05*halo;
  colour=vec3(.87,.845,.785)*(.82+.13*wide+.10*fine);
  colour*=mix(vec3(1.),vec3(.60,.47,.35),drip*.60);
  colour=mix(colour,vec3(.50,.27,.13),halo*.34);
  colour=mix(colour,rust,chip);
  rough=mix(.44+.20*fine+.10*wide,.90,max(chip,halo*.5));`
  })
  const enamel = bake(r, {
    size: size(2048),
    metres: 2.4,
    relief: 0.0007,
    glsl:
      failing(2, '.672')
      + `
  vec2 q=uv+.012*vec2(fb(uv*8.,8.,3),fb(uv*8.+4.,8.,3));
  float hair=max(smoothstep(.90,.96,vn(vec2(q.x*5.+q.y*2.,q.y*610.-q.x*170.),4096.))
    *smoothstep(.50,.62,fb(uv*9.+5.,9.,3)),
    max(smoothstep(.92,.97,vn(vec2(q.y*4.-q.x,q.x*540.+q.y*96.),4096.))*smoothstep(.52,.64,fb(uv*7.+2.,7.,3)),
    smoothstep(.93,.97,vn(vec2(q.x*7.+q.y*8.,q.x*420.-q.y*390.),4096.))*smoothstep(.54,.66,fb(uv*11.,11.,3))));
  height=.72+.02*mid+.08*lip-(.42-.16*bump)*chip+.05*halo-.05*hair;
  colour=vec3(.93,.92,.89)*(.86+.12*wide+.04*mid);
  colour*=mix(vec3(1.),vec3(.68,.55,.43),drip*.42);
  colour=mix(colour,vec3(1.),hair*.06);
  colour=mix(colour,vec3(.42,.21,.10),halo*.40);
  colour=mix(colour,rust,chip);
  rough=mix(.20+.16*wide+.06*mid+.12*hair,.90,max(chip,halo*.55));`
  })
  const lacquer = bake(r, {
    size: size(2048),
    metres: 3,
    relief: 0.0005,
    glsl:
      failing(3, '.665')
      + `
  float peel=fb(uv*300.,300.,2),chalk=smoothstep(.42,.70,fb(uv*3.+9.,3.,5));
  height=.72+.05*peel+.10*lip-(.40-.16*bump)*chip+.06*halo;
  colour=vec3(.95,.94,.92)*(.88+.10*wide);colour=mix(colour,vec3(lum(colour))*1.02,chalk*.20);
  colour*=mix(vec3(1.),vec3(.70,.57,.45),drip*.30);
  colour=mix(colour,vec3(.40,.19,.09),halo*.42);colour=mix(colour,rust,chip);
  rough=mix(.26+.22*chalk+.05*peel,.92,max(chip,halo*.55));`
  })
  const boards = bake(r, {
    size: size(2048),
    metres: 3.6,
    relief: 0.011,
    glsl: `
  float n=uv.y*24.,id=floor(n),f=fract(n),seam=smoothstep(.060,.012,min(f,1.-f)),bead=smoothstep(.10,.06,abs(f-.5));
  float own=h21(vec2(id,4.));vec3 w=woodAt(vec2(uv.y*8.+own*5.,uv.x*2.+floor(own*7.)));float grain=lum(w)*7.;
  float a=fb(vec2(uv.x*9.,uv.y*24.)+own*3.,216.,5),b=fb(uv*4.+2.,4.,5),c=fb(uv*88.,88.,4),d=fb(vec2(uv.x*60.,uv.y*240.),240.,3);
  float loose=a*.36+b*.40+c*.12+d*.12+.05*(own-.5),bare=smoothstep(.676,.684,loose),lip=smoothstep(.645,.676,loose)*(1.-bare);
  height=.55+.03*c+.30*lip-.09*bare+.12*grain*bare-.5*seam;
  float craze=smoothstep(.030,.008,cells(vec2(uv.x*46.,uv.y*92.),92.).y)*smoothstep(.42,.60,b);
  colour=vec3(.83,.81,.745)*(.80+.18*b+.10*c)*(.96+.08*own);
  colour*=mix(vec3(1.),vec3(.70,.55,.38),smoothstep(.45,.75,fb(uv*3.+7.,3.,5))*.45);
  colour*=1.-.30*craze*(1.-bare);
  colour=mix(colour,w*vec3(2.5,2.35,2.2)*(.75+.4*own),bare);
  colour*=1.-.45*smoothstep(.55,.62,loose)*lip;
  colour*=1.-.78*seam;rough=mix(.62,.93,bare);`
  })
  const fascia = bake(r, {
    size: size(2048),
    metres: 4.8,
    relief: 0.012,
    glsl:
      failing(4, '.625')
      + `
  float s=fract(uv.x*32.),rib=smoothstep(.0,.14,s)*(1.-smoothstep(.36,.5,s));
  height=.3+.55*rib+.03*lip-(.10-.05*bump)*chip;
  colour=vec3(.85,.825,.76)*(.80+.16*fine)*(.86+.14*rib);
  colour*=mix(vec3(1.),vec3(.58,.44,.32),smoothstep(.48,.78,runs)*.62);
  colour=mix(colour,vec3(.50,.26,.12),halo*.45);colour=mix(colour,rust,chip);
  rough=mix(.46+.15*fine,.92,max(chip,halo*.5));`
  })
  const brushed = bake(r, {
    size: size(1024),
    metres: 0.8,
    relief: 0.000086,
    glsl: `
  float line=.5*fb(vec2(uv.x*2.,uv.y*500.),500.,2)+.5*fb(vec2(uv.x*6.,uv.y*250.),250.,2),wide=fb(uv*4.,4.,5),
    smear=smoothstep(.48,.74,fb(uv*7.+3.,7.,5));
  float spot=smoothstep(.70,.78,fb(uv*46.,46.,4)*.6+wide*.4),
    nick=smoothstep(.80,.86,vn(vec2(uv.x*22.,uv.y*380.),380.)*.6+vn(uv*9.,9.)*.4);
  height=.62+.35*line;
  colour=vec3(.66,.655,.64)*(.955+.045*line+.04*wide);
  colour=mix(colour,vec3(.36,.23,.14),spot*.16);
  colour*=1.-.10*smear;
  rough=.24+.035*line+.10*smear+.05*nick+.08*spot;`
  })
  const mill = bake(r, {
    size: size(2048),
    metres: 2.4,
    relief: 0.0001,
    glsl: `
  float wide=fb(uv*3.,3.,6),mid=fb(uv*18.,18.,5),fine=fb(uv*300.,300.,2),run=runny(uv,60.,2.5,5),
    run2=runny(uv+.37,150.,3.,4);
  vec2 q=uv+.03*wob(uv,5.,3);
  float buff=.5*fb(vec2(q.x*9.+q.y*40.,q.y*420.),420.,2)+.5*fb(vec2(q.y*7.-q.x*30.,q.x*380.),380.,2);
  float track=smoothstep(.52,.74,run)*smoothstep(.30,.62,wide)+.5*smoothstep(.60,.78,run2);
  vec3 d=cells(uv*70.,70.);
  float spot=smoothstep(.30,.24,d.x)*step(.80,d.z)*smoothstep(.45,.65,mid);
  float bloom=smoothstep(.46,.72,fb(uv*5.+11.,5.,6));
  height=.5+.4*(buff-.5)+.2*fine;
  colour=vec3(.76,.765,.77)*(.93+.07*buff+.06*(wide-.5));
  colour=mix(colour,vec3(.46,.43,.39),track*.24);
  colour=mix(colour,vec3(.60,.59,.57),bloom*.22);
  colour*=1.-.07*spot;
  rough=.095+.12*bloom+.13*track+.05*buff+.10*spot+.05*mid;`
  })
  const plated = bake(r, {
    size: size(1024),
    metres: 1.3,
    relief: 0.00006,
    glsl: `
  float wide=fb(uv*4.,4.,6),fine=fb(uv*260.,260.,2),wipe=fb(vec2(uv.x*14.+uv.y*30.,uv.y*260.),260.,2),
    haze=smoothstep(.50,.76,fb(uv*7.+3.,7.,5));
  vec3 d=cells(uv*230.+.9*wob(uv,60.,3),230.);
  float pin=smoothstep(.34,.10,d.x+.25*(fine-.5))*step(.945,d.z)*smoothstep(.50,.66,wide);
  height=.6+.06*fine+.10*wipe-.4*pin;
  colour=vec3(.70,.71,.72)*(.97+.05*wide);
  colour=mix(colour,vec3(.52,.50,.47),haze*.22);
  colour=mix(colour,vec3(.23,.11,.055),pin*.85);
  rough=.040+.11*haze+.030*wipe+.6*pin;`
  })
  const zinc = bake(r, {
    size: size(1024),
    metres: 1.1,
    relief: 0.0005,
    glsl: `
  vec3 g=cells(uv*46.,46.);float wide=fb(uv*5.,5.,5),fine=fb(uv*80.,80.,3),white=smoothstep(.52,.74,wide);
  float bm;vec3 rs=rustAt(uv*2.,bm);float bite=smoothstep(.36,.62,bm)*smoothstep(.50,.66,wide);
  height=.7+.06*g.z-.3*bite;colour=vec3(.46,.47,.48)*(.72+.34*g.z+.16*wide);colour=mix(colour,vec3(.52,.52,.50),white*.4);
  colour=mix(colour,rs,smoothstep(.35,.6,bite));rough=.34+.18*g.z+.25*white+.3*bite;`
  })
  const stucco = bake(r, {
    size: size(2048),
    metres: 4,
    relief: 0.0075,
    glsl: `
  float wide=fb(uv*3.,3.,6),mid=fb(uv*17.+3.,17.,5),lump=fb(uv*64.,64.,4),runs=runny(uv,40.,2.5,5),old=fb(uv*2.+41.,2.,6);
  vec3 k=cells(uv*260.+.35*wob(uv,60.,2),260.),g=cells(uv*430.+3.,430.);
  float dash=smoothstep(.62,.16,k.x+.30*(lump-.5))*(.45+.55*k.z),sand=smoothstep(.6,.2,g.x);
  float loose=wide*.52+mid*.20+lfb(uv*26.,26.,5)*.18+lfb(uv*140.,140.,3)*.10,T=.695;
  float bare=smoothstep(T,T+.004,loose),lip=smoothstep(T-.022,T,loose)*(1.-bare),under=smoothstep(T+.030,T+.003,loose)*bare;
  height=.52+.20*dash+.10*(lump-.5)+.04*sand+.10*lip-bare*(.30-.10*sand*g.z)-.05*under;
  colour=vec3(.560,.525,.455)*(.86+.16*wide+.12*(mid-.5))*(.90+.14*dash);
  colour=mix(colour,colour*vec3(1.05,1.0,.90),smoothstep(.45,.7,old));
  colour*=mix(vec3(1.),vec3(.66,.58,.49),smoothstep(.48,.80,runs)*.55);colour*=1.-.10*(1.-sand)*step(.7,g.z);
  vec3 coat=mix(vec3(.270,.240,.200),vec3(.370,.332,.278),mid*.6+wide*.4)*(.72+.50*g.z*sand+.12*lump);
  colour=mix(colour,coat,bare);colour*=1.-.40*under;colour=mix(colour,colour*1.10,lip*.5);
  rough=.86+.08*bare;`
  })
  const plaster = bake(r, {
    size: size(2048),
    metres: 3.7,
    relief: 0.0016,
    glsl: `
  float wide=fb(uv*3.,3.,6),mid=fb(uv*15.+3.,15.,5),stip=fb(uv*230.,230.,3),runs=runny(uv,34.,2.5,5);
  vec2 q=uv+.05*wob(uv,5.,3);
  float sweep=fb(vec2(q.x*7.+q.y*3.,q.y*40.),40.,4),fill=smoothstep(.62,.66,fb(uv*5.+23.,5.,4));
  float loose=wide*.46+mid*.24+lfb(uv*24.+5.,24.,5)*.22+lfb(uv*130.,130.,3)*.08,T=.665,
    bare=smoothstep(T,T+.004,loose),lip=smoothstep(T-.02,T,loose)*(1.-bare);
  float nick=smoothstep(.03,.0,cells(uv*30.+2.,30.).x-.20*lfb(uv*170.,170.,3))*step(.95,cells(uv*30.+2.,30.).z);
  height=.60+.30*(stip-.5)*(1.-.7*fill)+.16*(sweep-.5)+.10*(wide-.5)+.12*lip-.30*bare-.35*nick;
  colour=vec3(.535,.510,.440)*(.90+.12*wide+.07*(mid-.5)+.06*stip);
  colour=mix(colour,colour*vec3(1.03,.97,.83),smoothstep(.42,.72,fb(uv*2.+31.,2.,5)));
  colour*=1.-.10*smoothstep(.52,.80,runs);
  colour*=1.-.16*smoothstep(.60,.78,fb(uv*9.+61.,9.,6));
  colour=mix(colour,vec3(.57,.555,.505),fill*.22);
  colour=mix(colour,vec3(.590,.560,.490)*(.8+.3*stip),max(bare,nick*.8));
  rough=.62+.14*(stip-.5)+.10*mid+.18*bare;`
  })
  const vinyl = bake(r, {
    size: size(2048),
    metres: 2.4,
    relief: 0.0011,
    glsl: `
  vec2 q=uv*8.,i=floor(q),f=q-i;
  float own=h21(i+3.),dark=mod(i.x+i.y,2.);
  vec2 w=own>.5?f:f.yx;
  w+=own*37.;
  vec2 e=min(f,1.-f);
  float edge=min(e.x,e.y)+.0035*(lfb(uv*300.,300.,3)-.5),joint=smoothstep(.0060,.0020,edge),
    soil=smoothstep(.05,.0,edge);
  vec2 b=.05*vec2(fb(w*7.,4096.,3),fb(w*7.+9.,4096.,3));
  float a1=fb((w+b)*vec2(26.,48.),4096.,4),a2=fb((w+b)*vec2(60.,96.)+31.,4096.,3),
    a3=fb((w+b)*vec2(34.,58.)+77.,4096.,4);
  float wide=fb(uv*3.,3.,6),walk=smoothstep(.40,.66,fb(uv*4.+9.,4.,5)),fine=fb(uv*340.,340.,2);
  vec3 base=mix(vec3(.405,.365,.285),vec3(.105,.062,.043),dark)*(.90+.16*own);
  colour=mix(base,mix(vec3(.56,.525,.44),vec3(.205,.135,.098),dark),smoothstep(.575,.635,a1)*.62);
  colour=mix(colour,mix(vec3(.225,.180,.125),vec3(.040,.024,.018),dark),smoothstep(.590,.650,a3)*.62);
  colour=mix(colour,mix(vec3(.62,.59,.50),vec3(.27,.20,.155),dark),smoothstep(.640,.690,a2)*.45);
  vec2 sq=uv+.03*wob(uv,6.,2);
  float hair=smoothstep(.74,.84,vn(vec2(sq.x*380.,sq.y*9.),380.)*.5+vn(vec2(sq.y*360.+3.,sq.x*8.),360.)*.5);
  float heel=smoothstep(.80,.86,vn(vec2(uv.x*30.+uv.y*8.,uv.y*110.),4096.)*.62+fb(uv*12.+5.,12.,3)*.38);
  colour*=1.-.55*heel;
  colour=mix(colour,colour*.82+vec3(.022,.019,.014),walk*.5);
  colour*=1.-.22*soil*smoothstep(.35,.7,wide);
  float corner=smoothstep(.030,.024,e.x+e.y+.012*(lfb(uv*190.,190.,3)-.5))*step(.82,h21(i+floor(f+.5)+19.));
  colour=mix(colour,vec3(.030,.024,.018),max(joint*.92,corner*.8));
  height=.62+.16*(own-.5)+.05*fine-.10*hair-.5*max(joint,corner)+.10*smoothstep(.05,.0,edge)*(wide-.3);
  rough=.235+.23*walk+.10*hair+.10*fine+.45*joint+.35*corner+.10*soil;`
  })
  const film = bake(r, {
    size: size(1024),
    metres: 0.46,
    relief: 0.0062,
    only: 'normalMap',
    glsl: `
  vec2 q=uv+.035*wob(uv,6.,3);float a=crumple(q*7.,7.),b=crumple(q*17.+3.,17.),c=crumple(q*41.+7.,41.);
  float pull=lfb(vec2(q.x*34.,q.y*4.),34.,3);
  height=clamp(.10+.40*a+.17*b+.06*c+.16*pull,0.,1.);colour=vec3(0.);rough=.3;`
  })
  const baked = bake(r, {
    size: size(1024),
    metres: 1.6,
    relief: 0.0003,
    glsl: `
  float wide=fb(uv*4.,4.,5),fine=fb(uv*220.,220.,2),
    hair=smoothstep(.74,.86,vn(vec2(uv.x*500.,uv.y*11.),500.)*.5+vn(vec2(uv.y*460.+3.,uv.x*9.),460.)*.5),
    grime=smoothstep(.50,.78,fb(uv*6.+5.,6.,6));
  height=.7+.05*fine-.08*hair;
  colour=vec3(.93,.92,.89)*(.90+.10*wide);
  colour=mix(colour,vec3(.42,.35,.26),grime*.24);
  colour*=1.-.10*hair;
  rough=.28+.14*wide+.16*grime+.12*hair;`
  })
  const rust = bake(r, {
    size: size(1024),
    metres: 1.1,
    relief: 0.0026,
    glsl: `
  float bump;colour=rustAt(uv,bump);height=.5+.42*(bump-.5);rough=.90;`
  })
  const timber = (light, k) => `
  vec3 w=woodAt(uv*vec2(3.,1.)*${k}.);float wide=fb(uv*4.,4.,5),g=lum(w),fibre=fb(vec2(uv.x*220.,uv.y*8.),220.,3);
  float split=smoothstep(.030,.012,g)*.6;
  height=.35+5.*g+.22*fibre-.4*split;
  colour=mix(w,vec3(g)*vec3(1.10,1.02,.92),.55)*${light}*(.72+.55*wide)*(.86+.28*fibre);rough=.80+.1*fibre;`
  const wood = bake(r, { size: size(1024), metres: 1.1, relief: 0.0022, glsl: timber('3.4', '1') })
  const oak = bake(r, {
    size: size(1024),
    metres: 1.0,
    relief: 0.0007,
    glsl:
      timber('1.', '1')
      + `
  colour=mix(vec3(.13,.058,.024),vec3(.36,.185,.080),smoothstep(.02,.085,g)*.75+.25*fibre)*(.82+.32*wide);
  rough=.30+.16*wide+.10*fibre;
  height=.5+1.6*g;`
  })
  const laminate = bake(r, {
    size: size(1024),
    metres: 1.2,
    relief: 0.0002,
    glsl: `
  float wide=fb(uv*4.,4.,5),fine=fb(uv*200.,200.,2);
  vec3 a=cells(uv*190.,190.),b=cells(uv*70.+3.,70.);
  float hair=smoothstep(.76,.86,vn(vec2(uv.x*420.,uv.y*9.),420.)*.5+vn(vec2(uv.y*380.+3.,uv.x*8.),380.)*.5);
  colour=vec3(.74,.70,.60)*(.92+.1*wide);
  colour=mix(colour,vec3(.50,.40,.28),step(.80,a.z)*smoothstep(.5,.3,a.x)*.65);
  colour=mix(colour,vec3(.90,.88,.80),step(.78,b.z)*smoothstep(.35,.2,b.x)*.5);
  colour*=1.-.16*smoothstep(.55,.75,fb(uv*6.+5.,6.,5));
  height=.7-.2*hair;
  rough=.24+.24*smoothstep(.42,.68,wide)+.12*hair+.04*fine;`
  })
  const leather = bake(r, {
    size: size(1024),
    metres: 0.9,
    relief: 0.001,
    glsl: `
  vec3 h=hideAt(uv*3.);
  float wide=fb(uv*4.,4.,5),g=lum(h)/.075,
    crack=smoothstep(.028,.006,cells(uv*24.+.35*vec2(fb(uv*36.,36.,3),fb(uv*36.+7.,36.,3)),24.).y)
    *smoothstep(.60,.74,wide);
  height=.6+.20*g-.16*crack;
  colour=vec3(.92)*clamp(g,.55,1.35)*(.78+.36*wide)*(1.-.5*crack);
  rough=.42+.16*wide+.25*crack;`
  })
  const rubber = bake(r, {
    size: size(1024),
    metres: 0.7,
    relief: 0.0006,
    glsl: `
  float wide=fb(uv*5.,5.,5),fine=fb(uv*150.,150.,3),scuff=smoothstep(.60,.76,fb(uv*22.,22.,5));
  height=.6+.12*fine-.1*scuff;
  colour=mix(vec3(.022,.021,.020),vec3(.052,.046,.039),smoothstep(.35,.7,wide)*.8+.2*fine);
  colour=mix(colour,vec3(.095,.083,.068),scuff*.35);
  rough=.72+.16*fine+.08*wide;`
  })
  const cast = bake(r, {
    size: 512,
    metres: 0.16,
    relief: 0.00022,
    glsl: `
  float wide=fb(uv*4.,4.,5),mid=fb(uv*19.,19.,4);
  vec3 g=cells(uv*105.,105.),p=cells(uv*34.+3.,34.);
  float grain=smoothstep(.60,.15,g.x),pit=smoothstep(.20,.06,p.x)*step(.80,p.z),
    rub=smoothstep(.50,.66,wide*.7+mid*.3);
  float line=smoothstep(.72,.80,vn(vec2(uv.x*7.+uv.y*3.,uv.y*260.-uv.x*40.),4096.))
    *smoothstep(.5,.62,fb(uv*7.+9.,7.,3));
  height=.64+.22*grain*(1.-.6*rub)-.30*pit-.08*line;
  colour=mix(vec3(.34,.345,.35),vec3(.62,.63,.63),rub)*(.80+.30*mid)*(1.-.6*pit);
  colour=mix(colour,vec3(.19,.165,.135),smoothstep(.54,.72,fb(uv*6.+31.,6.,6))*.70);
  colour+=.16*line;
  rough=mix(.62,.34,rub)+.14*(mid-.5)+.2*pit;`
  })
  const rock = bake(r, {
    size: size(1024),
    metres: 1.4,
    relief: 0.02,
    glsl: `
  float wide=fb(uv*4.,4.,6),mid=fb(uv*15.,15.,5),chip=lfb(uv*26.+3.,26.,5),fine=fb(uv*150.,150.,3);
  vec3 g=cells(uv*190.,190.),p=cells(uv*38.+5.,38.);
  vec2 q=uv+.05*wob(uv,7.,4);
  vec2 f=seams(q*5.,5.,.42);
  float crack=smoothstep(.022,.0,f.x-.012*(mid-.5));
  float pit=smoothstep(.40,.12,p.x+.3*(fine-.5))*step(.72,p.z),facet=lfb(uv*9.+7.,9.,2);
  height=.30+.24*facet+.22*chip+.10*fine+.05*g.z-.30*crack-.16*pit;
  colour=mix(vec3(.235,.165,.118),vec3(.40,.305,.225),smoothstep(.32,.68,mid*.5+wide*.5));
  colour=mix(colour,vec3(.30,.275,.25),smoothstep(.5,.7,fb(uv*7.+31.,7.,4))*.5);
  colour*=.80+.42*fine;
  colour=mix(colour,vec3(.52,.46,.38),step(.86,g.z)*smoothstep(.4,.2,g.x)*.5);
  colour=mix(colour,vec3(.07,.055,.05),step(g.z,.13)*smoothstep(.4,.2,g.x)*.6);
  colour=mix(colour,vec3(.095,.062,.046)*(.8+.5*fine),smoothstep(.50,.66,wide*.6+chip*.4)*.62);
  colour*=1.-.75*crack;
  colour*=1.-.45*pit;
  colour*=.72+.55*smoothstep(.25,.75,height);
  rough=.80+.12*fine;`
  })
  const bark = bake(r, {
    size: size(1024),
    metres: 1.0,
    relief: 0.022,
    glsl: `
  vec2 w=wob(uv,9.,5);
  float wide=fb(uv*4.,4.,5),fine=fb(vec2(uv.x*150.,uv.y*30.),150.,4);
  vec3 c=cells(uv*vec2(26.,8.)+vec2(2.2*w.x,1.4*w.y),4096.);
  float cord=lfb(vec2(uv.x*40.+3.*w.y,uv.y*7.),40.,5),flake=lfb(uv*vec2(60.,36.),4096.,4);
  float gap=smoothstep(.20,.0,c.y+.34*(cord-.42)+.12*(fine-.5));
  height=clamp(.36+.12*c.z+.34*(cord-.3)+.18*flake+.10*fine-.34*gap,0.,1.);
  colour=mix(vec3(.125,.100,.078),vec3(.33,.285,.228),smoothstep(.25,.75,cord*.6+flake*.4))*(.60+.70*fine)
    *(.80+.35*wide);
  colour*=1.-.55*gap;
  rough=.92;`
  })
  const dressed = (tex, m, o = {}) => dress(m, tex, { dust: 0.5, ...o })
  const p = (tex, color, extra = {}, scale = 1) =>
    dress(std(color, 1, extra.metal || 0, extra.both ? { side: T.DoubleSide } : {}), tex, {
      scale,
      dust: extra.dust ?? 0.5,
      turn: extra.turn,
      grit: extra.grit ?? 0,
      crack: extra.crack,
      wear: extra.wear,
      used: extra.used
    })
  const pane = (film, tint = 0xffffff, shine = 1.25, rough = 0.045, dirt = 0, smoke = 0, hands = []) =>
    patch(
      std(tint, rough, 0, {
        transparent: true,
        side: T.DoubleSide,
        depthWrite: false,
        envMapIntensity: 1.25
      }),
      'pane' + (dirt ? '-dirt' : ''),
      s => {
        s.uniforms.film = { value: film }
        s.uniforms.shine = { value: shine }
        s.uniforms.smoke = { value: smoke }
        s.uniforms.dirt = { value: dirt }
        s.uniforms.hands = { value: [0, 1, 2].map(i => new T.Vector4(...(hands[i] || [0, -99, 0, 0.1]))) }
        if (dirt)
          s.vertexShader =
            'varying vec3 panePos;\n'
            + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n panePos=position;')
        const soot = dirt
          ? `  {
    vec2 gp=vec2(panePos.x+panePos.z*.83,panePos.y+panePos.x*.21);
    float drift2=fb(gp*3.1+7.,4096.,4),run2=fb(vec2(gp.x*24.,gp.y*1.7),4096.,3),
      speck=smoothstep(.70,.78,vn(gp*95.,4096.)*.7+vn(gp*41.,4096.)*.3);
    coat*=dirt*(.35+1.5*smoothstep(.35,.72,drift2)+.7*smoothstep(.48,.72,run2)+1.1*speck);
    float hand=0.;
    for(int i=0;i<3;i++){
      vec3 d=(panePos-hands[i].xyz)/hands[i].w;
      hand=max(hand,exp(-1.5*dot(d,d)));
    }
    if(hand>.02){
      vec2 w=mat2(.86,.5,-.5,.86)*gp,t=w*46.;
      float wipe=smoothstep(.46,.70,vn(vec2(w.x*9.,w.y*70.),4096.)*.55+fb(w*13.,4096.,3)*.45);
      vec2 c=floor(t),f=fract(t)-.5;
      float tip=smoothstep(.40,.26,length(f*vec2(1.25,.85)))*step(.74,h21(c+3.))
        *(.55+.45*sin(length(f+vec2(.1,.3))*46.));
      float mark=min(hand*(.05+.42*wipe+.45*tip)*(shine<.8?2.4:1.),.75);
      coat+=mark;
      greasy=mark/max(coat,.001);
    }
  }`
          : ''
        s.fragmentShader =
          'uniform float film,shine,smoke,dirt;uniform vec4 hands[3];\n'
          + (dirt ? noise + '\nvarying vec3 panePos;\n' : '')
          + s.fragmentShader.replace(
            '#include <opaque_fragment>',
            `
  float coat=film,greasy=0.;
  ${soot}
  float face=abs(dot(normalize(vViewPosition),normal)),fres=.045+.955*pow(1.-face,5.);
  diffuseColor.a=clamp(coat+fres+smoke,0.,1.);
  outgoingLight=(reflectedLight.indirectSpecular*shine+reflectedLight.directSpecular*.12+totalDiffuse*coat
    *mix(1.,shine<.8?.30:1.9,greasy))/max(diffuseColor.a,.02);
#include <opaque_fragment>`
          )
      }
    )
  const glassPane = pane(0.055, 0x9fb0aa, 1.05, 0.16)
  glassPane.userData.noShadow = true
  const coat = (c, o = {}) => p(enamel, c, { both: true, ...o })
  const gloss = (c, o = {}) =>
    dress(
      new T.MeshPhysicalMaterial({
        color: c,
        roughness: 1,
        metalness: 0,
        side: T.DoubleSide,
        clearcoat: 1,
        clearcoatRoughness: 0.045
      }),
      lacquer,
      { dust: o.dust ?? 0.5, mud: o.mud ?? 0 }
    )
  const fitted = (c, o = {}) => p(baked, c, { both: true, dust: 0.03, ...o })
  const pumpUse = {
      age: 0.72,
      edge: 1.05,
      scuff: 0.45,
      kick: 0.8,
      foot: 0.6,
      band: [0.12, 0.48],
      fold: [1, 0, 1],
      touch: [
        [0.255, 0.545, 0.24, 0.13],
        [0.42, 1.16, 0, 0.2],
        [0.1, 0.6, 0.24, 0.1]
      ]
    },
    coolerHands = [2.892, 4.45, 6.008]
  const out = {
    fitted,
    cabinet: fitted(0xe4e0d4, {
      dust: 0.2,
      used: { edge: 1.0, scuff: 0, kick: 0.8, foot: 0, base: 0.15, age: 0.3 }
    }),
    rim: p(brushed, 0xf2f3f4, { metal: 0.96, both: true, dust: 0.22 }, 1.6),
    wheelPaint: p(lacquer, 0xb9bbbb, { metal: 0.55, both: true, dust: 0.35 }),
    coat,
    pane,
    gloss,
    mill: p(mill, 0xffffff, { metal: 1, both: true, dust: 0.16 }),
    bright: dress(std(0xffffff, 0.78, 1, { side: T.DoubleSide }), mill, { dust: 0.22, mud: 0.16 }),
    textures: { paint, enamel, rock },
    bark: p(bark, 0xffffff, { both: true, dust: 0.2, grit: 0.6 }),
    cream: p(paint, 0xffffff),
    red: p(paint, 0xa23a26),
    teal: p(paint, 0x5b8a86),
    trim: p(paint, 0xa9a294, {}, 0.7),
    column: p(paint, 0xf4eee2, { wear: { kind: 1, under: rust } }, 0.75),
    columnRed: p(paint, 0x9c3a28, { wear: { kind: 1, under: rust } }, 0.75),
    fascia: p(fascia, 0xffffff, { dust: 0.2, wear: { kind: 2, under: rust, span: [4.82, 5.72] } }),
    fasciaShop: p(fascia, 0xffffff, {
      dust: 0.2,
      wear: { kind: 2, under: rust, span: [3.27, 3.8], amount: 1.12 }
    }),
    boards: p(boards, 0xffffff, { dust: 0, wear: { kind: 3, under: wood } }),
    beam: p(paint, 0xd8d2c4, { dust: 0.1 }, 1.1),
    rail: p(
      paint,
      0xf6f1e4,
      { dust: 0.35, used: { edge: 0, scuff: 1.15, kick: 0.5, foot: 1.2, band: [0.44, 0.8], base: 0.19 } },
      0.8
    ),
    bin: coat(0x3f8079, {
      dust: 0.6,
      used: { edge: 0.8, scuff: 0.55, kick: 1, foot: 0.8, band: [0.3, 0.62], age: 0.62 }
    }),
    binRed: coat(0xb0301c, {
      dust: 0.6,
      used: { edge: 0.8, scuff: 0.55, kick: 1, foot: 0.8, band: [0.3, 0.62], age: 0.62 }
    }),
    pumpRed: coat(0xb0301c, { used: pumpUse }),
    pumpTeal: coat(0x3f8079, { used: pumpUse }),
    pumpWhite: coat(0xe9e4d6, { used: pumpUse }),
    pumpBlack: coat(0x2b2c2f, { dust: 0.45, used: { ...pumpUse, scuff: 0, age: 0.45, foot: 0 } }),
    pumpSteel: p(brushed, 0xffffff, {
      metal: 0.92,
      both: true,
      dust: 0.12,
      turn: true,
      used: { ...pumpUse, edge: 0, chip: 0 }
    }),
    ice: coat(0xe9e4d6, {
      used: {
        edge: 0.95,
        scuff: 0.2,
        kick: 0.9,
        foot: 0.6,
        band: [0.1, 0.6],
        age: 0.42,
        fold: [1, 0, 0],
        touch: [
          [0.1, 1.02, 0.42, 0.17],
          [0.17, 1.36, 0.42, 0.12]
        ]
      }
    }),
    coolerFrame: p(brushed, 0xffffff, {
      metal: 0.92,
      both: true,
      dust: 0.02,
      turn: true,
      used: {
        edge: 0,
        scuff: 0,
        kick: 0.5,
        chip: 0,
        base: 0.24,
        touch: coolerHands.map(x => [x, 1.24, -2.65, 0.26])
      }
    }),
    doorGlass: pane(0.085, 0xa9aea2, 1.05, 0.1, 0.9, 0, [
      [-3.831, 1.16, 4.649, 0.3],
      [-3.817, 1.45, 4.379, 0.24]
    ]),
    coneSkin: coat(0xb8431a, {
      dust: 0.7,
      used: { edge: 0.9, scuff: 1, kick: 0.6, band: [0.02, 0.7], foot: 0.2, chip: 0 }
    }),
    coneBand: p(paint, 0xf4eee2, {
      dust: 0.7,
      used: { edge: 0, scuff: 1.1, kick: 0.3, band: [0.02, 0.7], chip: 0 }
    }),
    shell: coat(0xe9e4d6),
    shellRed: coat(0xb0301c),
    shellTeal: coat(0x3f8079),
    shellBlack: coat(0x1b1c1e, { dust: 0.25 }),
    fixture: coat(0xd9d7cc, { dust: 0.05 }),
    brushed: p(brushed, 0xffffff, { metal: 0.92, both: true, dust: 0.35 }),
    zinc: p(zinc, 0xffffff, { metal: 0.7, both: true, dust: 0.4 }),
    stucco: p(stucco, 0xffffff, { grit: 0.55, crack: { ...fault, deep: 0.016 } }),
    roof: p(stucco, 0x8b8378, { grit: 0.55 }),
    rust: p(rust, 0xffffff, { both: true, grit: 1 }),
    steel: p(rust, 0x9a9a9c, { metal: 0.35, both: true, grit: 0.8 }),
    vinyl2: p(vinyl, 0xffffff, { dust: 0 }),
    film: std(0x121314, 0.34, 0, {
      side: T.DoubleSide,
      normalMap: film.maps.normalMap,
      normalScale: new T.Vector2(2.3, 2.3),
      envMapIntensity: 1.7
    }),
    wood: p(wood, 0xffffff),
    oak: p(oak, 0xffffff, { dust: 0.05 }),
    laminate: p(laminate, 0xffffff, { dust: 0 }),
    hide: p(leather, 0x7a4a30, { both: true, dust: 0.15 }),
    hideDark: p(leather, 0x2a2523, { both: true, dust: 0.1 }),
    pole: p(wood, 0xc8b8a4, { dust: 0.35 }, 1.6),
    plank: null,
    stone: std(0x6b4a34, 0.22),
    kerb: p(
      paint,
      0x9a3425,
      { dust: 0.35, used: { age: 0.8, edge: 0.9, scuff: 1.1, kick: 0, band: [0.03, 0.17], base: 0 } },
      1.6
    ),
    chrome: p(plated, 0xffffff, { metal: 1, both: true, dust: 0.2 }),
    dull: std(0x8f9092, 0.36, 1, { side: T.DoubleSide }),
    cast: p(cast, 0xffffff, { metal: 0.8, both: true, dust: 0.1 }),
    forged: p(cast, 0xb4b2ae, { metal: 0.86, both: true, dust: 0.12 }),
    alloy: std(0x85888a, 0.42, 0.9, { side: T.DoubleSide }),
    black: std(0x0c0c0d, 0.55, 0, { side: T.DoubleSide }),
    rubber: p(rubber, 0xffffff, { both: true, dust: 0.3 }),
    dark: std(0x1b1c1e, 0.72, 0, { side: T.DoubleSide }),
    extRed: Object.assign(
      new T.MeshPhysicalMaterial({
        color: 0xa5140c,
        roughness: 0.38,
        clearcoat: 1,
        clearcoatRoughness: 0.07
      }),
      {}
    ),
    wash: std(0x1d2a30, 0.04),
    sponge: std(0xb89a3e, 0.95),
    towel: std(0x8fb0bd, 0.95, 0, { side: T.DoubleSide }),
    towelBox: fitted(0xe6e2d6),
    lampBody: p(zinc, 0xdfe2e4, { metal: 0.55, both: true, dust: 0.1 }),
    lampInner: std(0xf2ece0, 0.42, 0, { side: T.DoubleSide, emissive: 0xffc98a, emissiveIntensity: 0.9 }),
    lampEye: std(0x2a1410, 0.2),
    lampLens: pane(0.16, 0xffe2b8, 1.6),
    jar: pane(0.03, 0xe8f0ec),
    news: std(0x6b655a, 0.95),
    regPaint: fitted(0x7d8f84),
    brushedUp: p(brushed, 0xffffff, { metal: 0.92, both: true, dust: 0.02, turn: true }),
    glass: glassPane,
    glassFront: Object.assign(pane(0.035, 0x9fb0aa), { userData: { noShadow: true } }),
    coolGlass: pane(
      0.02,
      0xd6ecee,
      0.55,
      0.045,
      0.7,
      0,
      coolerHands.map(x => [x, 1.24, -2.65, 0.24])
    ),
    tubeCool: basic(0xffffff),
    wall: p(plaster, 0xffffff, { dust: 0.05, grit: 0.12, crack: { ...fault, wide: 0.8, deep: 0.009 } }),
    dialGlass: pane(0.04, 0xe8e0d0, 1.25, 0.045, 0.8),
    lens: std(0xdcd9cf, 0.1, 0.15),
    amber: std(0x9a4406, 0.18, 0.1),
    tail: std(0x6e0c08, 0.18, 0.1),
    carGlass: pane(0.19, 0xa79f90, 2.9, 0.02, 1, 0.14),
    lampGlass: pane(0.05),
    mirror: std(0xdfe3e6, 0.03, 1),
    reflector: std(0xd9dadb, 0.12, 1, { side: T.DoubleSide }),
    goldBadge: std(0xb98a2c, 0.25, 0.9),
    polished: std(0xc9cbcc, 0.14, 1, { side: T.DoubleSide }),
    tank: std(0xb9bcbd, 0.27, 0.96, { side: T.DoubleSide }),
    brass: std(0xa5803a, 0.32, 0.9),
    marker: basic(0xff8a2a),
    under: std(0x15130f, 0.88, 0, { side: T.DoubleSide }),
    seat: std(0x6b4a33, 0.55, 0, { side: T.DoubleSide }),
    rope: std(0x8d7447, 0.95),
    straw: std(0x9a7d3e, 0.95, 0, { side: T.DoubleSide }),
    tube: basic(0xffffff),
    gripRed: std(0x7a1b12, 0.62, 0, { side: T.DoubleSide }),
    gripBlack: std(0x17181a, 0.62, 0, { side: T.DoubleSide }),
    white: std(0xb9b5aa, 0.7),
    vinyl: p(leather, 0x6b3a28, { both: true, dust: 0.1 }),
    dashpad: p(leather, 0x1d1a18, { both: true, dust: 0.25 }),
    cloth: std(0x4a4238, 0.95),
    paper: std(0xcfc8b6, 0.9)
  }
  const cloth = stripes =>
    bake(r, {
      size: size(1024),
      metres: stripes ? 0.16 : 0.1,
      relief: stripes ? 0.0007 : 0.0005,
      glsl:
        `
  float N=${stripes ? '100.' : '80.'};
  vec2 q=uv*N,i=floor(q),f=fract(q)-.5;
  float over=mod(i.x+i.y,2.),a=over>.5?f.x:f.y,l=over>.5?f.y:f.x;
  float body=sqrt(max(0.,1.-3.6*a*a))*(.55+.45*cos(l*3.1416)),own=h21(mod(i,N)+over*7.),
    pull=h21(vec2(over>.5?i.x:i.y,over*3.+1.));
  float fibre=fb(over>.5?vec2(uv.x*900.+uv.y*160.,uv.y*260.):vec2(uv.x*260.,uv.y*900.+uv.x*160.),4096.,3),
    fuzz=fb(uv*420.,420.,2);
  height=.12+.72*body*(.86+.28*pull)+.16*(fibre-.5);
  vec3 yarn=vec3(.40,.275,.165);`
        + (stripes
          ? `
  float s=fract(uv.x*4.+.004*(fuzz-.5));
  vec3 warp=vec3(.335,.205,.110);
  warp=mix(warp,vec3(.070,.040,.026),step(.06,s)*step(s,.19));
  warp=mix(warp,vec3(.55,.455,.325),step(.27,s)*step(s,.31)+step(.35,s)*step(s,.39));
  warp=mix(warp,vec3(.155,.080,.043),step(.52,s)*step(s,.74));
  warp=mix(warp,vec3(.55,.455,.325),step(.62,s)*step(s,.64));
  yarn=over>.5?warp:mix(vec3(.225,.140,.080),warp,.35);`
          : `yarn=vec3(.62);`)
        + `
  colour=yarn*(.55+.62*body)*(.80+.40*fibre)*(.88+.24*own);rough=.90+.08*fibre;`
    })
  const weaveT = cloth(true),
    duckT = cloth(false)
  const webT = bake(r, {
    size: size(512),
    metres: 0.05,
    relief: 0.0007,
    glsl: `
  vec2 q=vec2(uv.x*16.,uv.y*56.);
  float rib=abs(fract(q.x)-.5)*2.,tw=abs(fract(q.y+(mod(floor(q.x),2.)*2.-1.)*fract(q.x)*1.5)-.5)*2.,
    fibre=fb(vec2(uv.x*500.,uv.y*120.),500.,2);
  height=.2+.45*sqrt(max(0.,1.-rib*rib*.9))+.30*tw;
  colour=vec3(.62)*(.55+.45*height)*(.8+.4*fibre);
  rough=.62+.2*fibre;`
  })
  const grainT = bake(r, {
    size: size(2048),
    metres: 0.62,
    relief: 0.00055,
    glsl: `
  vec2 w=uv+.004*wob(uv,40.,2);
  vec3 a=cells(w*270.,270.),b=cells(w*560.+3.,560.);
  float wide=fb(uv*3.,3.,6),mid=fb(uv*19.,19.,4),fine=fb(uv*600.,600.,2);
  float peb=smoothstep(.0,.26,a.y),rub=smoothstep(.46,.68,fb(uv*4.+7.,4.,5)),
    fold=smoothstep(.52,.66,fb(vec2(uv.x*6.,uv.y*30.)+2.*wob(uv,6.,3),4096.,4))*smoothstep(.5,.66,wide);
  vec2 k=seams(uv*46.+1.6*wob(uv,30.,4),46.,.42);
  float split=smoothstep(.045,.010,k.x)*smoothstep(.60,.72,wide*.6+mid*.4);
  float line=smoothstep(.80,.88,vn(vec2(uv.x*9.+uv.y*4.,uv.y*380.-uv.x*70.),4096.))*smoothstep(.5,.64,mid);
  height=.46+.22*peb*(1.-.55*rub)+.05*b.z+.12*fold-.08*split-.03*line;
  colour=vec3(.92)*(.80+.13*peb)*(.80+.34*wide)*(.95+.10*a.z);
  colour=mix(colour,colour*vec3(.60,.52,.46),smoothstep(.54,.74,fb(uv*8.+3.,8.,6))*.42);
  colour*=1.-.45*split;
  colour*=1.+.12*line;
  rough=.46+.16*(1.-rub)+.10*(mid-.5)+.05*(fine-.5)+.40*split;`
  })
  const sunT = bake(r, {
    size: size(2048),
    metres: 1.25,
    relief: 0.002,
    glsl: `
  vec2 w=uv+.003*wob(uv,60.,2);
  vec3 a=cells(w*420.,420.);
  float wide=fb(uv*3.,3.,6),mid=fb(uv*22.,22.,5),fine=fb(uv*500.,500.,3),peb=smoothstep(.0,.26,a.y);
  vec2 q=uv+.030*wob(uv,9.,5)+.006*wob(uv,60.,3);
  vec2 k=seams(q*4.,4.,.24);
  float gap=k.x-.010*(.25+mid)*smoothstep(.40,.62,wide+.25*(k.y-.5));
  float open=smoothstep(.0022,-.0008,gap),lip=smoothstep(.030,.004,gap)*(1.-open);
  vec2 h=seams(uv*34.+1.2*wob(uv,40.,3),34.,.5);
  float craze=smoothstep(.05,.01,h.x)*smoothstep(.54,.70,mid*.5+wide*.5);
  height=.60+.07*peb+.16*lip-.50*open-.14*craze+.03*fine;
  colour=vec3(.95)*(.78+.16*peb)*(.74+.46*wide);
  colour=mix(colour,vec3(lum(colour))*1.35,smoothstep(.45,.75,fb(uv*5.+13.,5.,5))*.45);
  colour*=1.-.5*craze;
  colour=mix(colour,vec3(.92,.55,.24)*(.25+.75*fine)*smoothstep(.0008,-.0060,gap),open);
  rough=.60+.14*wide+.10*(1.-peb)+.2*open;`
  })
  const matT = bake(r, {
    size: size(1024),
    metres: 0.5,
    relief: 0.003,
    glsl: `
  float s=abs(fract(uv.y*56.)-.5)*2.,rib=smoothstep(.72,.42,s),wide=fb(uv*3.,3.,6),mid=fb(uv*24.,24.,5),
    fine=fb(uv*300.,300.,3);
  vec3 g=cells(uv*210.,210.);
  float silt=smoothstep(.40,.66,wide*.65+mid*.35)*(1.-.72*rib),tread=smoothstep(.5,.72,fb(uv*7.+5.,7.,5))*rib,
    grit=smoothstep(.34,.18,g.x)*step(.84,g.z)*smoothstep(.40,.6,wide);
  height=.25+.50*rib+.10*fine+.14*silt+.25*grit;
  colour=mix(vec3(.020,.019,.018),vec3(.036,.033,.030),rib)*(.8+.5*fine);
  colour=mix(colour,vec3(.225,.158,.105)*(.62+.6*fine),silt*.86);
  colour=mix(colour,vec3(.120,.090,.066),tread*.45);
  colour=mix(colour,vec3(.36,.29,.22)*(.5+.8*g.z),grit*.8);
  rough=.66+.24*silt+.10*fine;`
  })
  const perfT = bake(r, {
    size: size(1024),
    metres: 0.3,
    relief: 0.0009,
    glsl: `
  vec2 q=uv*40.,f=fract(q)-.5;
  float hole=smoothstep(.17,.12,length(f)),wide=fb(uv*3.,3.,5),fine=fb(uv*260.,260.,3);
  height=.7+.06*fine-.6*hole;
  colour=vec3(.46,.40,.31)*(.80+.30*wide)*(.92+.16*fine);
  colour*=1.-.86*hole;
  rough=.70+.1*fine;`
  })
  const siltT = bake(r, {
    size: size(1024),
    metres: 0.5,
    relief: 0.0016,
    glsl: `
  float wide=fb(uv*4.,4.,5),fine=fb(uv*340.,340.,3),rip=.5+.5*sin(uv.x*150.+6.*fb(uv*9.,9.,3));
  vec3 g=cells(uv*230.,230.);
  float grain=smoothstep(.36,.16,g.x)*step(.55,g.z);
  height=.35+.18*rip*wide+.22*fine+.30*grain;
  colour=mix(vec3(.235,.165,.108),vec3(.330,.240,.160),wide)*(.70+.5*fine);
  colour=mix(colour,vec3(.40,.33,.26)*(.35+g.z*.8),grain*.7);
  rough=.95;`
  })
  const laid = (tex, c, { stain = 0, both = true } = {}) =>
    patch(
      std(c, 1, 0, {
        side: both ? T.DoubleSide : T.FrontSide,
        map: tex.maps.map,
        normalMap: tex.maps.normalMap
      }),
      'laid',
      s => {
        s.uniforms.stain = { value: stain }
        s.vertexShader =
          'varying vec3 lyPos;\n'
          + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n lyPos=position;')
        s.fragmentShader =
          'uniform float stain;varying vec3 lyPos;\n'
          + noise
          + s.fragmentShader
            .replace(
              '#include <map_fragment>',
              `#include <map_fragment>
  {
    vec2 q=vec2(lyPos.x+lyPos.y*.8,lyPos.z)+9.;
    float big=fb(q*4.3,4096.,5),spot=fb(q*17.+3.,4096.,4),ring=smoothstep(.05,.0,abs(big-.60))*.5;
    float soil=stain*clamp(smoothstep(.44,.72,big)*.75+ring+.35*smoothstep(.62,.74,spot),0.,1.);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.52,.43,.34),soil);
  }`
            )
            .replace(
              '#include <roughnessmap_fragment>',
              'float roughnessFactor=roughness*texture2D(normalMap,vNormalMapUv).a;'
            )
      }
    )
  const cabUse = o => ({ edge: 0, scuff: 0, kick: 0, foot: 0, chip: 0, base: 0.55, ...o })
  Object.assign(out, {
    weave: laid(weaveT, 0xffffff, { stain: 0.9 }),
    duck: laid(duckT, 0x6f6a4c, { stain: 0.9 }),
    web: laid(webT, 0x2c211b),
    saddle: p(grainT, 0x7a4426, {
      both: true,
      dust: 0.03,
      used: cabUse({
        scuff: 0.06,
        kick: 0.12,
        base: 0.56,
        band: [0.58, 0.74],
        touch: [
          [0.27, 0.86, 0.8, 0.16],
          [0.02, 0.86, -0.68, 0.2],
          [0.6, 0.92, 0.8, 0.14]
        ],
        fold: [0, 0, 1]
      })
    }),
    trimDark: p(grainT, 0x2a1c15, { both: true, dust: 0.05, used: cabUse({}) }),
    sunned: p(sunT, 0x46332a, { both: true, dust: 0.05, used: cabUse({}) }),
    mat: p(matT, 0xffffff, { both: true, dust: 0.12 }),
    silt: p(siltT, 0xffffff, { both: true, dust: 0 }),
    perf: p(perfT, 0xffffff, { both: true, dust: 0 }),
    steer: p(baked, 0x33211a, { both: true, dust: 0.05, used: cabUse({}) }),
    foam: std(0xb98a3e, 0.98, 0, { side: T.DoubleSide }),
    tape: std(0x85888a, 0.4, 0.45, { side: T.DoubleSide }),
    orange: std(0xe2521a, 0.5, 0, { emissive: 0xe2521a, emissiveIntensity: 0.05 }),
    bedFloor: c =>
      coat(c, {
        dust: 0.55,
        used: { edge: 1.0, scuff: 1.25, kick: 0.2, foot: 0.35, base: 0.6, band: [0.6, 0.82], age: 0.8 }
      }),
    bedWall: c =>
      coat(c, {
        dust: 0.4,
        used: { edge: 1.0, scuff: 0.95, kick: 0.5, foot: 0.7, base: 0.66, band: [0.7, 1.02], age: 0.92 }
      }),
    toolRed: coat(0xa82a18, {
      dust: 0.4,
      used: { edge: 1.1, scuff: 0.75, kick: 0, foot: 0.1, base: 0.66, band: [0.7, 0.94], age: 0.88 }
    }),
    canGreen: coat(0x4c5638, {
      dust: 0.4,
      used: { edge: 1.1, scuff: 0.8, kick: 0, foot: 0.3, base: 0.66, band: [0.72, 1.1], age: 0.92 }
    })
  })
  out.plank = p(wood, 0xd8cbb8, { turn: true, dust: 0.25 })
  out.doorGlass.userData.box = true
  return out
}
