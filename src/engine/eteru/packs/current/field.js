// Fields are evaluated in object space. The surface, its peeling edges and
// the droplets use the same path instead of tracing independent curves.
export const common=`
  uniform vec3 deep,sea,white;
  uniform vec2 breeze;
  uniform vec4 orbit,stage,surge;
  uniform float seconds,phase,beat,look,detail,mode,seed,chaos,wet,lumens,sink;
  uniform sampler2D grain;
  const float TAU=6.28318530718;
  const float PI=3.14159265359;
  float sat(float x){return clamp(x,0.,1.);}
  float sq(float x){return x*x;}
  float bell(float x){return sat(4.*x*(1.-x));}
  float fade(float a,float b,float x){return 1.-smoothstep(a,b,x);}
  vec2 dir(float a){return vec2(cos(a),sin(a));}
  vec3 unit(vec3 v){return v*inversesqrt(max(1.e-14,dot(v,v)));}
  vec2 noiseAt(vec2 p){return texture2D(grain,(p+.5)/128.).rg;}
  float haze(vec2 p){
    mat2 w=mat2(1.59,1.3,-1.3,1.59);
    return dot(noiseAt(p),vec2(.55,.08))+.26*noiseAt(w*p).x+.11*noiseAt(w*w*p).x;
  }
  vec3 grade(vec3 col){
    if(look==1.)return col*.83;
    if(look==2.)return col*1.04+sea*.08;
    if(look==3.)return .21*floor(4.76*col+.49);
    return col;
  }
`
import {tracks} from './breakers.js'
import {heart} from './heart.js'
export const field=`
  ${tracks}
  ${heart}
  // 0 sweep / 1 spiral / 2 tear / 3 primary crown / 4 secondary jets.
  // PARAM: along the stream, transversely across it, layer and arm number.
  vec3 currentAt(float family,float u,float v,float layer,float arm){
    float h=v*2.-1.,endWeight=sqrt(bell(u));
    float flow=u*TAU-beat;
    float fold=sin(u*3.*TAU-4.*beat+seed+arm)+.47*sin(6.*TAU*u-6.*beat+2.7*h);
    float wave=.085*fold+.055*sin(7.*TAU*u-beat*7.+h);
    float wobble=sin(u*8.6+beat*2.+arm*2.15);
    float trace=layer*endWeight;
    vec3 p=vec3(0.);
    if(mode==0.&&family<3.)p=tide(family,u,v,layer,arm);
    else if(mode>=6.&&family==1.)p=breaker(u,v,arm,layer);
    else if(family==0.){
      // A stream can bank around either axis. Rotating the cross section
      // exposes the transparent body between the thicker rolls of foam.
      float a=orbit.x+(u-.5)*orbit.w+.036*fold+.055*trace;
      float bank=1.07*cos(a*1.34+.67*sin(beat)+.34*sin(u*13.+beat));
      float wide=(.75+.104*fold+.171*wobble)*endWeight;
      float lateral=h*wide+.30*trace*sin(2.*flow+layer);
      float radial=2.73+.12*wobble+.091*fold;
      float z=sin(bank)*lateral+.16*trace+wave*h+.23*sin(a*2.1+beat);
      radial+=lateral*cos(bank)+.17*trace*sin(3.*flow);
      if(mode==4.){
        // A three-lobed knot, with alternating near and far crossings.
        a=TAU*u+beat+trace*.066;
        vec2 loop=.99*vec2(sin(a)+2.*sin(2.*a),cos(a)-2.*cos(2.*a));
        vec2 outwards=dir(.5*PI-2.*a);
        loop+=outwards*(lateral*.84+wave);
        p=vec3(loop.x,2.52+1.53*sin(3.*a)+z*.74,loop.y*1.13);
      }else{
        vec2 q=vec2(radial+wave*h,radial)*dir(a);
        float st=sin(orbit.y),ct=cos(orbit.y);
        p=vec3(q.x,orbit.z+q.y*st-z*ct,q.y*ct+z*st);
      }
    }else if(family==1.&&arm>2.5){
      // A recessed continuous bed connects the three sheets in a sink.
      // Drive its travelling pressure lobes from the same signed rotation.
      float a=TAU*u;
      float spin=a+(sink==1.?-beat:beat)+2.12*v;
      float wall=(sink==1.?1.42:2.33)*(1.-exp(-v*4.8));
      float rip=.13*sin(3.*spin)+.073*cos(7.*spin)+.035*sin(14.*spin);
      float y=.11+wall*(.73+rip)-.51*v*v;
      float r=v*(sink==1.?4.14:3.13)*(1.+rip*.28);
      vec2 q=dir(a)*r;
      p=vec3(q.x,y,q.y);
    }else if(family==1.){
      float a=TAU*arm/3.+beat-5.8*u+.079*fold+.18*h+.1*trace;
      if(sink==1.)a+=1.92*(1.-u)+.14*sin(23.*u+beat);
      if(sink==2.)a=-a-1.79*(1.-u)+.53*cos(beat);
      float R=stage.z;
      float curl=sin(PI*v);
      float r=(.18+u*3.94+endWeight*(.14*h+.15*fold-.21*curl)+trace*.19)*R;
      float lift=stage.w*endWeight*(1.13+.28*fold+.24*wobble);
      r+=stage.w*(.14+wave)*v;
      vec2 q=dir(a)*r;
      float y=.105+v*lift+.06*wave+trace*.22+.15*wobble+.16*curl;
      y+=.22*(1.-u)+2.42*(1.-R)*(1.-u)+stage.w*.38*u;
      if(sink==1.){
        float bowl=1.-exp(-u*5.);
        y=y*(.26+.38*bowl)+.89*bowl-.31*u;
        q*=.83+.054*sin(PI*u);
      }else if(sink==2.){
        y=y*.75+1.14*(1.-exp(-u*4.8))+.58*sq(u)+.18*sin(9.*u+beat);
        q*=.36+.44*u;
      }
      p=vec3(q.x,y,q.y);
    }else if(family==2.){
      // A pendant with a broad foot that accelerates, stretches and
      // flattens against the floor immediately before the first impact.
      float a=TAU*u;
      float fall=surge.z,form=surge.w;
      float z=(v-.5)*PI;
      float w=sin(z);
      float span=cos(z)*(.78-.28*w+.02*sin(a*6.+4.*beat)+.023*sin(12.*a+v*6.+beat));
      span*=mix(.72,1.08,form)*(1.-.23*fall);
      vec2 q=dir(a)*span;
      q+=vec2(.08*sin(4.*w+beat*2.),.06*cos(w*3.-beat))*w*w;
      p=vec3(q.x,2.58-1.08*fall+(1.32+.14*fall)*w*form,q.y);
    }else{
      // First shell carries a low outward wave. The second pulls out
      // independently timed, steep jets as the material begins to tear.
      float a=TAU*u;
      bool second=family>3.5;
      float age=max(0.,second?surge.y:surge.x);
      float summit=mode==5.?1.:0.;
      float points=second?mix(4.,6.,summit):11.;
      if(mode==0.&&second)age*=.84;
      if(mode==0.||mode>=6.){
        points+=floor(5.*fract(seed*7.26))-2.;
        a+=.14*sin(a*3.+seed)+.057*cos(11.*a+seed*3.)+seed;
      }
      float spout=pow(sat(.5+.5*cos(a*points+PI+.17*sin(3.*a))),second?4.7:2.1);
      float storm=sin(7.*a+2.1)+.52*cos(19.*a+.4)+.26*sin(37.*a-3.);
      float flight=sat(age*(second?.85:1.13)/(.64+.36*spout+.074*storm+.31*summit));
      float arc=bell(flight);
      float y=arc*(second?1.31+2.16*spout:1.17+.65*spout);
      y*=1.+.16*storm+.43*summit;
      float width=1.-exp(-age*(second?4.7:7.8));
      float r=.27+width*(2.65+.21*storm+spout*(second?1.6:.62));
      float radius=r*(.62+v*.39-.12*sin(PI*v))+.11*sin(a*17.+v*6.)*arc;
      float wavelet=sin(a*23.+v*9.-beat*6.)+.41*sin(37.*a+v*6.+2.*beat);
      // Surface tension curls the lip back towards its own wake.
      float tip=smoothstep(.71,1.,v);
      float curl=arc*spout;
      radius+=curl*(.44*tip-.42*sin(PI*v));
      float bend=.114*curl*sin(3.*a-.61)*v+.027*wavelet*arc;
      vec2 q=dir(a+bend)*(radius+.095*wavelet*arc);
      q+=breeze*.033*arc*v;
      if(mode==0.||mode>=6.){
        float skew=sin(a*3.+seed);
        if(second){
          float fan=mode==7.||mode==9.?1.:0.;
          float column=mode==6.||mode==8.?1.:0.;
          float back=mode==0.?1.-smoothstep(.0,.32,age):0.;
          q*=mix(1.-.72*back,.46,column);
          if(mode==0.){
            q=mat2(dir(.86*age*v),dir(PI*.5+.86*age*v))*q;
            y*=1.14+.26*cos(a*2.+seed);
          }
          q.y*=1.-.51*fan;
          q.x+=arc*(fan*1.76+v*skew*.57);
          y*=1.24+.32*skew+.37*column;
        }else if(mode==0.)q*=1.-.61*smoothstep(.22,.56,age);
      }
      p=vec3(q.x,.06+y*(v+.18*sin(PI*v))+.12*wavelet*v*arc-.18*tip*tip*curl,q.y);
    }
    // A small displacement feeds both the soft silhouette and the glints.
    float local=noiseAt(p.xz*1.8+p.y*vec2(.74,-.45)+dir(beat)*2.).x-.5;
    p+=chaos*local*vec3(.118,.134,.097)*(family==2.?.41:1.);
    return p;
  }
`
