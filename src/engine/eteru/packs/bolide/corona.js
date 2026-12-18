// Specializations use a swept strip with a signed transverse coordinate.
// A strand anchors at another projectile, an orbital arc or a crystal facet.
export const corona=[
  `attribute vec2 form;
  varying vec4 ridge;
  void main(){
    int i=int(form.x);
    vec4 h=heads[i],root=roots[i];
    float q=form.y,a=q*2.3999,u=uv.x,v=uv.y*2.-1.,age=max(.0,root.z);
    float random=hash(vec2(seed,q+float(i))),theta=a+clock*.79;
    vec3 anchor=h.xyz,offset=vec3(0.);
    float activeLight=h.w,rad=root.w;
    if(kind==6.){
      // A discharge conducts between the hot cores. After contact the
      // endpoints cling to the corresponding craters and fade together.
      vec3 start=heads[0].xyz,end=h.xyz;
      start.y=max(.17,start.y);end.y=max(.17,end.y);
      if(i==0){
        float turn=q*1.57+floor(clock*6.)*1.72;
        end+=vec3(cos(turn),sin(turn),sin(2.*turn))*(2.14+random);
        end.y=max(.18,end.y);
      }
      vec3 d=normalize(end-start+vec3(.0001));
      vec3 side=normalize(cross(d,vec3(.002,.003,1.)));
      float j=floor(clock*17.)+q*7.;
      float bolt=hash(vec2(u,j))-.5;
      float chaos=sin(u*14.+j)*.148+sin(u*36.+j*3.)*.087+.274*bolt;
      float envelope=sin(PI*u);
      anchor=mix(start,end,u);
      offset=side*((chaos+.15*q)*envelope+.072*v)+vec3(0.,age*.44*envelope,0.);
      activeLight=(.31+.93*hash(vec2(j,seed)))*(1.-smoothstep(.056,.73,age));
    }else if(kind==1.){
      float h0=.17+random*2.2;
      float k=.31+.42*random;
      float width=(1.-u*u)*.27;
      float w=rad*(1.12-.49*u+width*v);
      offset=vec3(cos(theta)*w,(h0*u-.37)*rad,sin(theta)*w);
      if(root.z>=.0){
        anchor.y=.14;
        activeLight=smoothstep(.04,.41,age)*(1.-smoothstep(1.48,2.77,age));
        float r=(1.03+u*1.7+.23*v*(1.-u))*rad;
        offset=vec3(cos(a)*r,u*rad*(1.2+random*3.47),sin(a)*r);
        offset.y*=smoothstep(.0,.51,age);
      }
    }else if(kind==3.){
      float lengthScale=1.36+(q+.3*v)*.099;
      float angle=a+u*(1.19+2.7*random)+clock*(.85+1.6*random);
      float rr=rad*(lengthScale-.32*u);
      offset=vec3(cos(angle)*rr,.25*rr*sin(2.*angle),sin(angle)*rr);
      offset.xy=rot(.29+sin(clock*.65)*.22)*offset.xy;
      if(root.z>=0.){
        anchor.y=.42+1.82*smoothstep(.0,.64,age);
        offset*=smoothstep(.0,.37,age)*1.43;
        activeLight=(1.-smoothstep(1.04,2.67,age));
      }
    }else if(kind==5.){
      float angle=a+1.5*u-clock;
      float r=rad*(1.94+.17*v)+random*.24;
      offset=vec3(r*cos(angle),r*.42*cos(angle),r*sin(angle));
      if(root.z>=.0){
        anchor.y=.24+age*.64;
        float radius=rad*(.8+age*2.32+.074*v);
        offset=vec3(cos(angle)*radius,q*.082,sin(angle)*radius);
        activeLight=1.-smoothstep(.61,1.92,age);
      }
    }else{
      float r=rad*(.42+.86*sin(PI*u)+.087*v);
      offset=vec3(r*cos(theta),rad*(-1.61+u*2.4),r*sin(theta));
      if(root.z>=.0){
        anchor.y=.01;
        float radius=rad*(.26+u*u*1.06+.069*v);
        float turn=a+u+clock;
        offset=vec3(cos(turn)*radius,u*rad*(3.46+random*6.41)*smoothstep(.0,.37,age),sin(turn)*radius);
        activeLight=1.-smoothstep(.34,1.37,age);
      }
    }
    ridge=vec4(u,v,random,activeLight);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(anchor+offset,1.);
  }`,
  `varying vec4 ridge;
  void main(){
    float u=ridge.x,v=ridge.y;
    float energy=sin(PI*u);
    float k=exp(-abs(v)*5.);
    vec3 col=mix(ink,gold,ridge.z)+white*k;
    float alpha=(.19+.81*k)*energy;
    if(kind==1.){
      col=gold*(.51+.28*sign(v))+white*(.47*u+.74*pow(abs(v),11.));
      alpha=.44;
    }
    if(kind==6.)alpha=(.14+1.32*k)*pow(max(.0,energy),.36);
    if(kind==3.)alpha*=.26+.54*abs(sin(29.*u-clock));
    if(kind==5.)alpha*=.79+.41*sin(41.*u);
    gl_FragColor=vec4(grade(col),max(0.,alpha*ridge.w)); FINAL
  }`]
