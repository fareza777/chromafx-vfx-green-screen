import * as T from 'three'
import {common} from './field.js'
import {sheet,strands} from './sheet.js'
import {spray,scree,halo} from './spindrift.js'
import {pool} from './pool.js'
import {breakerPose} from './breakers.js'
import {fractureBed} from '../../shared/fractureBed.js'
import {animate} from './motion.js'
export {currentCatalog} from './catalog.js'
export {wetLens} from './pool.js'

function generator(seed){
  let s=seed>>>0
  return ()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296)
}
function texture(seed){
  const rand=generator(seed)
  const bytes=new Uint8Array(128*128*2)
  for(let i=0;i<bytes.length;i++)bytes[i]=Math.floor(rand()*256)
  const g=new T.DataTexture(bytes,128,128,T.RGFormat)
  g.wrapS=g.wrapT=T.RepeatWrapping
  g.magFilter=g.minFilter=T.LinearFilter
  g.needsUpdate=true
  return g
}
function inst(base,name,width,array){
  const g=new T.InstancedBufferGeometry().copy(base)
  g.instanceCount=array.length/width
  g.setAttribute(name,new T.InstancedBufferAttribute(array,width))
  return g
}

export function current(group,r){
  const lod=T.MathUtils.clamp(r.lod|0,0,3)
  const k=r.variant,seed=r.seed??r.id,look={natural:1,stylized:2,toon:3}[r.style]||0
  const U=value=>({value}),[deep,sea,white]=r.colors.map(c=>new T.Color(c))
  const u={
    deep:U(deep),sea:U(sea),white:U(white),breeze:U(new T.Vector2()),
    seconds:U(0),phase:U(0),beat:U(0),orbit:U(new T.Vector4()),
    stage:U(new T.Vector4()),surge:U(new T.Vector4()),
    detail:U(lod<2?1:0),look:U(look),mode:U(k),grain:U(texture(seed)),seed:U((seed%239)*.063),
    sink:U(r.id===168?1:r.id===607?2:0),
    chaos:U(Math.min(2,r.turbulence??1)),wet:U(1),lumens:U(0)
  }
  const animated=[]
  function draw(label,g,pair,order,family=-1,add=false){
    const uniforms={...u,family:U(family),life:U(1)}
    const key=common+'uniform float family,life;\n'
    const material=new T.ShaderMaterial({
      name:'Current · '+label,uniforms,side:T.DoubleSide,transparent:true,forceSinglePass:true,
      depthWrite:false,blending:add?T.AdditiveBlending:T.NormalBlending,
      vertexShader:key+pair[0],fragmentShader:key+pair[1].replace('FINAL','\n#include <colorspace_fragment>\n')
    })
    const mesh=new T.Mesh(g,material)
    mesh.name=material.name
    mesh.renderOrder=order;mesh.frustumCulled=false;group.add(mesh)
    if(family>=0)animated.push([mesh,family,uniforms.life,pair])
    return mesh
  }
  const count=n=>Math.max(31,Math.round(n*Math.min(2.4,r.density??1)*[1,.89,.73,.68][look]))
  function seeded(base,n,offset){
    const rand=generator(seed+offset*3571)
    return inst(base,'pick',4,Float32Array.from({length:4*n},rand))
  }
  draw('Wet reflected light',new T.PlaneGeometry(2,2),pool,1)
  function body(family,name,drops){
    const spiral=family===1,drop=family===2,arch=family===0
    const base=drop?104:spiral?112:arch?171:196
    const width=Math.round(base*[1,.73,.5,.31][lod])
    const height=drop?[57,36,26,19][lod]:[26,19,14,9][lod]
    const layers=spiral&&(u.sink.value||k===0)?[0,3]:[]
    for(let arm=0;arm<(spiral?3:arch&&k===0?2:1);arm++){
      layers.push(0,arm)
      if(arch&&lod<3)layers.push(1,arm)
    }
    const grid=new T.PlaneGeometry(2,2,width,height)
    draw(name,inst(grid,'stream',2,new Float32Array(layers)),sheet,4,family)
    if((arch||spiral)&&lod<3){
      const tape=new T.PlaneGeometry(2,2,[118,84,48][lod],1)
      draw('Trailing foam',seeded(tape,[11,8,5][lod],2+family),strands,6,family,true)
    }
    draw(name+' / spray',seeded(new T.PlaneGeometry(2,2),count(drops),10+family),spray,8,family,true)
  }
  if([1,4].includes(k))body(0,'Rolling arc',3300)
  if(k===2||k>=6)body(1,'Three currents',3360)
  if(k===3)body(2,'Pendant',1240)
  const finite=k>=6||[3,5].includes(k)
  const bed=k===8?fractureBed(group,r):null
  let flash,rocks
  if(finite){
    body(3,'Primary wave',2670)
    body(4,'Blowout',3520)
    flash=draw('Luminous core',new T.PlaneGeometry(2,2),halo,7,-1,true)
    // The energy veil is a lens effect. Intersecting its quad with the
    // terrain would visibly cut it in half during the shock.
    flash.material.depthTest=false
    if(k!==5)rocks=draw('Dislodged stone',seeded(new T.IcosahedronGeometry(1,0),count(187),31),scree,9)
  }
  return (time,wx=0,wz=0)=>{
    const amount=(k>=6?breakerPose:animate)(u,r,time,wx,wz)
    if(bed)bed(u.surge.value.y,u.phase.value,0,0,.91)
    for(const [mesh,family,life,pair] of animated){
      life.value=amount[family===4&&pair===spray?5:family]
      mesh.visible=life.value>.001
    }
    if(flash)flash.visible=u.lumens.value>.006
    if(rocks)rocks.visible=u.surge.value.y>0&&u.surge.value.y<2.53
  }
}
