import {MathUtils} from 'three'
import {firstHit,secondHit} from './catalog.js'

const {sin,cos,min,max,exp,PI}=Math
const TAU=2*PI
const ease=MathUtils.smoothstep
const ramp=(t,a,b)=>min(1,max(0,(t-a)/(b-a)))
const gate=(t,a,b,c,d)=>ease(t,a,b)*(1-ease(t,c,d))
export function animate(u,r,t,wx,wz){
  const k=r.variant,p=r.loop?(t/r.duration)%1:min(1,t/r.duration)
  const sec=p*r.duration,b=k===0?p*TAU*3:r.loop?p*TAU*(k===2?2:1):sec*1.76
  const hit=k===0?firstHit:k===3?2.09:k===5?.24:100
  const wave=k===0?secondHit:k===3?2.65:k===5?.72:100
  const f=sec-hit,g=sec-wave
  u.seconds.value=sec;u.phase.value=p;u.beat.value=b
  u.breeze.value.set(wx,wz)
  let arch=0,spiral=0,form=0,fall=1,force=1,scale=1,rise=1,gleam=0
  if(k===0){
    const q=u.seed.value
    u.orbit.value.set(.31*sin(q*16.8),cos(q*8.21)<0?-1:1,1+.11*sin(q*3.1),1+.14*cos(q*2.7))
    // The undertow never stops. Follow the same two wakes back out of the spray.
    const visible=r.repeat?1:gate(sec,0,.4,9.54,10.4)
    arch=visible*(1-gate(sec,6.91,7.56,8.18,9.52))
    spiral=visible*(1-.38*gate(sec,1.25,3.62,6.9,8.97))
    scale=gate(sec,1.15,3.51,4.05,6.65)
    rise=gate(sec,4.11,6.53,7.02,7.63)
    u.wet.value=visible
  }else if(k===1||k===4){
    arch=1
    u.orbit.value.set(PI*.5+.37*sin(b),1.31+.183*cos(b),2.88+.12*sin(2*b),5.24+.52*cos(2*b))
  }else if(k===2){
    spiral=1
    scale=.97+.06*sin(b)
    rise=1.48+.38*cos(b)
  }
  if(k===0||k===3){
    fall=ramp(f,k===0?-.41:-.33,0)**2
    form=ease(f,k===0?-2.41:-2.09,k===0?-.79:-.78)
    gleam=gate(f,k===0?-1.91:-2.09,-.71,-.54,-.09)*.60+.34*form*(1-ease(f,-.05,.05))
  }
  const drop=form*(1-ease(f,-.02,k===0?.17:.061))
  const blow=gate(f,-.001,.039,.41,.98)
  const surge=gate(g,-.001,.051,k===5?1.06:.84,k===5?2.12:1.75)
  const jets=k===5?gate(g,-.001,.04,1.72,2.85):gate(g,-.001,.04,1.31,2.27)
  if(f>=0)gleam+=1.13*exp(-f*13.)
  if(g>=0)gleam+=1.21*exp(-g*10.)
  u.stage.value.set(force,spiral,scale,rise)
  u.surge.value.set(f,g,fall,form)
  u.lumens.value=gleam
  if(k!==0)u.wet.value=r.loop?.84:gate(p,0,.039,.84,1)
  return [arch,spiral,drop,blow,surge,jets]
}
