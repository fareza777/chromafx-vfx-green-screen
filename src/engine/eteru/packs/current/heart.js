// The same streamline drives the koi spine and every point of its wake.
// Sampling earlier times along it carries each turn from nose to tail to foam.
export const course=`
  vec3 swimPath(float t,float side){
    float cycle=TAU*t/10.4;
    float climb=smoothstep(1.13,3.54,t+.18*side);
    float flight=climb*fade(3.64,5.36,t+.18*side);
    float coil=smoothstep(3.71,6.53,t)*fade(7.08,8.63,t);
    float dive=smoothstep(6.51,7.32,t)*fade(7.67,8.64,t);
    float turn=3.*cycle+.36*sin(2.*cycle+.39)+.18*side*sin(3.*cycle+seed);
    float a=orbit.x-.34+orbit.y*turn+(side<0.?PI:0.);
    float r=2.84+.32*cos(3.*cycle+side)+.17*side*sin(2.*cycle+seed);
    r=mix(r,1.58+.14*sin(2.*a),coil);
    r*=orbit.w*(1.-.24*flight)*(1.-.87*dive);
    float bank=.78*side*cos(3.*cycle+.42)+.47*sin(2.*a+seed);
    float y=.61+.17*sin(a*2.+side)+3.36*flight*orbit.z+2.01*coil;
    y+=bank*(.76*flight+coil);
    vec2 q=dir(a)*r;
    return vec3(q.x,y*(1.-.96*dive),q.y);
  }
`
export const heart=course+`
  vec3 tide(float family,float u,float v,float layer,float arm){
    float side=arm<.5?-1.:1.;
    float roll=beat+seed+arm*2.7;
    float h=v*2.-1.,endWeight=sqrt(bell(u));
    float foam=sin(21.*u-roll*3.)+.46*sin(47.*u+roll*4.)+.28*cos(113.*u-roll*9.);
    float w=(.87+.081*foam+.087*layer)*endWeight;
    vec3 p=vec3(0.);
    if(family==0.){
      // A low trailing edge stays in the pool while the lip banks overhead.
      float wake=1.-u;
      float age=.11+wake*(1.57+.54*stage.z+.26*stage.w);
      p=swimPath(seconds-age,side);
      vec2 radial=p.xz/max(.01,length(p.xz));
      float ribbon=(1.-.45*stage.w)*w;
      float bank=.31+.76*sin(beat-3.1*wake+side)+.8*stage.z+.64*h;
      float fold=h*cos(bank)+.27*sin(PI*v)+.19*layer;
      p.xz+=radial*(ribbon*fold+.21*wake);
      p.y=mix(.16,p.y,smoothstep(.0,.48,u));
      p.y+=ribbon*(.87*h*sin(bank)+.17*foam+.23*layer-.19*wake);
      // Pull the hanging tail into the same cavity that receives the head.
      float sinkIn=smoothstep(6.69,7.49,seconds-.18*wake)*fade(7.81,9.49,seconds);
      p.xz*=1.-.82*sinkIn;
      p.y*=1.-.96*sinkIn;
    }else if(family==1.){
      // A recessed continuous bed and three shearing lips share the rotation.
      float turn=orbit.x+orbit.y*beat;
      float drawIn=stage.z*.18+stage.w*.37;
      float recoil=bell(sat(surge.y/1.94));
      float reach=orbit.w*(.94-drawIn+.11*recoil);
      if(arm>2.5){
        float a=u*TAU;
        float z=orbit.y*(a-turn)+5.6*v;
        float crest=.5+.5*sin(z*3.+.24*sin(5.*z+beat));
        float r=4.57*v;
        float y=.14+(.32+.26*crest+.19*recoil)*smoothstep(.0,.23,v)*fade(.37,1.,v);
        vec2 q=dir(a)*r*reach;
        p=vec3(q.x,y,q.y);
      }else{
        float a=turn+arm*TAU/3.-orbit.y*(5.6*u+.43*v+.044*foam);
        float r=.29+4.17*u+w*(.34*h+foam*.071-.19*sin(PI*v));
        float y=.14+w*(.26+.54*v+.14*foam+.33*recoil);
        y+=w*(.18*cos(2.*a+beat)+stage.z*v*.39);
        vec2 q=dir(a)*r*reach;
        p=vec3(q.x,y,q.y);
      }
    }else{
      // Condense from the eye of the whirlpool, fall, then flatten outwards.
      float a=TAU*u,theta=(v-.5)*PI;
      float l=cos(theta),y=sin(theta);
      float bend=sin(3.*a+theta*5.+beat*3.)+.46*cos(7.*a-theta*8.-beat*4.);
      float fall=surge.z,form=surge.w,squash=smoothstep(-.012,.17,surge.x);
      float r=(1.15+.094*bend+.09*noiseAt(dir(a)*2.+v*9.+beat).r)*l;
      vec2 q=dir(a)*r*form*(1.-.26*fall+1.69*squash);
      float centre=mix(.55,2.58,form)-1.12*fall;
      float height=centre+y*(1.04+.35*fall)*form;
      p=vec3(q.x,mix(height,.21+.16*y,squash),q.y);
      p.x+=.23*y*sin(beat+v*3.)*form*(1.-fall);
    }
    p+=chaos*vec3(.11,.18,.14)*(haze(p.xz*1.74+p.y+dir(beat)*1.6)-.5);
    return p;
  }
`
