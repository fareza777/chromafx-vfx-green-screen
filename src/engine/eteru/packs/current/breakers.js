// Each entry has an independent launch, first contact, recoil and recovery.
const rows=[
  ['Undertow Well','A hollow basin drains into a needle of water. The jet collapses into low radial ripples.','01182e 008ba5 d6ffff',5.8,.17,.48,.56,'Intake','Drawdown','Cavity','Rebound'],
  ['Broadside','A breaking wall travels across the clearing. A hooked crest curls over the bank and throws a fan of spray.','061c3f 0776bc c4edff',4.6,.24,.63,.69,'Gather','Advance','Break','Backwash'],
  ['Fault Spring','Three vents tear open along a buried fault. The floor erupts before the jets fold apart.','041941 3dd9d7 eeffff',4.1,.09,.26,.42,'Tremor','Seep','Rupture','Fountain'],
  ['Tidal Scissors','Two scything currents cross at different heights. A blade of foam cuts down the seam.','071341 377bea dcfaff',5.2,.23,.54,.67,'Parting','Crosscut','Shear','Falls'],
  ['Glass Nautilus','A rising spiral draws a shell in the air. Its spine unrolls and slams into the pool.','061b29 13a184 e3ffed',6.3,.28,.67,.73,'Coil','Unfurl','Shell break','Ripples'],
  ['Rain Harp','A drifting curtain splits into falling cords. A pressure wave races beneath the drops.','181442 786aea e5ecff',5.5,.32,.52,.78,'Mist','Descent','Downpour','Resonance'],
  ['Manta Current','Two translucent wings skim the surface. The tips fold inward and fling the wake backwards.','06253d 26c2de fff9cd',5.9,.16,.58,.64,'Breach','Glide','Dive','Wake'],
  ['Riptide Relay','Three slanted crests rear up from separate pools. The last impact flings a spiral of spray overhead.','04132d 2375ae b3fff1',6.8,.13,.38,.72,'Flood','Race','First crest','Last crest']
]
export function breakerCatalog(){
  return rows.map(([short,name,hex,duration,launch,hit,wave,a,b,c,d],i)=>{
    const contacts=[{at:hit,type:'splash',power:1.04,span:.38,y:-1},{at:wave,type:'wave',power:i===2?1.32:.93,span:.42,y:1}]
    if(i===7)contacts.splice(1,0,{at:(hit+wave)*.5,type:'splash',power:.81,span:.26,y:-1})
    return {id:4805+i,cat:59,kind:'breaker',variant:i+6,short,name,colors:hex.split(' ').map(x=>'#'+x),
      mods:[],element:'Water',scaleTag:'epic',inspiration:'Water Impacts',loop:false,duration,size:1,energy:1,
      phases:[[0,a],[launch,b],[hit,c],[wave,d],[wave+(1-wave)*.61,'Settle']],contacts,
      cine:{rig:'breaker',launch,hit,wave,origin:[i===1?-2:0,i===5?4.7:2.08,0],focus:[0,i===3?1.76:.86,0]}}
  })
}

// The same signed surface coordinates feed the mesh, foam threads and droplets.
export const tracks=`
  vec3 breaker(float u,float v,float arm,float layer){
    float h=v*2.-1.,a=u*TAU,side=arm-1.;
    float k=stage.x,open=stage.y,after=stage.z,fall=stage.w;
    float rot=orbit.x,hand=orbit.y,size=orbit.z,warp=orbit.w;
    float s=sin(beat+seed+arm*2.7),arc=sin(PI*u);
    float chop=sin(17.*u+beat+seed)+.5*sin(39.*u-beat*1.7+arm)+.26*sin(84.*u+beat*3.);
    float lip=(.08+.14*v)*chop*chaos;
    float jagged=lip+.14*layer+.044*sin(7.*h+beat);
    vec3 p=vec3(0.);
    if(mode==6.){
      // A sloping sink with a ragged lip and an inverted central jet.
      float angle=a+side*2.09+3.*v+beat*.51;
      float radius=(.28+3.46*v)*(1.-.84*k)+.47*abs(side)*v;
      radius+=after*(.26+v*v*1.64);
      float y=.17+v*v*(1.46+lip+.43*side)*open+after*4.85*(1.-v);
      vec2 q=dir(angle)*(radius+jagged*.51);
      p=vec3(q.x,y,q.y);
    }else if(mode==7.){
      float curl=v*(1.47+2.56*k)+.19*chop;
      float height=arc*(.55+1.86*open+.49*side);
      p=vec3(-3.71+k*5.49+side*.83-height*sin(curl)+lip,
        .11+height*(1.-cos(curl))+lip,(u-.5)*7.35+.64*s+v*side*.44);
      p.x+=1.36*fall;p.y*=1.-fall;
    }else if(mode==8.){
      float angle=a+beat+1.8*v;
      float radius=.28+.73*v*v+.23*lip;
      float rise=after*(4.16+side*.59+chop*.45);
      p=vec3(side*1.69+cos(angle)*radius+.74*side*v*after,
         .09+v*(.38*k+rise)+lip,side*.62+sin(angle)*radius+v*v*1.18*after);
    }else if(mode==9.){
      float cut=side==0.?1.:side;
      float r=(u-.5)*8.;
      p=vec3(r,.26+(3.12+h*.83+lip)*arc+cut*.71*r*.44+side*.45,
          cut*(3.74*(1.-k)-1.81*fall)+r*.45*cut+v*.49+arc*s*.36);
      p.y*=1.-fall;
    }else if(mode==10.){
      float theta=u*(8.1+warp*2.67)+beat*.62+side*.38;
      float radius=(.16+u*2.46+.47*h+.26*side+lip)*open;
      p=vec3(radius*cos(theta),2.73+radius*sin(theta),3.7*(u-.5)+h*.47+.4*side);
      p.y*=1.-.96*fall;p.x+=1.13*fall*side;
    }else if(mode==11.){
      float x=(u-.5)*7.8;
      float line=sin(32.*u+arm)+.32*sin(59.*u+seed);
      p=vec3(x+.47*h+.24*chop,.28+v*(4.53+.66*line)+1.78*(1.-k),
         1.53*side+.6*sin(8.*u+beat+arm)+.22*h);
      p.y*=1.-fall;
    }else if(mode==12.){
      float span=2.*u-1.,wing=abs(span);
      float flap=cos(beat*1.21+arm*.44);
      p=vec3(span*(4.17-.89*h*h),.37+3.1*open+wing*wing*flap*1.68+
        .82*arc*sin(v*PI)+lip+.24*side,(v-.5)*3.11+2.46*wing*wing+side*.51+3.1*k-2.67);
      p.y*=1.-fall;
    }else{
      float local=phase-(.38+.17*arm);
      float splash=bell(sat((local+.24)/.42));
      float angle=a*(.79+.08*warp)+side*1.2+beat*.43+v*1.67;
      float radius=.12+v*1.55+lip;
      p=vec3(side*2.43+radius*cos(angle)+splash*v,
        .12+v*splash*(4.28+chop*.46)+lip,side*.82+radius*sin(angle));
    }
    p.y=max(.034,p.y*size+jagged*.37);
    p.x*=hand;
    p.xz=mat2(dir(rot),dir(rot+PI*.5))*p.xz;
    p.xz+=breeze*sq(p.y)*.002+chaos*(noiseAt(p.xz*1.52+vec2(p.y,beat))-.5)*(.13+.11*v);
    return p;
  }
`
export function breakerPose(u,r,t,wx,wz){
  const p=t/r.duration,{launch,hit,wave}=r.cine
  const clamp=x=>Math.min(1,Math.max(0,x))
  const smooth=(a,b)=>{const f=clamp((p-a)/(b-a));return f*f*(3-2*f)}
  const f=(p-hit)*r.duration,g=(p-wave)*r.duration
  const seed=(i)=>{const x=Math.sin((r.seed??r.id)*.712+i*17.12)*8912.32;return x-Math.floor(x)}
  const power=smooth(hit,hit+.075)*(1-smooth(wave+.045,.97))
  const roll=(r.variant===7?.64:0)+(seed(1)-.5)*1.32
  u.orbit.value.set(roll,seed(2)<.5?-1:1,.82+.31*seed(3),seed(4))
  u.seconds.value=t;u.phase.value=p;u.beat.value=t*(1.08+seed(5)*.81)
  u.stage.value.set(smooth(launch,hit),smooth(0,launch+.14),power,smooth(hit-.047,wave+.091))
  u.surge.value.set(f,g,0,0);u.breeze.value.set(wx,wz)
  u.lumens.value=(f<0?0:.89*Math.exp(-f*8))+(g<0?0:.76*Math.exp(-g*5))
  u.wet.value=smooth(0,.044)*(1-smooth(.79,1))
  const lingering=[6,8,13].includes(r.variant)
  const front=smooth(0,.09)*(1-smooth(lingering?wave+.08:hit,lingering?.98:wave+.116))
  const crest=f<0?0:1-smooth(hit+.057,hit+1.13/r.duration)
  const tail=g<0?0:1-smooth(wave+.115,1)
  return [0,front,0,crest,tail,tail]
}
