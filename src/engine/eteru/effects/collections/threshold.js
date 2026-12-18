import * as T from 'three'
import {sampleVolume} from './spatial.js'

// The lip and throat use the same irregular boundary as the view into the
// alternate world. Both remain visible from a grazing angle and retain their
// local coordinate frame while the parent is rotated or animated.
export function threshold(mesh,lod,form){
  const high=lod<2
  const depthLaw=`
    uniform float realmDepth;
    varying vec3 localPos,vEye;
    varying vec4 where;
    vec2 polar(float v){return vec2(cos(v),sin(v));}
    float power2(float a){return a*a;}
  `
  const curve=`
    vec3 profile(float phi,float rad,float dist){
      float y=sin(phi);
      float side=cos(phi)<0.?-1.:1.;
      float edge=border(y);
      float z=dist+.31*sin(y*4.44+t*.36)*wake-.09*edge*edge;
      float x=axis(y)+side*(edge*rad);
      return vec3(x,y*(1.+(rad-1.)*.37)/.36,z);
    }
    void project(vec3 p){
      localPos=p;
      vec4 mv=modelViewMatrix*vec4(p,1.);
      vEye=mv.xyz;
      gl_Position=projectionMatrix*mv;
    }
  `
  // A scalloped tube recedes behind the aperture, in front of particles
  // whose paths cross its outer wall. No ray-marched full-screen pass.
  const sides=[152,120,84,64][lod],stacks=[30,24,16,10][lod]
  const throat=mesh(new T.PlaneGeometry(1,1,sides,stacks),depthLaw+curve+`
    void main(){
      float a=uv.x*2.*pi;
      float u=uv.y;
      float f=pow(u,1.36);
      float speed=.88+.16*sin(a*3.);
      float s=sin(a*9.+f*12.-t*.91);
      float glass=.5+.5*cos(a*7.+t*.73+u*5.);
      float r=1.006+.084*sin(pi*u)+u*(.24+.17*glass)+.09*u*s;
      float z=-f*(1.07+1.6*realmDepth)*wake*speed;
      vec3 p=profile(a,r,z);
      float twist=${[.37,.15,.13,.71,.13,1.68,.17,-.49][form]};
      p.xy=rot(twist*(.57+.26*sin(t*.71))*u)*p.xy;
      p.x+=u*u*wind.x*.039;
      where=vec4(u,a,glass,s);
      project(p);
    }`,depthLaw+sampleVolume+`
    uniform sampler2D atlas;
    void main(){
      float u=where.x,azimuth=where.y;
      vec3 n=normalize(cross(dFdx(vEye),dFdy(vEye))+vec3(.0000001));
      float fresnel=pow(1.-clamp(abs(dot(n,normalize(vEye))),0.,1.),2.);
      vec3 q=localPos*vec3(2.56,2.38,1.17);
      q.z+=t*1.3;
      float folds=billow(atlas,q+seed);
      float micro=slab(atlas,q*5.13+folds*3.);
      float wisp=slab(atlas,q*1.97+micro*.26+vec3(0.,-.73*t,.0));
      float arc=azimuth+.54*u+.73*(folds-.5);
      float band=.5+.5*sin(6.*arc+u*5.34+t*.82);
      float frac=fract(5.*u-t*.71+.19*sin(azimuth*7.)+.39*folds);
      float echo=exp(-19.*abs(frac-.5))*(.36+.84*wisp)*(.27+.67*band);
      float glow=exp(-abs(folds-.43)*19.)*.46+.17*fresnel;
      float vein=exp(-abs(wisp-.57)*46.)*smoothstep(.41,.84,micro);
      float dust=smoothstep(.71,.99,micro)*smoothstep(.65,.94,folds);
      vec3 glass=base*(.16+.37*folds)+accent*(.07+.29*folds+.54*echo);
      glass+=mix(accent,shine,.39+.47*band)*(.47*glow+.84*vein+echo+.3*dust);
      glass*=.48+.54*band+burst*.8;
      float a=smoothstep(.035,.46,wake)*(1.-smoothstep(.51,1.,u));
      a*=.68+.21*fresnel;
      gl_FragColor=vec4(glass,min(1.,a));END_COLOR
    }`,4)
  throat.name='Rift · receding throat'
  // Spiral flanges and the edges of the charged glass spiral around both
  // faces of the gate. The profile follows the dimension rather than a
  // fixed screen-space ring. Edges fade before their geometric limit.
  const count=[5,4,3,5,4,6,3,6][form]
  const flanges=new T.InstancedBufferGeometry().copy(
    new T.PlaneGeometry(1,1,sides,high?8:4))
  flanges.instanceCount=Math.min(count,[6,5,3,2][lod])
  const surface=mesh(flanges,depthLaw+curve+`
    void main(){
      float row=float(gl_InstanceID);
      float k=row/${count}.;
      float depth=.32+realmDepth*.61;
      float s=uv.x*2.*pi;
      float v=2.*uv.y-1.;
      float flicker=.5+.5*sin(3.*s+(.72+.38*k)*t+row);
      float crest=sin(s*2.+t*.79+row*2.17);
      float z=.19+depth*(.27+1.62*k)*crest;
      float scale=.44+.45*flicker+.11*sin(7.*s+t*.72+row);
      float d=(.044+.45*k)*scale;
      ${form===1||form===6?`
        d*=.41+.34*sin(s*4.+t);
        z+=1.2*power2(cos(s))*sin(s*7.+t*.61+row);
      `:form===2?`
        d*=.77+.47*power2(sin(s*8.+k*3.1));
        z=.53*sin(s*2.+k*5.)+.61*k;
      `:form===4?`
        d=.12+.15*row+.018*sin(s*8.+row+t);
        z=.39+.28*sin(s*2.+t*.47+row)+.28*row;
      `:form===5?`
        z+=.58*sin(s*3.+t*1.26+k*13.);
        d+=.16*crest;
      `:form===7?`
        d*=1.33+.36*sin(s*3.+k*5.);
        z+=.56*cos(7.*s+k*4.+t);
      `:''}
      float width=(.049+.117*k)*(.84+.53*flicker);
      float cut=s*3.+t*.71+row;
      vec3 p=profile(s,1.+d+v*width*(.72+.38*cos(cut)),z+v*width*2.7*sin(cut));
      p.z*=wake;
      p.xy+=polar(s)*(.047+.171*k)*wake;
      if(form==5.)p.xy=rot(k*.46*sin(t*.84))*p.xy;
      where=vec4(v,s,row,flicker);
      project(p);
    }`,depthLaw+sampleVolume+`
    uniform sampler2D atlas;
    void main(){
      float w=where.x,phi=where.y,row=where.z;
      vec3 q=localPos+vec3(t*.14,-t*.47,seed+row*1.67);
      float folds=billow(atlas,q*2.71);
      float haze=slab(atlas,q*vec3(4.29,5.1,2.4)+folds*2.4);
      float h=w+.29*(haze-.5);
      float aa=clamp(.65*fwidth(h),.016,.86);
      float filament=(exp(-abs(h)/(.049+aa))+.68*exp(-abs(h+.58)/(.038+aa)))*(.17/(.17+aa));
      float arc=phi*3.+t*(.3+.04*row)+row*2.8;
      float sweep=.5+.5*cos(arc+.83*folds);
      float pulse=pow(sweep,10.);
      float structure=exp(-41.*abs(haze-.51))*smoothstep(.21,.76,folds);
      float strand=.031+.13*folds+.42*filament+.19*structure;
      float gate=smoothstep(.0,.71,wake)*(.29+.78*sweep);
      float alpha=(1.-smoothstep(.59,.99,abs(w)))*gate*strand;
      float drift=smoothstep(-1.3,1.28,localPos.z);
      vec3 tint=mix(accent,shine,clamp(filament*1.24+.26*structure+.29*drift,.0,1.));
      vec3 c=tint*(.79+1.13*filament+.67*pulse+.57*burst);
      gl_FragColor=vec4(c,alpha*(.36+.74*drift));END_COLOR
    }`,6,T.AdditiveBlending)
  surface.name='Rift · charged rim'
}
