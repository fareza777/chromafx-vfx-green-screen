// Event positions live on the same normalized local clock as the shaders.
// Durations below describe the decay of the response, in seconds.
export function waterEvents(s){
  if(s.main===false||s.shieldMode==='still')return []
  const {kind,id,variant}=s
  const event=(at,type,power,span,x=0,y=0)=>({at,type,power,span,x,y})
  if(kind==='tide'){
    switch(variant){
      // A pressure pulse at the point of maximum upward speed.
      case 2:return [event(.16,'splash',.48,.37,0,.91)]
      // Split, then a staggered impact as the outer columns hit the sea.
      case 3:return [event(.46,'impact',.61,.27,.39,-.54),event(.745,'quake',1.04,.46,-.15,-1)]
      case 4:return [event(.107,'splash',.65,.3,0,.93),event(.789,'splash',.32,.29,.12,-.7)]
      // The leading lip traverses the barrel from the back to the front.
      case 5:return [event(.49,'wave',.36,.63,.94,.18),event(.665,'splash',.52,.47,.69,-.74)]
      // The centre of the cutting edge crosses local z=0 at phase .48.
      case 6:return [event(.48,'cut',.66,.25,.84,.48)]
      default:return []
    }
  }
  if(kind==='biome'||kind==='tempest'||kind==='duel'){
    // Sustained forms hold the pose and move continuously. Growing plants,
    // restorative spells and protective fields carry no discrete contact.
    if(s.loop||!s.cues)return []
    if(kind==='biome'&&[2901,2904,2907,2908,2910,2920,2921,2923,2927,2929,2940,2954,2970,2974,2975,2976,2977,2979,2981,2987,2993,2996,3000].includes(id))return []
    if(kind==='tempest'&&[3902,3909,3911,3917,3929,3961,3962,3963,3965,3966,3970,3974,3977,3985,3996].includes(id))return []
    const cues=s.cues.split(' ').map(item=>item.split(':'))
    const events=[]
    const direction=(at,type,power,span,angle)=>{
      const a=angle*Math.PI/180
      events.push(event(at,type,power,span,Math.cos(a),Math.sin(a)))
    }
    const mass=s.scaleTag==='epic'?1.13:s.scaleTag==='small'?.76:.94
    // Measured arrival fractions include the angular spread of the emitters.
    // For example, ballistic fronts travel 1.52 path lengths per cue and
    // reach the ground after ~.11 + .89/1.52 of the cue has elapsed.
    const arrival={
      crash:[.698,'impact',.74,.34,-90],comet:[.698,'impact',.83,.41,-56],
      crush:[.21,'quake',.66,.39,-87],fissure:[.315,'quake',.44,.36,9],
      tremor:[.315,'quake',.34,.3,-9],jaws:[.587,'impact',.39,.18,-90],
      burst:[.229,'blast',.77,.35,89],flare:[.223,'blast',.5,.28,66],
      bolt:[.296,'impact',.46,.21,90],cross:[.31,'cut',.49,.18,29],
      cut:[.31,'cut',.49,.21,31],sabre:[.309,'cut',.38,.19,11],
      claw:[.31,'cut',.32,.2,-151],axe:[.312,'cut',.54,.23,-65],
      parry:[.31,'impact',.39,.15,-52],counter:[.31,'cut',.38,.2,16],
      lance:[.315,'cut',.34,.16,0],auger:[.323,'impact',.38,.22,0],
      pressure:[.398,'wave',.44,.38,16],slug:[.403,'impact',.36,.2,0]
    }
    if(kind==='duel')direction(.444,'impact',mass*(/[hab]/.test(s.arms)?.92:.63),.24,s.tilt||0)
    if(kind==='tempest'&&cues.some(([key])=>arrival[key]))
      direction(.43,'blast',mass*.36,.21,s.tilt||0)
    for(const [key,start,end,,rotation] of cues){
      if(!arrival[key])continue
      const [fraction,type,power,span,angle]=arrival[key]
      const at=(+start+(end-start)*fraction)*.01
      direction(at,type,mass*power,span,angle+(+rotation||0))
    }
    // A physical contact and its luminous echo must not double the impulse.
    const kept=[]
    for(const e of events.sort((a,b)=>b.power-a.power)){
      if(kept.every(other=>Math.abs(other.at-e.at)*s.duration>.29))kept.push(e)
      if(kept.length===3)break
    }
    return kept.sort((a,b)=>a.at-b.at)
  }
  const classic=s.style==='stylized'||(s.style==='toon'||s.style==='cartoon')
  if(kind==='wave'){
    // River beds and low-amplitude ambient currents have no breaking front.
    if([39,159,161,181,185,191,192,414,691,745,725].includes(id))return []
    const epic=[475,476,560,596,603,957,963].includes(id)
    const power=epic?1.06:id===163?.19:id===165?.56:.44
    // Classic's moving sheet crosses x=0 just before mid-cycle. Cinema's
    // curve peaks at .49 and plunges at .68 at the centre of the frame.
    if(classic)return [event(.44,'wave',power,.43,.98,.18)]
    return [event(.49,'wave',power*.68,.55,-.33,.75),event(.68,epic?'impact':'splash',power,.49,.42,-.86)]
  }
  if(kind==='splash'){
    if([301,302,303,309,310,323].includes(id))return [event(.12,'cut',id===302?.53:.3,.18,.93,.29)]
    if(![44,154,162,340,384,430,606].includes(id))return []
    const heavy=id===606||id===162
    const impact=event(.09,id===606?'blast':'splash',heavy?.7:id===154?.2:.43,.32,.1,.96)
    return heavy?[impact,event(classic?.78:.836,'splash',.28,.19,.33,-.74)]:[impact]
  }
  // Existing one-shots have a 3.8% attack envelope in the engine.
  if(kind==='ripple'&&[350,516,541,546,780,966].includes(id))return [event(.085,'wave',id===966?.57:.33,.31,.23,.68)]
  if(kind==='fountain'&&!s.loop&&[195,342,413,956].includes(id))return [event(.057,'blast',id===956?.84:.43,.36,.19,.87)]
  if(kind==='waterfall'&&id===179)return [event(.058,'splash',.54,.44,.2,.9)]
  return []
}
