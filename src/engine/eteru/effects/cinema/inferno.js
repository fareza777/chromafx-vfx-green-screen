import * as T from 'three'

// Tileable 3D fractal field. Two channels store signed billows and ridged
// turbulence. Only the CPU copy of the field survives a preset switch.
let volumeBytes
function turbulenceTexture(){
  const n=96, count=n*n*n
  if(!volumeBytes){
    let state=4718593
    const density=new Float32Array(count), ridge=new Float32Array(count)
    for(let d=4,amp=1.16;d<=64;d*=2,amp*=.57){
      const samples=new Float32Array(d**3)
      for(let i=0;i<samples.length;i++){
        state=(Math.imul(state,1664525)+1013904223)>>>0
        samples[i]=state/4294967296-.5
      }
      const offsets=Array.from({length:n},(_,i)=>{
        const x=i*d/n,l=Math.floor(x),a=x-l
        return [l,(l+1)%d,a*a*(3-2*a)]
      })
      let j=0
      for(const [z0,z1,tz] of offsets)for(const [y0,y1,ty] of offsets){
        const a=(z0*d+y0)*d,b=(z0*d+y1)*d,c=(z1*d+y0)*d,e=(z1*d+y1)*d
        for(let x=0;x<n;x++){
          const [u,v,f]=offsets[x]
          const a0=samples[a+u]*(1-f)+samples[a+v]*f,b0=samples[b+u]*(1-f)+samples[b+v]*f
          const c0=samples[c+u]*(1-f)+samples[c+v]*f,e0=samples[e+u]*(1-f)+samples[e+v]*f
          const h=((1-ty)*a0+ty*b0)*(1-tz)+((1-ty)*c0+ty*e0)*tz
          density[j]+=h*amp
          ridge[j++]+=Math.abs(h)*amp
        }
      }
    }
    const packed=volumeBytes=new Uint8Array(count*2)
    for(let j=0;j<count;j++){
      packed[j*2]=Math.max(0,Math.min(255,128+density[j]*220))
      packed[j*2+1]=Math.min(255,ridge[j]*380)
    }
  }
  const f=new T.Data3DTexture(volumeBytes,n,n,n)
  f.format=T.RGFormat;f.minFilter=f.magFilter=T.LinearFilter
  f.wrapS=f.wrapT=f.wrapR=T.RepeatWrapping
  f.unpackAlignment=1;f.needsUpdate=true
  return f
}
const flowField=`
uniform float clock, chaos, weight, funnel, burn, phase;
uniform vec2 breeze;
uniform vec3 shadowHue, brightHue, coreHue;
const float TAU=6.28318530718;
vec2 axis(float h){
  return .108*breeze*h*h+chaos*h*vec2(.237*sin(h*7.1-clock*1.86)+.085*cos(h*12.6+clock*2.7),.26*cos(h*8.6-clock*1.65));
}
float radius(float h){
  return .335+.69*h+.49*h*h+.67*exp(-h*17.)+.029*chaos*sin(clock*3.4-h*15.);
}
mat2 swing(float x){float c=cos(x),s=sin(x);return mat2(c,s,-s,c);}
`
export function inferno(group,s){
  const water=[76,607,168].includes(s.id),down=[168,559,607].includes(s.id)
  const fire=s.id===412||s.id===446, magic=!fire&&![68,75,76,121,168,529,559,607,809,842,874].includes(s.id)
  const lod=s.lod??0,eco=lod>=2||s.quality==='eco',hero=lod===0&&!eco
  const dust=[68,559,842].includes(s.id),petals=[574,881].includes(s.id)
  let seed=s.seed>>>0
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const v=value=>({value})
  const u={clock:v(0),phase:v(rnd()*53),chaos:v(s.turbulence??1),breeze:v(new T.Vector2()),weight:v(s.density??1),
    shadowHue:v(new T.Color(s.colors[0])),brightHue:v(new T.Color(s.colors[1])),coreHue:v(new T.Color(s.colors[2])),
    flowTex:v(turbulenceTexture()),burn:v(fire?1:magic?.63:water?.06:.0),
    funnel:v(down?1.54:5.94),quality:v(s.lod===3?19:s.lod===2?27:s.lod===1?40:s.quality==='eco'?36:s.quality==='ultra'?82:58)}
  function part(geometry,vert,frag,order,options={}){
    const material=new T.ShaderMaterial({
      uniforms:u,transparent:true,depthWrite:false,forceSinglePass:true,
      vertexShader:flowField+vert,fragmentShader:flowField+frag.replace(/END_COLOR/g,'\n#include <colorspace_fragment>\n'),
      ...options})
    const m=new T.Mesh(geometry,material)
    m.frustumCulled=false;m.renderOrder=order;group.add(m);return m
  }
  // Integrate emission and extinction along each view ray. All samples stay
  // attached to the local flow, including under camera orbit and non-unit scale.
  part(new T.BoxGeometry(2,2,2),`
    varying vec3 eye,back,halfBox;
    void main(){
      halfBox=vec3(3.2+.11*abs(breeze.x),funnel*.5,3.2+.11*abs(breeze.y));
      eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
      back=position*halfBox+vec3(0.,halfBox.y,0.);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(back,1.);
    }`,`
    precision highp sampler3D;
    varying vec3 eye,back,halfBox;
    uniform sampler3D flowTex;
    uniform float quality;
    float randPixel(vec2 p){vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
    // Signed distances are expressed in local funnel radii. A polynomial
    // union avoids hard seams where independent circulation cells meet.
    float softUnion(float a,float b,float k){
      float h=max(k-abs(a-b),0.)/k;
      return min(a,b)-.25*k*h*h;
    }
    void main(){
      vec3 rd=normalize(back-eye);
      vec3 origin=eye-vec3(0.,halfBox.y,0.);
      vec3 inv=sign(rd+1.e-7)/max(abs(rd),vec3(.000001));
      vec3 a=(-halfBox-origin)*inv,b=(halfBox-origin)*inv;
      vec3 front=min(a,b),rear=max(a,b);
      float nearT=max(0.,max(front.x,max(front.y,front.z)));
      float endT=min(rear.x,min(rear.y,rear.z));
      if(endT<=nearT)discard;
      // Bound the visible range before marching. This keeps fine structure
      // close to the ground even when the wind bends the top far off axis.
      float den=dot(rd.xz,rd.xz);
      if(den>.035){
        float at=-dot(eye.xz,rd.xz)/den;
        float centerHeight=clamp((eye.y+rd.y*at)/funnel,0.,1.);
        float approx=min(1.,centerHeight+.47*abs(rd.y)+.07);
        float extent=radius(approx)*1.84+.4+.115*length(breeze)*approx*approx;
        if(funnel<2.)extent=3.1;
        nearT=max(nearT,at-extent/sqrt(den));
        endT=min(endT,at+extent/sqrt(den));
      }
      if(endT<=nearT)discard;
      float dt=(endT-nearT)/quality;
      float dist=nearT+dt*randPixel(gl_FragCoord.xy);
      vec3 light=vec3(0.);
      float through=1.;
      float t=clock;
      float fire=smoothstep(.15,.83,burn);
      vec3 warm=mix(shadowHue,brightHue,.26);
      vec3 soot=mix(shadowHue*.16+vec3(.032,.036,.042),vec3(.016,.012,.011),fire);
      float scatterExt=3.1*pow(max(weight,.1),.68);
      float pulse=.5+.5*sin(clock*2.7+phase);
      vec3 keyLight=normalize(vec3(-.69,.67,.26));
      float backlit=pow(max(0.,dot(-rd,keyLight)),4.);
      for(int i=0;i<82;i++){
        if(dist>endT||through<.012)break;
        vec3 p=eye+rd*dist;dist+=dt;
        float h=clamp(p.y/funnel,0.,1.);
        vec2 lateral=p.xz-axis(h);
        float len=length(lateral);
        float span=radius(h);
        if(funnel<2.)span=2.33*pow(.08+h,.58);
        if(len>span*2.05+.19)continue;
        float radial=len/span;
        float angle=h*${s.id===446?'13.5':water?'8.2':dust?'9.5':'10.6'}-t*2.35+.31*sin(h*9.13-t*2.18);
        vec2 twisted=swing(angle)*lateral;
        // The large eddy drags the fine field with it. Differential rotation
        // folds the illuminated shell back into the cooler outer smoke.
        vec3 loc=vec3(twisted.x,p.y*.68-t*.81,twisted.y);
        vec2 large=texture(flowTex,loc*.32+phase).rg-.5;
        float warp=large.x*(.52+.71*chaos);
        vec2 shear=swing(.43*radial+warp*.9+angle*.22)*twisted;
        vec3 q=vec3(shear.x,p.y*.63-.78*t,shear.y)+vec3(large.x,large.y,-large.x)*.31*chaos;
        vec2 fine=texture(flowTex,q*vec3(1.48,.61,1.64)+phase).rg-.5;
        vec2 fizz=${eco?'fine*.44':'texture(flowTex,q*3.79+fine.y*.11-vec3(0.,.61*t,0.)).rg-.5'};
        float turb=warp+(.54*fine.x+.21*fizz.x)*(.32+.68*chaos);
        float curl=sin(atan(twisted.y,twisted.x+.00001)*3.+turb*2.3+1.25*radial+h*2.1);
        vec2 cell=twisted/span+vec2(fine.y,fine.x)*.21*chaos;
        // Flame envelope, two separated helical tubes and the low toroidal
        // roll all share a single extinction/emission integration pass.
        float body=radial-.83-.34*curl-turb*.93;
        float lead=length(cell-vec2(1.05+warp*.34,.28*curl))-${s.id===446?'.39':'.229'}-.12*fine.y;
        ${eco?'float satellite=lead;':`
        float lee=length(cell+vec2(.73+.32*curl,1.01+warp*.61))-.125-.13*fine.x;
        float satellite=softUnion(lead,lee,.16);`}
        float rolling=length(vec2(len-.91-warp*.24,p.y-.16-.17*curl))-.16;
        float field=softUnion(body,satellite,.31);
        field=softUnion(field,rolling*1.69,.17);
        float sheet=exp(-abs(field+.026+.18*fizz.x)*8.6);
        float core=-field;
        float hot=core+.14*large.y+.15*fine.y+.1*fizz.y+.16*sheet;
        float fray=h+.17*turb-.05*curl;
        float cap=1.-smoothstep(.76,1.,fray);
        float metal=1.-smoothstep(.26,.9,h);

        float collar=exp(-h*22.);
        float ashes=smoothstep(.31,.83,fray)*smoothstep(-.72,.18,core)*(.89+.91*large.y);
        float fireFront=smoothstep(-.34,.4,hot)*smoothstep(-.48,.57,core+.14);
        float edgeFall=1.-smoothstep(.9,1.,h);
        float matter=(fireFront*(1.-.33*h)+ashes*.55+sheet*.12)*cap*edgeFall;
        if(matter<.002)continue;

        float oxygen=clamp(.40+.42*hot+.21*large.y+.24*fine.x+.16*fizz.x+.03*collar-.115*h,0.,1.);
        float tongue=clamp(.53+.5*hot+.19*curl+.15*fine.y+.027*collar-h*.37,0.,1.);
        float fuel=mix(oxygen,tongue,.62);
        float bod=clamp(fuel*1.04+.095*metal-.03*collar-.055,0.,1.);
        float charred=smoothstep(.06,.41,bod);
        vec3 col=mix(soot,shadowHue*.48,charred);
        col+=warm*pow(bod,2.)*1.08+brightHue*pow(bod,3.7)*2.34+coreHue*pow(bod,8.1)*2.95;
        col*=.18+.82*(1.-smoothstep(.53,1.0,fray));
        col=mix(col,soot*(1.+large.y),smoothstep(.47,.99,fray)*smoothstep(.10,.68,.67-bod));
        // A short up-light probe approximates self-shadow. Reuse the
        // coarser density when the emitter is too distant for penumbrae.
        vec3 normal=normalize(vec3(lateral.x,.26+.36*fine.y,lateral.y));
        float incident=.48+.49*dot(normal,keyLight);
        ${hero?`
        float cover=texture(flowTex,loc*.32+phase+vec3(-.073,.081,.047)).r;
        float occlusion=1.-.61*smoothstep(.35,.91,cover+.23*core);
        `:'float occlusion=.82-.21*large.x;'}
        float lightWrap=.19+incident*occlusion+.17*backlit;
        float rib=sheet*(.52+.46*fine.y+.29*fizz.x);
        vec3 scatter=mix(soot,brightHue*.79+coreHue*.17,clamp(.42+fine.x*.41+.83*turb+.24*curl+.22*radial,0.,1.));
        scatter=scatter*lightWrap+coreHue*rib*(.15+.47*incident);
        ${water?'scatter+=coreHue*pow(max(0.,fizz.y+.38),3.)*sheet*.88;':''}
        ${s.id===529?'scatter+=coreHue*exp(-abs(fine.x+.05)*72.)*sheet*(1.+5.*pow(pulse,11.));':''}
        // Below the flame cap, thin hot reaction fronts wrap around pockets
        // of soot. Warm light leaks into the overhanging cooler vortices.
        col*=.67+.27*occlusion;
        col+=brightHue*sheet*(.14+.59*metal)*(.71+pulse*.29);
        col+=coreHue*pow(bod,5.)*rib*.77;
        col+=warm*ashes*incident*occlusion*.27;
        col=mix(scatter,col,fire);
        float trans=exp(-dt*scatterExt*matter);
        light+=through*(1.-trans)*col;
        through*=trans;
      }
      float alpha=1.-through;
      if(alpha<.005)discard;
      gl_FragColor=vec4(max(light/alpha,vec3(0.)),alpha);
      END_COLOR
    }`,4,{side:T.BackSide,depthTest:false})
  // Thermal contact and embers in the fissures at the foot of the funnel.
  const floor=part(new T.PlaneGeometry(5.62,5.62),`
    varying vec2 uv0;
    void main(){uv0=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,`
    precision highp sampler3D;
    uniform sampler3D flowTex; varying vec2 uv0;
    void main(){
      float r=length(uv0);
      vec2 uv=swing(clock*.29+r*1.3)*uv0;
      vec2 f=texture(flowTex,vec3(uv*1.63,clock*.13)).rg;
      float grains=texture(flowTex,vec3(uv0*7.4,phase)).r;
      float ring=exp(-6.*abs(r-.55+.24*(f.x-.5)));
      float factor=clamp((.88+f.x*.42-r)*.77,0.,1.);
      float coals=smoothstep(.54,.91,grains*.5+f.y*.51)*ring;
      float a0=atan(uv.y,uv.x+.0001);
      float grooves=abs(sin(a0*6.+8.9*r+2.7*f.x+.47*grains));
      float wake=exp(-grooves*9.2)*ring*(.51+.45*f.y);
      coals+=wake*.47;
      vec3 col=shadowHue*factor*.29+brightHue*(factor*factor+coals*2.)+coreHue*coals*coals*1.46;
      float a=clamp(.56*factor+.55*ring+coals+.31*wake,0.,1.)*(1.-smoothstep(.71,1.,r));
      gl_FragColor=vec4(col,a*(.35+.64*burn));
      END_COLOR
    }`,2,{side:T.DoubleSide,blending:T.AdditiveBlending})
  floor.rotation.x=-Math.PI*.5;floor.position.y=.024
  // Short, wind-stretched trails. Their velocity vectors are analytically
  // projected into camera space instead of aligning every spark vertically.
  const n=Math.max(16,Math.floor((fire?1360:650)*(s.density??1)*(eco?.45:1)))
  const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2))
  const attrs=new Float32Array(n*4)
  for(let i=0;i<attrs.length;i++)attrs[i]=rnd()
  geo.setAttribute('seed4',new T.InstancedBufferAttribute(attrs,4));geo.instanceCount=n
  part(geo,`
    attribute vec4 seed4;
    varying vec2 vUV;
    varying vec4 mote;
    vec3 stream(float age,vec4 s,float kind){
      float a=s.x*TAU+age*(9.6+s.w*4.)-clock*.97;
      float b=.22+.78*s.w+.48*sin(6.7*age+s.y*TAU)*chaos;
      float h=age*(.32+.74*s.z);
      float r=radius(h)*(.93+s.z*.63)+b*.92+age*s.w*.39;
      if(kind>.5){
        // Rolling fragments thrown from the base curve back under gravity.
        h=max(0.,h-.57*age*age);
        r=.51+age*(1.74+1.24*s.x)+b*.39;
        a-=age*6.4;
      }
      if(funnel<2.)r=2.*sqrt(max(age,0.))*s.z+.12;
      vec2 xz=axis(h)+r*vec2(cos(a),sin(a))+.15*breeze*age*age;
      return vec3(xz.x,h*funnel+.12*sin(2.*a)*age,xz.y);
    }
    void main(){
      float speed=.20+seed4.x*.38;
      float age=fract(seed4.y+clock*speed);
      float ash=step(${petals?'.57':dust?'.73':'.91'},seed4.w);
      vec3 p=stream(age,seed4,ash);
      vec3 prev=stream(age-.004*speed,seed4,ash);
      vec4 mv=modelViewMatrix*vec4(p,1.);
      vec2 path=(modelViewMatrix*vec4(p-prev,0.)).xy;
      vec2 normal=normalize(path+vec2(.0001));
      float flake=cos(clock*5.2+seed4.x*27.);
      if(ash>.5)normal=swing(clock*3.7+seed4.y*9.)*normal;
      float w=(.0058+.008*seed4.x*seed4.x)*(1.+ash*${petals?'4.':'1.42'})*length(modelViewMatrix[0].xyz);
      float trail=length(path)*(.62+seed4.y*1.56)*(1.-ash);
      mv.xy+=vec2(normal.y,-normal.x)*position.x*w*(1.-ash*.49*abs(flake))+normal*position.y*(w+trail);
      gl_Position=projectionMatrix*mv;
      vUV=position.xy;
      float energy=seed4.z*.53+.47*(1.-age);
      float behind=smoothstep(-1.3,1.1,(modelViewMatrix*vec4(p.x,0.,p.z,0.)).z);
      float fade=smoothstep(.0,.061,age)*(1.-smoothstep(.58,.99,age))*(.71+.28*sin(clock*10.+seed4.x*161.));
      mote=vec4(energy,fade*(.41+.59*behind)*smoothstep(.0,.12,p.y),ash,flake);
    }`,`
    varying vec2 vUV;
    varying vec4 mote;
    void main(){
      vec2 p=vUV;
      float tip=length(vec2(p.x,p.y-.32));
      float d=length(vec2(p.x*(1.-p.y*.35),p.y));
      float alpha=(1.-smoothstep(.08,1.,d))*(.62+.51*exp(-tip*4.));
      vec3 color=mix(shadowHue,brightHue,mote.x)*2.65+coreHue*pow(mote.x,3.)*1.8;
      if(mote.z>.5){
        float edge=abs(p.x+.21*p.y)+abs(p.y-.13*p.x)*.71;
        alpha=1.-smoothstep(.48,.92,edge);
        color=${petals?'mix(shadowHue,coreHue,.58+.36*mote.w)':dust?'mix(shadowHue*.14,brightHue*.51,mote.x)':water?'coreHue*.82':'shadowHue*.061+brightHue*.35*smoothstep(.35,.91,edge)'};
      }
      gl_FragColor=vec4(color,alpha*mote.y*1.17);
      END_COLOR
    }`,13,{side:T.DoubleSide})
  // Suspended sheets of incandescent gas, spray or lifted dust follow the
  // outer shear layer. All streamers share one strip and the volume texture.
  // They fade on the far side of the column instead of drawing through it.
  if(!eco){
    const count=Math.max(4,Math.min(46,Math.round((hero?27:16)*(s.density??1))))
    const trail=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1,hero?42:25,1))
    const random4=new Float32Array(count*4)
    for(let i=0;i<random4.length;i++)random4[i]=rnd()
    trail.setAttribute('eddy',new T.InstancedBufferAttribute(random4,4))
    trail.instanceCount=count
    part(trail,`
      attribute vec4 eddy;
      varying vec4 st; varying vec2 trailState;
      vec3 drift(float u,float life){
        float h=life*(.64+.47*eddy.y)+(u-.5)*(.11+.26*eddy.z);
        float a=eddy.x*TAU+h*${s.id===446?'-13.5':water?'-8.2':dust?'-9.5':'-10.6'}+clock*2.35;
        float hook=sin(5.*u+eddy.z*TAU+clock*.87);
        a+=.29*hook-.36*u*u-.17*chaos*sin(3.*u+clock+eddy.w*TAU);
        float r=radius(max(h,0.))*(1.12+.32*eddy.w)+.13+.56*eddy.y+.14*hook;
        if(funnel<2.)r=2.15*sqrt(max(0.,h))+.47*eddy.w;
        vec2 lateral=axis(h)+r*vec2(cos(a),sin(a));
        return vec3(lateral.x,h*funnel+.12*hook,lateral.y);
      }
      void main(){
        float u=uv.x;
        float life=fract(eddy.w+clock*(.13+.13*eddy.x));
        vec3 p=drift(u,life),delta=drift(u+.003,life)-p;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        vec2 tangent=(modelViewMatrix*vec4(delta,0.)).xy;
        vec2 side=normalize(vec2(-tangent.y,tangent.x)+vec2(.0001));
        float nearSide=(modelViewMatrix*vec4(p.x,0.,p.z,0.)).z;
        float width=.036+.146*eddy.z;
        mv.xy+=side*position.y*2.*width*sin(u*3.141592)*length(modelViewMatrix[0].xyz);
        gl_Position=projectionMatrix*mv;
        float front=smoothstep(-1.3,.18,nearSide);
        float vis=smoothstep(.02,.21,life)*(1.-smoothstep(.68,.98,life));
        vis*=smoothstep(.04,.31,p.y)*(1.-smoothstep(.78*funnel,funnel,p.y));
        st=vec4(u,position.y*2.,vis*(.11+.89*front),eddy.x);
        trailState=vec2(eddy.y,eddy.z);
      }`,`
      precision highp sampler3D;
      uniform sampler3D flowTex;
      varying vec4 st; varying vec2 trailState;
      void main(){
        if(st.z<.006)discard;
        float u=st.x;
        vec2 f=texture(flowTex,vec3(u*.79-clock*.28,st.y*.094+st.w,trailState.x+clock*.16)).rg;
        float d=abs(st.y+.51*(f.x-.5)+.063*sin(u*33.+clock*3.));
        float haze=pow(max(0.,1.-d),2.);
        float vein=exp(-19.*d);
        float split=exp(-abs(d-.41+.29*f.x)*31.)*f.y;
        float taper=sin(u*3.141592);
        float a=(.45*haze+.76*vein+.59*split)*taper*st.z*(.31+.93*f.x);
        vec3 color=mix(shadowHue,brightHue,.44+.5*f.y)+coreHue*(.47+vein+.33*split);
        gl_FragColor=vec4(color*(.8+.41*burn),a*${s.style==='natural'?'.45':'1.'});
        END_COLOR
      }`,9,{side:T.DoubleSide,blending:T.AdditiveBlending})
  }
  return (time,wx=0,wz=0)=>{
    u.clock.value=(down?-1:1)*time*(fire?.91:.73)+u.phase.value
    u.breeze.value.set(wx,wz)
  }
}
