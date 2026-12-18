import * as T from 'three'
import {sculpt,roughBody} from './sculpt.js'

// Radial slabs pivot out of the ground, exposing a hot seam before they settle.
export function fractureBed(group,r){
  const {start,batch,fine,glow,shade}=sculpt(group,r)
  const n=fine?63:26
  const slabs=batch(roughBody(0,r.id,.27),'dark',n)
  const fissures=batch(new T.OctahedronGeometry(1),'plasma',n)
  const spray=batch(roughBody(0,r.seed,.28),'basalt',n)
  const {cos,sin,PI}=Math
  return (age,p,x,z,scale)=>{
    start(age,p);slabs.begin();fissures.begin();spray.begin()
    if(age<0)return
    const radius=scale*(1-Math.exp(-age*8.6))
    const heat=1-T.MathUtils.smoothstep(age,.24,1.93)
    shade.add(x,.048,z,7*radius,6*radius,1,-PI/2)
    glow.add(x,.11,z,4*radius*heat,4*radius*heat,1,-PI/2)
    for(let i=0;i<n;i++){
      const a=i*2.39996+r.seed*.27
      const k=.5+.5*sin(37.1*i+r.seed),d=radius*(.54+k*1.77)
      const lift=age*6*Math.exp(-age*5)
      const size=(.32+.14*cos(i*83))*radius
      const tilt=(.15+.72*lift)*sin(i*53.41)
      const u=x+d*cos(a),v=z+d*sin(a)
      slabs.add(u,.06+size*(.32+lift),v,size*1.52,size*.68,size,i*.18,-a,tilt)
      fissures.add(u,.089,v,size*2.5,size*.31*heat,size*.47,0,-a,.05)
      const h=age*(3+5*k-7.5*age)
      if(h>0)spray.add(x+(d+age*2.1)*cos(a),h*scale,z+(d+age*2.1)*sin(a),size*.33,size*.48,size*.53,a+age*7,i,age*4)
    }
  }
}
