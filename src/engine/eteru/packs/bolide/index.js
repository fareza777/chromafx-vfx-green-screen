import * as T from 'three'
import {headAt,flights,unit,family} from './motion.js'
import {eruption} from '../../shared/eruption.js'
import {corona} from './corona.js'
import {skyPass} from './atmosphere.js'
import {stone,plasma} from './rock.js'
import {crater,shock,smoke} from './impact.js'
import {sparks,glow} from './debris.js'

export {bolideCatalog} from './catalog.js'

const common=`
  uniform vec3 ink,gold,white;
  uniform vec4 heads[9],roots[9],tails[9];
  uniform vec2 wind;
  uniform float clock,phase,launch,seed,heat,kind,look,detail,swirl;
  const float TAU=6.28318530718,PI=3.14159265359;
  float sat(float x){return clamp(x,0.,1.);}
  mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
  float hash(vec2 p){
    vec3 h=fract(p.xyx*vec3(.1031,.103,.0973));
    h+=dot(h,h.yzx+33.33);
    return fract((h.x+h.y)*h.z);
  }
  float noise2(vec2 p){
    vec2 i=floor(p),u=fract(p);u*=u*(3.-2.*u);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),u.x),u.y);
  }
  float cloud(vec2 p){
    mat2 w=mat2(1.58,1.31,-1.31,1.58);
    float v=.56*noise2(p);p=w*p+.71;
    v+=.26*noise2(p);p=w*p-1.11;
    v+=.124*noise2(p);
    if(detail>.5)v+=.056*noise2(w*p);
    return v;
  }
  vec3 grade(vec3 col){
    if(look==1.)return .85*mix(col,vec3(dot(col,vec3(.26,.64,.1))),.16);
    if(look==2.)return col*1.12;
    if(look==3.)return floor(col*7.+.44)/7.;
    return col;
  }
`
function instances(base,attribute,size,values){
  const g=new T.InstancedBufferGeometry().copy(base)
  g.setAttribute(attribute,new T.InstancedBufferAttribute(new Float32Array(values),size))
  g.instanceCount=values.length/size
  return g
}
export function bolide(group,s){
  const paths=flights(s),n=paths.length,type=family(s),id=s.variant
  const lod=s.lod|0,detail=lod<=1,many=n>4,level=detail?1:.64
  const U=value=>({value}),vectors=()=>Array.from({length:9},()=>new T.Vector4())
  const [ink,gold,white]=s.colors.map(c=>new T.Color(c))
  const heads=vectors(),tails=vectors(),roots=vectors()
  const uniforms={
    ink:U(ink),gold:U(gold),white:U(white),heads:U(heads),tails:U(tails),roots:U(roots),
    wind:U(new T.Vector2()),clock:U(0),phase:U(0),launch:U(s.cine.launch),kind:U(type),
    seed:U((s.seed%947)*.031),heat:U(0),look:U(({natural:1,stylized:2,toon:3})[s.style]||0),
    detail:U(detail?1:0),showSky:U(1),swirl:U(s.turbulence??1)
  }
  function draw(label,g,pair,order,add=false,write=false){
    const material=new T.ShaderMaterial({
      uniforms,side:write?T.FrontSide:T.DoubleSide,transparent:true,forceSinglePass:true,
      depthWrite:write,depthTest:pair!==skyPass,
      blending:add?T.AdditiveBlending:T.NormalBlending,
      vertexShader:common+pair[0],fragmentShader:common+pair[1].replace('FINAL','\n#include <colorspace_fragment>\n')
    })
    const mesh=new T.Mesh(g,material)
    mesh.name='Bolide / '+label
    mesh.renderOrder=order;mesh.frustumCulled=false;group.add(mesh)
    return mesh
  }
  const sky=draw('Orbital horizon',new T.PlaneGeometry(2,2),skyPass,-1)
  sky.onBeforeRender=(renderer,scene)=>{uniforms.showSky.value=scene.background===null&&scene.fog===null?0:1}
  const slot=paths.map((_,i)=>i),byBody=(base)=>instances(base,'body',1,slot)
  const stoneMesh=draw('Ablating mantle',byBody(new T.IcosahedronGeometry(1,[17,12,8,5][lod])),stone,6,false,true)
  const streams=[],fronts=[]
  for(let i=0;i<n;i++){
    const main=i===0||type===2
    for(let j=0;j<(main&&detail?5:3);j++)streams.push(i,j)
    if([3,5,6].includes(type))for(let j=5;j<8;j++)streams.push(i,j)
    for(let j=0;j<(main?Math.floor(level*14):4);j++)streams.push(i,8+j)
    for(let j=0;j<(main?Math.floor(level*39):11);j++)fronts.push(i,j)
  }
  const trail=draw('Mach sheath',instances(new T.PlaneGeometry(1,1,detail?56:28,many?9:detail?22:14),'form',2,streams),plasma,3,true)
  const disc=draw('Impact glass',byBody(new T.PlaneGeometry(2,2)),crater,1)
  const front=draw('Pressure front',instances(new T.PlaneGeometry(1,1,detail?186:94,7),'form',2,fronts),shock,5,true)
  if([1,3,5,6,7].includes(type)){
    const strands=[]
    for(let i=0;i<n;i++){
      const count=type===6?3:i===0?(type===3?17:11):3
      for(let j=0;j<count;j++)strands.push(i,j)
    }
    draw('Elemental corona',instances(new T.PlaneGeometry(1,1,detail?52:24,2),'form',2,strands),corona,6,true)
  }
  const particles=(count,label,pair,order)=>{
    const data=[]
    let random=s.seed||id+1
    const rng=()=>((random=(Math.imul(random,1664525)+1013904223)>>>0)/4294967296)
    for(let i=0;i<n;i++){
      const nPart=Math.max(pair===smoke?4:18,Math.round((s.density??1)*count*(i===0?1:paths[i].radius*.49)))
      for(let j=0;j<nPart;j++)data.push(i,rng(),rng(),rng())
    }
    return draw(label,instances(new T.PlaneGeometry(1,1),'mote',4,data),pair,order)
  }
  const ash=particles(78,'Turbulent cloud',smoke,4)
  particles(1560,'Ejecta',sparks,6)
  const burst=draw('Air glow',byBody(new T.PlaneGeometry(1,1)),glow,7,true)
  burst.material.depthTest=false
  const blast=eruption(group,s)
  const launch=s.cine.launch,hit=s.cine.hit,lastHit=Math.max(...paths.map(p=>p.hit))
  return (t,wx=0,wz=0)=>{
    const p=t/s.duration
    uniforms.clock.value=t
    blast(t-hit*s.duration,p)
    uniforms.phase.value=p
    uniforms.heat.value=T.MathUtils.smoothstep(p,launch-.04,launch+.18)
    uniforms.wind.value.set(wx,wz).multiplyScalar(uniforms.swirl.value)
    sky.visible=p<launch+.162
    trail.visible=stoneMesh.visible=p<lastHit+.026
    ash.visible=front.visible=disc.visible=p>=hit
    for(let i=0;i<n;i++){
      const path=paths[i],age=t-path.hit*s.duration
      const [x,y,z]=headAt(s,p,path)
      const [a,b,c]=headAt(s,Math.max(0,p-.011),path)
      let alpha=unit(1-age*7)
      if(i&&type===4)alpha*=T.MathUtils.smoothstep(p,launch+.125,launch+.175)
      heads[i].set(x,y,z,alpha)
      roots[i].set(path.x,path.z,age,path.radius)
      const l=Math.max(.0001,Math.hypot(x-a,y-b,z-c))
      tails[i].set((x-a)/l,Math.min(-.1,(y-b)/l),(z-c)/l,l)
    }
  }
}
