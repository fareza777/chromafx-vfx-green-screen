// Each entry controls a spatial distribution, a motion law and a thermal ramp.
// Point cues belong to forces at the base, not to light changes in the volume.
const scores=[
  ['Cinder sphere','A black glass shell traps fire while sparks fly from its molten rim.',12.28,'ba0509 ff390c ffc474',false,
    [[0,'Ignition'],[.054,'Burst'],[.098,'Heat wave'],[.23,'Plasma flow'],[.88,'Glass erosion']]],
  ['Noon eclipse','A dark sphere hides a plasma cloud. Prominences rise beyond its edge.',9.2,'b31a05 ff8c1a fff9ba',true,
    [[0,'Perigee'],[.25,'Ascent'],[.5,'Apogee'],[.75,'Descent']]],
  ['Twin white dwarfs','Two ice blue stars follow a tightening mutual orbit.',7.1,'163ec9 259ffe defcff',false,
    [[0,'Birth'],[.16,'Binary orbit'],[.62,'Convergence'],[.86,'Burnout']]],
  ['Heart of collapse','A burning sphere falls, collapses and ejects a ring of embers.',6.4,'790753 ff2753 fff293',false,
    [[0,'Expansion'],[.31,'Descent'],[.55,'Compression'],[.64,'Implosion'],[.681,'Recoil'],[.82,'Dust']]],
  ['Lantern procession','Three green flames lift off the ground in succession.',7.3,'015b68 0dffac f6ffb5',false,
    [[0,'Left lantern'],[.14,'Centre'],[.28,'Right lantern'],[.52,'Levitation'],[.82,'Dispersal']]],
  ['Accretion disc','A flattened trail of incandescent dust wraps around an indigo core.',8.8,'3a17cf 7cb9ff fde0ff',true,
    [[0,'Rotation'],[.25,'Bank'],[.5,'Transit'],[.75,'Return']]],
  ['Windblown flame','Wind bends a pale flame rising from a violet base and carries the curling smoke away.',8.6,'823cae ff8d38 fff0ae',false,
    [[0,'Kindling'],[.09,'Flare'],[.27,'Convection'],[.76,'Dying flame'],[.94,'Smoke']]],
  ['Fire whirl','Twin braids of flame turn around a central axis.',6.4,'b51a0c ff6826 fff899',true,
    [[0,'Turn'],[.25,'Twist'],[.5,'Exchange'],[.75,'Return']]],
  ['Curtain of fire','Flames erupt along a fissure and yield to gusts of wind.',7.7,'d32305 ff781e ffd586',true,
    [[0,'Fissure'],[.3,'Flare-up'],[.71,'Flow']]],
  ['Wisp circle','A turquoise crown burns around a hollow centre.',8.2,'1a248c 13e7b6 c8fff2',true,
    [[0,'Wreath'],[.25,'Curl'],[.5,'Pulse'],[.75,'Rotation']]],
  ['Converging jets','Two narrow jets converge into a white flame.',5.8,'290faf 4070ff f8fbff',true,
    [[0,'Inflow'],[.3,'Compression'],[.66,'Pressure rise']]],
  ['Grassfire','A low front of red flame leaves a trail of charred ground.',5.4,'8b0f09 ff4815 ffd065',false,
    [[0,'Spark'],[.09,'Flash'],[.15,'Wave'],[.46,'Spread'],[.78,'Ash']]]
]
export function kilnCatalog(){
  return scores.map(([short,name,duration,palette,loop,steps],variant)=>{
    const sphere=variant<6,force=[0,3,11].includes(variant)
    const launch=variant===0?.025:variant===11?.055:steps[1][0]
    const hit=force?steps[variant===3?3:1][0]:steps[2][0]
    const wave=force?steps[variant===3?4:2][0]:Math.min(.94,hit+.17)
    const cine={rig:'kiln',launch,hit,wave,origin:[0,sphere?1.7:1.04,0],focus:[0,sphere?2.16:2.38,0]}
    const contacts=force?[
      {at:hit,type:'blast',power:variant===3?1:variant?.38:.62,span:.26,x:0,y:-.88},
      {at:wave,type:'wave',power:variant===3?.46:.23,span:.4,x:.14,y:-.78}
    ]:[]
    return {id:4773+variant,kind:'kiln',cat:57,variant,short,name,duration,loop,
      colors:palette.split(' ').map(s=>'#'+s),element:'Fire',mods:[],size:1,energy:1,
      scaleTag:sphere||variant===8||variant===11?'epic':'medium',inspiration:'Fire & Plasma',
      keywords:sphere?'fireball sphere fire orb plasma sun flames ember glow':'fire embers wind smoke wildfire curl campfire hearth flame',
      phases:steps,contacts,cine}
  })
}
