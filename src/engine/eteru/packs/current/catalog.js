// Canonical events are in seconds. Motion, labels, light and camera use the
// same normalized markers, so the two pulses stay separated after retiming.
export const firstHit=7.29, secondHit=7.85
const takes=[
  ['Heart of the Tide','Two koi lift water ribbons from a whirlpool. Their wakes wind around a pearl, then fall with it. The splash folds back into the same current.','021a3d 008dae ccfcff',10.4,[[0,'Whirlpool'],[1.23,'Lift'],[2.62,'Weave'],[3.54,'High turn'],[4.59,'Gathering'],[6.1,'Pearl'],[6.88,'Plunge'],[firstHit,'Cavity'],[secondHit,'Rebound'],[8.91,'Return']],[6.88,firstHit,secondHit]],
  ['Estuary Gate','Two entwined currents form a suspended arch. Foam peels off its crest and dissolves into spray.','042338 248a95 d6fff9',6.5,[[0,'Arch'],[1.625,'Weave'],[3.25,'Plait'],[4.875,'Release']]],
  ['Eye of the Deep','Three breaking crests circle the eye of a vortex, revealing caustic patterns underneath.','052044 2672ad d7efff',7.2,[[0,'First crest'],[2.4,'Second crest'],[4.8,'Third crest']]],
  ['Weight of a Drop','A silver droplet condenses in midair. After the first splash, the pressure lifts fragments of stone.','071c36 607eb7 f5f8ff',5.2,[[0,'Gathering'],[1.31,'Suspension'],[1.76,'Fall'],[2.09,'Impact'],[2.65,'Rupture'],[3.68,'Rubble']],[1.76,2.09,2.65]],
  ['Lagoon Knot','Turquoise ribbons pass each other at three different heights. The outer current trails a braid of fine spray.','002b37 199c96 f9ffe3',7,[[0,'Bend'],[1.75,'Interlace'],[3.5,'Narrows'],[5.25,'Return']]],
  ['Squall Crown','A ragged chalice erupts from still water. A second impulse lifts six streams above the first wave.','051d34 347f98 d7fff9',3.65,[[0,'Tension'],[.24,'Surface break'],[.72,'Crown'],[1.23,'Apex'],[2.18,'Rain']],[.1,.24,.72]]
]
export function currentCatalog(){
  return takes.map(([short,name,palette,duration,timeline,timing],variant)=>{
    const phases=timeline.map(([at,label])=>[at/duration,label])
    const entry={
      id:4767+variant,cat:56,kind:'current',variant,short,name,
      colors:palette.split(' ').map(hex=>'#'+hex),duration,size:1,energy:1,loop:!timing,
      mods:[],element:'Water',scaleTag:'epic',inspiration:'Water Choreography',
      phases,contacts:[]
    }
    if(timing){
      const [launch,hit,wave]=timing.map(at=>at/duration)
      entry.cine={rig:'current',launch,hit,wave,origin:[0,variant===5?.45:2.55,0],focus:[0,.66,0]}
      entry.contacts=[
        {at:hit,type:'splash',power:variant===5?.73:.89,span:.3,x:0,y:-1},
        {at:wave,type:variant===5?'wave':'quake',power:variant===5?.83:1.04,span:.44,x:.08,y:.91}
      ]
    }
    return entry
  })
}
