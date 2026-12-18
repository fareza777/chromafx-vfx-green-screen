import * as T from 'three'
import {field,ground,sparks} from './burn.js'
import {glass,halo,flares,dust} from './glass.js'
import {hearth} from './hearth.js'
import {fuel} from './fuel.js'
export {kilnCatalog} from './catalog.js'
export {hearth}

const smooth=T.MathUtils.smoothstep
const {sin,cos,PI}=Math

function place(out,variant,i,p,t){
  const cycle=cos(2*PI*p)
  if(variant===0){
    const growth=.46+.54*smooth(p,0,.067)+.061*Math.exp(-((p-.067)**2)/.00059)
    return out.set(0,1.85*growth,0,2.45*growth)
  }
  if(variant===1)return out.set(0,3.04-.37*cycle,0,1.87)
  if(variant===2){
    const angle=(i?PI:0)+t*.78+p*p*4.68
    const radius=2.89-.99*smooth(p,.62,.94)
    return out.set(cos(angle)*radius,2.83+sin(angle)*1.12,sin(angle)*radius*.62,i?1.13:1.45)
  }
  if(variant===3){
    const fall=smooth(p,.31,.64),shrink=smooth(p,.55,.644)
    return out.set(0,3.67-3.23*fall,0,1.34+.87*smooth(p,0,.31)-2.11*shrink)
  }
  if(variant===4){
    const birth=p-.14*i
    return out.set((i-1)*2.71+.28*sin(t*1.6+i),.64+smooth(birth,0,.56)*(i===1?3.15:2.08),.5*cos(t+i),i===1?1.12:.9)
  }
  return out.set(0,2.94,0,1.91)
}

export function kiln(group,r){
  if(r.variant>=6)return hearth(group,r)
  const {uniforms,layer,copies,lod,update,density,variant}=field(r,r.variant)
  const count=variant===2?2:variant===4?3:1
  const nearby=variant===0||variant===3
  const roots=[]
  const seg=[64,48,36,24][lod]
  for(let i=0;i<count;i++){
    const root=new T.Group()
    group.add(root)
    const controls={offset:{value:i*7.9},opacity:{value:1}}
    const body=new T.Vector4()
    roots.push({root,body,controls})
    layer(root,'Backscatter',new T.PlaneGeometry(2,2),halo,1,{uniforms:controls,add:true})
    layer(root,'Flowing obsidian',new T.SphereGeometry(1.05,seg,seg*.5),glass,3,{uniforms:controls})
    const amount=Math.max(9,Math.ceil((variant===5?139:variant===0?91:72)*density/Math.sqrt(count)))
    layer(root,'Coronal loops',copies(amount,seg*.5,2),flares,4,{uniforms:controls,two:true,add:true})
    if(count>1){
      layer(group,'Orbiting embers',copies(Math.ceil(323*density)),sparks,5,{uniforms:{body:{value:body},fade:controls.opacity},add:true})
    }
  }
  if(count===1)layer(group,'Radiant embers',copies(Math.ceil(827*density)),sparks,5,{add:true})
  const base=layer(group,'Molten scar',new T.PlaneGeometry(2,2),ground,0,{two:true})
  base.scale.set(4.86,1,4.86)
  if(variant===0)fuel(group,layer,r,lod)
  if(nearby)layer(group,'Carbon plume',copies(14+Math.round(43*density)),dust,2)
  return (t,wx=0,wz=0)=>{
    const p=update(t,wx,wz)
    const alpha=r.loop?1:smooth(p,0,.026)*(1.-smooth(p,.9,.998))
    uniforms.fade.value=variant===3?alpha*smooth(p,.53,.65):alpha
    for(let i=0;i<count;i++){
      const {root,body,controls}=roots[i]
      place(body,variant,i,p,t)
      const birth=variant===4?p-.14*i:p
      const grown=variant===0||r.loop?1:.14+.86*smooth(birth,0,.15)
      const death=variant===3?1.-smooth(p,.634,.72):1
      body.w*=grown
      root.position.set(body.x,body.y,body.z)
      root.scale.setScalar(body.w)
      controls.opacity.value=alpha*death*(variant===4?smooth(birth,0,.07):1)
      root.visible=controls.opacity.value>.001
      if(!i)uniforms.body.value.copy(body)
    }
  }
}
