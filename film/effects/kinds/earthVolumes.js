export function medium(ctx, source, options, ash = false) {
  const fx = ctx.fire({
    preset: ash ? 'Nuclear' : 'Campfire',
    light: false,
    wind: 0,
    sparks: 0,
    turbulence: 1,
    shockwave: false,
    shadow: false,
    ...options
  })
  const m = fx.volume.material
  fx.uniforms.progress = { value: 0 }
  const anchor = ash ? 's=mushroom(p);' : 's=flame(p,previous);'
  if (!m.fragmentShader.includes(anchor)) throw Error('Expected Cinder volume sampling hook.')
  let frag = m.fragmentShader
    .replace('void main() {', 'uniform float progress;\n' + source + '\nvoid main() {')
    .replace(anchor, 's=earthMedium(p);')
  if (ash) frag = frag.replace('#if MODE==NUCLEAR\n    float roof=', '#if 0\n    float roof=')
  m.fragmentShader = frag
  m.name = 'Cinder / ' + options.name
  return fx
}

export const eruption = `
Medium earthMedium(vec3 p){
  float y=p.y;
  float height=progress;
  if(y>height+.28)return Medium(vec3(.0),.0);
  float growth=ss(0.,1.37,y);
  p.x-=(.32+.58*wind)*y*y;
  p.z-=.09*y*sin(y*5.-t);
  float r=length(p.xz);
  float radius=.157+.39*y+.19*growth+.084*sin(y*14.7-5.6*t);
  if(r>radius+.39)return Medium(vec3(.0),.0);
  float crown=height-y;
  float plume=min(radius-r,crown*1.33);
  vec3 q=vec3(p.x*4.53,y*7.12-t*2.14,p.z*4.53);
  vec4 a=field(.637*q);
  vec4 b=field(twist*(q*1.41+a.xyz));
  vec3 z=q+rough*(.67*a.xyz+.376*b.xyz);
  vec4 c=blob(z);
  vec4 d=blob(twist*z*2.56+.62*b.xyz);
  vec4 e=blob(z*6.06+d.xyz*.28+.75*b.xyz);
  float fine=field(z*9.7+.5*c.xyz+.61*e.xyz).w;
  float billow=(.36*a.w+.18*b.w+.314*c.w+.175*d.w+.1*e.w+.042*fine)*rough;
  float turrets=rough*(.071*c.y+.062*b.z+.023*fine)*ss(.16,.64,y);
  float f=plume+billow+turrets;
  float root=ss(.0,.055,y);
  float mask=fall(1.09,1.61,y)*fall(1.05,1.41,r);
  float density=ss(-.046,.055,f)*root*mask;
  if(density<.0001)return Medium(vec3(.0),0.);
  vec3 nor=normalize(vec3(p.x,.27,p.z)+c.xyz*.84+transpose(twist)*d.xyz*.53+e.xyz*.33);
  float sky=ss(-.54,.86,dot(nor,normalize(vec3(-.35,.82,-.43))));
  float light=exp2(-max(.0,f)*6.)*(.53+.41*c.w+.36*d.w+.31*e.w+.18*fine);
  float heat=.969-1.72*y-.36*r+rough*(.494*a.y+.248*b.x-.41*c.w-.36*d.w-.16*e.w+.2*fine)+.69*f;
  float fire=ss(.19,.62,heat)*fall(.44,.87,y);
  vec3 ash=mix(vec3(.15,.136,.13),vec3(.25,.236,.23),ss(.2,1.3,y))*(.34+.95*light)*mix(.8,1.1,sky);
  vec3 hot=radiation(heat)*(.82+1.24*fire);
  float k=density*mix(smoke*28.,15.,fire);
  smokeNormal=nor;scatter=ash*k*(1.-fire);
  return Medium(hot*power*fire*k,k);
}
`
