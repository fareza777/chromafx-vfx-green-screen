import * as T from 'three'

// A precessing disk gathers in the same frame as the volumetric star.
// On the named contact frame it ejects an independently propagating front.
const accretion=`
  vec4 evaluatePath(float t,float v,out float light) {
    float q=t/period;
    if(looping>.5)q=fract(q);
    float feed=smoothstep(.03,contact,q);
    float pulse=smoothstep(contact-.18,contact,q);
    float fall=1.-smoothstep(contact,contact+.13,q);
    float jitter=strand.w-.5;
    float phase=fract(strand.z+t*(.214+.36*strand.y));
    float orbit=2.23*phase+strand.x+1.91*t;
    float r=(.57+.77*strand.y+.61*feed+v*(.69+.58*strand.w))*(1.-.84*pulse);
    r+=.051*sin(t*4.2+strand.x+v*5.)*turb;
    float az=orbit-(1.4+2.7*strand.z)*v;
    float tilt=-.26+.65*jitter+.14*sin(t+strand.x);
    vec3 loc=vec3(cos(az)*r,sin(az)*r*sin(tilt),sin(az)*r*cos(tilt));
    loc.y+=.21*jitter+v*.11*sin(az*3.+t);
    loc.xz+=.033*wind*v*v;
    float w=(.051+.18*pow(strand.w,3.))*pow(bell(v),.62);
    float build=.45+.55*feed;
    light=(.37+.39*strand.w)*build*fall*bell(phase)*smoothstep(.0,.11,q);
    return vec4(loc,w*build);
  }
`
const burst=`
  vec4 evaluatePath(float t,float v,out float light) {
    float q=t/period;
    if(looping>.5)q=fract(q);
    float age=inward>.5?unit((contact-q)/contact):unit((q-contact)/(1.-contact));
    float shell=unit(age*(1.51+.46*strand.w)-v*.47);
    float distanceFromCore=(2.6+1.54*strand.z)*sqrt(shell);
    float azimuth=strand.x+v*(.49*strand.w-.21)*(inward>.5?2.36:.77);
    float altitude=.91*(strand.y-.43)+.83*strand.w-.39;
    float extent=cos(altitude)*distanceFromCore;
    float y=sin(altitude)*distanceFromCore;
    vec3 loc=vec3(cos(azimuth)*extent,y,sin(azimuth)*extent);
    loc.xz+=wind*(.11*age*age);
    loc.y-=.53*age*age;
    float w=(.037+.147*strand.w*strand.w)*pow(bell(v),.63);
    light=fade(shell,.0,.064,.54,1.)*fade(age,.0,.064,.64,1.)*(.46+.47*strand.z)*step(0.,q);
    return vec4(loc,w);
  }
`
const membrane=`
  float phase=progress;
  float angle=atan(p.y,p.x+.00001);
  vec2 dir=vec2(cos(angle),sin(angle));
  float eddy=mist(dir*6.37+vec2(tm*.57,variation));
  float cloud=mist(p*7.31+eddy*2.7+phase*.64);
  float foam=mist(p*19.+cloud*2.38+variation+phase*.43);
  float front=.87*sqrt(phase);
  float ring=r-front+(eddy-.53)*.162+(cloud-.51)*.12+(foam-.51)*.074;
  float hot=exp(-abs(ring)*28.);
  float light=ink(ring,.006+.006*cloud);
  float ejecta=mist(dir*39.+vec2(1.6*cloud,r*2.-phase*2.1));
  float shaft=smoothstep(.56,.92,ejecta)*(1.-smoothstep(-.28,.51,ring));
  float dust=exp(-abs(ring)*5.)*cloud*(.39+foam);
  float phaseOut=pow(1.-phase,.59)*(1.-smoothstep(.74,.97,r));
  float central=exp(-r*5.)*pow(1.-phase,3.)*3.3;
  float power=.67*hot+.43*shaft+.26*eddy+central+.46*light;
  a=(.39*dust+hot*cloud+.67*shaft+central+.43*light)*phaseOut;
  col=mix(c0*.33,c1,smoothstep(.14,.66,power));
  col=mix(col,c2,smoothstep(.41,1.3,power))*(.36+1.57*power);
`
function stellarVolume(samples){
  return `
    // The local view ray traverses a sphere; thickness controls both
    // absorption and the depth of its turbulent shell. The camera may
    // freely orbit or turn off the cinematic framing.
    vec3 start=normalize(vp);
    vec3 dir=-normalize(vn);
    vec3 eyeRay=normalize(ve);
    float depth=max(.0,dot(-dir,eyeRay));
    vec3 ray=normalize(eyeRay*mat3(viewMatrix));
    float span=2.*depth;
    float absorb=1.,ion=0.,gas=0.;
    const int count=${samples};
    for(int j=0;j<count;j++){
      float stepDepth=(float(j)+.5)/float(count);
      vec3 loc=start-ray*span*stepDepth;
      vec2 uv=loc.xy+loc.z*vec2(.55,-.84);
      float d=length(loc);
      vec2 g=rot(1.32*d+.19*tm)*uv;
      float pressure=mist(g*2.6+vec2(variation+tm*.45,loc.z));
      float eddy=mist(g*6.81+pressure*2.04+tm*.14);
      float zone=(d-.52)+(pressure-.51)*.46+(eddy-.5)*.24;
      float warm=exp(-abs(zone)*11.);
      float conflagration=exp(-abs(eddy-.56)*24.)*smoothstep(.27,.73,pressure);
      float density=(warm*.73+conflagration*.69+.38*pressure)*span/float(count);
      gas+=absorb*density;
      ion+=absorb*density*(warm*.56+conflagration*.97+.23*eddy);
      absorb*=exp(-density*2.2);
    }
    float corona=exp(-abs(depth-.34)*7.);
    float hearth=pow(depth,18.)*(1.-reverseField);
    vec2 skin=rot(.36*tm)*start.xy+start.z*vec2(.73,.41);
    float plasmaFold=mist(skin*3.1+vec2(.39*tm,variation));
    float whirl=mist(skin*7.61+plasmaFold*2.83+tm*.24);
    float region=exp(-abs(whirl-.51)*21.)*plasmaFold;
    float heat=sat(gas*1.04+ion*1.06+corona*.32+hearth*.33+contactFlash*.44+region*.54);
    vec3 cloud=mix(c0*.29,c1,smoothstep(.13,.74,heat));
    cloud=mix(cloud,c2,smoothstep(.63,1.,heat));
    vec3 heart=mix(c0*.018,cloud,smoothstep(.13,.85,1.-depth));
    col=mix(cloud,heart,.96*reverseField)*(.24+1.02*heat+1.68*contactFlash+.36*region);
    a=sat(.09+gas*1.43+.4*corona+.71*hearth+.62*reverseField)*smoothstep(.01,.38,depth);
  `
}

export function stellarShock({recipe,draw,glint,child,pool,push,root,filaments,detail,opacity,hash}){
  const inward=recipe.kind==='implosion'
  const {density=1,duration=2.13,loop=false}=recipe
  const contact=inward?.787:.8
  const core=child(),centre=1.94
  core.position.y=centre
  const specs={contact,period:duration,looping:+loop,inward:+inward}
  const sparks=Math.max(9,Math.round((detail?30:19)*density))
  filaments({
    parent:core,path:accretion,count:sparks,knots:72,specs,spray:560,age:.43,speed:.82,
    data:i=>[i*2.399963,hash(i+57),hash(i+204),hash(i+31)]
  })
  filaments({
    parent:core,path:burst,count:sparks*2,knots:33,specs,spray:590,age:.21,speed:2.76,
    data:i=>[i*2.399963,hash(i+78),hash(i+91),hash(i+130)]
  })
  const phase={value:0},flash={value:0}
  const screen=draw(new T.PlaneGeometry(9.54,9.54),membrane,core,3,`
    mv=modelViewMatrix*vec4(0.,0.,0.,1.);
    mv.xy+=position.xy*length(modelViewMatrix[0].xyz);
  `,'',{progress:phase})
  screen.material.blending=T.AdditiveBlending
  const ground=draw(new T.PlaneGeometry(10.3,10.3),membrane,root,1,'','',{progress:phase})
  ground.rotation.x=-Math.PI*.5;ground.position.y=.069
  ground.material.blending=T.AdditiveBlending
  const orb=draw(new T.SphereGeometry(1,detail?68:32,detail?39:18),stellarVolume(detail?8:4),core,3,'','',{
    contactFlash:flash,reverseField:{value:+inward}
  })
  orb.material.side=T.FrontSide
  const star=glint(core,0,0,.03,6.65,1.29)
  const base=pool(6.7,.044)
  const smooth=(x,a,b)=>T.MathUtils.smoothstep(x,a,b)
  push(t=>{
    const f=loop?t/duration%1:t/duration
    const age=T.MathUtils.clamp((f-contact)/(1-contact),0,1)
    const feeding=smooth(f,.03,.69)
    const pulse=smooth(f,contact-.17,contact)
    const relax=1-smooth(age,.16,.89)
    const contraction=1-pulse*.89
    phase.value=inward?Math.max(0,1-f/contact):age
    const outward=pulse*relax
    const glow=Math.exp(-Math.abs(f-contact)*36)
    const diameter=.33+.85*feeding+.074*Math.sin(t*7.)
    orb.scale.setScalar(Math.max(.01,diameter*contraction+Math.sqrt(age)*(inward?.6:4.34)))
    opacity(orb,(.41+.55*feeding)*relax*(1-.79*age))
    flash.value=glow
    opacity(star,.13+.14*feeding+.79*glow+.26*outward)
    opacity(base,.26+.36*feeding+.45*glow)
    const wave=inward?1-smooth(f,contact-.12,contact):smooth(f,contact,contact+.017)
    screen.visible=ground.visible=wave>.006
    opacity(screen,wave*.78);opacity(ground,wave*.59)
  })
}
