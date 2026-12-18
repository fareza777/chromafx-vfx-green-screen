// Normalized effect-local time. These schedules are also consumed by the GPU
// effect builders. Speed, repeats and camera-space transforms belong to the director.
const stages={
  pyre:[[0,.392],[.126,.463],[.29,.49],[.531,.469]],
  ritual:[[0,.516],[.185,.553],[.387,.505],[.627,.373]],
  mythos:[[0,.435],[.155,.485],[.338,.517],[.579,.421]]
}
export const spellSchedule=kind=>stages[kind]||stages.mythos
export function pyreHold(variant){
  return variant>=50&&variant<=59?[.365+.017*(variant-50),.21]:null
}
export const chainDelay=.23
export const gateContact=.55

// [local age, impulse family, amplitude, decay seconds, horizontal, vertical]
const accents={
  // A ribbon head reaches its endpoint when 1.12 * smoothstep(0,.48,q) = 1.
  meteor:[.39,'impact',1.04,.34,-.68,-.89],
  bolt:[.39,'impact',.58,.2,0,-1],
  jet:[.39,'impact',.39,.18,0,-1],
  cannon:[.39,'blast',.96,.29,.12,-.45],
  bladeRain:[.5,'impact',.67,.26,.12,-.91],
  detonate:[.13,'blast',1.29,.48,.12,.48],
  burst:[.16,'blast',.72,.29,0,.7],
  blast:[.19,'blast',.68,.22,.21,.63],
  rupture:[.14,'impact',.53,.22,.36,.24],
  shock:[.19,'wave',.52,.32,0,-.7],
  wavefront:[.32,'wave',.48,.29,0,.48],
  teeth:[.13,'quake',.42,.34,0,.86],
  prongs:[.31,'cut',.56,.16,.29,-.88],
  scythe:[.3,'cut',.42,.14,-.96,-.24],
  sweep:[.24,'cut',.51,.17,1,.08]
}
function event(at,type,power,span,x=0,y=0){
  return {at,type,power,span,x,y}
}
const heavy=new Set([49,217,221,377,381,382,402,416,418,506,617,653,797,854,884,968])
const quietMagic=new Set([3203,3207,3217,3220,3227,3235,3259,3261,3264,3269,3277,3294,3298,3635,3636,3653,3664,4212,4213,4217,4221,4228,4229,4242,4245,4247,4248,4249,4250,4263,4267])
const quietBursts=new Set([305,330,337,488,629,646,696,707,730,736,743,755,826,875,879,950,983,996])
const steel=new Set([299,311,314,316,339,344,523])
const hardFlights=new Set(['lance','zig','bite','spear','drill','rake','cut','chain','refract'])
const landings={
  crater:['quake',1.02,.46],wall:['quake',.81,.36],lava:['blast',.97,.41],
  cuts:['cut',.67,.22],rift:['cut',.78,.31],cross:['impact',.65,.27],
  prison:['impact',.58,.25],fence:['impact',.51,.17],wave:['splash',.43,.31],
  shard:['impact',.44,.24],crown:['impact',.53,.21],net:['impact',.38,.18]
}
function gateEvents(s){
  const hit=landings[s.impact]
  if(!hit||(!hardFlights.has(s.flight)&&!['crater','wall','lava','wave','cuts'].includes(s.impact)))return []
  const [type,power,span]=hit
  const side=s.flight==='rake'?Math.sin(gateContact*15):s.flight==='bite'?-.5:type==='cut'?.86:.08
  const out=[event(gateContact,type,power,span,side,-.72)]
  // The rising spires / caldera finish their growth at .65, after the beam lands.
  if((s.impact==='wall'||s.impact==='crater')&&s.duration>=4.8)
    out.push(event(.65,'wave',power*.41,.33,-side*.4,.66))
  return out
}

export function flameEvents(s){
  if(!s||s.main===false||s.loop)return []
  const id=s.id,classic=s.style==='stylized'||(s.style==='toon'||s.style==='cartoon')
  if(s.kind==='babylon')return gateEvents(s)
  if(s.kind==='burst'){
    if(quietBursts.has(id))return []
    const peak=classic?.082:.038
    if(id===418)return [0,1,2].map(i=>event(peak+i*(classic?.15:chainDelay),'blast',[.81,.94,1.08][i],.23,i-1,.61))
    if(heavy.has(id))return [event(peak,id===49?'quake':'blast',id===377?1.31:1.04,.38,.16,.84)]
    return [event(peak,'impact',.46,.17,.31,.52)]
  }
  if(s.kind==='sparks'&&steel.has(id))return [event(classic?.05:.07,'impact',.24,.11,.73,.11)]
  if(s.kind==='dust'&&[27,34,47].includes(id))return [event(.068,'impact',.19,.15,id===34?.92:0,-.74)]
  if(!Object.hasOwn(stages,s.kind)||typeof s.score!=='string')return []
  // Healing, protective fields and utility tricks may use decorative fireworks.
  if((s.score.includes('heal')&&!s.score.includes('detonate')&&id!==3279)||id>=3641&&id<=3650||id>=4231&&id<=4240||quietMagic.has(id))return []
  const pause=s.kind==='pyre'&&pyreHold(s.variant)
  const schedule=stages[s.kind]
  const hits=[]
  for(const [i,cue] of s.score.split(' ').entries()){
    const [start,duration]=schedule[i]
    // A single dominant impulse for simultaneous layers of the same gesture.
    let hit
    for(const key of cue.split('+')){
      if(!Object.hasOwn(accents,key))continue
      if(i===0&&!['meteor','detonate','sweep','prongs'].includes(key))continue
      if(key==='jet'&&!s.score.includes('blast')&&!s.score.includes('burst'))continue
      const [age,type,power,span,x,y]=accents[key]
      let at=start+duration*age
      if(pause&&at>pause[0]){
        const [stop,hold]=pause
        at=stop+hold+(at-stop)*(1-stop-hold)/(1-stop)
      }
      if(!hit||power>hit.power)hit=event(at,type,power,span,x,y)
    }
    if(!hit)continue
    const prev=hits.at(-1)
    if(prev&&(hit.at-prev.at)*s.duration<.29){
      if(prev.power<hit.power)hits[hits.length-1]=hit
    }else hits.push(hit)
  }
  return hits
}
