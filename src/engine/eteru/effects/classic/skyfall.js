import * as T from 'three'
import {sculpt,roughBody} from '../../shared/sculpt.js'
import {fractureBed} from '../../shared/fractureBed.js'

const {sin,cos,PI,max,min}=Math
const smooth=T.MathUtils.smoothstep
const fract=x=>x-Math.floor(x)
export function skyfall(group,r){
  const {start,batch,fine,glow,shade}=sculpt(group,r)
  const id=r.id,ice=id===464||id===463,star=id===662||id===82,rock=id===372||id===555
  const spread=id===410||star||id===555||id===652
  const n=spread?max(4,Math.round((star?17:11)*min(1,r.density))):1
  const bed=fractureBed(group,r)
  const core=batch(roughBody(ice?1:fine?6:2,r.seed,rock?.26:.18),ice?'jewel':star?'plasma':'basalt',n)
  const splinters=batch(roughBody(0,r.seed,.28),ice?'jewel':rock?'dark':'basalt',n*28)
  const sparks=batch(new T.OctahedronGeometry(1),'light',fine?920:290)
  const ember=batch(roughBody(0,r.seed,.21),'plasma',fine?390:142)
  const num=fine?Math.floor(765/n):Math.floor(260/n)
  const rand=i=>fract(sin(i*12.33+r.seed*37.711)*6712.815)
  const wind=id===373?-4.21:id===372?3.7:star?4.7:ice?-1.35:rock?.62:2.4
  const routes=Array.from({length:n},(_,i)=>{
    const a=rand(i)*2*PI,k=rand(i+41)
    const x=i===0?0:star?(k-.5)*8:cos(a)*(1+2.6*k)
    const z=i===0?0:sin(a)*2.1
    const radius=spread?(star?.067:.143)+rand(i+14)*.23:id===411?.96:ice?.71:.8
    return {x,z,radius,slant:wind+(spread?(rand(i+25)-.5)*(id===410?5.7:1.6):0),a,
      hit:i===0?.41:id===652&&i<3?[.41,.174,.792][i]:.18+.63*rand(i*3+17)}
  })
  return (time,wx,wz)=>{
    const p=fract(time/r.duration)
    start(time,p);core.begin();splinters.begin();sparks.begin();ember.begin()
    bed((p-.41)*r.duration,p,0,0,spread?.53:1.22)
    for(let i=0;i<n;i++){
      const path=routes[i],{x,z,a,radius,hit,slant}=path
      const age=p-hit,u=1+age/(spread?.36:.41)
      if(u<=0||age>.35)continue
      const v=min(1,u),f=1-v**(star?1.1:1.73),m=sin(v*PI)
      const h=5.81+.62*sin(a),side=id===652?sin(v*6+a)*2:rock?-.4:ice?.26:1.05
      const radiusNow=radius*smooth(u,0,.136)*(1-smooth(age,0,.072))
      const px=x-f*slant+side*m+.025*wx*m
      const py=radiusNow*.77+h*f+(id===372?1.24*m:0)
      const pz=z+f*(1+sin(a)*2)+.32*m*cos(a)+wz*.05*m
      const tilt=Math.atan2(slant,h)
      core.add(px,py,pz,radiusNow,radiusNow*(id===463?2.45:ice?1.38:1),radiusNow,ice?.22:time*2.7,a+time,ice?tilt:time)
      shade.add(x,.055,z,radius*6*smooth(v,.39,1),radius*4,1,-PI/2)
      glow.add(px,py,pz-.27,radiusNow*(rock?1.6:4.7))
      if(age>=0){
        const blast=1-smooth(age,0,.27)
        glow.add(x,.21,z,radius*8*blast,2.1*radius*blast,1)
      }
      for(let j=0;j<num;j++){
        const w=j*2.39996+a,k=fract(73.117*sin(j*36.743+a))
        const b=fract(time*(rock?1.24:2.3)+k*17)
        if(age>0){
          const q=age/.35,d=radius*(.37+(3.3+2.7*k)*q)
          const y=radius*max(.01,q*(4+9*fract(w)-12*q))
          const s=.027*(1-q)*(.57+k)
          sparks.add(x+d*cos(w),y,z+d*sin(w),s,s*(1+3*k),s,j,w,w)
          continue
        }
        const rad=radiusNow*(.68+.37*sin(w*11)+.54*b)
        const phi=w+time*2.1+sin(11*b+3*w)*.39*r.turbulence
        const lag=b*(star?3.4:rock?1.34:ice?2.82:4.32)
        const tx=px-lag*slant/h+cos(phi)*rad+b*.06*wx
        const ty=py+lag+radiusNow*.43*sin(phi*4)
        const tz=pz+sin(phi)*rad+b*.06*wz
        const width=(1-b)*(.013+.022*k)*(spread?.65:1)
        sparks.add(tx,ty,tz,width,width*(2+8*k),width,.12*sin(w),0,tilt+.098*sin(phi))
        if(j%3===0&&!rock){
          const size=(.083+.132*k)*(1-b)*radiusNow
          ember.add(tx,ty,tz,size,size*(ice?5.16:3.17),size,.1*cos(w),0,tilt+.145*sin(w+time))
        }
        if(j<26&&!star){
          const s=radiusNow*(.07+k*.14)
          splinters.add(px+cos(w)*radiusNow,py+(k-.22)*radiusNow*1.74,pz+sin(w)*radiusNow,s,s*(ice?4.6:1.32),s,time,w,tilt+.43*sin(w))
        }
      }
    }
  }
}
