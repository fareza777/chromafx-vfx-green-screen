import * as T from 'three'
import {sculpt,roughBody} from '../../shared/sculpt.js'

const {sin,cos,PI,max,min}=Math
const smooth=T.MathUtils.smoothstep

// The two compressing fronts meet on the contact plane, then shed their crust.
export function impactBodies(group,r,flavor){
  const {start,batch,fine,glow,shade}=sculpt(group,r)
  const crystal=flavor===1||flavor===9,flow=flavor===6||flavor===11
  const heavy=flavor===7||flavor===5||flavor===9
  const mineral=crystal?'jewel':heavy?'basalt':'plasma'
  const mass=batch(roughBody(fine?5:2,r.seed,crystal?.23:.103),mineral,45)
  const shell=batch(roughBody(1,r.id,.24),heavy?'dark':'basalt',180)
  const chips=batch(new T.OctahedronGeometry(1),'light',520)
  const n=fine?64:26
  const orbit=[.43,1.3,-1.23,2.77,.02,-2.16,-.54,.18,2.16,.83,-1.64,.67][flavor]
  const count=fine?220:70
  function begin(t,p){
    start(t,p);mass.begin();shell.begin();chips.begin()
  }
  function moons(p,t,hit){
    begin(t,p)
    const u=min(1,p/hit),travel=1-u**(heavy?2.75:1.88)
    const dt=p-hit,breakup=smooth(dt,0,.142)
    const swell=smooth(u,0,.39),squeeze=smooth(dt,-.022,.052)*(1-breakup)
    const dy=(flow?.47:1.08)*sin(orbit*travel)*travel
    for(const d of [-1,1]){
      const raw=(1.03+d*.136)*(.48+.52*swell)
      const radius=raw*(1-breakup),width=radius*(1-.63*squeeze)
      const x=d*(width+(3.67-raw)*travel),y=2.6+d*dy,z=d*travel*(1.21*cos(orbit)+.77*sin(orbit*u*2))
      const elongate=radius*(1+.36*squeeze)
      mass.add(x,y,z,width,elongate,elongate,t*d*.62,0,0)
      glow.add(x,y,z-.43,radius*3.1)
      shade.add(x,.055,z,radius*3.5,radius*2.7,1,-PI/2)
      for(let j=0;j<n;j++){
        const a=j*2.39996+d*t*(flow?1.67:.72)
        const h=1-2*(j+.5)/n,l=Math.sqrt(1-h*h)
        const v=1+.22*sin(j*13.47+t*2)+.066*cos(t*5+j)
        const fly=max(0,dt+.016*cos(8*j))
        const f=fly*(5+14*(.5+.5*sin(j*4.43)))
        const size=(.081+.084*(1+sin(j*3.82)))*(1-smooth(fly,.13,.36))
        const bx=x+d*h*width*v+sin(j*3.31)*f*.62
        const by=max(.07,y+cos(a)*l*elongate*v+cos(j*3.87)*f-17*fly*fly)
        const bz=z+sin(a)*l*elongate*v+sin(j*3.87)*f
        if(heavy||j%3) shell.add(bx,by,bz,size*.81,size*(crystal?1.92:.77),size*.55,t+j,a,j)
        if(heavy||crystal||j%5===0)chips.add(bx,by,bz,.021,size*(crystal?1.93:1.24),.029,t+j,a,j)
      }
      for(let j=0;j<count;j++){
        const f=j/count,a=2.4*j+t*d*1.1
        const spread=(.4+.37*sin(17*j))*f
        const l=(1.12+spread+.18*cos(t*2+j))*radius
        const s=(.009+.007*sin(18*j))*swell*(1-breakup)
        const wake=travel*f*f*3.1
        chips.add(x+d*(.36+sin(j*3.1)*.64)*width+d*wake,y+l*cos(a)+d*wake*dy*.2,z+l*sin(a),s*(1+f*3.3),s,s,0,0,.37*sin(a))
      }
    }
    const sweep=smooth(dt,-.088,.016)*(1-smooth(dt,.018,.148))
    glow.add(0,2.6,.68,.59*sweep,4.87*sweep,.2)
    for(let i=0;i<32;i++){
      const a=i*2.4,d=sweep*(.53+.66*sin(27*i)+smooth(dt,.0,.12)*2.1)
      chips.add(.14*cos(3*i),2.6+d*sin(a),d*cos(a),.018*sweep,.21*sweep,.018,a-PI/2)
    }
  }
  function fall(i,x,s,q,dir){
    const u=min(x,1),v=1-u,angle=orbit+i*2.4
    const cross=flavor===2||flavor===8||flavor===10
    const drift=cross?4.6*sin(angle):dir*(1.1+2.6*s[2])
    const arc=sin(u*PI)*(flow?1.84:heavy?.24:.81)
    return [q[0]+v*drift+cos(angle+u*orbit)*arc,q[1]+(1-u**(heavy?2.15:1.48))*(5.7+s[3]*1.87),
      q[2]+v*(s[1]-.5)*5+sin(angle+u*orbit)*arc]
  }
  function stone(pos,size,t,i){
    mass.add(...pos,size,size*(crystal?1.69:.92),size*.92,t+i,.41*i,crystal?.44:t*.7+i)
    glow.add(...pos,size*3.06)
    shade.add(pos[0],.04,pos[2],size*4,size*3,1,-PI/2)
  }
  return {begin,moons,fall,stone}
}
