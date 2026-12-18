import * as T from 'three'
import {contacts} from '../../engine/events/index.js'

// Slender rays, low eddies, ribbons, orbiting folds and suspended filaments
// have different spatial envelopes. A motion study owns its own composition.
const profiles=new Map()
function register(kinds,profile){
  for(const kind of kinds.split(' '))profiles.set(kind,profile)
}
register('aura heal vines crystals runes empower vault biome celestia grimoire ritual',0)
register('dust ripple wave splash fountain waterfall burst quake crack cataclysm tide frontier',1)
register('trail slash blade spirit gesture breath duel',2)
register('orb implosion nova portal rift elemental curse psyche fracture',3)
register('bolt beam laser wall vortex flame plumes smoke pyre umbra tempest',4)
register('shards sparks web mythos prism babylon conflux',5)
register('wind',6)
export function supportsAtmosphere(s){
  return !s.mod&&s.main!==false&&s.shieldMode!=='still'&&profiles.has(s.kind)
}

// The first channel samples the current voxel layer. The second samples
// the next one. Bilinear filtering therefore costs one fetch for a trilinear
// noise sample, without keeping any GPU resource alive across disposals.
let lattice
function noiseMap(){
  const n=128
  if(!lattice){
    lattice=new Uint8Array(n*n*2)
    let seed=381047
    for(let i=0;i<lattice.length;i+=2){
      seed=Math.imul(seed,1664525)+1013904223|0
      lattice[i]=seed>>>24
    }
    for(let y=0;y<n;y++)for(let x=0;x<n;x++)
      lattice[2*(x+n*y)+1]=lattice[2*(((x+23)&127)+n*((y+13)&127))]
  }
  const texture=new T.DataTexture(lattice,n,n,T.RGFormat)
  texture.magFilter=texture.minFilter=T.LinearFilter
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.needsUpdate=true
  return texture
}
const base=/* glsl */`
  uniform float seconds,gain,depthScale,curl,profile,spread,extent,pitch,seed,drift;
  uniform vec3 rise;
  uniform vec3 ink,hue,fire;
  uniform vec2 air,thrust;
  uniform vec2 reaction;
  varying vec4 source;
  uniform sampler2D lattice;
  float noise3(vec3 p){
    vec3 g=floor(p),w=fract(p);
    w=w*w*(3.-2.*w);
    vec2 uv0=(g.xy+w.xy+g.z*vec2(23.,13.)+.5)/128.;
    vec2 k=texture2D(lattice,uv0).rg;
    return mix(k.r,k.g,w.z);
  }
`
const curves=/* glsl */`
  attribute vec4 strand;
  const float tau=6.28318530718;
  // r controls radius. s is a position on a continuous path, never a
  // sprite's screen coordinate. Each pass samples the same field.
  vec3 advect(float s){
    float a=strand.x*tau+seed;
    float k=strand.y,d=strand.z;
    float sweep=seconds*drift;
    float side=strand.w>.5?1.:-1.;
    float twist=sin(a+s*4.67+sweep*1.72)*curl;
    float launch=reaction.x;
    float r=spread*(.43+.64*d);
    float y=(s-.5)*extent;
    vec3 p;
    if(profile<.5){
      // Shafts in a shallow conical fan, with two independently revolving
      // layers in front of and behind the emitter.
      a+=sweep*.47+(.3+.59*pitch)*s+.178*twist;
      r*=.38+1.08*s+.09*twist;
      p=vec3(r*cos(a),.18+extent*s*(.58+.47*k),r*sin(a));
    }else if(profile<1.5){
      a+=sweep*.56+s*(1.12+.55*k)+.1*twist;
      r*=.71+.36*k+.48*launch;
      p=vec3(cos(a)*r,.2+extent*(.16+.63*k)+.14*twist,r*sin(a));
    }else if(profile<2.5){
      // Inclined arcs are aligned with the last real cut.
      float angle=(s-.5)*1.32+a+sweep*.94;
      float tilt=pitch+.21*twist+thrust.y*.49;
      float edge=r*(.86+.25*launch);
      vec2 plane=vec2(edge*cos(angle),.54*edge*sin(angle)+.48*side);
      p=vec3(plane.x*cos(tilt)-plane.y*sin(tilt),extent+dot(plane,vec2(sin(tilt),cos(tilt))),
        edge*.86*sin(angle)+.73*side);
    }else if(profile<3.5){
      a+=sweep*side+(s-.5)*2.21;
      r*=.78+.23*cos(2.*a+sweep)+.16*twist+.24*launch;
      float tilt=pitch+.87*side;
      p=vec3(r*cos(a),extent+r*sin(a)*cos(tilt),r*sin(a)*sin(tilt)+side*.38);
    }else if(profile<4.5){
      a+=s*1.76+sweep+.23*twist;
      r*=(.62+.69*s)*(1.+launch*.36);
      p=vec3(r*cos(a),rise.x+extent*s*(.63+.59*k),r*sin(a));
      p.xz+=s*s*rise.y*air;
      p.x+=s*rise.z;
    }else if(profile>5.5){
      vec2 dir=length(air)>.06?normalize(air):vec2(1.,0.);
      float phi=a+s*8.6-sweep;
      vec2 xz=mat2(dir.x,dir.y,-dir.y,dir.x)*vec2((s-.5)*8.9,cos(phi)*r*.69);
      p=vec3(xz.x,2.4+.62*r*sin(phi)+.23*twist,xz.y);
    }else{
      float yaw=a+sweep*.41;
      float ray=r*(.1+1.32*s+.29*launch);
      p=vec3(cos(yaw)*ray,extent+sin(yaw)*ray*.79+twist*.18,(k-.5)*(1.+3.81*s));
    }
    p.xz+=air*min(1.13,s*s)*.061;
    p.z*=depthScale;
    p.xy+=thrust*launch*.43;
    p.y=max(.048,p.y);
    return p;
  }
`

// A bounding box encloses an ellipsoid. Transform both the ray origin and
// the rasterized entry point into the unit sphere's local frame. The fragment
// shader intersects this sphere exactly and evaluates density on the chord.
const fogVertex=base+curves+/* glsl */`
  varying vec3 eye,entry;
  varying vec4 horizon;
  void main(){
    float u=.33+.36*strand.y+.13*sin(seconds*.93+strand.x*tau);
    vec3 center=advect(u);
    vec3 delta=advect(u+.085)-advect(u-.085);
    vec3 axis=normalize(delta+vec3(.00001,.00001,.0));
    vec3 wing=normalize(cross(axis,abs(axis.z)>.94?vec3(0.,1.,0.):vec3(0.,0.,1.)));
    vec3 back=cross(wing,axis);
    float width=(.286+.52*strand.z)*(.68+.106*spread);
    if(profile>3.5&&profile<4.5)width*=min(.78,.28+.36*spread);
    float span=clamp(length(delta)*1.84,.49,2.52);
    if(profile>.5&&profile<1.5)span*=1.34;
    vec3 radius=vec3(width,span,width*(.49+.51*depthScale));
    mat3 basis=mat3(wing,axis,back);
    vec3 viewer=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;
    eye=transpose(basis)*(viewer-center)/radius;
    entry=position;
    vec3 surface=center+basis*(radius*entry);
    horizon=vec4(vec3(wing.y,axis.y,back.y)*radius,center.y);
    source=vec4(strand.x,strand.y,center.z,strand.w);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(surface,1.);
  }`
const fogFragment=base+/* glsl */`
  varying vec3 eye,entry;
  varying vec4 horizon;
  void main(){
    vec3 ray=normalize(entry-eye);
    // entry is close to the origin and maintains precision for distant cameras.
    vec3 middle=entry-ray*dot(ray,entry);
    float d2=dot(middle,middle);
    if(d2>=1.)discard;
    float halfChord=sqrt(1.-d2);
    float height=dot(horizon.xyz,middle)+horizon.w;
    float ground=smoothstep(-.04,.24,height);
    vec3 p=middle*vec3(1.55,2.29,1.55)+vec3(5.*source.y,-seconds*.56,51.*source.x+seconds*.18);
    float k=noise3(p);
    float haze=noise3(p+ray*.68*halfChord);
    float eddy=noise3(p*2.39+vec3(k,0.,haze)*curl);
    float field=.31*k+.32*haze+.37*eddy;
    float slope=.68+.61*(k-haze);
    float fog=smoothstep(.15,.83,field)*halfChord*(1.-d2);
    float edge=exp(-abs(field-.55)*26.)*halfChord*(1.-d2);
    float shade=clamp(.24+slope*.48+.26*source.w,0.,1.);
    vec3 paint=mix(ink,hue,.34+.43*shade);
    vec3 light=mix(paint,fire,.1+.17*shade);
    float nearSide=smoothstep(-.5,2.,source.z);
    float alpha=(.176*fog+.055*edge)*ground*gain*(1.-.39*nearSide);
    vec3 c=light*(.57+.63*slope)+hue*reaction.y*.27;
    gl_FragColor=vec4(c,clamp(alpha,0.,.39));
    #include <colorspace_fragment>
  }`

const arcVertex=base+curves+/* glsl */`
  varying vec2 st;
  void main(){
    st=vec2(uv.x,uv.y*2.-1.);
    vec3 point=advect(uv.x);
    vec3 tangent=advect(uv.x+.012)-advect(uv.x-.012);
    vec4 projected=modelViewMatrix*vec4(point,1.);
    vec2 axis=(modelViewMatrix*vec4(tangent,.0)).xy;
    vec2 side=vec2(-axis.y,axis.x)/max(.0001,length(axis));
    float size=.14+.26*strand.z+.17*reaction.x;
    projected.xy+=st.y*side*size*length(modelViewMatrix[0].xyz);
    source=vec4(strand.x,strand.y,point.z,smoothstep(.02,.24,point.y));
    gl_Position=projectionMatrix*projected;
  }`
const arcFragment=base+/* glsl */`
  varying vec2 st;
  void main(){
    float u=st.x;
    float wave=sin(u*3.141592);
    float textureFlow=noise3(vec3(6.*u-seconds*drift*2.,16.*source.x,source.y*8.+seconds*.41));
    float dist=abs(st.y+.39*(textureFlow-.5)*curl);
    float edge=max(.024,.62*fwidth(dist));
    float contour=(1.-smoothstep(.0,.046+edge,dist))*min(1.,.049/edge);
    float glow=exp(-dist*5.7);
    float thread=contour*textureFlow+glow*.23;
    float flare=smoothstep(.19,.81,textureFlow);
    float tap=source.w*gain*wave*wave*(.31+.69*flare)*(1.-smoothstep(.63,1.,abs(st.y)));
    float alpha=tap*thread*(.31+.32*reaction.y);
    gl_FragColor=vec4(mix(hue,fire,.48*contour+.15),min(.68,alpha));
    #include <colorspace_fragment>
  }`

export function atmosphere(group,r){
  if(!supportsAtmosphere(r)||r.volume===0)return null
  const lod=Math.min(3,Math.max(r.quality==='eco'?2:0,r.lod|0))
  const profile=profiles.get(r.kind),slot=value=>({value})
  const seed=(r.seed??r.id??0)>>>0
  let state=seed
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)>>>0)/4294967296
  const k=rand(),sign=rand()>.5?1:-1
  const [ink,hue,fire]=r.colors.map(c=>slot(new T.Color(c)))
  const scale=r.scaleTag==='small'?.71:r.scaleTag==='epic'?1.09:1
  let spread=([2.24,2.87,2.48,2.63,1.42,3.21,2.31][profile]+.51*(k-.5))*scale
  let extent=[5.33,.81,2.27,2.53,4.61,2.36,2.4][profile]
  const rise=new T.Vector3(.09,0,0)
  const plume=r.kind==='plumes'?Math.floor(r.variant/8):-1
  if(plume>=0){
    // Thin chimneys and stack exhaust need a suspended plume whose
    // lower edge begins above the masonry, with the same wind response.
    rise.set(plume===0?1.08:plume===3?.73:.24,plume===3?.1:.67,plume===3?-3.47:0)
    spread=plume===0||plume===3?.47:plume===4?.23:.77
    extent=plume===3?3.46:4.62
  }
  if(r.kind==='flame'||r.kind==='smoke'){
    spread=r.id===205?.18:.61*scale
    extent=r.id===205?3.84:4.64
    rise.y=r.kind==='smoke'?.43:.22
  }
  if(r.kind==='umbra'||r.kind==='pyre')spread*=1.28
  const u={seconds:slot(0),rise:slot(rise),gain:slot(1),depthScale:slot(r.parallax??1),
    curl:slot(r.turbulence??1),profile:slot(profile),spread:slot(spread),extent:slot(extent),
    pitch:slot(sign*(.27+.79*k)),seed:slot(k*6.283),drift:slot(sign*(.43+.44*rand())),
    ink,hue,fire,lattice:slot(noiseMap()),reaction:slot(new T.Vector2()),air:slot(new T.Vector2()),thrust:slot(new T.Vector2())}
  const objects=[]
  const total=[11,8,6,4][lod]
  const data=Float32Array.from({length:total*4},rand)
  for(let i=0;i<total;i++)data[4*i]=(i+.38*data[4*i])/total
  function mount(geo,vertexShader,fragmentShader,name,trail=false){
    const geometry=new T.InstancedBufferGeometry().copy(geo)
    geometry.setAttribute('strand',new T.InstancedBufferAttribute(data,4))
    geometry.instanceCount=total
    const material=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,forceSinglePass:true,
      side:trail?T.DoubleSide:T.FrontSide,blending:T.AdditiveBlending,vertexShader,fragmentShader})
    const mesh=new T.Mesh(geometry,material)
    mesh.name=name;mesh.renderOrder=trail?7:1;mesh.frustumCulled=false
    group.add(mesh);objects.push(mesh)
  }
  mount(new T.BoxGeometry(2,2,2),fogVertex,fogFragment,'Refracted air')
  if(lod<2&&!['plumes','dust','waterfall','smoke','flame','burst','splash'].includes(r.kind))
    mount(new T.PlaneGeometry(1,1,lod===0?37:24,1),arcVertex,arcFragment,'Glancing rays',true)
  const events=contacts(r)
  const weak=['smoke','flame','wind','dust','plumes','sparks'].includes(r.kind)
  const intensity=r.kind==='vault'?.48:weak?(r.id===205?.18:.52):['curse','umbra','rift','psyche','elemental','pyre'].includes(r.kind)?1.39:1
  const strength=(r.volume??1)*intensity*(r.style==='natural'?.66:r.style==='toon'?.63:r.look==='ink'?1.13:1)
  const duration=r.duration||3,ramp=T.MathUtils.smoothstep
  return (time,wx=0,wz=0)=>{
    const phase=r.loop?(time/duration)%1:Math.min(1,time/duration)
    const power=r.loop?1:ramp(phase,.024,.22)*(1-ramp(phase,.72,.993))
    let pushed=0,flash=0,dirX=0,dirY=0
    for(const ev of events){
      const t=(phase-ev.at)*duration
      if(t<0||t>1.3)continue
      const impulse=Math.exp(-2.87*t)*ev.power
      pushed+=impulse*8.6*t;flash+=impulse
      dirX+=impulse*(ev.x||0);dirY+=impulse*(ev.y||0)
    }
    // Drift back through the same noise field when the orbital clock wraps.
    u.seconds.value=r.loop&&r.kind==='vault'?1.31*Math.sin(phase*Math.PI*2):time
    u.reaction.value.set(Math.min(1,pushed),Math.min(1,flash))
    u.thrust.value.set(dirX,dirY);u.air.value.set(wx,wz)
    u.gain.value=power*strength*(1+.47*Math.min(1,flash))
    for(const mesh of objects)mesh.visible=u.gain.value>.003
  }
}
