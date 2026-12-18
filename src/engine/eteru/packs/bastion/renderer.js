import {impactSite,ejecta} from './ejecta.js'
import {innerSkin,lanceVertex,lanceFragment,casingVertex,casingFragment} from './lanes.js'
import * as T from 'three'
import {point,patches} from './surfaces.js'

function shell(shape,lod){
  const count=patches[shape],mesh=new T.BufferGeometry(),pos=[],uv=[],cells=[],idx=[]
  const detail=[1,.72,.48,.29][lod]||1
  const nu=Math.max(6,Math.ceil(detail*(shape===35?10:shape===33?46:112/Math.sqrt(count))))
  const nv=Math.max(4,Math.ceil(detail*(shape===16?48:32/Math.sqrt(count)+9)))
  for(let i=0;i<count;i++){
    const start=pos.length/3
    for(let j=0;j<=nv;j++)for(let k=0;k<=nu;k++){
      const u=k/nu,v=j/nv
      pos.push(...point(shape,u,v,i))
      uv.push(u,v);cells.push(i)
      const n=start+j*(nu+1)+k
      if(j*k)idx.push(n-1,n-nu-2,n,n,n-nu-2,n-nu-1)
    }
  }
  mesh.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  mesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  mesh.setAttribute('part',new T.Float32BufferAttribute(cells,1))
  mesh.setIndex(idx)
  return mesh
}
const shared=`
uniform float clock,cycle,crack,hit,force,shine,seed,build,fracture;
uniform vec3 a,b,c,site,surfaceNormal;
uniform float reach;
uniform vec2 flow,target;
varying vec3 P;
varying vec2 tile;
varying float groupID;
float sat(float v){return clamp(v,0.,1.);}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
mat2 rot(float v){return mat2(cos(v),sin(v),-sin(v),cos(v));}
`
const design=[
  'float plate=0.36*edge+.57*cellLight;float trim=smoothstep(.64,.79,cellLight)*.16;',
  `float z=radius*3.; float orbit=fract(z-.2);
   float letters=abs(sin(theta*30.+floor(z)*43.+sin(clock))*sin(z*16.+sin(theta*27.)*2.6));
   float plate=.82*exp(-abs(orbit-.12)*43.)+.54*smoothstep(.55,.69,letters)*smoothstep(.0,.13,.29-abs(orbit-.58));
   float trim=.78*exp(-abs(length(p)-1.9)*69.)+.19*cellLight;`,
  `float lines=sin(14.*P.y+sin(P.x*1.72+clock)*2.+sin(P.z*3.-clock)+clock*3.);
   float plate=.39*pow(.5+.5*lines,4.)+.24*pow(.5+.5*cos(P.y*71.+lines*4.-clock*4.),7.);
   float trim=.35*edge;`,
  `float diamonds=abs(fract((P.x+P.z+P.y)*2.)-.5)+abs(fract((P.x+P.z-P.y)*2.)-.5);
   float plate=.82*exp(-diamonds*9.)+.36*exp(-abs(diamonds-.48)*43.);
   float trim=.48*edge+pow(.5+.5*cos(P.y*12.+clock),14.)*.5;`,
  `float plate=.19+.31*id+.47*cellLight+.25*sin(2.*theta+P.y*2.+clock);
   float trim=pow(sat(dot(normal,normalize(vec3(sin(clock),.8,.47)))),5.)*.9;`,
  `float lines=.5+.5*cos(theta*12.+radius*8.+sin(3.*P.y+clock)*3.+4.*clock);
   float plate=.65*pow(lines,5.)+.17*step(.46,lines);float trim=.35*cellLight+.32*edge;`
]
// These travelling signals act only on emission. The shell positions
// remain in the original coordinate frame, even under maximum wind.
const conduit=[
  'P.y*.36+.083*floor(field.x)+.026*field.y',
  'radius*.67+theta*.31830989',
  'P.y*.51+.087*sin(P.x*2.7+P.z+clock)',
  '(P.x+P.z)*.37+abs(P.y-2.67)*.31',
  'P.y*.26-P.x*.42+.075*id',
  'theta*.47746483+radius*.44+.061*sin(3.*P.y-clock)'
]
export function bastion(group,r){
  const form=r.variant,simple=r.lod>=2,steady=!r.shieldMode||r.shieldMode==='still'
  const impact=r.shieldMode==='impact',breaking=r.shieldMode==='break',raise=r.shieldMode==='raise'
  const finish=r.finish??0,duration=r.duration||6
  const wrap=[0,3,4,5,13,16,17,19,25,27,29,31,33,34,35,36].includes(form)
  const u=value=>({value}),uniforms={build:u(1),fracture:u(0),clock:u(0),cycle:u(0),crack:u(0),shine:u(0),hit:u(-1),force:u(r.force??1),seed:u(((r.seed??r.id??0)%999)*.313),
    flow:u(new T.Vector2()),target:u(new T.Vector2((r.impactX??0)*2,(r.impactY??0)*2)),a:u(new T.Color(r.colors[0])),b:u(new T.Color(r.colors[1])),c:u(new T.Color(r.colors[2]))}
  const surface=shell(form,r.lod)
  const {p:site,n:axis}=impactSite(surface,r)
  uniforms.site=u(site);uniforms.surfaceNormal=u(axis);uniforms.reach=u(r.shockRadius??1)
  function add(geo,vs,fs,order){
    const material=new T.ShaderMaterial({uniforms,transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
      blending:T.AdditiveBlending,vertexShader:shared+vs,fragmentShader:shared+fs})
    const mesh=new T.Mesh(geo,material)
    mesh.userData.pickShield=order===4;mesh.frustumCulled=false;mesh.renderOrder=order;group.add(mesh)
    return mesh
  }
  const skin=add(surface,`
    varying vec3 viewer;
    attribute float part;
    void main(){
      P=position;tile=uv;groupID=part;
      // Rigid in world space. Only released fragments can separate.
      vec3 pos=P;
      ${form===39&&(steady||r.shieldMode==='powered')?'pos.xy+=(P.xy-vec2(0.,2.73))*(.21+hash(vec2(part))*.32)*crack*crack;pos.z+=sin(part*53.)*crack;':''}
      vec4 mv=modelViewMatrix*vec4(pos,1.);
      viewer=-mv.xyz*mat3(modelViewMatrix);
      gl_Position=projectionMatrix*mv;
    }`,`
    varying vec3 viewer;
    float glow(float d,float width){return width/(abs(d)+width);}
    void main(){
      vec2 p=P.xy-vec2(0.,2.73);
      vec3 normal=normalize(cross(dFdx(P),dFdy(P))+vec3(.000001));
      vec3 eye=normalize(viewer);
      float fres=pow(max(0.,1.-abs(dot(normal,eye))),2.);
      vec3 reflected=reflect(-eye,normal);
      float sky=smoothstep(-.3,.7,reflected.y);
      float sun=pow(sat(dot(normalize(vec3(-.31,.53,.74)),reflected)),17.);
      float gleam=exp(-abs(reflected.y+.12+reflected.x*.23)*12.);
      float rim=exp(-abs(reflected.x-.79)*19.);
      float radius=length(p)+.0001,theta=atan(p.y,p.x+.00001);
      vec2 field=vec2(P.x+P.z*.577,P.y-P.z*.352)*2.65;
      vec2 scale=vec2(1.,1.732);
      vec2 g=mod(field,scale)-scale*.5,h=mod(field+scale*.5,scale)-scale*.5;
      vec2 q=dot(g,g)<dot(h,h)?g:h;
      float id=hash(floor((field-q)*3.+seed));
      q=abs(q);
      float hexd=.5-max(dot(q,vec2(.5,.866)),q.x);
      float cellLight=exp(-abs(hexd)*32.)*(.44+.36*sin(id*55.+clock*2.+P.y));
      vec2 sides=min(tile,1.-tile)/max(fwidth(tile),vec2(.0001));
      float edge=${!steady&&wrap?(form===16?'0.':'exp(-.81*sides.y)'):'exp(-.81*min(sides.x,sides.y))'};
      ${design[r.finish]||design[0]}
      vec3 offset=P-site;
      radius=length(offset)+.0001;
      theta=atan(offset.y,offset.x+.00001);
      float age=max(hit,0.);
      float ring=step(0.,hit)*exp(-age*1.67)*force;
      float shockDistance=radius/max(.25,reach);
      float front=shockDistance-age*6.4;
      float ignite=ring*exp(-abs(front)*3.6);
      float shock=ring*(1.06*glow(front,.071)+.56*glow(shockDistance-age*4.,.12)+1.71*exp(-radius*3.3));
      shock+=ignite*(.61*cellLight+.36*plate+.19*id)+ring*cellLight*glow(front+.71,.16);
      float relight=${impact?'smoothstep(.61,.79,cycle)*(1.-smoothstep(.89,.99,cycle))':'0.'};
      shock+=relight*glow(radius-16.*(.96-cycle),.134)*(.4+.58*cellLight);
      float damage=crack*smoothstep(-.6,.25,age*8.*reach-radius);
      float split=0.;
      if(damage>.001){
        float w=theta*2.069+seed+.096*sin(9.*radius+theta*7.)+.083*sin(19.*radius+theta*3.);
        float d=abs(fract(w)-.5)*radius;
        float crackLine=glow(d,.012+.24*min(.068,fwidth(d)))*smoothstep(1.3,1.9,damage+hash(vec2(floor(w),seed))+.6-.13*radius);
        float fissure=1.-smoothstep(.009,.058,hexd);
        split=damage*(crackLine*2.6+fissure*.56*step(.45,id));
        if(id>.94-.18*damage && hexd>.022 && radius<3.6*damage && age>.25+id*.43)discard;
      }
      float edgeGlint=(.13+.41*fres)*gleam+.35*sun+.13*rim;
      float bright=.057+.57*plate+.53*trim+.71*edge+.38*fres+.095*id+shock+split;
      bright+=.055*sky+edgeGlint+.33*cellLight*edgeGlint;
      float visibility=1.;
      ${steady?'':`
      // Short bright leading rail, a broader wake, and a counter-flow in
      // the cell boundaries. Each finish has its own propagation direction.
      float path=${conduit[finish]||conduit[0]};
      float band=abs(fract(path-2.*cycle+.5)-.5);
      float lead=1.-smoothstep(.007,.036+min(.045,fwidth(path)),band);
      float trail=exp(-14.*band);
      float runner=pow(.5+.5*cos(6.283185*(tile.x+tile.y+groupID*.23)-clock*3.),8.);
      float nodes=exp(-length(q)*18.)*pow(.5+.5*sin(clock*3.+id*31.),6.);
      float inkTrace=trail*(.17+.41*plate+.33*trim)+lead*(.18+.36*cellLight);
      bright+=inkTrace+edge*(.15+.95*runner)+nodes*.83;
      bright+=.08*sin(clock*2.+P.y+P.x*.42)*plate;
      ${raise?`
      float delay=.052+.69*sat((P.y+.21*P.x+.28*P.z)/6.43)+id*.13;
      delay*=1.-edge*.42;
      visibility=smoothstep(max(0.,delay-.05),delay+.094,build);
      bright+=1.17*exp(-abs(delay-build)*29.);
      `:''}
      ${breaking?`
      float release=.096+.46*sat(radius*.26)+.32*id+.08*hash(vec2(groupID,seed));
      visibility=1.-smoothstep(release-.041,release+.02,fracture);
      bright+=.91*exp(-abs(release-fracture)*39.);
      `:''}
      if(visibility<.002)discard;
      `}

      ${r.style==='toon'?'bright=floor(bright*4.)*.31;':r.style==='natural'?'bright*=.77;':r.style==='stylized'?'bright=.26*floor(4.*bright)+.12;':''}
      float pane=pow(sat(1.-2.*hexd),3.);
      vec3 rgb=mix(a,b,sat(bright*1.36))+c*(.32*trim+max(0.,bright-.65)*1.03);
      rgb+=c*(sun*.41+.14*gleam+.12*pane)+mix(a,b,.56)*sky*.23;
      rgb*=1.-.52*damage*exp(-radius*1.7);
      float glass=${[3,4,5,9,10,12,16,17,26,34,35].includes(form)?'.82':'1.'};
      gl_FragColor=vec4(rgb,sat(bright*.73)*shine*visibility*(gl_FrontFacing?.93:.72)*glass);
      #include <colorspace_fragment>
    }`,4)
  skin.name='Rigid contact surface'
  const round=[3,4,5,13,16,19,25,29,31,34,36].includes(form)
  if(!simple)innerSkin(add,surface,round,raise,breaking)
  if(steady){
    uniforms.clock.value=0
    uniforms.hit.value=1.6
    uniforms.force.value=0
    uniforms.crack.value=r.damage
    uniforms.shine.value=1
    return ()=>{}
  }
  const attack=(impact||breaking)&&(r.force??1)>0
  let blast,lance,spindle
  if(attack){
    const fg=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2,simple?24:72,1))
    fg.instanceCount=simple?3:7
    fg.setAttribute('instanceKey',new T.InstancedBufferAttribute(Float32Array.from({length:fg.instanceCount},(_,i)=>i),1))
    lance=add(fg,lanceVertex,lanceFragment,5)
    lance.name='Converging lance'
    if(!simple){
      const shape=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1,44,18))
      shape.instanceCount=4
      shape.setAttribute('layerIndex',new T.InstancedBufferAttribute(new Float32Array([0,1,2,3]),1))
      spindle=add(shape,casingVertex,casingFragment,6)
      spindle.name='Helical lance head'
    }
    blast=ejecta(group,r,[{point:site.toArray(),n:axis.toArray(),power:(r.force??1)*(breaking?1.32:.93),at:.36}],uniforms)
  }
  // Edge pins and detached pieces share one instanced draw. Anchors are
  // sampled once from the same analytic patch used by the shell.
  const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
  const count=patches[form],density=Math.max(.15,r.density??1)
  const pins=Math.max(9,Math.floor((simple?34:88)*density))
  const fragments=attack?Math.floor((simple?46:149)*density*(r.spall??1)):0
  const n=pins+fragments,anchors=new Float32Array(n*4)
  const fract=x=>x-Math.floor(x)
  for(let i=0;i<n;i++){
    const u=fract(.377+i*.61803398875),v=fract(.186+i*.754877666)
    const edge=i%4
    const a=point(form,i<pins&&!wrap&&edge===0?0:u,i<pins&&edge===1&&form!==16?1:v,i%count)
    anchors.set([...a,i<pins?-i-1:i+1],4*i)
  }
  g.instanceCount=n;g.setAttribute('anchor',new T.InstancedBufferAttribute(anchors,4))
  add(g,`attribute vec4 anchor;
    varying vec3 info;
    void main(){
      float sid=abs(anchor.w),ra=hash(vec2(sid,seed)),rb=hash(vec2(sid,seed+57.));
      vec3 p=anchor.xyz;
      float rad=length(p-site);
      float pin=step(anchor.w,0.);
      float alpha=.0,angle=.0;
      vec2 extent;
      if(pin>.5){
        float pulse=pow(.5+.5*cos(clock*3.+ra*6.283185+2.7*p.y),10.);
        alpha=(.11+.87*pulse)*smoothstep(.09+.69*sat(p.y/6.),.19+.69*sat(p.y/6.),build);
        alpha*=1.-smoothstep(.05,.46,fracture);
        extent=vec2(.125+.29*pulse)*(.49+.72*rb);
      }else{
        float detach=${breaking?`(.079+.029*rad+ra*.111)*${duration.toFixed(5)}`:'ra*.21'};
        float age=hit-detach;
        float t=max(age,0.),theta=rb*6.283;
        vec3 direction=normalize(p-site+vec3(.001));
        vec3 vel=(vec3(sin(theta),cos(theta),ra*.5+.09)*(1.+3.*ra)+direction*.87)*force;
        ${breaking?'vel*=.63;vel.y+=.74;':'p=mix(site,p,.043);'}
        p+=vel*t*reach;
        p.xz+=.09*clamp(flow,vec2(-7.),vec2(7.))*t*t;
        p.y-=3.57*t*t;
        alpha=shine*(1.-smoothstep(.19,1.+rb,t))*step(0.,age)*smoothstep(0.,.11,p.y);
        angle=theta+t*5.;
        extent=vec2(.045+.112*ra,.17+.18*ra)*alpha*${breaking?'1.61':'1.'};
      }
      info=vec3(alpha,pin,rb);tile=uv;
      vec4 mv=modelViewMatrix*vec4(p,1.);
      mv.xy+=rot(angle)*(position.xy*extent)*length(modelViewMatrix[0].xyz);
      gl_Position=projectionMatrix*mv;
    }`,`varying vec3 info;
    void main(){
      if(info.x<.006)discard;
      vec2 p=tile*2.-1.;
      float d=length(p);
      vec3 color=mix(c*1.41,b,tile.y);
      float opacity=info.x;
      if(info.y>.5){
        float core=exp(-d*d*39.);
        float rays=exp(-min(abs(p.x),abs(p.y))*18.)*(1.-smoothstep(.07,.96,d));
        opacity*=core+.43*rays+.36*exp(-d*4.);
        color=c*(1.17+core)+b*.46;
      }else{
        float shape=max(abs(tile.x-.5)-tile.y*.52,tile.y-.93+.11*p.x);
        shape=max(shape,abs(p.x)*.51+tile.y*.36-.68);
        opacity*=1.-smoothstep(-.014,.02+min(.19,fwidth(shape)),shape);
        float edge=exp(-abs(shape)*52.);
        color=mix(a,b,.21+.52*smoothstep(-.018,.018,p.x)+.18*info.z)+c*(.23+edge);
        opacity*=.88;
      }
      gl_FragColor=vec4(color,opacity);
      #include <colorspace_fragment>
    }`,5)
  return (t,wx=0,wz=0)=>{
    const phase=impact||r.shieldMode==='powered'?(t/duration)%1:Math.min(1,t/duration)
    const smooth=(a,b)=>T.MathUtils.smoothstep(phase,a,b)
    if(impact||breaking)uniforms.flow.value.set(wx,wz)
    uniforms.clock.value=phase*2*Math.PI
    uniforms.cycle.value=phase
    uniforms.hit.value=impact||breaking?(phase-.36)*duration:1.6
    if(attack){
      const time=uniforms.hit.value
      lance.visible=time>=-1.05&&time<=.23
      if(spindle)spindle.visible=time>=-1.05&&time<=.097
      blast(phase*duration,wx,wz)
    }
    if(!impact&&!breaking)uniforms.force.value=0
    uniforms.crack.value=(impact||breaking)?Math.max(breaking?.82:.13,r.damage??0)*smooth(.36,.52)*(impact?1-smooth(.72,.98):1):r.damage??0
    uniforms.shine.value=breaking?1-smooth(.78,1):1
    uniforms.build.value=raise?smooth(0,.24)*(1-smooth(.8,1)):1
    uniforms.fracture.value=breaking?smooth(.39,.77):0
  }
}
