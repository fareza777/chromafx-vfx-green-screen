// Knots pair an authored phase boundary with its position on the edited roll.
// Endpoints are implicit. Both mappings are monotone and keep the total length.
export function validTiming(timing,score){
  if(!Array.isArray(timing)||!timing.length||timing.length!==score.length-1)return false
  return timing.every((point,i)=>Array.isArray(point)&&point.length===2&&
    point[0]===score[i+1].start&&Number.isFinite(point[1])&&point[1]<1&&
    point[1]-(i?timing[i-1][1]:0)>1e-8&&1-point[1]>1e-8)
}
function map(s,u,axis){
  if(!s.phaseTiming?.length||u<=0||u>=1)return u
  let a=0,b=0
  for(const point of s.phaseTiming){
    const x=point[axis],y=point[1-axis]
    if(u===x)return y
    if(u<x)return b+(y-b)*(u-a)/(x-a)
    a=x;b=y
  }
  return b+(1-b)*(u-a)/(1-a)
}
export const onRoll=(s,p)=>map(s,p,0)
export const inSource=(s,p)=>map(s,p,1)
export function sourceSeconds(s,seconds,rate=s.rate){
  if(!s.phaseTiming?.length||seconds<=0)return seconds
  const total=s.duration/((rate??1)*(s.energy??1))
  const turns=seconds/total
  const n=Math.floor(turns)
  if(n>0&&!(s.repeat??s.loop))return seconds
  return total*(n+inSource(s,turns-n))
}
export function displayedCue(s,at,hz){
  const frames=s.duration*hz
  return onRoll(s,frames?Math.min(1,Math.ceil(at*frames-1e-7)/frames):at)
}
