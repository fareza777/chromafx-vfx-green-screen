// Fixed seeds let time scrubbing exactly retrace both ablation and ejecta.
export const sparks=[
  `attribute vec4 mote;
  varying vec4 glyph;
  varying float heatValue;
  void main(){
    int i=int(mote.x);
    vec4 head=heads[i],root=roots[i];
    float q=mote.y,b=mote.z,c=mote.w,a=q*TAU;
    vec3 dir=normalize(tails[i].xyz);
    vec3 e=normalize(cross(dir,vec3(0.,0.,1.))),z=cross(dir,e);
    vec3 p=head.xyz,velocity=dir;
    float size=0.,life=0.,stroke=0.,type=0.;
    if(root.z<0.){
      float age=fract(clock*(.44+b*1.72)+c);
      float cap=.69+b*.45;
      vec3 radial=cos(a)*e+sin(a)*z;
      float reach=age*(3.3+6.6*b)*mix(.27,1.,heat);
      p+=root.w*(radial*(cap+age*(.46+b*1.06))-dir*(reach-.38));
      p.xz+=wind*.041*age*age;
      size=root.w*(.019+.061*c*c);
      life=head.w*sat(sin(PI*age)*5.)*(1.-age)*(.08+.92*heat);
      stroke=(.13+.44*b*b)*heat;
      if(c>.91){size*=1.8;stroke=.0;type=1.;}
      heatValue=1.-age;
    }else{
      float age=max(0.,root.z-c*.17);
      float speed=1.84+7.86*b;
      velocity=vec3(speed*cos(a),3.+10.36*c*c,speed*sin(a));
      if(kind==7.){velocity.xz*=.59;velocity.y*=1.32;}
      if(kind==3.){a+=age*3.4;velocity.xz=vec2(cos(a),sin(a))*(6.-4.2*age);}
      p=vec3(root.x,.12,root.y)+velocity*age*root.w;
      p.xz+=wind*.065*age*age;
      p.y-=7.61*age*age*root.w;
      velocity.y-=15.22*age;
      size=(.021+.075*q*q)*root.w;
      life=smoothstep(.0,.076,age)*smoothstep(.0,.24,p.y)*(1.-smoothstep(.86,.99,phase));
      stroke=.061*length(velocity)*(.24+.67*b);
      heatValue=exp(-age*1.52);
      if(b>.842){size*=2.9;stroke=0.;type=1.;}
    }
    vec4 mv=modelViewMatrix*vec4(p,1.);
    vec2 d=(mat3(modelViewMatrix)*velocity).xy;
    float theta=atan(d.y,d.x+.0001);
    if(type>.5)theta+=clock*(4.+12.*b);
    mv.xy+=rot(theta)*(position.xy*vec2(stroke+size,size))*length(modelViewMatrix[0].xyz);
    glyph=vec4(uv,life,type);
    gl_Position=projectionMatrix*mv;
  }`,
  `varying vec4 glyph;
  varying float heatValue;
  void main(){
    if(glyph.z<.002)discard;
    vec2 p=glyph.xy*2.-1.;
    float d=length(p);
    vec3 col;
    float a=glyph.z;
    if(glyph.w<.5){
      col=mix(ink*1.71+gold*.58,white*2.7+gold,heatValue);
      a*=exp(-p.y*p.y*5.)*(1.-smoothstep(.19,1.,d));
    }else{
      float k=max(length(p*vec2(.7,1.)),max(abs(p.y+p.x*.39),abs(p.x-p.y*.27)*.73));
      if(k>.63)discard;
      col=vec3(.039,.025,.02)+heatValue*(ink*.32+gold*1.92*smoothstep(.38,.62,k));
      col+=vec3(.068,.086,.128)*step(.15,p.x+p.y);
    }
    gl_FragColor=vec4(grade(col),a); FINAL
  }`]
export const glow=[
  `attribute float body;
  varying vec4 shape;
  void main(){
    int i=int(body);
    vec4 head=heads[i],root=roots[i];
    float age=root.z;
    vec3 p=age<.0?head.xyz:vec3(root.x,.68*root.w,root.y);
    vec4 center=modelViewMatrix*vec4(p,1.);
    float size=age<.0?3.9:7.6+7.3*sat(age*4.);
    center.xy+=position.xy*size*root.w*length(modelViewMatrix[0].xyz);
    shape=vec4(uv,age,head.w);
    gl_Position=projectionMatrix*center;
  }`,
  `varying vec4 shape;
  void main(){
    vec2 p=shape.xy*2.-1.;
    float d=length(p),age=shape.z;
    vec3 col;
    if(age<0.){
      float intensity=.056*exp(-5.*d*d)+.088*exp(-abs(d-.52)*7.);
      col=(ink*.72+gold*.79)*intensity*(.28+1.91*heat)*shape.w;
      if(kind==3.)col*=smoothstep(.38,.51,d);
    }else{
      float flare=exp(-age*7.9);
      float beam=exp(-abs(p.y)*93.-p.x*p.x*5.);
      float rays=pow(abs(cos(atan(p.y,p.x+.0001)*7.)),24.)*exp(-d*7.);
      col=(white*exp(-d*d*22.)*5.7+gold*exp(-d*d*4.)*2.+white*beam*3.+gold*rays*1.71)*flare;
      col+=ink*exp(-age*1.86-d*d*3.)*.86;
    }
    gl_FragColor=vec4(grade(col),1.-smoothstep(.69,1.,d)); FINAL
  }`]
