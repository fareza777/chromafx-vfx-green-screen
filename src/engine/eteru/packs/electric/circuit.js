import {chain,contactsFor} from './catalog.js'

const {sin,cos,PI}=Math,tau=2*PI
export const ring=(angle,d,y)=>[cos(angle)*d,y,sin(angle)*d]
export const center=[0,2.65,0]
export function circuit(k){
  const paths=[],poles=[],hits=contactsFor(k)
  function path(a,b,from=0,to=0,off=1,w=1,m=0,i=0,n=1){
    paths.push({a,b,from,to,off,w,m,i,n})
  }
  function pole(p,size,on=0,off=1){poles.push({p,size,on,off})}
  const up=[0,5.87,0],low=[0,.17,0]
  if(k===0||k===2||k===18){
    hits.forEach(({point,at},i)=>{
      const x=point[0]+(k===2?.78:.48*sin(i*9.34))
      const a=[x,5.94,-.34]
      const life=k===18?.175:k===0?.225:.39
      path(a,point,at-(k===18?.115:k===0?.123:.20),at,at+life,1.35)
      pole(a,k===18?.41:.66,Math.max(0,at-.25),at+life)
    })
  }
  if(k===1||k===5||k===6||k===9){
    const x=k===9?.67:3.57
    const a=k===1?up:[-x,k===9?2.4:2.52,0],b=k===1?low:[x,a[1],0]
    const beam=k===6
    pole(a,beam?.65:.27);pole(b,.23)
    path(a,b,beam?.39:k===9?.16:0,beam?.55:k===9?.32:0,k===9?.81:beam?.86:1,beam?1.54:1)
    if(beam)for(let i=0;i<3;i++)path(a,b,.42,.55,.81,.62,8,i,3)
  }
  if(k===3||k===14){
    const top=[.17,3.54,.18]
    const pivot=k===3?[.12,2.32,0]:top
    path(k===3?low:up,pivot,.18,k===3?.36:.31,.83,1.27)
    for(let i=0;i<(k===3?3:5);i++){
      const point=k===3?[(i-1)*2.6,5.78-.33*i,sin(i*3.94)]:hits[i].point
      const end=k===3?.59+.027*i:hits[i].at
      path(pivot,point,k===3?.36:.31,end,.83,.88)
      if(k===3)pole(point,.37,end-.04,.88)
    }
    pole(k===3?low:up,.44,0,.81)
  }
  if(k===4){
    pole(low,.39);pole(up,.39)
    for(let i=0;i<2;i++)path(low,up,0,0,1,.95,1,i,2)
  }
  if(k===7){
    chain.forEach((v,i)=>{
      pole(v,.4,i===0?0:.14+i*.13,.96)
      if(i)path(chain[i-1],v,.22+.13*(i-1),hits[i-1].at,.94,.98)
    })
  }
  if(k===8){
    const cap=[0,3.52,0]
    pole(cap,.83)
    for(let i=0;i<7;i++)path(cap,ring(i*tau/7,3.31,2.39+2.06*sin(i*1.41)),0,0,1,.83,0,i,7)
    path(low,cap,0,0,1,.49,9)
  }
  if(k===10){
    pole(center,.97,0,.8)
    for(let i=0;i<6;i++){
      const a=tau*i/6
      const p=[2.6*cos(a),2.65+2.42*sin(a),.9*cos(i*4.32)]
      pole(p,.32,0,.72)
      path(p,center,.17+i*.017,.43,.65,.6)
    }
    for(let i=0;i<13;i++){
      const a=tau*i/13
      path(center,[4.11*cos(a),2.65+2.48*sin(a),1.81*sin(i*4.65)],.54,.63,.94,.91)
    }
  }
  if(k===11){
    pole(center,.72)
    for(let i=0;i<8;i++)path(center,center,0,0,1,.67,2,i,8)
    for(let i=0;i<4;i++)path(center,ring(i*tau/4,3.11,2.52+1.68*cos(i*3.1)),0,0,1,.54,0,i,4)
  }
  if(k===12)for(let i=0;i<7;i++)path(low,up,0,0,1,.74,3,i,7)
  if(k===13){
    pole(low,.73,.01,.68)
    for(let i=0;i<10;i++)path(low,ring(i*tau/10,3.5+.81*sin(i*2.7),.12),.17,.54+.08*sin(i),.98,.67,0,i,10)
  }
  if(k===15){
    for(let i=0;i<8;i++)path(ring(i*tau/8,2.38,.29),ring(i*tau/8,2.38,4.76),0,0,1,.57)
    for(let i=0;i<2;i++)path([0,i?.29:4.76,0],center,0,0,1,.81,4,i,2)
  }
  if(k===16)path(low,up,0,0,1,1.22,5)
  if(k===17){
    pole([0,.44,0],.72,0,.65)
    for(let i=0;i<3;i++)path(low,up,.36,.36,.96,.83,6,i,3)
  }
  if(k===19)for(let i=0;i<4;i++)path(low,up,0,0,1,.72,7,i,4)
  return {paths,poles,hits}
}
