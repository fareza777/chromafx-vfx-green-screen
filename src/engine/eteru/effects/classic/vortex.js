import * as T from 'three'

// The funnel, detached streamers, and entrained cinders sample the same
// translating axis. The mesh remains static; the phase is entirely seekable.
const axisGLSL = `
uniform float clock, chaos;
uniform vec2 drift;
const float TAU=6.28318530718;
vec2 axis(float h) {
  return drift*h*h*.11 + (vec2(sin(h*6.-clock*1.65),cos(h*7.-clock*1.45))*h*.32
            +vec2(sin(h*12.+clock),cos(h*10.+clock))*.093)*chaos;
}
float widthAt(float h) {
  #ifdef WHIRLPOOL
  return .24+2.2*h+.51*h*h+.058*chaos*sin(19.*h+clock*2.7);
  #endif
  return .295+.82*h+.51*h*h+.69*exp(-h*17.)+chaos*(.075*sin(h*16.-clock*3.)+.036*cos(h*21.+clock*2.7));
}
vec3 xyz(float a,float h,float r) {
  vec2 p=axis(h)+vec2(cos(a),sin(a))*r;
  #ifdef WHIRLPOOL
  float lip=smoothstep(.72,1.1,h);
  float y=2.28*(1.-exp(-3.3*h))-.62*lip;
  y+=chaos*h*(.18*sin(4.*a+clock*3.-8.*h)+.059*cos(11.*a+2.*clock));
  return vec3(p.x,max(.03,y),p.y);
  #else
  return vec3(p.x,h*5.18,p.y);
  #endif
}
`;
const noiseGLSL = `
float hash(vec2 p) {
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float n2(vec2 p) {
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
float fbm(vec2 p) {
  return n2(p)*.57+n2(p*2.13)*.29+n2(p*4.5)*.14;
}
`;
const paletteGLSL = `
uniform vec3 deep,mid,hot;
uniform float style;
vec3 ramp(float x){
 x=clamp(x,0.,1.);
 if(style>1.5) x=floor(x*4.99)*.25;
 else if(style>.5) x=mix(x,floor(x*7.99)/7.,.45);
 vec3 c=mix(deep*.73,mid,smoothstep(.15,.55,x));
 return mix(c,hot*1.2,smoothstep(.49,1.,x));
}`;

export function vortex(group,r) {
  let seed=r.seed>>>0
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const basin=r.id===168||r.id===607||r.id===559
  const water=r.id===168||r.id===607||r.id===76
  const detail=[1,.82,.59,.39][r.lod]??1
  const defines={}
  if(basin)defines.WHIRLPOOL=1
  if(water)defines.SEA_SPRAY=1
  if(detail<.6)defines.LOW_DETAIL=1
  const tone=r.style==='natural'?0:r.style==='toon'?2:1
  const u={clock:{value:0},chaos:{value:r.turbulence},drift:{value:new T.Vector2()},style:{value:tone},
    deep:{value:new T.Color(r.colors[0])},mid:{value:new T.Color(r.colors[1])},hot:{value:new T.Color(r.colors[2])},
    level:{value:r.density}}
  function add(geo,vert,frag,order,params={}){
    const material=new T.ShaderMaterial({uniforms:u,defines,transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
      vertexShader:axisGLSL+vert, fragmentShader:paletteGLSL+frag.replace(/END/g,'\n#include <colorspace_fragment>\n'),...params})
    const mesh=new T.Mesh(geo,material)
    mesh.frustumCulled=false; mesh.renderOrder=order;group.add(mesh)
    return mesh
  }
  // Heat pool. Use alpha, then additive light, so both a matte and an HDR stage work.
  for(let i=0;i<2;i++) {
    const span=basin?7.22:5.15
    const pool=add(new T.PlaneGeometry(span,span),`
      varying vec2 coord;
      void main(){coord=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,`varying vec2 coord;uniform float clock;
      void main(){float d=length(coord);
        float light=1.-smoothstep(.15,.96,d);
        vec3 col=mix(deep,mid,light);
        float a=light*(.67+.12*sin(clock*4.-d*11.))+.18*(1.-smoothstep(.0,.06,abs(d-.74)));
        float angle=atan(coord.y,coord.x);
        float lane=angle*5.+clock*3.1-d*18.+.37*sin(7.*angle-clock*2.);
        float arc=abs(sin(lane*.5));
        float strands=(1.-smoothstep(.0,.11+fwidth(arc),arc))*smoothstep(.1,.52,d)*(1.-smoothstep(.74,.97,d));
        col=mix(col,hot,strands*.76);
        a+=strands*.78;
        gl_FragColor=vec4(col,a*${i?'1.':'0.68'});END}`,1+i,{blending:i?T.AdditiveBlending:T.NormalBlending})
    pool.rotation.x=-Math.PI*.5;pool.position.y=.019
  }
  // Two independently moving sheets give the column a full silhouette.
  for(let layer=0;layer<2;layer++){
    const inside=layer===0
    add(new T.PlaneGeometry(1,1,Math.ceil(detail*88),Math.ceil(detail*69)),`
    varying vec3 v;
    void main(){
      float a=uv.x*TAU;
      float h=uv.y;
      float w=a+clock*2.3-h*9.;
      float rip=(.095*sin(3.*w+h*4.)+.053*sin(5.*w+clock)+.045*sin(a*7.+clock*4.-h*15.))*chaos;
      float radius=widthAt(h)*(${inside?'.79':'1.0'}+rip);
      h+=sin(2.*a-clock*3.-13.*h)*.019*h*chaos;
      v=vec3(cos(a),sin(a),h);
      vec3 pos=xyz(a,h,radius);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
    }`,noiseGLSL+`
    varying vec3 v; uniform float clock,chaos,level;
    void main(){
      float h=max(.0,v.z);
      float a=atan(v.y,v.x);
      float phase=a+clock*2.12-h*8.15+${inside?'2.1':'0.'};
      vec2 uv=vec2(phase*1.4323945,h*6.-clock*1.22);
      float noise=fbm(vec2(cos(phase)*2.6+h*4.1,sin(phase)*2.6-h*7.+clock*1.65));
      #ifdef LOW_DETAIL
      float eddy=noise;
      #else
      float eddy=fbm(vec2(cos(phase*2.)*4.-h*8.,sin(phase*2.)*3.+clock*2.1));
      #endif
      float distort=(noise-.5)*chaos;
      float turn=phase*3.+distort*4.4+.68*sin(h*15.-clock*1.9);
      float twist=.5+.5*cos(turn);
      float wave=sin(turn*2.+eddy*4.);
      float trail=.63*twist+.27*noise+.15*eddy+.10*wave;
      float density=${inside?'0.83':'0.29'}+.19*level+trail*.62-h*.34;
      float edge=.65+noise*.44+.105*sin(a*5.+clock*3.-h*11.)+.056*wave-${inside?'.037':'.0'};
      float top=edge-h;
      #ifdef WHIRLPOOL
      density+=.42;
      top+=.07;
      #endif
      float opacity=min(top*3.4,density-.55);
      float blur=style<.5?.24:(style>1.5?.006:.041);
      float alpha=smoothstep(-blur,blur,opacity);
      if(alpha<.006) discard;
      float value=${inside?'.29':'-.14'}+trail*.84+distort*.31+.17*(1.-h)-.36*h;
      value+=.26*exp(-h*13.)+.24*(1.-smoothstep(.0,.096,opacity));
      if(style<.5) value+=.33*(eddy-.5);
      float ridges=abs(sin(turn+eddy*2.));
      float sheen=1.-smoothstep(.0,.074+fwidth(ridges),ridges);
      vec3 color=ramp(value+sheen*.11);
      #ifdef SEA_SPRAY
      float bubbles=length(fract(vec2(phase*6.3661977+h*4.,h*13.-clock*1.7)+noise*.38)-.5);
      float froth=1.-smoothstep(.014,.104+fwidth(bubbles),abs(bubbles-.31));
      float lip=1.-smoothstep(.0,.136,top);
      color=mix(color,hot,clamp(froth*(.11+.78*lip)+.24*sheen+.58*lip,0.,1.));
      #endif
      gl_FragColor=vec4(color,alpha*${inside?'.995':'.95'}); END
    }`,inside?4:5,{side:basin?T.DoubleSide:T.BackSide})
  }
  // Variable length curved brush strokes, some fly off the centrifugal edge.
  const data=[],a1=[],a2=[],index=[]
  const n=Math.floor(10+27*r.density), segments=Math.max(16,Math.ceil(48*detail))
  for(let k=0;k<n;k++){
    const base=data.length/3, ring=k<6, flying=k%4===0
    const a=rand()*Math.PI*2, h=ring?.012+rand()*.082:rand(), w=(.025+rand()**2*.24)*(flying?.56:1),d=rand()
    const length=1.3+rand()*3.2, lift=ring?.1:.095+rand()*.18, speed=1.7+rand()*1.7, value=rand()
    for(let i=0;i<=segments;i++){
      for(let f=-1;f<=1;f+=2){
        data.push(i/segments,f,ring?2:flying?1:0); a1.push(a,h,w,d);a2.push(length,lift,speed,value)
      }
      let j=base+i*2
      if(i<segments) index.push(j,j+1,j+2,j+2,j+1,j+3)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(data,3))
  geo.setAttribute('a1',new T.Float32BufferAttribute(a1,4))
  geo.setAttribute('a2',new T.Float32BufferAttribute(a2,4));geo.setIndex(index)
  add(geo,`
    attribute vec4 a1,a2;
    varying vec4 v;
    void main(){
      float s=position.x;
      bool ring=position.z>1.5;
      float age=ring?a1.y:fract(a1.y+clock*(.205+a1.w*.1));
      float fade=ring?1.:smoothstep(0.,.1,age)*(1.-smoothstep(.82,1.,age));
      float h=ring?age+.027*s:age*.80+s*a2.y;
      float a=a1.x-clock*a2.z+s*a2.x;
      float wide=a1.z*pow(max(0.,sin(3.141593*s)),.82)*fade;
      h+=.016*sin(a*3.+clock*4.)*chaos+(ring?.025:.16)*wide*position.y;
      float radius=ring?(.55+a1.w*1.48-.3*s):(widthAt(h)+.07+a1.w*a1.w*.43);
      #ifdef WHIRLPOOL
      if(position.z==1.) radius+=.17+.12*sin(a+clock*4.);
      #else
      if(position.z==1.) radius+=.57+.27*sin(a+clock*4.);
      #endif
      radius+=position.y*wide*(ring?.9:.47);
      vec3 p=xyz(a,h,radius);
      v=vec4(s,position.y,fade,a2.w);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,`
    varying vec4 v;
    void main(){
      float x=-.15+.91*v.w+.22*v.y+.26*v.x;
      float f=v.x, y=v.y+.15*sin(f*15.+v.w*37.)+.047*cos(f*29.);
      float ribbon=abs(y)-.71;
      float lace=abs(y-.78+.12*sin(11.*f))-.042;
      float stroke=min(ribbon,lace);
      float aa=max(.041,.61*fwidth(stroke));
      float alpha=smoothstep(.0,.56,v.z)*(1.-smoothstep(-aa,aa,stroke));
      float rim=1.-smoothstep(.01,.092+aa,abs(ribbon+.152));
      float cut=1.-smoothstep(.01,.109+aa,abs(y+.33));
      vec3 color=mix(ramp(x-.18*cut),hot,rim*.68);
      gl_FragColor=vec4(color,alpha); END
    }`,7)
  const flecks=Math.max(40,Math.floor(230*r.density))
  const bits=new T.InstancedBufferGeometry().copy(new T.OctahedronGeometry(1,0))
  const props=new Float32Array(flecks*4)
  for(let i=0;i<props.length;i++) props[i]=rand()
  bits.setAttribute('props',new T.InstancedBufferAttribute(props,4))
  bits.instanceCount=flecks
  add(bits,`
    attribute vec4 props;
    varying float shade;
    void main(){
      float h=fract(props.x+clock*(.13+.28*props.y));
      float a=TAU*props.z-clock*(1.9+2.6*props.x)+6.*h;
      float rr=widthAt(h)+props.w*1.42+.04;
      float k=.015+.046*pow(props.y,3.);
      bool dark=props.z<.18;
      if(dark) k*=1.6;
      k*=smoothstep(.0,.09,h)*(1.-smoothstep(.83,1.,h));
      vec3 p=xyz(a,h,rr);
      vec3 vert=position*k;
      p+=vec3(cos(a)*vert.x+sin(a)*vert.z*1.6,vert.y+vert.z*.42,sin(a)*vert.x-cos(a)*vert.z*1.6);
      shade=dark?(-.1-.2*normal.y):(.32+.68*props.y+.2*sin(clock*4.+a));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,`varying float shade;
      void main(){gl_FragColor=vec4(shade<0.?deep*.1+vec3(-shade*.13):ramp(shade),1.);END}`,9)
  // The particles are analytic curves in the local vortex frame. A short
  // offset on the same curve yields a camera-relative tangent for each drop.
  if(water||detail>.58){
    const count=Math.max(24,Math.round((water?318:146)*r.density))
    const spray=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2))
    spray.setAttribute('jet',new T.InstancedBufferAttribute(Float32Array.from({length:count*4},rand),4))
    spray.instanceCount=count
    add(spray,`
      attribute vec4 jet;
      varying vec2 q;
      varying float opacity;
      void main(){
        float t=fract(jet.x+clock*(.45+.37*jet.y));
        float a=jet.z*TAU-clock*1.91+t*2.51;
        float h=jet.w*.82+.07;
        #ifdef WHIRLPOOL
        h=.44+jet.w*.46;
        #endif
        float span=widthAt(h)+.46*t;
        vec3 p=xyz(a,h,span);
        vec3 origin=p;
        vec3 next=xyz(a+.025,h,span+.0046);
        float launch=.45+1.23*jet.y;
        p.y+=launch*(4.*t*(1.-t)-.43*t);
        vec3 tangent=next-origin;
        tangent.y+=launch*(3.57-8.*t)*.01;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        vec2 dir=normalize((modelViewMatrix*vec4(tangent,0.)).xy+vec2(.0001));
        float radius=(.012+.041*jet.x*jet.x)*length(modelViewMatrix[0].xyz);
        vec2 side=vec2(-dir.y,dir.x);
        mv.xy+=radius*(position.x*side+position.y*dir*(1.12+2.2*abs(.5-t)));
        q=position.xy;
        opacity=smoothstep(.0,.16,t)*(1.-smoothstep(.58,1.,t));
        gl_Position=projectionMatrix*mv;
      }`,`
      varying vec2 q;
      varying float opacity;
      void main(){
      #ifdef SEA_SPRAY
        float d=length(q-vec2(0.,clamp(q.y,-.32,.19)))-.54-.21*q.y;
        float light=1.-smoothstep(.03,.24,length(q-vec2(-.21,.38)));
        vec3 color=mix(mid,hot,.54+.39*q.y)+hot*light*1.74;
      #else
        float d=abs(q.x)+.31*abs(q.y)-.28;
        vec3 color=mix(mid,hot,.71)*1.44;
      #endif
        float gg=max(.02,.53*fwidth(d));
        gl_FragColor=vec4(color,opacity*(1.-smoothstep(-gg,gg,d)));END
      }`,10)
  }
  // Soft fringe using a few billboards rather than a full-screen bloom pass.
  const glows=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
  glows.setAttribute('rank',new T.InstancedBufferAttribute(new Float32Array([0,.14,.29,.45,.6,.77,.88]),1))
  glows.instanceCount=7
  add(glows,`
    attribute float rank; varying vec2 coord; varying float h;
    void main(){
      h=rank;
      vec4 mv=modelViewMatrix*vec4(xyz(.0,h,.0),1.);
      mv.xy+=vec2(position.x*1.35,position.y)*(.9+min(1.63,widthAt(h))*3.35)*length(modelViewMatrix[0].xyz);
      gl_Position=projectionMatrix*mv;
      coord=uv-.5;
    }`,`
    varying vec2 coord; varying float h;
    void main(){float f=max(0.,1.-length(coord)*2.);gl_FragColor=vec4(mix(mid,deep,.39),(.26-.14*h)*f*f);END}
    `,8,{blending:T.AdditiveBlending})
  const start=rand()*19
  return (time,wx,wz)=>{u.clock.value=time+start;u.drift.value.set(wx,wz)}
}
