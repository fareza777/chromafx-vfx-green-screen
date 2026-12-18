import * as T from 'three'
import {contacts} from '../../engine/events/index.js'
import {contactVolume,voxelNoise} from '../collections/spatial.js'

// The pack remains responsible for the shape of the spell. This thin
// secondary field sits in front of and behind it, sampling its event clock.
// Nothing is integrated from dt, so an arbitrary seek replays the same take.
const dustIds=new Set([1,2,3,7,12,17,27,34,36,47,50])
const fields={
  // buoyancy, signed angular velocity, core radius, vertical span, scatter
  vault:[.39,.4,2.4,4.6,.79],spirit:[.79,-.41,1.81,5.75,.71],biome:[.38,.86,2.64,4.4,.95],
  frontier:[.41,-.49,2.61,2.4,1.3],celestia:[.72,.35,3.62,5.8,.77],mythos:[.52,.62,2.62,5.3,.77],
  gesture:[.36,-.65,2.45,3.85,1.04],grimoire:[.67,-.29,2.41,4.4,.7],curse:[-.23,-1.08,2.31,5.18,1.07],
  pyre:[1.49,.72,2.54,5.4,1.33],prism:[.69,.75,2.86,5.11,1.2],breath:[.48,.68,2.61,3.79,.92],
  tempest:[-.86,-.52,2.45,4.6,.72],psyche:[-.41,.86,2.46,4.13,1.2],umbra:[1.07,-.63,2.59,4.41,1],
  ritual:[.94,.83,2.61,6.1,.96],duel:[.83,-.56,2.62,4.1,.82],babylon:[-.52,.46,3.45,5.9,.95],
  dust:[.18,.34,1.35,1.35,.61]
}
function dice(seed){
  let x=seed|0
  return ()=>((x=Math.imul(x,1664525)+1013904223>>>0)>>>0)/4294967296
}
const prefix=/* glsl */`
  uniform vec3 lowTint,tint,hot;
  uniform float seconds,phase,swirl,age,strike,weight,style,soil;
  uniform vec2 breeze,thrust;
  uniform vec4 flow;
  varying vec2 plane;
  varying vec4 power;
`
const particle=prefix+/* glsl */`
  attribute vec4 pick;
  vec3 advect(float t){
    float a=pick.x*6.28318,b=pick.y,c=pick.z,h=pick.w;
    float time=t*flow.x;
    float theta=a+flow.y*t*(.46+c)+.26*swirl*sin(2.4*b+1.24*t+c*5.2);
    float v=fract(b+time*(.14+.089*h));
    float rad=flow.z*(.25+.95*c+.12*swirl*sin(6.28318*v+time+a));
    float height=.08+flow.w*v;
    float offset=age+t-seconds;
    float kick=1.-exp(-max(0.,offset)*(1.61+2.*h));
    float push=kick*weight;
    if(soil>.5){
      float delay=b*.15;
      float life=clamp(phase*1.52-delay,0.,1.);
      float range=pow(life,.76)*(.5+2.35*pick.z);
      rad=range*(1.+.39*cos(a*3.+1.7));
      theta=a+.15*t;
      height=.09+(1.-life)*life*5.5*b*(.27+c);
    }else{
      float spin=smoothstep(.15,.43,phase)*(1.-smoothstep(.42,.88,phase));
      rad*=1.-.33*swirl*spin*(1.-c)+.32*push;
      height+=1.2*push*(.3+h)*sin(a+b*4.);
    }
    vec2 xz=vec2(cos(theta),sin(theta))*rad;
    xz+=.12*breeze*(v-.31);
    xz.y+=soil>.5?0.:1.71*(h-.33);
    vec3 loc=vec3(xz.x,height,xz.y);
    loc.xy+=thrust*push*1.09;
    return loc;
  }
  void main(){
    vec3 p=advect(seconds);
    vec4 local=modelViewMatrix*vec4(p,1.);
    vec2 dv=(modelViewMatrix*vec4(p-advect(seconds-.018),0.)).xy;
    float speed=length(dv);
    vec2 d=normalize(dv+vec2(.0001));
    float blur=smoothstep(.64,3.84,abs(p.z));
    float scale=.014+.023*pick.w+.102*blur+.012*strike;
    if(soil>.5)scale*=.87;
    vec2 size=vec2(scale+min(.098,speed*.86),scale);
    local.xy+=mat2(d.x,d.y,-d.y,d.x)*(position.xy*size);
    gl_Position=projectionMatrix*local;
    float v=fract(pick.y+seconds*flow.x*(.14+.089*pick.w));
    float fade=smoothstep(0.,.18,v)*(1.-smoothstep(.74,1.,v));
    float pulse=.14+.72*pow(.5+.5*cos(seconds*4.+pick.z*25.),3.);
    if(soil>.5){
      float life=phase*1.52-.15*pick.y;
      fade=smoothstep(.0,.11,life)*(1.-smoothstep(.59,.98,life));
      pulse=.38+.49*pick.w;
    }
    plane=position.xy;
    power=vec4((pulse+.55*strike)*fade*smoothstep(.04,.18,p.y),blur,pick.z,pick.w);
  }`
const paint=prefix+/* glsl */`
  void main(){
    vec2 q=plane;
    float r=length(q);
    float aa=min(.42,.54*fwidth(r));
    float spot=1.-smoothstep(.075,.29+aa,r);
    float lens=exp(-4.*r*r)*.16+.054*exp(-abs(r-.58)*12.);
    float shape=mix(spot+.16*exp(-6.*r*r),lens,power.y);
    float glint=exp(-14.*abs(q.x*q.y)-r*2.)*smoothstep(.82,.98,power.w);
    vec3 c=mix(tint,hot,power.z*.88)*(1.+strike*.37);
    c=mix(c,lowTint,.47*power.y);
    float alpha=(shape+.41*glint)*power.x*style;
    gl_FragColor=vec4(c*1.27,min(1.,alpha));
    #include <colorspace_fragment>
  }`
export function transport(node,r){
  const field=fields[r.kind],soil=r.kind==='dust'
  if(r.kind==='vault'&&r.loop)return
  if(r.mod||!field||r.lod>1||r.quality==='eco'||soil&&!dustIds.has(r.id)||r.shieldMode==='still')return
  const rand=dice(r.seed??r.id),ev=contacts(r)
  const impacts=ev.filter(h=>['blast','quake','splash'].includes(h.type)&&h.power>.3)
    .map(h=>({point:h.point||[0,h.type==='blast'?1.68:.14,0],at:h.at,power:h.power*.86,ground:h.type!=='blast'}))
  const volume=impacts.length&&r.lod===0&&!soil?contactVolume(node,r,impacts,voxelNoise(rand)):null
  const count=Math.max(16,Math.round((r.density??1)*(soil?560:498)*(r.style==='natural'?.76:1)))
  const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2))
  geo.setAttribute('pick',new T.InstancedBufferAttribute(Float32Array.from({length:count*4},rand),4))
  geo.instanceCount=count
  const u=value=>({value}),c=r.colors.map(hex=>u(new T.Color(hex)))
  const uniforms={
    seconds:u(0),phase:u(0),age:u(-1),strike:u(0),weight:u(0),swirl:u(r.turbulence??1),
    lowTint:c[0],tint:c[1],hot:c[2],thrust:u(new T.Vector2()),breeze:u(new T.Vector2()),
    style:u(r.style==='natural'?.69:1),flow:u(new T.Vector4(...field)),soil:u(+soil)
  }
  const mesh=new T.Mesh(geo,new T.ShaderMaterial({
    uniforms,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:particle,fragmentShader:paint
  }))
  mesh.renderOrder=8;mesh.name='Drift · secondary transport';mesh.frustumCulled=false;node.add(mesh)
  const ramp=T.MathUtils.smoothstep
  return (t,x,z)=>{
    const phase=t/r.duration
    uniforms.breeze.value.set(x,z)
    uniforms.phase.value=r.loop?.31:phase
    uniforms.seconds.value=t
    uniforms.style.value=(r.style==='natural'?.68:1)*(r.loop?1:ramp(phase,0,.135)*(1-ramp(phase,.78,1)))
    let hit,age=0
    for(const entry of ev)if(entry.at<=phase)hit=entry
    if(hit)age=(phase-hit.at)*r.duration
    uniforms.age.value=hit?age:-1
    uniforms.strike.value=hit?hit.power*Math.exp(-age*4.3):0
    uniforms.weight.value=hit?field[4]*hit.power:0
    uniforms.thrust.value.set(hit?.x??0,hit?.y??0)
    volume?.(phase,x,z)
  }
}
