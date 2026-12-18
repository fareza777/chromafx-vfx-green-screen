import {sweep,cutSurface} from './swept.js'
import * as T from 'three'

// Each path is evaluated in object space at t and at a neighbouring knot.
// The same equation, evaluated at the particle's birth time, emits an
// independent, wind-advected wake. No transform feedback or history buffer is
// necessary, even for scrubbing, reverse playback and arbitrary export rates.
const prelude=`
  attribute vec4 strand,loomId;
  const float PI_ = 3.14159265359;
  const float TAU_ = 6.28318530718;
  float unit(float x){return clamp(x,0.,1.);}
  float bell(float v){return max(0.,sin(PI_*unit(v)));}
  float fade(float t,float t0,float t1,float t2,float t3){
    return smoothstep(t0,t1,t)*(1.-smoothstep(t2,t3,t));
  }
`
const threadShape=`
  float light,unused;
  vec4 v=evaluatePath(tm,uv.x,light);
  float stepX=uv.x<.998?.001:-.001;
  vec3 dir=evaluatePath(tm,uv.x+stepX,unused).xyz-v.xyz;
  vec3 forward=mat3(modelViewMatrix)*dir*sign(stepX);
  mv=modelViewMatrix*vec4(v.xyz,1.);
  // Perspective differential, including the z component of the stroke.
  vec2 slope=forward.xy+forward.z*mv.xy/max(.025,-mv.z);
  vec2 side=vec2(-slope.y,slope.x)/max(.000001,length(slope));
  mv.xy+=side*(2.*uv.y-1.)*v.w*length(modelViewMatrix[0].xyz);
  vis=light;
  vp=vec3(strand.xy,strand.w);
`
const wakeShape=`
  attribute vec4 grain;
  uniform float wakeAge,wakeSpeed;
`
const sprayMotion=`
  float age=fract(grain.z+tm/(wakeAge*(.64+.82*grain.x)));
  float seconds=age*wakeAge*(.64+.82*grain.x);
  float light;
  vec4 src=evaluatePath(tm-seconds,.025+.92*grain.w,light);
  float angle=TAU_*grain.y;
  vec3 dir=vec3(cos(angle),1.85*(grain.x-.39),sin(angle));
  float power=wakeSpeed*(.21+1.79*grain.w);
  vec3 kick=power*dir;
  vec3 buoyancy=vec3(.11*wind.x,-.77*power,.11*wind.y);
  vec3 loc=src.xyz+dir*src.w*(grain.z-.21)+seconds*(kick+buoyancy*seconds);
  vec3 speed=mat3(modelViewMatrix)*(kick+2.*buoyancy*seconds);
  vec2 axis=speed.xy/max(.0001,length(speed.xy));
  float width=(.016+.043*grain.x*grain.x)*(.73+.38*grain.y);
  float height=width*(1.1+min(5.,1.24*length(speed.xy)));
  mv=modelViewMatrix*vec4(loc,1.);
  mv.xy+=(vec2(-axis.y,axis.x)*width*position.x+axis*height*position.y)*2.*length(modelViewMatrix[0].xyz);
  vis=light*fade(age,.0,.051,.23,1.)*smoothstep(.0,.11,loc.y+1.9);
  vp=grain.xyz;
`
const spark=`
  float d=length(vec2(p.x*1.65,p.y));
  float radius=.17+.12*mode;
  float heart=1.-smoothstep(radius-.13,radius+.07+fwidth(d)*.48,d);
  float blush=exp(-5.*d*d);
  a=(.82*heart+.9*blush)*(1.-smoothstep(.67,.98,r))*(.62+.38*sin(vp.z*178.+tm*5.));
  col=mix(c1,c2,sat(.23+vp.x*.39+heart*.65))*(1.62+heart*2.7);
`
// A narrow emissive filament inside folded, optically denser material.
// All signed widths and cut-offs are antialiased in screen space.
function filament(detail){
  return `
    float t=uv0.x;
    float shift=variation+vp.x*2.87;
    vec2 adv=vec2(t*6.28-tm*2.1+shift,p.y*1.62);
    float sweep=mist(adv*.73+vec2(.24*tm,4.));
    float flow=mist(adv*vec2(1.7,4.2)+vec2(-tm,.94*sweep));
    float ripple=${detail?'mist(adv*vec2(3.1,8.2)+vec2(-1.72*tm,2.1*flow))':'flow'};
    float q=.61*sweep+.29*flow+.1*ripple;
    float bend=(q-.5)*turb*.48;
    float w=p.y+bend;
    float d=abs(w+.08);
    float aa=clamp(.65*fwidth(w),.011,.38);
    float hot=exp(-d*d/(.014+.039*aa));
    float blade=ink(w-.065,.019+.65*aa);
    float thread=ink(w+.38+.12*(sweep-.5),.011+.24*aa);
    float wisp=ink(w-.38+.21*(flow-.5),.013+.31*aa);
    float fibers=exp(-abs(ripple-.52)*22.)*smoothstep(.19,.62,flow);
    float envelope=1.-smoothstep(.49,1.,abs(p.y));
    float veil=exp(-3.3*w*w)*(.21+.76*flow+.34*ripple);
    float luminous=.76*hot+.74*blade+.47*thread+.27*wisp+.57*fibers*veil;
    float scatter=.69*veil+1.1*luminous;
    float along=.7+.51*sweep+.27*sin(t*21.-tm*5.1+shift);
    float cutout=mix(1.,smoothstep(.16,.71,flow+.26*hot+.19*ripple),.7);
    float edgeLight=clamp(luminous+.41*veil,0.,1.);
    vec3 dye=mix(c0*.42,c1,.14+.77*edgeLight);
    vec3 tip=mix(c2,vec3(1.),.24*smoothstep(1.13,1.9,luminous));
    col=mix(dye,tip,smoothstep(.35,1.47,luminous))*(.49+1.55*luminous);
    a=scatter*envelope*along*cutout;
    float cell=smoothstep(.41-aa,.49+aa,scatter);
    float line=smoothstep(1.23-aa,1.31+aa,scatter);
    col=mix(col,mix(c1,c2,line+.12*hot)*1.21,.87*mode);
    a=mix(a,(cell*.76+line*.33)*envelope,.84*mode);
  `
}

export function createFilaments({draw,recipe,hash,detail,root}) {
  const {density=1,mod=false,lod=0}=recipe
  return ({parent=root, count, path, data, specs={}, knots=70, spray=300, age=.53, speed=1.38, order=4, solids=0})=>{
    const uniforms=Object.fromEntries(Object.entries(specs).map(([k,value])=>[k,{value}]))
    const attrs=Object.keys(specs).map(key=>'uniform float '+key+';').join('\n')+prelude+path
    const base=Array.from({length:count},(_,i)=>data(i))
    const instance=(n,samples,flecks,sides=1)=>{
      const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1,samples,sides))
      geo.instanceCount=n
      const strand=new Float32Array(4*n),loom=new Float32Array(4*n),grain=flecks&&new Float32Array(4*n)
      for(let j=0;j<n;j++){
        const row=base[j%count]
        strand.set(row.slice(0,4),4*j)
        if(row.length>4)loom.set(row.slice(4),4*j)
        if(flecks)for(let k=0;k<4;k++)grain[j*4+k]=hash(9019+4*j+k)
      }
      geo.setAttribute('strand',new T.InstancedBufferAttribute(strand,4))
      if(base[0].length>4)geo.setAttribute('loomId',new T.InstancedBufferAttribute(loom,4))
      if(flecks)geo.setAttribute('grain',new T.InstancedBufferAttribute(grain,4))
      return geo
    }
    const samples=Math.max(14,Math.round(knots*(detail?lod===0?1:.79:lod===3?.34:.53)))
    if(solids>0&&!mod){
      const cross=instance(solids,samples,false,detail?14:7)
      const wave=draw(cross,cutSurface,parent,order-1,sweep,attrs,uniforms)
      wave.frustumCulled=false
      wave.name='Edge · profiled wake'
    }
    const source=draw(instance(count,samples,false),filament(detail),parent,order,threadShape,attrs,uniforms)
    source.frustumCulled=false
    source.name='Strands'
    if(!mod && spray && lod!==3){
      const total=Math.max(18,Math.round(spray*density*(detail?1:.52)))
      const wake=draw(instance(total,1,true),spark,parent,order+2,sprayMotion,
        attrs+wakeShape,{...uniforms,wakeAge:{value:age},wakeSpeed:{value:speed}})
      wake.material.blending=T.AdditiveBlending
      wake.frustumCulled=false
      wake.name='Wake'
    }
    return source
  }
}
