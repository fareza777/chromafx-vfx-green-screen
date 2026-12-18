import * as T from 'three'

// Store the next slab in G. The two samples along Z then share a single
// bilinear fetch and no emitter needs a large, unique 3D noise asset.
export function voxelNoise(random){
  const pixels=new Uint8Array(256*256*2)
  for(let i=0;i<pixels.length;i+=2)pixels[i]=random()*256
  for(let y=0;y<256;y++)for(let x=0;x<256;x++)
    pixels[2*(x+y*256)+1]=pixels[2*(((x+37)&255)+((y+17)&255)*256)]
  const map=new T.DataTexture(pixels,256,256,T.RGFormat)
  map.magFilter=map.minFilter=T.LinearFilter
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.needsUpdate=true
  return map
}
export const sampleVolume=`
  float slab(sampler2D source,vec3 p){
    vec3 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    vec2 samplePair=texture2D(source,(i.xy+f.xy+i.z*vec2(37.,17.)+.5)/256.).rg;
    return mix(samplePair.x,samplePair.y,f.z);
  }
  float billow(sampler2D source,vec3 p){
    const mat3 shear=mat3(.00,.8,.60,-.8,.36,-.48,-.60,-.48,.64);
    vec3 tilted=shear*p*2.15+11.7;
    return .57*slab(source,p)+.29*slab(source,tilted)+.14*slab(source,shear*tilted*2.17);
  }
`

// A true local-space density field. Each instance has one immutable interval.
// The ray is reconstructed at the proxy and clipped to both the expanding
// ellipsoid and the contact plane, even through a rotated or scaled parent.
export function contactVolume(group,r,events,atlas){
  if(!events.length)return
  const lod=Math.max(0,Math.min(3,r.lod|0))
  const cheap=r.quality==='eco'||r.style==='toon'||r.style==='stylized'
  const taps=cheap?5:[13,10,7,5][lod]
  const cat=r.kind==='cataclysm'
  const hot=r.element==='Fire',chill=['Ice','Water','Air'].includes(r.element)
  const voidCore=['Shadow','Cosmos'].includes(r.element)
  const dust=['Metal','Earth'].includes(r.element)&&!cat
  const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2))
  const attr=(name,fn)=>geo.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(events.flatMap(fn)),4))
  attr('eventAt',({point,at})=>[...point,at])
  attr('pulse',({power,ground},i)=>[Math.sqrt(power),ground?1:0,((r.seed||r.id)+i*31.7)%73,
    cat?.32:ground?.38:.235])
  geo.instanceCount=events.length
  const slot=value=>({value})
  const [ink,mid,tip]=r.colors.map(c=>slot(new T.Color(c)))
  const uniforms={ink,mid,tip,atlas:slot(atlas),phase:slot(0),wind:slot(new T.Vector2()),curl:slot(r.turbulence??1)}
  const base=`
    varying vec3 observer,through;
    varying vec4 state;
    uniform vec2 wind;
    uniform float phase,curl;
  `
  const shader=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,
    vertexShader:base+`
      attribute vec4 eventAt,pulse;
      void main(){
        float age=(phase-eventAt.w)/pulse.w;
        if(age<=.0||age>=1.){
          gl_Position=vec4(3.,3.,1.,1.);
          return;
        }
        float travel=1.-exp(-4.2*age);
        float extent=pulse.x*(.12+travel)*${cat?'4.46':'2.82'};
        vec3 o=eventAt.xyz;
        o.xz+=wind*(.044+.19*age)*age*age;
        o.y+=extent*(.14*age+.11*pulse.y);
        vec4 mv=modelViewMatrix*vec4(o,1.);
        float scale=length(modelViewMatrix[0].xyz);
        vec3 offset=vec3(position.xy*extent*scale,0.);
        mat3 toLocal=transpose(mat3(modelViewMatrix))/scale;
        float compensation=min(1.59,1.+.82*pow(scale*extent/max(.01,length(mv.xyz)),2.));
        mv.xyz+=compensation*offset;
        observer=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
        observer=(observer-o)/extent;
        through=toLocal*mv.xyz;
        state=vec4(age,pulse.y,pulse.z,o.y/extent);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:base+sampleVolume+`
      uniform vec3 ink,mid,tip;
      uniform sampler2D atlas;
      float unit(float x){return clamp(x,0.,1.);}
      void main(){
        float age=state.x,earth=state.y;
        vec3 ray=normalize(through);
        // Intersect in characteristic radii. Avoid far-camera cancellation
        // by measuring the closest point instead of subtracting squared terms.
        vec3 radii=vec3(.99,mix(.92,.69+.26*age,earth),.99);
        vec3 ro=observer/radii,rd=normalize(ray/radii);
        float centre=-dot(ro,rd);
        vec3 closest=ro+rd*centre;
        float bound=1.-dot(closest,closest);
        if(bound<=0.)discard;
        float span=sqrt(bound);
        float first=max(-span,-centre);
        float last=span;
        float floorY=-state.w/radii.y;
        if(rd.y>.00001)first=max(first,(floorY-closest.y)/rd.y);
        if(rd.y<-.00001)last=min(last,(floorY-closest.y)/rd.y);
        if(last<=first)discard;
        float stepSize=(last-first)/float(${taps});
        float dither=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        float t=first+stepSize*(.18+.64*dither);
        float fuel=exp(-age*${hot?'3.15':dust?'6.5':'4.25'});
        vec3 total=vec3(0.);
        float trans=1.;
        for(int i=0;i<${taps};i++,t+=stepSize){
          vec3 q=closest+rd*t;
          float d=length(q);
          vec3 advect=q*(2.84+age*.82)+vec3(state.z,-age*2.96,age*.36);
          vec2 crossSection=vec2(length(q.xz)-.61,q.y-.077*earth);
          float toroid=length(crossSection);
          float f=slab(atlas,advect*.91);
          vec3 eddy=q*(f-.5)*curl;
          float high=${taps>6?'billow(atlas,advect+eddy*2.72)':'slab(atlas,advect*1.53+eddy*2.72)'};
          float n=.46*f+.54*high;
          float chips=slab(atlas,advect*2.19+.67*eddy);
          n+=.21*(chips-.5);
          float rim=.59+.89*(n-.5)-d;
          float front=.19+(n-.5)*.69-toroid;
          float mask=max(rim,mix(-.29,front,earth));
          float mass=smoothstep(-.116,.165,mask)*(1.-smoothstep(.73,1.,d));
          float fire=unit((1.04-.93*d+1.67*(n-.51))*fuel);
          float shell=exp(-abs(mask-.027)*26.)*unit(n+.14);
          float density=(.61+.82*chips)*mass*${dust?'3.2':'2.52'}+shell*.79;
          float alpha=1.-exp(-density*stepSize);
          float light=unit(.41-.41*q.x+.46*q.y+(n-.5)*.92);
          vec3 smoke=${dust?'mix(vec3(.045,.033,.026),vec3(.334,.261,.181),light)':chill?'mix(mid*.31,tip*.67,light)':'mix(ink*.28,mid*.31,light)'};
          vec3 scatter=smoke*(.46+.76*light)+tip*(.048+.34*shell)*light*light;
          vec3 burn=mix(mid,tip,smoothstep(.23,.66,fire))*fire*(1.12+3.6*fire+2.6*shell);
          burn+=mid*shell*pow(max(.0,1.-age),3.)*chips*2.7;
          ${voidCore?'burn*=smoothstep(.19,.62,d);scatter*=.24+shell;':''}
          ${chill?'burn+=tip*shell*.34;':''}
          total+=trans*alpha*(scatter+burn);
          trans*=1.-alpha;
        }
        float opacity=(1.-trans)*smoothstep(0.,.048,age)*(1.-smoothstep(.33,1.,age));
        if(opacity<.002)discard;
        vec3 col=total/max(.0001,1.-trans);
        ${r.style==='toon'?'col=floor(col*5.+.45)/5.;':''}
        gl_FragColor=vec4(col,opacity*${r.style==='natural'?'.59':cat?'.92':'.82'});
        #include <colorspace_fragment>
      }`
  })
  const volume=new T.Mesh(geo,shader)
  volume.name='Impact front · volume'
  volume.frustumCulled=false
  volume.renderOrder=5
  group.add(volume)
  const debris=ejecta(group,r,events,uniforms,lod,cat)
  return (p,wx,wz)=>{
    volume.visible=events.some(e=>p>e.at&&p<e.at+(cat?.32:e.ground?.38:.235))
    debris.visible=volume.visible
    uniforms.phase.value=p
    uniforms.wind.value.set(wx,wz)
  }
}

// An instanced family of ejecta. Integrate the tip AND every point on its
// wake with the same drag law so trails keep their shape when seeking.
function ejecta(group,r,events,uniforms,lod,cat){
  const n=Math.max(9,Math.round((cat?196:74)*Math.sqrt(r.density??1)*(r.quality==='eco'?.49:1)))
  const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2,[18,13,9,5][lod],1))
  const starts=[],params=[],random=[]
  let seed=r.seed>>>0
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  for(const {point,at,power,ground} of events){
    const count=Math.ceil(n*(.43+.4*power))
    for(let i=0;i<count;i++){
      starts.push(...point,at)
      params.push(Math.sqrt(power),ground?1:0,(cat?.32:ground?.38:.235)*(.61+rand()*.39),i*2.39996)
      random.push(rand(),rand(),rand(),rand())
    }
  }
  for(const [name,array] of [['eventAt',starts],['pulse',params],['scatter',random]])
    geo.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(array),4))
  geo.instanceCount=starts.length/4
  const shader=new T.ShaderMaterial({
    uniforms,transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
    blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec4 eventAt,pulse,scatter;
      uniform float phase,curl;
      uniform vec2 wind;
      varying vec4 traceData;
      void main(){
        float age=(phase-eventAt.w)/pulse.z-scatter.x*.094;
        if(age<.0||age>1.){
          gl_Position=vec4(3.,3.,1.,1.);
          return;
        }
        float tail=pow(scatter.z,4.);
        float d=max(.0,age-uv.x*(.031+.24*tail));
        float a=pulse.w+1.54*scatter.w;
        float slope=mix(-.83+1.77*scatter.y,.06+.93*scatter.y*scatter.y,pulse.y);
        vec3 axis=vec3(cos(a),0.,sin(a))*sqrt(max(.0,1.-slope*slope));
        axis.y=slope;
        float impulse=${cat?'7.82':'4.66'}*pulse.x*(.47+.61*scatter.x);
        float force=exp(-2.87*d);
        float drop=${cat?'5.83':'3.12'}*(.41+.76*scatter.x);
        vec3 p=eventAt.xyz+axis*impulse*(1.-force);
        p.y-=drop*d*d;
        p.xz+=wind*(.19+.52*scatter.y)*d*d;
        float wobble=sin(7.*d+scatter.w*13.);
        p.xz+=vec2(axis.z,-axis.x)*curl*.44*wobble*d;
        vec3 velocity=axis*(impulse*2.87*force);
        velocity.y-=2.*d*drop;
        vec2 screen=(mat3(modelViewMatrix)*velocity).xy;
        vec2 across=vec2(-screen.y,screen.x)/max(.0001,length(screen));
        float width=(.012+.033*scatter.w*scatter.w)*(1.-age*.71)*(1.12-.76*uv.x);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        mv.xy+=across*width*position.y*length(modelViewMatrix[0].xyz);
        float envelope=smoothstep(.01,.08,age)*(1.-smoothstep(.16,1.,age))*smoothstep(-.04,.077,p.y);
        traceData=vec4(position.y,uv.x,scatter.w,envelope);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform vec3 mid,tip;
      varying vec4 traceData;
      void main(){
        float s=traceData.y;
        float width=abs(traceData.x);
        float coverage=.21/(.21+.53*fwidth(width));
        float centre=exp(-width*width*11.);
        float core=(centre*.79+.21*exp(-width*width*3.))*coverage;
        float alpha=core*traceData.w*(1.-smoothstep(.0,.97,s));
        vec3 col=mix(mid,tip,smoothstep(.19,.89,traceData.z+.28*centre)*(1.-s));
        gl_FragColor=vec4(col*(.98+1.58*centre),alpha);
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(geo,shader)
  mesh.name='Odpryski · smugi balistyczne'
  mesh.frustumCulled=false;mesh.renderOrder=9
  group.add(mesh)
  return mesh
}
