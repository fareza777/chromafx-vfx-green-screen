import * as T from 'three'

// RG and BA encode the two adjacent z planes of two independent scalar fields.
// A single bilinear lookup plus one interpolation supplies both warp axes.
function flowMap(){
  const data=new Uint8Array(128*128*4)
  let state=71791
  const byte=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>24)
  for(let i=0;i<data.length;i+=4){
    data[i]=byte()
    data[i+1]=byte()
  }
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    const i=4*(x+y*128),j=4*(((x+17)&127)+((y+43)&127)*128)
    data[i+2]=data[j]
    data[i+3]=data[j+1]
  }
  const tex=new T.DataTexture(data,128,128,T.RGBAFormat)
  tex.magFilter=tex.minFilter=T.LinearFilter
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.needsUpdate=true
  return tex
}

const header=`
  uniform float seconds,phase,jitter,swirl,mode,look,fade,flash,front,cycle;
  uniform vec3 ash,fire,core;
  uniform vec2 gust;
  uniform vec4 body;
  const float TAU=6.28318530718;
  float sat(float a){return clamp(a,0.,1.);}
  float sq(float x){return x*x;}
  vec2 polar(float a){return vec2(cos(a),sin(a));}
  mat2 spin(float a){vec2 h=polar(a);return mat2(h.x,h.y,-h.y,h.x);}
`
const flow=`
  uniform sampler2D kilnField;
  vec2 flow(vec3 p){
    vec3 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    vec4 pair=textureLod(kilnField,(i.xy+f.xy+i.z*vec2(17.,43.)+.5)/128.,0.);
    return mix(pair.rg,pair.ba,f.z);
  }
  vec3 tone(vec3 c){
    if(look==1.)return .81*c;
    if(look==2.)return 1.09*c;
    if(look==3.)return .034+floor(6.*c+.28)/6.;
    return c;
  }
`
export function field(r,variant){
  const lod=Math.max(r.quality==='eco'?2:0,Math.min(3,r.lod|0))
  const [ash,fire,core]=r.colors.map(c=>new T.Color(c))
  const seed=r.seed??r.id,uniform=value=>({value})
  const uniforms={
    seconds:uniform(0),phase:uniform(0),cycle:uniform(0),kilnField:uniform(flowMap()),
    ash:uniform(ash),fire:uniform(fire),core:uniform(core),swirl:uniform(r.turbulence??1),
    mode:uniform(variant),look:uniform(({natural:1,stylized:2,toon:3})[r.style]||0),
    jitter:uniform((seed%121)*.813),gust:uniform(new T.Vector2()),body:uniform(new T.Vector4()),
    fade:uniform(1),flash:uniform(0),front:uniform(0)
  }
  function layer(group,label,geo,shaders,order,options={}){
    const material=new T.ShaderMaterial({
      uniforms:{...uniforms,...options.uniforms},transparent:true,depthWrite:false,
      blending:options.add?T.AdditiveBlending:T.NormalBlending,
      side:options.two?T.DoubleSide:T.FrontSide,forceSinglePass:true,
      vertexShader:header+shaders[0],
      fragmentShader:header+flow+shaders[1].replace('FINISH','\n#include <colorspace_fragment>\n')
    })
    const mesh=new T.Mesh(geo,material)
    mesh.name='Kiln / '+label
    mesh.renderOrder=order
    mesh.frustumCulled=false
    group.add(mesh)
    return mesh
  }
  function copies(count,u=1,v=1){
    const geometry=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2,u,v))
    const data=new Float32Array(count*4)
    let k=seed^Math.imul(count,317)
    for(let i=0;i<data.length;i++)data[i]=((k=Math.imul(k,1664525)+1013904223>>>0)/4294967296)
    geometry.setAttribute('lot',new T.InstancedBufferAttribute(data,4))
    geometry.instanceCount=count
    return geometry
  }
  function update(seconds,wx=0,wz=0){
    const p=seconds/r.duration
    uniforms.phase.value=r.loop?p%1:p
    uniforms.cycle.value=Math.cos(2*Math.PI*p)
    uniforms.seconds.value=seconds
    const force=Math.hypot(wx,wz)
    uniforms.gust.value.set(wx,wz).multiplyScalar(1/(2.4+.62*force))
    if(r.contacts?.length&&r.cine){
      const a=seconds-r.cine.hit*r.duration,b=seconds-r.cine.wave*r.duration
      uniforms.flash.value=a<0?0:Math.exp(-a*4.4)
      uniforms.front.value=b<0?0:Math.min(1,b*.95)
    }
    return uniforms.phase.value
  }
  return {uniforms,update,layer,copies,lod,variant,density:r.density??1}
}

// Char, reflected light and the pressure wave all share the emitter's footprint.
export const ground=[
`
  varying vec2 uv0;
  void main(){
    uv0=position.xy;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x,.018,position.y,1.);
  }
`,`
  varying vec2 uv0;
  void main(){
    float t=seconds;
    vec2 p=uv0;
    vec2 coarse=flow(vec3(p*5.,jitter));
    vec2 fine=flow(vec3(p*19.+coarse*2.7,jitter+3.));
    vec2 hot=flow(vec3(p*8.+coarse*1.6,jitter+.68*t));
    float l=length(p);
    float r=l+.098*(coarse.x-.5)+.055*(fine.y-.5);
    float rim=mode==0.?.415:mode==9.?.53:mode==11.?phase*.81:mode==3.?.28:.12;
    if(mode==8.)r=length(vec2(max(0.,abs(p.x)-.51),p.y*.59))+.09*(fine.x-.5);
    if(mode==10.)r=length(vec2(abs(p.x)-.47,p.y*.67))+.08*(fine.y-.5);
    float u=abs(r-rim);
    float cracks=1.-smoothstep(.002,.047,abs(fine.x+.19*coarse.x-.58));
    float fireline=exp2(-34.*u)*(hot.y+.17)+.18*exp2(-8.*u);
    float scorch=(1.-smoothstep(.19,.88,r))*(.36+.55*fine.y);
    float blast=exp2(-67.*abs(l-.22-.69*front))*(1.-front)*smoothstep(0.,.04,front);
    float mul=mode==1.||mode==2.||mode==4.||mode==5.?.26:1.;
    float glow=fireline*(.38+.96*hot.x+1.6*cracks)*mul;
    vec3 c=vec3(.008,.003,.004)+.19*ash*scorch+glow*mix(ash,fire,.48)+blast*(core+fire);
    c+=flash*fire*(1.-smoothstep(0.,.7,r));
    float alpha=sat(.84*scorch+1.42*glow+blast+.19*flash)*(1.-smoothstep(.79,.982,l))*fade;
    gl_FragColor=vec4(tone(c),alpha);
    FINISH
  }
`]

// The lights are camera-facing elliptical SDFs. Their elongated axis follows
// the projected tangent, including the radial burst and the wind component.
export const sparks=[
`
  attribute vec4 lot;
  varying vec2 pixel;
  varying vec2 attenuation;
  void main(){
    float age=fract(lot.x+seconds*(.31+.52*lot.y));
    float turn=TAU*lot.z+2.7*age;
    vec2 d=polar(turn);
    float strength=mode==0.?.56:mode<6.?.68:.88;
    float height=(.65+4.9*lot.w*lot.w)*age;
    vec2 foot=d*(.37+(1.-lot.w)*1.62);
    if(mode==0.){
      foot=d*(2.08+lot.y*1.19*age);
      height=(.34+2.27*lot.w*lot.w)*sin(age*3.141593);
    }
    if(mode==7.)foot=d*(.64+.47*age);
    if(mode==8.)foot.x=7.1*(lot.z-.5);
    if(mode==9.)foot=d*2.4;
    if(mode==10.)foot=vec2(sign(lot.z-.5)*1.78*(1.-age),lot.y-.5);
    if(mode==11.){
      foot=d*(phase*4.05+.24*lot.y);
      height*=.57;
    }
    vec2 wind=gust*age*age*1.71;
    vec3 p=vec3(foot.x+wind.x,height+.043,foot.y+wind.y);
    vec3 tangent=vec3(.18*d.x+gust.x,.63,.18*d.y+gust.y);
    if(mode<6.&&mode>0.){
      vec3 axis=normalize(vec3(d.x,lot.y*2.-1.,d.y));
      if(mode==5.)axis=vec3(d.x,lot.y*.15-.07,d.y);
      float radius=(mode==5.?1.11+.77*lot.x:1.04+.48*age)*body.w;
      p=body.xyz+radius*axis;
      tangent=vec3(-d.y,.14,d.x);
      if(mode==5.)p.xy=body.xy+spin(.25+.16*cycle)*(p.xy-body.xy);
      if(mode==3.&&phase>.64){
        float ageOut=(phase-.64)*2.8;
        p=vec3(d.x,.0,d.y)*ageOut*(2.6+lot.z*3.1);
        p.y=.11+5.23*lot.y*sin(ageOut*3.14);
        tangent=vec3(d.x,cos(3.14*ageOut),d.y);
      }
    }
    float impulse=flash*lot.y;
    p.xz+=d*impulse;
    p.y+=impulse*lot.w;
    vec4 center=modelViewMatrix*vec4(p,1.);
    vec2 dir=normalize((modelViewMatrix*vec4(tangent,0.)).xy+.00001);
    float size=(.016+.037*pow(lot.w,5.))*(1.+impulse);
    vec2 offset=position.xy*vec2(size,size*(1.5+3.1*lot.y));
    center.xy+=(dir*offset.y+vec2(dir.y,-dir.x)*offset.x)*length(modelViewMatrix[0].xyz);
    gl_Position=projectionMatrix*center;
    pixel=position.xy;
    attenuation=vec2(fade*strength*sin(3.141593*age)*(.66+.34*sin(19.*seconds+turn)),lot.y);
  }
`,`
  varying vec2 pixel;
  varying vec2 attenuation;
  void main(){
    float r=dot(pixel,pixel);
    float halo=exp2(-7.*r),bead=exp2(-32.*r);
    gl_FragColor=vec4((fire*3.1+core*(bead+.1)*2.1)*(.45+attenuation.y),attenuation.x*(.52*halo+bead));
    FINISH
  }
`]
