import * as T from 'three'
import {field,output,arcVertex,arcFragment} from './arc.js'
import {cloudVertex,cloudFragment,chargeVertex,chargeFragment,sphereVertex,sphereFragment,fleckVertex,fleckFragment,metalVertex,metalFragment} from './corona.js'
import {circuit,center} from './circuit.js'
export {electricCatalog} from './catalog.js'

function instances(base,attributes,rows){
  const g=new T.InstancedBufferGeometry().copy(base)
  base.dispose()
  g.instanceCount=rows.length
  attributes.forEach((name,j)=>{
    const data=new Float32Array(4*rows.length)
    for(let i=0;i<rows.length;i++)data.set(rows[i].slice(j*4,j*4+4),i*4)
    g.setAttribute(name,new T.InstancedBufferAttribute(data,4))
  })
  return g
}
export function electric(group,r){
  const k=r.variant,period=r.duration
  const lod=r.quality==='eco'?Math.max(2,r.lod|0):r.lod|0
  const {paths,poles,hits}=circuit(k)
  const u=value=>({value}),[deep,mid,tip]=r.colors.map(c=>u(new T.Color(c)))
  const uniforms={t:u(0),age:u(0),k:u(k),period:u(period),seed:u((r.seed??r.id)%293),
    volt:u((r.voltage??1)*(r.style==='natural'?.81:1)),stroke:u(r.width??1),chaos:u(r.turbulence??1),
    breeze:u(new T.Vector2()),endFade:u(1),charge:u(0),deep,mid,tip}
  function draw(name,geometry,vs,fs,order,add=true){
    const material=new T.ShaderMaterial({uniforms,transparent:true,side:T.DoubleSide,forceSinglePass:true,
      depthWrite:false,blending:add?T.AdditiveBlending:T.NormalBlending,
      vertexShader:field+vs,fragmentShader:field+output+fs})
    const mesh=new T.Mesh(geometry,material)
    mesh.name=name;mesh.renderOrder=order;mesh.frustumCulled=false;group.add(mesh)
    return mesh
  }
  const lines=[],flares=[],flecks=[]
  const detail=[1,.72,.51,.28][lod]
  const forks=Math.max(0,Math.round((r.branches??7)*detail))
  const density=(r.density??1)*detail
  paths.forEach(({a,b,from,to,off,w,m,i,n},j)=>{
    const path=[...a,from,...b,to,off,w,m,i,n,31.7*j+7]
    lines.push([...path,0,0])
    if(m===9)return
    for(let l=j;l<forks*(paths.length>1?2:1);l+=paths.length){
      lines.push([...path,l+1,0])
      if(lod<2&&l%2===0)lines.push([...path,l+1,1])
    }
  })
  const plane=n=>new T.PlaneGeometry(2,2,n||1,1)
  if(k===0){
    const rows=[]
    for(let j=0;j<Math.ceil(detail*23);j++){
      const a=(.391*j)%1,b=(.618*j)%1
      rows.push([(a-.5)*6.23,5.99+.36*Math.cos(j*2.7),1.79*(b-.5),1.07+.56*b,a,b,0,0])
    }
    draw('Thunderhead',instances(plane(),['first','last'],rows),cloudVertex,cloudFragment,2,false)
  }
  draw('Leader paths and corona',instances(plane([119,88,57,35][lod]),['first','last','target','branch'],lines),arcVertex,arcFragment,5)
  function sparks(p,t,n,continuous){
    for(let j=0;j<n;j++)flecks.push([...p,t,.46+.48*((j*.618)%1),flecks.length+1,+continuous,0])
  }
  for(const {p,size,on,off} of poles)flares.push([...p,size,on,off,0,flares.length])
  for(const {at,point,power} of hits){
    flares.push([...point,power,at,1,1,flares.length])
    if(point[1]<.5)flares.push([point[0],.122,point[2],power*1.31,at,1,2,flares.length])
    sparks(point,at,Math.floor(214*density*power),false)
  }
  if(!hits.length)sparks(center,0,Math.ceil(174*density),true)
  if(flares.length)draw('Terminal light and scorch',instances(plane(),['first','last'],flares),chargeVertex,chargeFragment,6)
  if(flecks.length)draw('Ion spray',instances(plane(),['first','last'],flecks),fleckVertex,fleckFragment,7)
  if([10,11,17].includes(k))draw('Charged dielectric',new T.SphereGeometry(1,Math.ceil(60*detail),Math.ceil(34*detail)),sphereVertex,sphereFragment,4)
  if(k===8){
    const column=new T.CylinderGeometry(.31,.38,3.37,Math.ceil(48*detail)).translate(0,1.71,0)
    const cap=new T.TorusGeometry(.74,.218,14,Math.ceil(62*detail)).rotateX(Math.PI*.5).translate(0,3.44,0)
    draw('Insulated coil',column,metalVertex,metalFragment,2,false)
    draw('Toroidal electrode',cap,metalVertex,metalFragment,3,false)
  }
  if(k===16)for(const d of [-1,1]){
    const rail=new T.CylinderGeometry(.041,.059,5.55,14).rotateZ(-d*Math.atan(.33)).translate(d*1.33,2.64,0)
    draw('Diverging electrode',rail,metalVertex,metalFragment,3,false)
  }
  const ease=T.MathUtils.smoothstep
  return (time,x=0,z=0)=>{
    const p=r.loop?(time/period)%1:Math.max(0,Math.min(1,time/period))
    uniforms.t.value=p*period;uniforms.age.value=p
    uniforms.breeze.value.set(x,z)
    uniforms.charge.value=r.loop?.64+.31*Math.cos(p*Math.PI*4):ease(p,0,.33)*(1-ease(p,k===17?.36:.54,k===17?.61:.82))
    uniforms.endFade.value=r.loop?1:ease(p,0,.117)*(1-ease(p,.82,1))
  }
}
