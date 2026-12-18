export const field=`
  uniform float t,age,period,k,seed,volt,chaos,stroke,endFade,charge;
  uniform vec3 deep,mid,tip;
  uniform vec2 breeze;
  const float TAU=6.28318530718;
  float sat(float x){return clamp(x,0.,1.);}
  float peak(float x,float gain){return exp(-gain*abs(x));}
  float hash(float n){
    vec3 p=fract((n+.071*seed)*vec3(.1031,.103,.0973));
    p+=dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
  }
  vec3 hash3(float n){
    vec3 p=fract((n+.041*seed)*vec3(.1031,.103,.0973));
    p+=dot(p,p.yzx+33.33);
    return fract((p.xxy+p.yxx)*p.zyx)*2.-1.;
  }
  vec3 spin(float a,float r,float y){return vec3(cos(a)*r,y,sin(a)*r);}
  float rise(float a,float b,float x){return smoothstep(a,max(a+.0001,b),x);}
`
export const output=`
  void emit(vec3 rgb,float opacity){
    gl_FragColor=vec4(rgb,sat(opacity*endFade));
    #include <colorspace_fragment>
  }
`
// Adjacent strips reconstruct the same root from immutable trajectory data.
// Only in-between points respond to turbulence. The fork always sprouts at
// the moving carrier and both contacts stay fixed through a gust.
export const arcVertex=`
  attribute vec4 first,last,target,branch;
  varying vec4 beam;
  varying vec3 profile;
  vec3 jitter(float u,float cells,float key){
    float x=u*cells,i=floor(x),f=fract(x);
    return mix(hash3(i+key),hash3(i+1.+key),mix(f,smoothstep(.0,1.,f),.31));
  }
  vec3 turbulence(float u,float key){
    float clock=age*ceil(8.7*period),c=floor(clock);
    float j=mod(c+1.,ceil(8.7*period));
    // The main leader wanders slowly, the fine corona changes faster.
    vec3 slow=jitter(u,5.,key+31.)*.82;
    vec3 a=jitter(u,13.,key+c*73.),b=jitter(u,13.,key+j*73.);
    vec3 high=mix(jitter(u,41.,key+c*47.+381.),jitter(u,41.,key+j*47.+381.),smoothstep(.42,.99,fract(clock)));
    return slow+.54*mix(a,b,smoothstep(.33,1.,fract(clock)))+.23*high;
  }
  vec3 line(float u,float key){
    float m=target.z,idx=target.w,offset=TAU*idx/branch.x;
    float angle=offset+age*TAU;
    float bell=4.*u*(1.-u);
    vec3 p=mix(first.xyz,last.xyz,u);
    if(m==1.)p+=spin(angle*2.-offset+TAU*u*1.52,1.14*bell,0.);
    if(m==2.){
      float a=angle+u*TAU;
      float elevation=.86*sin(TAU*u+offset)+.44*sin(age*TAU*2.+idx);
      p+=spin(a,1.79*cos(elevation),1.79*sin(elevation));
      bell=1.;
    }
    if(m==3.){
      float r=.73+.58*sin(3.141593*u)+.36*cos(9.*u);
      p=spin(angle+u*2.83,r,.16+4.57*u);
      p.y+=.46*sin(2.*angle)*u;
    }
    if(m==4.)p=first.xyz+spin(TAU*u,2.38,0.);
    if(m==5.){
      float h=.24+4.88*age;
      p=vec3((2.*u-1.)*(.46+.33*h),h+.61*bell,0.);
    }
    if(m==6.){
      float expand=sat((age-.36)*1.78);
      float r=.17+4.28*(1.-exp(-expand*3.23));
      p=spin(TAU*u,r*(1.-idx*.122),.17+idx*.22+.28*sin(TAU*u*5.+age*15.)*(1.-expand));
    }
    if(m==7.)p=spin(angle*2.-offset-u*TAU*1.31,.27+2.42*pow(u,1.44),.17+u*5.12);
    if(m==8.)p+=bell*vec3(0.,cos(4.*TAU*u-t*6.+offset),sin(4.*TAU*u-t*6.+offset))*.34;
    if(m==9.)p=spin(TAU*u*9.+angle,.41,.19+u*3.04);
    vec3 drift=turbulence(u,key);
    float scale=k==6.||m==9.?.052:k==9.?.16:k==0.||k==2.?.47:.28;
    if(m==2.)drift=sin(TAU*u*9.+angle)*.18*hash3(key)+sin(TAU*u*5.-angle)*.35*hash3(key+18.);
    if(m==4.||m==6.)scale*=.42;
    p+=drift*scale*bell*chaos;
    p.xz+=breeze*bell*(m==9.?.001:.032)*(.49+.38*sin(key+age*TAU));
    if(k==13.)p.y=.132+abs(drift.y)*.13*bell;
    return p;
  }
  void main(){
    float key=branch.y,twig=branch.z,stage=branch.w;
    float cut=hash(twig+key*2.71),far=hash(key+twig*9.73);
    bool forked=twig>0.;
    float pulse=sat((age-first.w)/max(.0001,last.w-first.w));
    if(last.w<.001||target.z==6.)pulse=1.;
    float after=(age-last.w)*period;
    float alpha=target.x>=1.?1.:1.-smoothstep(mix(last.w,target.x,.34),target.x,age);
    alpha*=step(first.w,age);
    if(k==16.)alpha*=smoothstep(.0,.09,age)*(1.-smoothstep(.82,.99,age));
    if(alpha<.001){gl_Position=vec4(0.,0.,-2.,1.);return;}
    float u=uv.x,base=.08+.82*cut;
    float lead=pow(pulse,.81);
    float j=forked?sat((lead-base)*7.):lead;
    float f=u*j;
    vec3 p;
    if(!forked){
      p=line(f,key);
    }else{
      vec3 anchor=line(base,key);
      vec3 flow=normalize(line(base+.021,key)-anchor+vec3(.00001));
      vec3 offset=normalize(hash3(key+twig*32.1)+vec3(.00001));
      vec3 dir=normalize(flow*.71+offset*.87+vec3(.00001));
      float size=(.32+far*1.42)*(k==9.?.32:k==13.?1.21:1.);
      if(stage>.5){
        float mark=.21+.52*hash(twig+34.);
        anchor+=dir*(size*mark)+jitter(mark,8.,key+twig)*.22*chaos*4.*mark*(1.-mark);
        dir=normalize(dir*.73+hash3(twig+33.)*.72+vec3(.00001));
        size*=.48;
      }
      p=anchor+dir*(f*size)+jitter(f,8.,key+twig+stage*19.)*.22*chaos*4.*f*(1.-f);
      p.xz+=breeze*f*f*.022;
      if(k==13.)p.y=.13+abs(p.y-anchor.y)*.091;
      alpha*=smoothstep(.0,.25,j)*(.48+.52*pow(.5+.5*cos(age*TAU*7.+key+twig*6.),2.));
    }
    float rf=k==13.?.65:1.;
    float amp=target.x>=1.?1.:1.+.84*step(0.,after)*exp(-max(.0,after)*6.);
    float voltage=volt*amp*(.79+.21*sin(age*TAU*9.+key));
    if(k==9.)voltage*=.81;
    if(k==10.)voltage*=.71;
    if(k==0.||k==2.||k==18.)voltage*=.86;
    float radius=stroke*(.19+.129*voltage)*target.y*rf;
    if(forked)radius*=mix(.48,.272,stage)*(.28+.72*(1.-u));
    vec4 eye=modelViewMatrix*vec4(p,1.);
    // The projected tangent controls the ribbon normal. A centred finite
    // difference keeps the core joined even across a sharp fork.
    vec3 tangent=forked?p-line(base,key):line(min(1.,f+.012),key)-line(max(.0,f-.012),key);
    vec2 delta=(mat3(modelViewMatrix)*tangent).xy;
    vec2 N=normalize(vec2(-delta.y,delta.x)+vec2(.0001));
    float size=length(modelViewMatrix[0].xyz);
    eye.xy+=N*position.y*radius*size;
    gl_Position=projectionMatrix*eye;
    float lit=target.x>=1.?1.:1.-smoothstep(.18,.93,age-last.w);
    if(forked)lit*=.6*(1.-smoothstep(.57,1.,u));
    float channel=target.x>=1.?peak(fract(u-age*2.+.5)-.5,18.)*.56:peak((1.-u)-after*5.7,8.)*step(0.,after);
    alpha*=smoothstep(.0,.12,p.y);
    beam=vec4(position.y,u,alpha*lit,voltage);
    profile=vec3(channel,stage,forked?1.:0.);
  }
`
export const arcFragment=`
  varying vec4 beam;
  varying vec3 profile;
  void main(){
    float d=abs(beam.x),branch=profile.z;
    float aa=clamp(.66*fwidth(beam.x),.008,.41);
    float fil=1.-smoothstep(.019,.059+aa,d);
    fil*=.091/max(.091,aa+.04);
    float haze=exp(-d*5.)*(1.-smoothstep(.68,1.,d));
    float power=beam.w*(1.+.36*profile.x);
    float pulse=.85+.15*sin(beam.y*28.-age*TAU*13.);
    float feather=haze*(.41+branch*.15);
    vec3 rgb=deep*.6+mid*(.78+1.47*haze)*pulse;
    rgb+=tip*(.58*haze+fil*1.85+profile.x*.55);
    emit(rgb*power,beam.z*(feather+fil));
  }
`
