export const chargeVertex=`
  attribute vec4 first,last;
  varying vec4 power;
  varying vec2 uv0;
  void main(){
    float on=last.x,off=last.y,kind=last.z;
    float e=(age-on)*period;
    float alpha=rise(on,on+.037,age)*(1.-rise(off-.075,off,age));
    if(off==1.)alpha=1.;
    if(kind>0.)alpha=step(.0,e)*(1.-smoothstep(.15,.83,e));
    if(alpha<.001){gl_Position=vec4(-2.,-2.,0.,1.);return;}
    float size=first.w*(kind>0.?.75+1.85*(1.-exp(-4.3*max(.0,e))):1.6+.42*charge);
    vec3 world=first.xyz;
    vec4 view=modelViewMatrix*vec4(world,1.);
    uv0=position.xy;
    if(kind==2.){
      world.xz+=position.xy*size;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(world,1.);
    }else{
      view.xy+=position.xy*size*length(modelViewMatrix[0].xyz);
      gl_Position=projectionMatrix*view;
    }
    power=vec4(alpha,e,kind,last.w);
  }
`
export const chargeFragment=`
  varying vec4 power;
  varying vec2 uv0;
  void main(){
    float d=length(uv0);
    if(d>1.)discard;
    float theta=atan(uv0.y,uv0.x+.00001);
    float t0=power.y;
    float veil=exp(-d*d*5.)*(1.-smoothstep(.71,1.,d));
    float glow=exp(-d*7.);
    float x=exp(-abs(uv0.y)*87.)*(1.-smoothstep(.09,.95,abs(uv0.x)));
    float star=pow(.5+.5*cos(6.*theta+.55*sin(theta*21.)+power.w),7.);
    if(power.z==2.){
      float tick=sqrt(sat(t0/.85));
      float rip=peak(d-.76*tick+.014*sin(23.*theta+9.*d),52.);
      float rays=pow(.5+.5*cos(29.*theta+sin(7.*theta+11.*d)*3.),8.);
      float split=peak(abs(fract(theta*2.7+.13*sin(d*21.+theta*2.))-.5)*d,93.);
      float light=.48*veil+.74*rip+.63*rays*veil+split*(1.-smoothstep(.28,.92,d));
      emit((mid*(.44+light)+tip*.21)*volt,power.x*light);
    }else if(power.z==1.){
      float light=2.1*glow+veil*.39+x*.73+star*glow;
      emit((mid*(.58+glow*.84)+tip*(x+glow))*volt,power.x*light);
    }else{
      float rim=peak(d-.23,50.);
      float core=1.-smoothstep(.02,.17,d);
      float flicker=.88+.12*sin(17.*theta+t*15.+power.w);
      float light=(.67*veil+glow+core+star*glow+.56*x+rim*.36)*flicker;
      vec3 c=mid*.84+tip*(glow+core+x*.41+rim*.53);
      emit(c*volt,power.x*light*(.74+.28*charge));
    }
  }
`
// A separate instanced pass sheds hot material from the contact itself.
// Drag, gravity and floor clipping use the absolute event time.
export const fleckVertex=`
  attribute vec4 first,last;
  varying vec3 q;
  void main(){
    float life=last.x,idx=last.y;
    float h=hash(idx),f=hash(idx+73.),j=hash(idx+129.),a=h*TAU;
    bool continuous=last.z>.5;
    float sec=(age-first.w)*period;
    float u=continuous?fract(age*2.+f):(sec-j*.046)/life;
    if(u<=0.||u>=1.){gl_Position=vec4(-2.,-2.,0.,1.);return;}
    vec3 dir=vec3(cos(a),2.42*f-1.21,sin(a));
    if(first.y<.3)dir.y=abs(dir.y)+.61;
    vec3 vel=dir*(.55+2.67*j);
    vec3 p=first.xyz;
    if(continuous){
      p+=vel*(.63+.42*sin(TAU*u))+.42*spin(a+age*TAU,1.,u);
      p.y+=u*.61;
    }else{
      p+=vel*(1.-exp(-2.87*u))*.82;
      p.y-=3.26*u*u;
    }
    p.xz+=breeze*.12*u*u;
    vec4 eye=modelViewMatrix*vec4(p,1.);
    vec2 V=(mat3(modelViewMatrix)*(vel-vec3(0.,2.83*u,0.))).xy;
    vec2 D=normalize(V+vec2(.0001));
    float width=(.011+.024*j)*(continuous?.84:1.);
    float height=continuous?width:width*(1.+5.*(1.-u)*f);
    eye.xy+=(D*position.x*height+vec2(-D.y,D.x)*position.y*width)*length(modelViewMatrix[0].xyz);
    gl_Position=projectionMatrix*eye;
    float m=continuous?sin(u*3.141593)*.48:1.-smoothstep(.18,.98,u);
    q=vec3(position.xy,m*smoothstep(.03,.14,p.y));
  }
`
export const fleckFragment=`
  varying vec3 q;
  void main(){
    float d=dot(q.xy,q.xy);
    emit(mix(tip*1.38,mid,sat(d))*volt,exp(-3.85*d)*q.z);
  }
`
export const sphereVertex=`
  varying vec3 localPosition,eyePosition;
  void main(){
    localPosition=position;
    float radius=k==11.?1.77:k==10.?.39+.7*charge:k==17.?.53:.84;
    vec4 v=modelViewMatrix*vec4(position*radius+vec3(0.,k==17.?.61:2.65,0.),1.);
    eyePosition=v.xyz;
    gl_Position=projectionMatrix*v;
  }
`
export const sphereFragment=`
  varying vec3 localPosition,eyePosition;
  void main(){
    vec3 N=normalize(cross(dFdx(eyePosition),dFdy(eyePosition))+vec3(.00001));
    float fres=pow(max(0.,1.-abs(dot(N,normalize(-eyePosition)))),2.);
    vec3 p=localPosition;
    float a=atan(p.x,p.z+.001);
    float field=p.y*17.+3.*sin(4.*a+p.y*7.+TAU*age)+1.2*sin(13.*a+TAU*age*2.);
    float fork=pow(.5+.5*sin(field+4.*TAU*age),11.);
    float intensity=.16+fres*.75+.41*fork;
    float life=k==11.?1.:charge;
    vec3 c=mix(deep,mid,.52+.31*fork)+tip*fres*.51;
    emit(c*volt,life*intensity);
  }
`
export const metalVertex=`
  varying vec3 localPosition,eyePosition;
  void main(){
    localPosition=position;
    vec4 v=modelViewMatrix*vec4(position,1.);
    eyePosition=v.xyz;
    gl_Position=projectionMatrix*v;
  }
`
export const metalFragment=`
  varying vec3 localPosition,eyePosition;
  void main(){
    vec3 N=normalize(cross(dFdx(eyePosition),dFdy(eyePosition))+vec3(.00001));
    vec3 V=normalize(-eyePosition);
    float rim=pow(max(.0,1.-abs(dot(N,V))),3.);
    float spec=pow(abs(dot(N,normalize(V+vec3(-.43,.95,.6)))),17.);
    float glow=k==16.?exp(-abs(localPosition.y-.24-4.88*age)*3.):.24+.13*cos(localPosition.y*13.-TAU*age);
    vec3 col=vec3(.16,.11,.08)*(.6+.31*N.y)+mid*(glow*.76+rim*.31)+tip*(spec+.27*rim);
    emit(col,.97);
  }
`

// Turbulent clusters at several depths conceal the sky ends of the leaders.
// The current stroke illuminates nearby vapour from within.
export const cloudVertex=`
  attribute vec4 first,last;
  varying vec2 uv0;
  varying vec4 drift;
  void main(){
    vec3 world=first.xyz;
    world.xz+=breeze*.035*(age-.5);
    float flash=0.;
    for(int i=0;i<3;i++){
      float contact=i==0?.30:i==1?.46:.69;
      float dt=age-contact;
      float x=i==0?0.:i==1?-1.42:.67;
      flash+=peak(dt,19.)*peak(x-world.x,.68);
    }
    vec4 eye=modelViewMatrix*vec4(world,1.);
    eye.xy+=position.xy*vec2(1.37,.61)*first.w*length(modelViewMatrix[0].xyz);
    gl_Position=projectionMatrix*eye;
    uv0=position.xy;drift=vec4(last.xy,flash,first.w);
  }
`
export const cloudFragment=`
  varying vec2 uv0;
  varying vec4 drift;
  float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    float z=i.x+73.*i.y;
    return mix(mix(hash(z),hash(z+1.),f.x),mix(hash(z+73.),hash(z+74.),f.x),f.y);
  }
  void main(){
    vec2 p=uv0;
    vec2 q=p*vec2(3.77,2.1)+drift.xy*14.-vec2(.37*t,.18*t);
    float mist=noise(q)*.61+noise(q*2.1+.23*t)*.28+noise(q*5.1)*.11;
    float d=length(p)+.68*(.57-mist);
    float fade=1.-smoothstep(.49,.98,d);
    fade*=1.-smoothstep(.73,1.,max(abs(p.x),abs(p.y)));
    float light=mist*mist*(.73-.33*p.y)+drift.z*1.3;
    vec3 c=mix(vec3(.012,.019,.042),mid*.47,sat(light));
    c+=tip*drift.z*mist*.51;
    emit(c,fade*(.31+.47*mist));
  }
`
