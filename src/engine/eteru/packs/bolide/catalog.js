import {flights} from './motion.js'

// Each prescription sets lateral drift, bend, rotation along the descent,
// number of bodies, radius of the field, ripple delay and size of the head.
const scores=[
  ['Heart of the asteroid','A glowing iron core tears through the atmosphere and excavates a crater.',-6,-1.7,0,1,0,0,.92],
  ['Grazing strike','A glancing approach from the right sheds a second mass past the crater.',8,4,0,2,2.8,.03,.77],
  ['Giant clinker','A massive monolith and two fragments hurtle in from the northwest.',-8,-4.1,0,3,2.2,.026,1.22],
  ['Dead vertical','A nearly vertical free fall tears the air over one point.',0,.12,0,1,0,0,1.1],
  ['Caravan of ash','Four falling fragments describe diverging arcs.',5,-5,0,4,3.8,.034,.68],

  ['Comet tear','A frozen nucleus erupts in a ring of needles.',-3,-2.5,0,1,0,0,1],
  ['Three polar nights','Three dry ice fragments detonate in sequence.',6,2,0,3,2.2,.053,.91],
  ['Stratosphere crystal','A narrow spike follows a shell of ice.',.2,3.7,0,2,1.7,0,.76],
  ['Boreal mantle','A green wake rises over five frozen craters.',-7,1.3,0,5,3.6,.02,.87],
  ['White pulse','A near-vertical comet punches out a snow rosette.',.9,.05,0,1,0,0,1.15],

  ['Double perigee','Two entangled orbits cross above the target.',-4,2,8,2,1.8,.045,.78],
  ['Sirius braid','Three large cores pass on steep arcs.',3,-1,12,3,2.5,.034,.66],
  ['Split heavens','Twin shots hit distant points simultaneously.',0,.3,5,2,3.3,0,.96],
  ['Scarlet pursuit','The second meteor pursues the wake of the first.',8,1,14,2,.81,.099,.81],
  ['Little chariot','Four arcing trajectories cut a crescent into the ground.',-5,-2,7,4,3.2,.036,.69],

  ['Vacuum collapse','A dark lens pulls dust into the crater.',-1,0,11,1,0,0,1.12],
  ['Twin singularities','Twin spinning shadows leave violet afterglows.',-6,1,7,2,2.4,.02,.84],
  ['Light bending','A spiralling descent ends in a vortex of dust.',1,1,-17,1,0,0,.81],
  ['Empty triangle','Three lenses compress matter into a narrow zone.',4,-2,13,3,1.7,.04,.74],
  ['Dark cluster','Five spirals descend as a field folds inwards.',-.5,3,-7,5,3,.019,.68],

  ['Shrapnel rain','The core ruptures in flight and peppers a ring with eight fragments.',-4,-2,5,9,3.1,.015,1],
  ['Equatorial furrow','A line of craters cleaves the ground diagonally.',6,2,2,8,4.2,.02,.84],
  ['Ember archipelago','Craters spiral outward from a central impact.',2,-3,9,9,4.5,.018,.96],
  ['Zero hour','A primary strike followed by six simultaneous hits.',0,0,1,7,3,.013,1.22],
  ['Orbital breach','A short sequence of four explosions follows a wide arc.',-8,-3.3,7,4,3.7,.047,.73],

  ['Golden meridian','Twin satellites orbit a glowing boulder.',-4,1,6,3,2,.05,.97],
  ['Heliocentrism','Six bodies enclose the core in a glowing swarm.',4,-2,10,7,3.3,.04,.82],
  ['Copper nebula','Four dust streams braid a cloud of copper fire.',-2,-3,-9,5,2.7,.07,1.12],
  ['Saturn ring','Eight circling satellites land around the central impact.',0,.25,3,9,3.6,.025,1.04],
  ['Near moon','A single companion orbits a meteor on a steep descent.',6,1,-13,2,1.2,.1,.76],

  ['Ion storm','Blue plasma bridges two searing cores.',-6,0,14,2,1.65,.03,.85],
  ['Volta arc','Current leaps across three passing stones.',3,-2,8,3,2.7,.042,.82],
  ['Ball lightning','One magnetic projectile in a corona of discharges.',0,.2,16,1,0,0,.97],
  ['Field cascade','Six charges mark two opposing banks.',-4,-1,-11,6,3.3,.021,.63],
  ['Blue barrage','Four sudden impacts with discharges linking the trails.',8,2,5,4,3.4,.046,.74],

  ['Sun fang','A long point pierces the atmosphere and raises a column of flame.',-3,1,4,1,0,0,.86],
  ['Coronal spears','Three spindles sweep the sky as a fan.',-1,0,7,3,3.8,.05,.75],
  ['Crimson nail','A dense core with an incandescent axis nails the ground.',0,0,2,1,0,0,1.17],
  ['Zenith scratch','Twin needles of flame land far apart in time.',5,2,-9,2,3,.139,.81],
  ['Flare bouquet','Five solar spires trace a ring in the air.',-6,1,8,5,4,.034,.76]
]
const palettes=['de2608 ff8c28 fff1ac','0b46b3 52e3fe f5fdff','932128 ff6926 fff899','4e1fbc af5cff e8edff','bd3515 ffac42 fff7df','cc4c0c ffc553 fffccb','2542cb 2dbdff e5fffe','d51903 ff6725 fff5ae']
const accents=['','e55523 ff9e44 fcf4ce','','','9b273a ff6540 fff6d9','','','','076575 49ffce ccffff','667bbc bcefff ffffff','','e23d0c ffab28 fff5d7','4952d0 9ef4ff fbf8ff','b5060c fa3d20 fff4c4','','','382b79 6666ea ffb6fc','','','08257a 566cfe 77dffc','','cc3d23 f29d19 ffc7ad','','581bcc f258af fff9ea','','','c35910 ffba21 fffadc','c34825 ec9264 fffad5','','754628 dca858 f9deca','','4660e8 91c6ff edfff9','5436c8 928cff fff7ff','','','','ff8711 fac528 fffff3','900c19 ff3022 ffd479','','ca1f36 fd8b42 fffffe']
export function bolideCatalog(){
  return scores.map(([short,name,drift,curve,spin,count,spread,pace,radius],variant)=>{
    const school=Math.floor(variant/5)
    const duration=[8.6,8.2,9.3,8.7,8.4,9.1,7.8,8.5][school]+[0,.13,.45,-.16,.22][variant%5]
    const launch=[.23,.212,.2,.26,.23,.22,.21,.24][school]
    const hit=[.63,.606,.591,.609,.584,.617,.587,.603][school]
    const wave=hit+.07
    const cine={rig:'bolide',height:28,launch,hit,wave,count,spread,pace,radius,drift,curve,spin}
    const marks=[0,launch,launch+.125,hit,wave,.84]
    const phases=['Orbit','Atmospheric entry',school===4?'Separation':'Ablation','Impact','Shock front','Ash and dust']
    const e={id:4601+variant,kind:'bolide',cat:51,variant,short,name,cine,
      duration:+duration.toFixed(2),colors:(accents[variant]||palettes[school]).split(' ').map(x=>'#'+x),
      element:['Fire','Ice','Fire','Shadow','Earth','Light','Lightning','Fire'][school],
      loop:false,mods:[],size:1,energy:1,inspiration:'Meteors',scaleTag:'epic',
      phases:marks.map((x,i)=>[x,phases[i]])}
    e.contacts=flights(e).map((b,i)=>({at:b.hit,type:i?'impact':'blast',power:i?.54*b.radius:1.28+.18*radius,span:i?.18:.38,x:i?b.sign*.4:-.052*drift,y:-.88}))
    e.contacts.push({at:wave,type:school===3?'wave':'quake',power:.58,span:.57,x:.1,y:-.9})
    return e
  })
}
