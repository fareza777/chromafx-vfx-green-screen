// Heterogeneous crust. The fissure network is evaluated in rotating material
// coordinates so that lava remains attached to the irregular silhouette.
export const stone=[
  `attribute float body;
  varying vec3 localPos,eyePos;
  varying float slot;
  void main(){
    slot=body;
    int i=int(body);
    vec3 pos=position;
    localPos=position;
    float lumps=sin(pos.x*8.+pos.z*6.)*cos(pos.y*5.)*.054+sin(8.*pos.y+body)*sin(pos.z*4.+pos.x*3.)*.076;
    lumps+=sin(pos.x*27.)*cos(pos.z*16.)*.027+sin(pos.z*47.)*cos(pos.y*32.)*.021;
    float radius=roots[i].w;
    float roll=clock*(1.042+body*.3)+body*12.;
    if(kind==3.)pos*=.94+.006*sin(roll*7.);
    else{
      pos*=1.+lumps+vec3(-.041,.09,.04);
      pos.yz=rot(.63*roll)*pos.yz;
      pos.xz=rot(.46*roll)*pos.xz;
      if(kind==1.)pos.y*=1.33;
      if(kind==7.){pos.xz*=.51;pos.y*=1.77;}
    }
    vec4 mv=modelViewMatrix*vec4(heads[i].xyz+pos*radius,1.);
    eyePos=mv.xyz;
    gl_Position=projectionMatrix*mv;
  }`,
  `varying vec3 localPos,eyePos;
  varying float slot;
  vec2 cells(vec2 p){
    vec2 base=floor(p),f=fract(p);
    float a=3.,b=3.,n=.0;
    for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){
      vec2 k=vec2(float(i),float(j)),r=base+k;
      float u=hash(r),v=hash(r+.43);
      vec2 q=k+vec2(.12+.76*u,.12+.76*v)-f;
      float d=dot(q,q);
      if(d<a){b=a;a=d;n=u;}else if(d<b)b=d;
    }
    return vec2(sqrt(b)-sqrt(a),n);
  }
  void main(){
    int i=int(slot+.2);
    if(heads[i].w<.012)discard;
    vec3 p=normalize(localPos);
    vec2 xy=(mat3(.7,.47,.2,-.25,1.,.63,.66,.47,-.6)*p).xy;
    vec2 uv=xy*3.21+vec2(p.z*p.y,p.x*p.z)*1.5+slot;
    float grain=cloud(uv*15.+seed);
    float waves=cloud(uv*2.17);
    vec2 shard=cells(uv+.22*waves+.12*cloud(uv*6.)+.041*grain);
    float vein=shard.x+.023*(grain-.5);
    float hot=.52+.3*sin(13.*shard.y+clock*2.12)+heat*.48;
    float outer=1.-smoothstep(.001,.027+hot*.072,vein);
    float core=1.-smoothstep(.0,.009+heat*.016,vein);
    vec3 n=normalize(cross(dFdx(eyePos),dFdy(eyePos)));
    float rim=1.-sat(dot(n,normalize(-eyePos)));
    float ice=sat(dot(n,normalize(vec3(-.74,-.61,-.3))));
    float shine=pow(sat(dot(n,normalize(vec3(-.6,.64,.42)))),8.);
    vec3 rgb=vec3(.046,.037,.037)*(.47+grain)*(.22+waves)*(.46+shard.y)*(.7+.4*n.x);
    rgb+=vec3(.13,.28,.54)*(shine+.44*rim*rim)*(.26+grain);
    rgb+=ink*(.38*outer+exp(-vein*6.)*.8)*hot+gold*(outer*outer*.81+core*2.)*hot*hot;
    rgb+=white*2.68*core*core*hot*hot;
    rgb+=mix(white,ink,.5)*pow(rim,2.)*(.65+heat*2.)+gold*ice*ice*(.31+heat*1.81);
    rgb*=.13+.41*smoothstep(.21,.76,waves)+.23*rim;
    if(kind==3.){
      rgb=ink*.024+mix(gold,white,rim)*pow(rim,4.)*2.;
      rgb+=gold*pow(.5+.5*sin(p.z*15.+waves*6.+clock),6.)*.047;
    }
    if(kind==1.)rgb+=gold*(shard.y*.77+.5*waves)+white*shine*1.83;
    if(kind==6.)rgb+=white*.74*pow(outer,4.);
    if(kind==7.)rgb+=gold*(heat*1.32+.54);
    gl_FragColor=vec4(grade(rgb),heads[i].w); FINAL
  }`]

export const plasma=[
  `attribute vec2 form;
  varying vec4 param;
  varying float role;
  void main(){
    int i=int(form.x);
    float j=form.y;
    role=j;
    vec4 h=heads[i],root=roots[i];
    float u=uv.x,r=root.w,age=root.z;
    vec3 dir=normalize(tails[i].xyz);
    vec3 e=normalize(cross(dir,vec3(.0,.0,1.))),z=cross(dir,e);
    float brightness=h.w,offset=uv.y*2.-1.;
    float spin=j*2.399+form.x*12.7;
    vec3 pos=h.xyz;
    if(j<5.){
      // A detached bow shock and four rolling plasma sheets.
      float angle=uv.y*TAU;
      float trail=1.5+heat*(8.4+1.48*form.x);
      float body=(u*trail-1.07)*r;
      float cap=sqrt(max(.0,1.-min(body,.0)*min(body,.0)/(1.08*r*1.08*r)));
      float expansion=1.+u*(j*.16-.54)+.046*sin(8.*angle-14.*u+clock*3.);
      float radius=(1.03+j*.096)*r*expansion*cap;
      vec3 center=h.xyz-dir*body;
      center+=vec3(wind.x,0.,wind.y)*.035*u*u+.3*u*e*sin(clock*1.4+j+u*7.);
      float turn=angle+j*.38+u*.36;
      pos=center+radius*(e*cos(turn)+z*sin(turn));
      brightness*=.12+.78*heat;
      param=vec4(u,angle,brightness,j);
    }else if(j<8.){
      // Charged meridians, or cold accretion rings in the void school.
      float a=TAU*u+clock*.33+j*2.;
      float orbit=(kind==3.?1.55:1.42)+(j-5.)*.23;
      float gap=kind==6.?.083*sin(55.*a+sin(a*25.)+floor(clock*26.)):0.;
      float widen=kind==3.?.103:.036;
      vec3 q=vec3(cos(a),0.,sin(a))*(orbit+offset*widen+gap);
      q.yz=rot(kind==3.?.215:.67+.94*j)*q.yz;
      q.xy=rot(.37+.2*sin(clock)+.22*form.x)*q.xy;
      pos+=q*r;
      param=vec4(u,offset,brightness,a);
    }else{
      // Axial filaments. The same normal frame is used for curved and straight paths.
      float side=j-8.,rnd=hash(vec2(j,form.x));
      float a=spin+2.6*u+clock*.89;
      float drift=sin(14.*u-clock*3.7+j)*.11+sin(7.*u+j)*.21;
      float lengthScale=mix(1.38,(4.1+10.*rnd),heat);
      float radius=(1.12+u*(1.41*rnd-.95)+u*drift+.04*offset)*r;
      if(kind==6.)radius+=.083*sin(u*107.+j+floor(clock*28.))*sin(PI*u);
      pos+=-dir*r*(lengthScale*u-.36)+radius*(cos(a)*e+sin(a)*z);
      param=vec4(u,offset,brightness*(.1+.89*heat),rnd);
    }
    gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
  }`,
  `varying vec4 param;
  varying float role;
  void main(){
    float u=param.x,v=param.y,val=param.z;
    if(val<.015)discard;
    vec3 col;
    if(role<5.){
      float a=v+role,spiral=4.8*u-.74*clock+role;
      vec2 uv=vec2(cos(a),sin(a))*2.7+spiral*vec2(1.,-.7);
      float flow=cloud(uv*1.8+cloud(uv*.78+.23*clock));
      float channel=pow(.5+.5*cos(a*14.+flow*9.+u*4.),3.);
      float fuel=max(0.,flow*.94+.22*channel-u*.69);
      float lum=(.81+channel*.44)*pow(fuel,2.);
      float tip=1.-smoothstep(.0,.18,u);
      float wall=(.009+.31*lum+.018*tip)*(.46+.76*channel);
      val*=wall*(1.-smoothstep(.1,.99,u));
      col=ink*(.71+.72*channel)+gold*(1.5*lum+.44*tip)+white*(lum*lum+.78*tip*tip);
    }else if(role<8.){
      float l=.56+.44*sin(30.*param.w+clock*12.);
      val*=exp(-v*v*4.)*(.54+l);
      col=gold*.78+white*(.22+l*l);
    }else{
      val*=smoothstep(.23,.72,noise2(vec2(u*19.-clock*4.,param.w*21.)))*exp(-v*v*4.)*sat(sin(PI*u)*6.)*(1.-u)*(.27+.67*param.w);
      col=mix(white,gold,u*2.)+ink*.84+gold*1.31;
    }
    gl_FragColor=vec4(grade(col),val); FINAL
  }`]
