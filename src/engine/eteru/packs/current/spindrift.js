import {field} from './field.js'

// Finite sprays do not integrate from frame to frame. Each bead has its
// own release time, initial velocity and flight through the wind field.
export const spray=[
  field+`
    attribute vec4 pick;
    varying vec4 mist;
    varying vec2 mote;
    void main(){
      float a=pick.x*TAU,b=pick.y,c=pick.z,f=pick.w;
      float age=fract(c+phase*(3.+floor(f*8.)));
      float large=step(.967,f);
      float leap=bell(age);
      vec3 p,velocity;
      float visibility=1.;
      if(family>2.5){
        float second=step(3.5,family);
        float ageS=mix(surge.x,surge.y,second);
        float maxTime=mix(1.,1.62,second)+.37*step(4.5,mode);
        age=sat((ageS-.26*c*c)/(maxTime*(.42+.63*b)));
        leap=bell(age);
        float outward=(.88+age*(3.28+1.49*c))*(.48+.65*f);
        vec2 vec=dir(a);
        float amp=.24+sq(b)*(2.3+1.85*second+step(4.5,mode));
        p=vec3(vec.x*outward,.11+leap*amp,vec.y*outward);
        if(mode==0.||mode>=6.){
          p.y*=1.04+.26*sin(a*3.+seed)+.26*second;
          if(second>.5){
            if(mode==6.||mode==8.)p.xz*=.56;
            if(mode==7.||mode==9.)p.x+=leap*1.79;
          }else if(mode==0.)p.xz*=1.-.61*smoothstep(.22,.56,ageS);
        }
        velocity=vec3(vec.x,amp*(1.-2.*age),vec.y);
      }else{
        float u=pick.x,layer=step(.84,f);
        float v=mix(.064,.93,step(.5,b))+.06*(f-.5);
        float arm=family==1.?floor(f*3.):mode==0.&&family==0.?floor(f*2.):0.;
        if(family==2.)v=.12+.88*b;
        p=currentAt(family,u,v,layer,arm);
        vec3 along=currentAt(family,u+.007,v,layer,arm)-p;
        float scatter=.27+.69*c;
        vec2 outwards=dir(34.*b+beat+u*5.);
        float leapHeight=leap*scatter;
        velocity=unit(along)*.56+vec3(outwards.x*.41,1.31-2.85*age,outwards.y*.41);
        if(family==2.){
          p.xz*=.91+age*.5;
          p.y+=leapHeight*.34*surge.w;
        }else{
          p+=velocity*age*scatter+vec3(0.,leapHeight*.47,0.);
          if(family==0.)visibility=stage.x;
        }
      }
      p.xz+=breeze*age*age*(.041+.099*large);
      vec4 mv=modelViewMatrix*vec4(p,1.);
      vec2 d=(mat3(modelViewMatrix)*velocity).xy;
      d/=max(.0001,length(d));
      float size=mix(.0051+.014*sq(sq(f)),.18+.42*b,large);
      size*=mix(1.,1.42,step(2.5,look));
      float stretch=mix(1.2+1.18*length(velocity),1.,large);
      mv.xy+=(d*position.x*stretch+vec2(-d.y,d.x)*position.y)*size*length(modelViewMatrix[0].xyz);
      mist=vec4(position.xy,leap*smoothstep(.04,.31,p.y)*visibility,large);
      mote=vec2(age,b);
      gl_Position=projectionMatrix*mv;
    }`,
  `
    varying vec4 mist;
    varying vec2 mote;
    void main(){
      vec2 p=mist.xy;
      float d=length(p*vec2(1.,1.-.19*p.x));
      float aa=clamp(.65*fwidth(d),.037,.61);
      float r=d-.74;
      float alph=fade(-aa,aa,r);
      vec3 color=mix(sea,white,.43+.45*smoothstep(-.46,.0,r));
      color+=white*(.73*exp(-19.*dot(p-.18,p-.18))+.46*exp(-28.*r*r));
      if(mist.w>.5){
        float steam=haze(p*2.9+mote*17.+dir(beat));
        alph=fade(.06,.98,d)*(.23+.81*steam)*.038;
        color=mix(sea,white,.68);
      }
      gl_FragColor=vec4(grade(color),alph*mist.z*life*.57);FINAL
    }`
]

// The shock dislodges wet fragments. Each follows two parabolic arcs, then
// stops rotating and settles broad side down instead of sliding forever.
export const scree=[
  `
    attribute vec4 pick;
    varying vec3 norm;
    varying vec2 debris;
    void main(){
      float a=pick.x*TAU;
      float lift=pick.y;
      float t=max(0.,surge.y-.12*pick.z);
      float f=t/(.43+.75*lift);
      float flight=sat(f),bounce=sat((f-1.)*4.76);
      float land=flight+.08*bounce;
      float size=.028+.118*sq(pick.w);
      float height=bell(flight)*(.35+2.68*sq(lift))+.11*lift*bell(bounce);
      float distance=(.47+pick.z*3.21)*(.12+.88*land);
      vec3 shape=position*vec3(1.,.51,.85);
      shape.x+=.32*shape.y+.18*shape.z;
      float roll=(1.-land)*(2.+pick.z*15.);
      vec2 q=dir(roll);
      shape.xy=mat2(q,q.yx*vec2(-1.,1.))*shape.xy;
      q=dir(a+land*pick.z*8.);
      shape.xz=mat2(q,q.yx*vec2(-1.,1.))*shape.xz;
      vec2 origin=dir(a)*distance;
      vec3 p=vec3(origin.x,.085+.36*size+height,origin.y)+shape*size;
      norm=normalMatrix*unit(shape);
      debris=vec2(pick.z,smoothstep(0.,.061,t)*fade(1.86+pick.x*.15,2.52,t));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
  `
    varying vec3 norm;
    varying vec2 debris;
    void main(){
      vec3 n=unit(norm);
      float shade=sat(dot(n,unit(vec3(-.6,.68,.54))));
      float light=pow(shade,29.);
      vec3 color=mix(deep*.24,sea*.34,shade)+white*(.025*debris.x+.42*light);
      gl_FragColor=vec4(color,debris.y);FINAL
    }`
]

export const halo=[
  `
    varying vec2 delta;
    void main(){
      float height=mode==0.?mix(.55,2.58,surge.w)-1.12*surge.z:2.58-1.08*surge.z;
      vec4 mv=modelViewMatrix*vec4(0.,mix(height,.43,smoothstep(-.037,.0,surge.x)),0.,1.);
      mv.xy+=position.xy*vec2(6.6,4.2)*length(modelViewMatrix[0].xyz);
      delta=position.xy*vec2(1.57,1.);
      gl_Position=projectionMatrix*mv;
    }`,
  `
    varying vec2 delta;
    void main(){
      float d=length(delta);
      float core=.00072/(.00058+sq(d));
      float glow=.35*exp(-d*7.);
      float flare=.41*exp(-260.*abs(delta.y)-2.9*abs(delta.x))*fade(.47,1.47,abs(delta.x));
      float beam=exp(-92.*abs(delta.x)-8.*abs(delta.y));
      float flash=step(0.,surge.x)*exp(-surge.x*12.)+step(0.,surge.y)*exp(-surge.y*9.);
      float gleam=core+glow+.57*flare+.21*beam+flash*.36*fade(0.,.79,d);
      gl_FragColor=vec4(white*lumens*3.,gleam*fade(.67,1.,d)/3.);
      FINAL
    }`
]
