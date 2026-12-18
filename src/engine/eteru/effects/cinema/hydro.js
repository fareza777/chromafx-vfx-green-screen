import * as T from 'three'

// All flow coordinates are evaluated from the playhead. Droplet velocities
// and surface displacement therefore agree when scrubbing and exporting.
export function hydro(group,recipe) {
  const {kind,id,seed,colors,density:amount=1,turbulence=1,mod=false,quality='auto'} = recipe
  const density=amount*(quality==='eco'?.72:quality==='ultra'?1.22:1)
  const level=Math.min(3,Math.max(0,recipe.lod|0))
  const lod=(quality==='eco'?.78:quality==='ultra'?1.21:1)*[1,.86,.75,.56][level]
  const detailed=quality!=='eco'&&level<2
  // Analytic environment, so no additional frame buffer or scene pass is needed.
  const illumination=({day:[1.06,1.05,1],night:[.27,.48,.83],dusk:[1.14,.79,.69],studio:[.85,.94,1]})[recipe.mood]||[1,1,1]
  let key=(Math.imul(id+17,2654435761)^(seed|0))>>>0
  const rand=()=>((key=Math.imul(key,1664525)+1013904223>>>0)/4294967296)
  const is=(...ids)=>ids.includes(id)
  const noise=new T.DataTexture(Uint8Array.from({length:65536},()=>rand()*255),256,256,T.RedFormat)
  noise.wrapS=noise.wrapT=T.RepeatWrapping
  noise.minFilter=noise.magFilter=T.LinearFilter
  noise.needsUpdate=true
  const hot=is(70,157,181,182,183,384,413,414,415,428,430,431,448,883,956,963)
  const clear=is(5,6,19,44,45,51,52,53,54,55,56,57,58,59,60,61,62,129,151,152,154,155,156,159,160,161,162,163,164,165,167,169,171,172,173,174,175,176,177,178,179,190,195,198,199,200,340,459,465,475,476,486,492,500,518,541,603,604,606,609,872,929,957)
  const un=v=>({value:v})
  const uniforms={
    phaseClock:un(0),azimuth:un(((seed??id)*.71)%(Math.PI*2)),sunColor:un(new T.Vector3(...illumination)),seconds:un(0),breeze:un(new T.Vector2()),atlas:un(noise),detail:un(turbulence),
    deep:un(new T.Color(colors[0])),tint:un(new T.Color(colors[1])),light:un(new T.Color(colors[2])),
    hot:un(hot?1:0),clearWater:un(clear?1:0),code:un(id),extra:un(mod?1:0),coverage:un(density)
  }
  const header=`
    uniform float phaseClock,azimuth,seconds,detail,code,extra,hot,clearWater,coverage;
    uniform sampler2D atlas;
    uniform vec3 deep,tint,light,sunColor;
    varying float elongation;
    uniform vec2 breeze;
    varying vec3 vWorld;
    varying vec2 uv0,flow;
    varying vec4 pInfo;
    const float tau=6.28318530718;
    float sat(float x){return clamp(x,0.,1.);}
    float bell(float x){return max(0.,x*(1.-x)*4.);}
    vec2 polar(float a){return vec2(cos(a),sin(a));}
    float N(vec2 p) {
      vec2 f=fract(p);
      return texture2D(atlas,(floor(p)+f*f*(3.-2.*f)+.5)*(1./256.)).r;
    }
    float V(vec2 m){
      const mat2 r=mat2(1.59,1.39,-1.39,1.59);
      float v=.55*N(m);m=r*m+18.47;
      v+=.26*N(m);m=r*m+11.25;
      ${detailed?'v+=.13*N(m)+.06*N(r*m);return v;':'return v*1.234568;'}
    }
    float FB(vec2 m){
      ${detailed?'return .56*N(m)+.29*N(m*2.08+32.)+.15*N(m*4.29+78.);':'return .67*N(m)+.33*N(m*2.08+32.);'}
    }
    float life(float t){return smoothstep(0.,.04,t)*(1.-smoothstep(.72,1.,t));}
    float fadeOut(float t){return 1.-smoothstep(.75,1.,t);}
    vec3 pearl(){
      vec3 neutral=mix(vec3(.82,.93,1.),light,.29);
      return mix(mix(tint,light,.61),neutral,clearWater*.92);
    }
  `
  const shade=`
    // Jittered bubble rims in flowing cells with derivative filtering.
    float suds(vec2 coord,float amount){
      ${detailed?`
        float seed=N(floor(coord)+17.);
        vec2 local=fract(coord)-.5+.19*vec2(seed-.5,fract(9.73*seed)-.5);
        float d=length(local)-mix(.11,.39,seed);
        float aa=clamp(.65*fwidth(d),.016,.26);
        float film=1.-smoothstep(.021,.042+aa,abs(d));
        float skin=smoothstep(-aa,aa,d);
        return amount*mix(1.,.34+.5*skin+.59*film,1.-smoothstep(.14,.46,aa));`
        :'return amount;'}
    }
    vec3 material(vec3 norm,float thickness,float bubbles,float grain) {
      vec3 cam=normalize(cameraPosition-vWorld);
      vec3 n=dot(norm,cam)<0.?-norm:norm;
      float cosine=sat(dot(n,cam));
      float fresnel=.02037+.97963*pow(1.-cosine,5.);
      vec3 reflection=reflect(-cam,n);
      vec3 transmitted=refract(-cam,n,.7502);
      vec3 key=normalize(vec3(-.44,.68,.59));
      float lit=.32+.49*sat(dot(n,key))+.24*sat(n.y);
      float keyDot=sat(dot(reflection,key));
      float rimKey=sat(dot(reflection,normalize(vec3(.54,.42,-.75))));
      float glare=pow(keyDot,142.)+pow(rimKey,210.)*.74;
      // Sky, mountain silhouette, low sun and reflected ground.
      float ridge=.081+.066*sin(reflection.x*16.+reflection.z*6.)+.042*(grain-.5);
      float horizon=smoothstep(ridge-.052,ridge+.063,reflection.y);
      vec3 sky=mix(vec3(.019,.046,.069),mix(vec3(.63,.82,1.),vec3(.075,.24,.49),sat(reflection.y)),horizon);
      sky+=vec3(.95,.74,.57)*pow(keyDot,14.)+vec3(.65,.83,1.)*pow(rimKey,22.);
      // Project a refracted ray through the local layer and integrate
      // wavelength-dependent attenuation. Short paths retain the caustic.
      float path=(.23+sat(thickness)*1.3)/max(.4,-dot(transmitted,n));
      vec3 ray=vWorld+transmitted*path;
      vec2 floorUV=ray.xz+ray.y*vec2(.34,.85)-breeze*seconds*.022;
      float rays=sin(floorUV.x*9.1+floorUV.y*5.2+seconds*1.41)+cos(floorUV.y*11.7-seconds*1.72+grain*3.1);
      float focus=exp(-7.3*abs(rays));
      vec3 pigment=mix(tint,vec3(.003,.32,.35)+tint*.14,clearWater*.7);
      vec3 transmittance=exp(-(vec3(2.18,1.48,1.26)-pigment*.88)*path);
      vec3 bed=(vec3(.15,.24,.27)+.56*pigment)*(.52+.51*grain+.79*focus);
      vec3 through=mix(deep*.24+pigment*.17,bed,transmittance);
      through+=pigment*(.05+.26*pow(sat(dot(-transmitted,key)*.5+.53),4.))*(.32+.68*grain);
      vec3 col=mix(through*(.29+1.24*lit),sky,.07+.9*fresnel);
      vec3 white=pearl()*(.56+.61*lit)*(.63+.52*grain);
      col=mix(col,white,sat(bubbles));
      col+=vec3(3.2,2.95,2.73)*glare*(1.-sat(bubbles));
      col*=mix(vec3(1.),sunColor,.83);
      vec3 lava=mix(deep*.24,tint*1.63,smoothstep(.22,.62,grain))*1.33;
      lava+=light*2.4*pow(sat(grain+bubbles*.58),5.);
      return mix(col,lava,hot);
    }
    vec3 facet(vec3 rip){
      vec3 n=cross(dFdx(vWorld),dFdy(vWorld));
      return normalize(n*inversesqrt(max(dot(n,n),1e-18))+rip+vec3(.00001));
    }
    float edge(float x,float y){float w=max(fwidth(x)*.68,.003);return 1.-smoothstep(y-w,y+w,x);}
  `
  function draw(label,order,n,xSeg,ySeg,motion,paint,defs='',solid=false){
    const count=Math.max(1,Math.round(n))
    if(xSeg>16)xSeg=Math.max(9,Math.round(xSeg*lod))
    if(ySeg>16)ySeg=Math.max(8,Math.round(ySeg*lod))
    const geo=new T.InstancedBufferGeometry()
    const vertices=new Float32Array(3*(xSeg+1)*(ySeg+1))
    const ix=new Uint16Array(6*xSeg*ySeg)
    let at=0,face=0
    for(let j=0;j<=ySeg;j++)for(let i=0;i<=xSeg;i++){
      vertices[at++]=i/xSeg;vertices[at++]=j/ySeg;at++
      if(i<xSeg&&j<ySeg){
        const p=j*(xSeg+1)+i
        ix[face++]=p;ix[face++]=p+1;ix[face++]=p+xSeg+1
        ix[face++]=p+xSeg+1;ix[face++]=p+1;ix[face++]=p+xSeg+2
      }
    }
    geo.setIndex(new T.BufferAttribute(ix,1))
    geo.setAttribute('position',new T.BufferAttribute(vertices,3))
    const A=new Float32Array(count*4),B=new Float32Array(count*4)
    // Advance per layer rather than per particle so retained droplets have
    // identical seeds when switching LOD. Rewound contact sets still match.
    const nextKey=Math.imul(key^0x9e3779b9,2246822507)>>>0
    for(let i=0,j=0;i<count;i++,j+=4){
      A[j]=rand();A[j+1]=rand();A[j+2]=rand();A[j+3]=rand()
      B[j]=rand();B[j+1]=rand();B[j+2]=(i+.5)/count;B[j+3]=i
    }
    key=nextKey
    geo.setAttribute('variationA',new T.InstancedBufferAttribute(A,4))
    geo.setAttribute('variationB',new T.InstancedBufferAttribute(B,4))
    geo.instanceCount=count
    const mat=new T.ShaderMaterial({
      name:'Hydro · '+label,uniforms,transparent:!solid,side:T.DoubleSide,
      depthWrite:solid,toneMapped:false,
      vertexShader:header+defs+`
      attribute vec4 variationA,variationB;
      void main(){
        float a=variationA.x,b=variationA.y,c=variationA.z,d=variationA.w;
        float e=variationB.x,f=variationB.y,i=variationB.z,j=variationB.w;
        float t=seconds,u=position.x,v=position.y;
        vec2 q=position.xy*2.-1.;
        vec3 p=vec3(0.);
        uv0=q;flow=position.xy;
        pInfo=vec4(a,b,c,1.);
        vec2 size=vec2(0.);
        vec3 velocity=vec3(0.,1.,0.);
        ${motion}
        elongation=sat(1.-size.x/max(size.y,.0001));
        vec4 mv=modelViewMatrix*vec4(p,1.);
        vec2 dir=(modelViewMatrix*vec4(velocity,0.)).xy;
        dir/=max(length(dir),.00001);
        mv.xy+=mat2(dir.y,-dir.x,dir.x,dir.y)*(q*size)*length(modelViewMatrix[0].xyz);
        vWorld=(modelMatrix*vec4(p,1.)).xyz;
        gl_Position=projectionMatrix*mv;
      }`,
      fragmentShader:header+shade+`
      void main(){
        float t=seconds;
        vec2 q=uv0;
        float alpha=pInfo.w;
        vec3 col=pearl();
        ${paint}
        if(alpha<.002) discard;
        gl_FragColor=vec4(max(col,vec3(0.)),sat(alpha));
        #include <colorspace_fragment>
      }`
    })
    mat.forceSinglePass=true
    const mesh=new T.Mesh(geo,mat)
    mesh.name='Hydro · '+label
    mesh.renderOrder=order;mesh.frustumCulled=false;group.add(mesh)
  }
  // Specular, backlit droplets; projected velocity controls the shutter smear.
  const drop=`
    // Signed distance to an elongated droplet with a tapering tail.
    float stretch=elongation;
    vec2 local=q;
    local.x+=stretch*(pInfo.y-.5)*.24*(1.-q.y*q.y);
    local.y-=.075*stretch;
    local.x*=1.+stretch*(.21-.48*local.y);
    float sdf=length(local)-(.845-.041*stretch);
    float aa=clamp(fwidth(sdf)*.59,.035,.68);
    float coverageMask=1.-smoothstep(-aa,aa,sdf);
    vec2 lens=local*1.16;
    float height=sqrt(max(0.,1.-dot(lens,lens)));
    float rim=pow(1.-height,2.4);
    vec2 glint=lens-vec2(-.29,.35);
    vec2 caustic=lens-vec2(.28,-.43);
    float gleam=exp(-dot(glint,glint)*16.)+exp(-dot(caustic,caustic)*9.)*.58;
    vec3 lensColor=mix(tint*.24,pearl(),.25+.42*pInfo.y+.31*rim);
    lensColor+=pearl()*(gleam*2.65+.54*rim+.09*stretch);
    col=mix(lensColor*mix(sunColor,vec3(1.),.43),tint*1.53+light*(.67*pInfo.z+gleam),hot);
    alpha*=coverageMask*(.57+.29*height+.35*rim+.22*gleam);
  `
  const vapor=`
    float r2=dot(q,q);
    if(r2>=1.||alpha<.004)discard;
    vec2 m=q*vec2(1.7,2.1)+flow*37.-vec2(.13,.41)*t;
    float curl=FB(m*1.51+vec2(.29*t,12.));
    float vapor=V(m+vec2(curl,1.-curl)*1.8);
    float body=smoothstep(.18,.84,vapor+.17-.52*r2);
    float edgeLight=pow(sat(.47+curl-.51*vapor),4.);
    col=mix(pearl()*.51,light,.39*vapor+.38*edgeLight);
    col=mix(col,tint*.74,hot);
    col*=mix(sunColor,vec3(1.),.37+.63*hot);
    alpha*=body*sat(1.-r2)*.61;
  `
  function mist(n,radius,height,source=''){
    draw('skimming spray',8,n*density,1,1,`
      float age=fract(a+t*(.57+.32*c));
      vec2 dir0=polar(tau*b);
      p.xz=dir0*(.33+age*(.78+e))*${radius.toFixed(3)}+breeze*age*age*.24;
      p.y=.12+age*(.23+1.24*f)*${height.toFixed(3)};
      size=vec2(.4+.98*age,.46+.73*age)*(.65+.57*d);
      p.xz+=.18*polar(tau*c+.39*t)*bell(age)*detail;
      pInfo.w=.38*life(age)*(.49+.51*f)*inversesqrt(max(1.,coverage));
      velocity.xy=polar(b*tau+t*(d-.5));
      flow=vec2(b,d);
      ${source}
    `,vapor)
  }
  function pool(extent,focus,drizzle=false){
    draw('runoff & reflections',1,1,56,56,`
      p.xz=q*${extent.toFixed(3)};
      flow=p.xz;
      float r=length(p.xz);
      p.y=.042+.04*sin(r*15.-t*6.)*exp(-r*.53)+.013*cos(p.x*7.+p.z*3.-t*1.9);
      p.y+=.012*(V(p.xz*4.+.72*t)-.5);
    `,`
      float r=length(q);
      vec2 m=flow*vec2(2.1,4.8)-breeze*t*.042;
      float d=length(flow);
      float sc=FB(m*.43+4.)-.5;
      float rim=r+sc*.31+.062*N(m*2.);
      vec2 front=normalize(flow+.001)*sin(d*16.-t*6.+1.9*sc);
      float rough=V(m+front*.17+vec2(.33,-.74)*t);
      float wet=FB(m*4.-vec2(.14,.28)*t);
      vec2 warp=vec2(rough-.5,wet-.5)*vec2(.21,.33);
      vec3 up=normalize(vec3(warp.x+.057*front.x,1.,warp.y+.116*front.y));
      float foam=smoothstep(.55,.82,.39*rough+.61*wet+.17*exp(-d*d*.46));
      float strand=abs(rim-.825+.061*(wet-.5));
      float edgeFoam=(1.-smoothstep(.0,.076,strand))*(.36+.72*rough);
      float inside=1.-smoothstep(.74,.97,rim);
      float froth=suds(flow*9.7+.17*front+warp+vec2(.42,.18)*t,.66*foam+edgeFoam);
      col=material(up,.32+.44*inside,${drizzle?'.11':'1.'}*froth,rough);
      col+=pearl()*.083*smoothstep(.42,.64,wet)*(1.-smoothstep(.64,.74,wet));
      col*=mix(vec3(1.),vec3(.59,.71,.76),clearWater*(1.-sat(froth)));
      if(code==4.){
        col=mix(deep*.24,tint*.42,sat(.16+.51*wet+.25*rough));
        col+=light*.15*pow(sat(rough+.24*foam),5.);
        inside*=.52+.46*rough;
      }
      alpha*=inside*${focus.toFixed(3)};
    `)
  }
  function rings(count,reach,source=''){
    draw('capillary waves',3,count,1,1,`
      float age=fract(a+t*(.58+.21*b));
      float radius=(.18+age*${reach.toFixed(3)});
      vec2 origin=vec2(0.);
      float force=.94;
      ${source}
      p.xz=origin+q*radius;
      p.y=.059+.004*b;
      pInfo=vec4(age,b,c,force*life(age));
    `,`
      float r=length(q);
      vec2 m=(vWorld.xz-breeze*t*.024);
      float n=FB(7.5*m)-.5;
      float age=pInfo.x;
      float wav=r+.018*n*detail;
      float center=wav-.77;
      float taper=exp(-106.*center*center);
      float w=sin(center*64.+n*.42);
      float breakage=.34+.65*FB(m*4.+.11*t);
      float hi=smoothstep(-.14,.86,w)*taper;
      float spec=pow(sat(hi*1.3),2.);
      float lens=pow(sat(.47+.57*w),2.);
      col=mix(tint*.054,pearl(),lens)*sunColor;
      col+=light*.53*spec*breakage;
      alpha*=breakage*(.28*taper+hi*.67);
    `)
  }
  // The emitter plane is upstream from the trajectory, with collision
  // position shared by ripples, ricochet and the first-generation splash.
  function weather(snow){
    const hail=is(60,61,492,428), drip=is(173,174,206,902)
    const n=drip?1:snow?(id===57?4200:8400):hail?1400:id===51?7400:14200
    const factor=density*(mod?.41:1)
    if(!mod&&!snow&&(!hot||drip))pool(drip?2.54:4.7,drip?.79:.58,true)
    const flow=`
      vec2 gust=breeze*.57;
      if(code==53.||code==58.||code==59.)gust+=vec2(3.2,.25);
      float speed=${snow?'.112+.132*d':hail?'.81+.43*b':drip?'1.':'1.12+.92*b'};
      float age=fract(a+t*speed);
      vec2 ground=(vec2(b,c)-.5)*vec2(22.,20.);
    `
    if(snow){
      draw('drifting flakes',10,n*factor,1,1,flow+`
        p.xz=ground+gust*(age-.5)*3.1;
        p.xz+=polar(b*tau+t*(1.7+d))*(.13+.44*e)*detail;
        p.x+=.22*sin(3.7*age+b*14.+t*.73)*detail;
        p.y=.018+10.*(1.-age);
        if(code==59.)p.y*=.18;
        velocity=vec3(gust.x*.62+cos(t*3.+c*tau),-1.6-d*1.7,gust.y*.51);
        float nearBlur=smoothstep(-4.8,-1.6,(modelViewMatrix*vec4(p,1.)).z);
        float width=.007+.022*pow(e,2.6);
        size=vec2(width,width*(1.05+.095*length(gust)))*(1.+nearBlur*4.);
        size.x*=.57+.43*abs(sin(t*(4.+f*4.)+b*tau));
        pInfo=vec4(nearBlur,e,c,life(age)*(.47+.51*e)*(1.-.59*nearBlur));
      `,`
        float r=length(q);
        float b=pInfo.x;
        float sparkle=.72+.27*sin(pInfo.y*77.+t*3.);
        col=mix(tint*.62,light,.46+pInfo.z*.44)*sparkle;
        if(code==69.||code==785.) col*=.24;
        alpha*=(1.-smoothstep(.21*(1.-b),1.,r));
      `)
      if(!mod&&is(58,59,500,957))mist(95,5.3,1.4,'pInfo.w*=.66;')
      return
    }
    // Rewind the seed for the impacted subset so the rain and the rebound
    // use exactly the same per-instance ground positions and time offsets.
    const impactSeed=key
    if(!mod&&!drip&&!hot)draw('landing impacts',3,760*factor,1,1,flow+`
      float age2=age/.43;
      if(age2>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
      p.xz=ground*.59+q*(.026+.30*age2);
      p.y=.057;
      pInfo=vec4(age2,b,f,.71*life(age2));
    `,`
      float d=length(q)-.7;
      float rim=exp(-132.*d*d)+.53*exp(-136.*(d+.23)*(d+.23));
      col=mix(tint*.23,light,.71);
      alpha*=rim*(.45+.49*q.y);
    `)
    key=impactSeed
    draw('wind-driven rain',9,drip?1:n*factor,1,1,flow+`
      float z=age;
      if(j<floor(2200.*coverage*mix(1.,.41,extra)+.5))ground*=.59;
      p.xz=ground+gust*(age-1.)/speed;
      p.y=11.*(1.-age)+.012;
      if(extra>.5&&code==642.){p.xz*=.17;p.y*=.54;}
      velocity=vec3(gust.x,-11.*speed,gust.y);
      float strength=.48+.51*f;
      float w=.0044+.0048*e;
      float l=.062+.17*f;
      ${id===51?'l*=.48;strength*=.62;':''}
      ${is(368,595)?'l*=2.6;w*=2.4;':''}
      ${hail?`
        z=min(1.,age/.73);p.y=10.*(1.-z)+.025;
        if(age>.73){
          float rebound=(age-.73)/.27;
          p.y+=bell(rebound)*(.14+.69*c);
          p.xz+=polar(a*tau)*rebound*.37;
        }
        w=(code==61.?.043:.019)*(.61+f);l=w*(1.+step(.73,age)*.19);
        if(code==492.)l*=5.;
      `:''}
      ${drip?`
        age=fract(t);
        p.xz=gust*.054*(age-1.);p.y=5.1*(1.-age*age)+.04;
        w=.054;l=.064+.1*age;
      `:''}
      size=vec2(w,l);
      pInfo=vec4(age,b,c,strength*smoothstep(.0,.08,age));
    `,hail||drip?drop:`
      float d=abs(q.x+.08*(1.-q.y*q.y));
      float w=sat(1.2-d*1.7);
      float trail=(1.-q.y*q.y)*(.63+.36*q.y);
      col=mix(tint*.54,light,.42+.45*pInfo.y);
      col=mix(col,tint*1.7+light*pInfo.z,hot);
      alpha*=w*trail*.81;
    `)
    if(!mod&&!hot){
      key=impactSeed
      if(drip)rings(1,2.9,'age=fract(t);radius=.12+age*2.65;')
      draw('rebounding spray',7,drip?156:2200*factor,1,1,flow+`
        float z=age/.24;
        ${drip?'z=fract(t-.12*a)/.43;ground=vec2(0.);':''}
        vec2 bounce=polar(b*32.)*(.06+c*.18);
        p.xz=ground*.59+bounce*z;
        p.y=.032+bell(z)*(.028+.19*e);
        velocity=vec3(bounce.x,.34*(.5-z),bounce.y);
        size=vec2(.006+.004*d,.014+.021*f)*${drip?'1.8':'1.'};
        pInfo.w=life(z)*.86;
      `,drop)
    }
    if(!mod&&id===55){
      draw('lens refraction',12,73,1,1,`
        float z=fract(a+t*(.086+.12*b));
        vec4 lens=vec4((vec2(b,1.-z)-.5)*vec2(2.55,1.66)+.014*polar(t*1.6+c),-2.,1.);
        p=(inverse(modelViewMatrix)*lens).xyz;
        size=vec2(.027,.041)*(.34+c);
        pInfo.w=life(z);
      `,`
        float r=length(q);
        col=light*(.28+1.3*exp(-20.*dot(q-vec2(-.12,-.52),q-vec2(-.12,-.52))));
        alpha*=.63*exp(-60.*(r-.69)*(r-.69))+.08*edge(r,.65);
      `)
    }
  }
  // The headrace opens between two wet, fractured buttresses. These share
  // a depth buffer with the scene so falling water can pass behind ledges.
  function escarpment(width,height){
    draw('basalt and river stones',0,[80,64,49,32][level],26,18,`
      const float W=${width.toFixed(3)},H=${height.toFixed(3)};
      float side=mod(j,2.)<.5?-1.:1.;
      vec3 center,extent;
      if(j<1.){
        center=vec3(0.,H*.44,-1.92);
        extent=vec3(W*1.14,H*.54,1.21);
      }else if(j<9.){
        float row=floor((j-1.)*.5);
        float h=H*(1.019-.173*row+.117*c-.084*sin(a*7.+row));
        center=vec3(side*(W*(.89+.12*a)+.46+.47*row),h*.43,-1.45+.53*row);
        extent=vec3(.59+.33*d,h*.58,1.18+.41*e);
      }else if(j<19.){
        center=vec3((a-.5)*W*1.9,H*(.14+.59*b),-.72);
        extent=vec3(.48+.45*c,.32+.77*d,.23+.41*e);
        if(code==155.&&j<13.){
          center=vec3(side*.81,2.23,-.33);extent=vec3(1.13,.77,1.11);
        }
      }else if(j<31.){
        float offset=floor((j-19.)*.5)*.51;
        center=vec3(side*(W+.83+1.33*a),.12+.36*d,-.48+offset);
        extent=vec3(.58+c*.69,.47+b*.86,.57+e*.72);
      }else{
        float bank=a*2.7;
        center=vec3(side*(W+.14+bank),.14*e,1.34+.5*bank+2.01*(b-.5));
        extent=vec3(.14+c*.53,.12+b*.31,.22+d*.36);
      }
      float angle=tau*u,latitude=q.y*1.570796;
      vec3 local=vec3(cos(angle)*cos(latitude),sin(latitude),sin(angle)*cos(latitude));
      // Rounded edges on slate strata, independent of the time sample.
      local=sign(local)*pow(abs(local),vec3(.56+.19*c,.49,.59));
      float splits=V(local.xy*vec2(2.4,4.)+local.z+vec2(j*21.1,a));
      float flake=N(local.yx*vec2(19.,3.7)+local.z+f*62.);
      local*=.97+.19*(splits-.5)+.058*(flake-.5);
      local.x+=local.y*(.24*d-.12);
      local.y+=local.x*(.13*e-.08);
      p=center+local*extent;
      pInfo=vec4(local.y,j,splits,1.);
    `,`
      vec3 normal=facet(vec3(0.));
      vec2 uv=vec2(vWorld.x+vWorld.z*.53,vWorld.y-.17*vWorld.x+.14*vWorld.z);
      uv+=.16*vec2(FB(uv*1.73+8.1),FB(uv*1.92+74.9));
      float rock=V(uv*vec2(3.2,5.9)+pInfo.y*2.1);
      float strata=FB(uv*vec2(6.7,22.4)+rock*1.2);
      float grit=N(uv*vec2(31.,46.));
      float chisel=smoothstep(.22,.74,rock*.56+grit*.17+strata*.27);
      float up=sat(normal.y*.78+.32);
      float moss=smoothstep(.53,.81,rock+.32*up-.09*abs(vWorld.y))*(1.-hot);
      float direct=sat(dot(normal,normalize(vec3(-.64,.57,.53))));
      float ao=smoothstep(-.06,.86,vWorld.y)*(.63+.37*sat(pInfo.x+.37));
      vec3 slate=mix(vec3(.016,.023,.032),vec3(.15,.16,.17),chisel*(.43+.4*strata));
      slate=mix(slate,vec3(.031,.047,.029),moss);
      vec3 eye=normalize(cameraPosition-vWorld);
      vec3 halfV=normalize(eye+vec3(-.47,.72,.54));
      float sheen=pow(sat(dot(normal,halfV)),19.)*strata*.15;
      float shadow=.49+.47*smoothstep(.22,.91,pInfo.z);
      float wet=sat(1.4-abs(vWorld.x)*.34);
      col=(slate*(.29+direct*.6+.56*up)+sheen*wet)*sunColor*(.29+.79*ao)*shadow;
      col+=wet*tint*.014*(.34+strata)+hot*wet*tint*.18;
      col+=pearl()*.013*smoothstep(.49,.91,grit)*up*up*(.21+strata);
      col+=hot*mix(tint,light,.41)*.32*wet*exp(-48.*abs(strata+.37*rock-.94));
    `,'',true)
  }
  function cascade(){
    const width=is(175,186,187,189,190,640)?.24:is(152,176)?.83:is(45,486)?1.21:is(179)?2.4:1.88
    const height=is(45,175,186,187,189,190,640)?3.82:4.83
    const narrow=width<.48
    const mountain=!mod&&is(151,152,155,157)
    if(mountain)escarpment(width,height)
    const W=width.toFixed(3),H=height.toFixed(3)
    const source=`
      vec3 sheet(float u,float f,float offset,float t){
        float x=u*${W};
        float edgeNoise=.07*sin(x*7.+t*.75)+.034*sin(x*16.-t);
        float y=${H}*(1.-f*f)+edgeNoise*(1.-f);
        float dist=f*(.93+.26*sin(x*4.8+.42*t))+.19*f*f;
        float speed=sin(x*15.+t*.42)+.48*cos(28.*x+.9*t);
        vec2 lateral=vec2(x,-.61+dist+speed*.039+offset);
        lateral+=f*f*(vec2(.09*sin(x*4.+t),speed*.085)*detail+breeze*.068);
        ${mountain?`
          // A shallow headrace turns into an accelerating fall. Most flow
          // enters at the centre, then splits around protruding shale.
          float lip=smoothstep(.0,.24,f);
          float forks=.67*sin(x*3.47)+.32*sin(x*6.37+1.64);
          float shift=-.29+.25*forks;
          lateral.x=x*(.88+.27*f*f)+shift*(1.-.84*f)+.17*forks*f;
          lateral.x+=breeze.x*.052*f*f+.037*speed*f*detail;
          lateral.y=-1.42+1.41*lip+1.03*f+.27*forks+.11*speed+offset;
          lateral.y+=breeze.y*.056*f*f+detail*.082*sin(x*9.+f*12.-t*3.);
          y=${H}*(1.-f*f)+(.17*forks+edgeNoise)*(1.-f);
          if(code==155.){
            lateral.y+=.36*smoothstep(.45,.65,f);
            lateral.x+=.38* sin(2.91*x)*smoothstep(.52,.78,f);
          }
        `:''}
        if(code==179.)lateral=polar(u*3.14159)*(1.3+dist*.43+offset);
        return vec3(lateral.x,y,lateral.y);
      }`
    pool(Math.max(width+1.85,2.85),.84)
    draw('turbulent curtain',5,level===3?1:2,narrow?26:96,54,`
      float x=q.x;
      float z=1.-v;
      p=sheet(x,z,j*.085,t);
      vec2 m=vec2(x*${W}*4.+j*4.,(z-t*.75)*4.);
      float bulge=V(m);
      p.z+=(bulge-.5)*(.17+.18*z);
      p.x+=(FB(m+19.)-.5)*.11*z;
      p.y+=.065*(bulge-.5);
      flow=vec2(x*${W},z);
      pInfo=vec4(u,z,j,1.);
    `,`
      float z=pInfo.y;
      float x=flow.x+6.8*pInfo.z;
      float now=z-t*.80;
      vec2 base=vec2(x*4.4,now*2.7);
      float chop=FB(base+vec2(.0,.27*t));
      float warp=(FB(base*.62)-.5)*(.108+.254*z*z)*detail;
      float stream=x+warp;
      float lush=V(vec2(stream*8.6,now*2.3));
      float threads=FB(vec2(stream*37.,now*3.8));
      float silk=N(vec2(stream*117.,now*6.));
      float column=V(vec2(stream*3.6,.47*t+z*2.));
      float current=FB(vec2(stream*10.,now*11.));
      float foam=smoothstep(.22,.77,.44*threads+.14*silk+.24*lush+.18*current+.27*z*z*z-.16);
      float reflectance=.47*threads+.23*silk+.3*lush;
      vec3 normal=facet(vec3((threads-.5)*1.6,(silk-.5)*.3,(chop-.5)*.6));
      float impact=smoothstep(.77,1.,z+warp*.18);
      float net=suds(vec2(stream*12.,now*19.),foam*.76+impact*.31);
      col=material(normal,1.-column,net,reflectance);
      col*=.52+.71*chop+.39*lush;
      col+=pearl()*.25*pow(sat(threads+.09*silk),4.);
      float outline=abs(q.x)+.28*(lush-.46)+z*.15*(chop-.5);
      float band=smoothstep(.21,.57,column*.68+.32*threads);
      alpha*=band*(1.-smoothstep(.76,1.,outline))*smoothstep(.0,.155,z+warp*.37);
      alpha*=.81+.16*foam;
      ${mountain?`
        float split=abs(q.x+.12*sin(5.*q.x+.22*t)-.066*warp);
        float lip=.22+.12*sin(q.x*4.+.3)+.082*(chop-.5);
        float core=(1.-smoothstep(.53,.91,split-.27*z*z+.14*(lush-.5)));
        float inlet=smoothstep(.015,.19,z+lip*.22+warp*.13);
        float cleft=sin(flow.x*8.15+1.7*warp)+.59*cos(flow.x*12.3+.39*t);
        float thin=smoothstep(-1.28,-.43,cleft+.55*(lush-.5)+z*z*.64);
        float wisps=smoothstep(.27,.73,lush*.49+threads*.31+chop*.2);
        float plume=smoothstep(.48,.97,z+.35*(current-.54));
        float crown=(1.-smoothstep(.02,.17,abs(z-lip)))*wisps;
        float scatter=.27*wisps+.23*crown+.27*plume+.095*silk;
        alpha*=inlet*core*(.075+.92*thin)*(.79+.33*plume);
        col*=vec3(.87,.86,.81)*(.65+.53*wisps);
        col+=pearl()*scatter*mix(.12,.43,smoothstep(.25,.68,column))*(1.-hot);
      `:''}
    `,source)
    draw('accelerating spray',6,(narrow?970:3900)*density,1,1,`
      float z=fract(a+t*(.72+.29*c));
      float x=(b-.5)*2.;
      p=sheet(x,z,.13+(d-.5)*(.28+z*z*.81),t);
      p.x+=.45*(e-.5)*z*z;
      p.y+=.086*(b-.5);
      float radius=(.003+.011*f*f);
      velocity=vec3(.18*breeze.x*z,-.24-8.*z,1.+.18*breeze.y);
      size=vec2(radius,.021+.11*z*(.37+f));
      pInfo=vec4(z,c,b,life(z)*(.22+.58*e));
      ${mountain?`
        float jet=(.46+.54*smoothstep(-1.24,.33,sin(x*8.15)+.43*cos(x*12.3)));
        pInfo.w*=jet*(1.-smoothstep(.6,.98,abs(x)-z*z*.19))*smoothstep(.05,.34,z);
        size.y*=.59;
      `:''}
    `,`
      float w=exp(-4.3*q.x*q.x)*max(0.,1.-q.y*q.y);
      col=mix(pearl()*.62,light,.53+.27*pInfo.y);
      alpha*=w;
    `,source)
    draw('impact jets',7,(narrow?800:2050)*density,1,1,`
      float age=fract(a+t*(.96+.83*d));
      vec2 dir0=polar(b*tau*7.);
      float depth=(.61+2.*f)*age;
      p=sheet(c*1.98-.99,1.,.04,t);
      p.xz+=dir0*depth*.68+age*age*breeze*.1;
      p.y=.077+bell(age)*(.14+.94*e*e);
      velocity=vec3(dir0.x,(1.-2.*age)*e*4.,dir0.y);
      size=vec2(.005+.013*b*b,.009+.04*abs(1.-2.*age)*e);
      pInfo.w=.92*life(age);
    `,drop,source)
    if(mountain){
      // A low, spreading bank of foam sits exactly where each stream lands.
      draw('foam undercut',6,1,71,27,`
        p=sheet(q.x,1.,.04,t);
        p.z+=q.y*1.19;
        vec2 p0=vec2(p.x*3.2,p.z*4.8-t*2.2);
        float billow=V(p0);
        p.y=.078+bell(v)*bell(u)*(.14+.53*billow);
        flow=p0;
      `,`
        float fluff=V(flow*1.36);
        float fleck=FB(flow*4.72+fluff);
        float mask=length(q*vec2(.93,1.03))+.16*(fleck-.5);
        col=mix(material(facet(vec3(fluff-.5,.02,fleck-.5)),.31,.54,fluff),pearl(),.38*fleck);
        alpha*=smoothstep(.17,.71,.55*fluff+.45*fleck)*(1.-smoothstep(.54,.96,mask));
      `,source)
      mist(36,.69,1.73,'p.z+=1.46;p.x+=(a-.5)*'+(width*1.49).toFixed(3)+';pInfo.w*=.51;')
      mist(24,.37,1.14,'p.z+=.79;p.x+=(a-.5)*'+(width*1.81).toFixed(3)+';p.y+=1.17+1.31*d;pInfo.w*=.23;')
      mist(17,.53,.54,'p.y+='+height.toFixed(3)+'-.25;p.x+=(a-.5)*'+(width*1.24).toFixed(3)+';pInfo.w*=.21;')
    }
    mist(narrow?21:53,.87,1.3,'p.z+=.59;p.x+=(a-.5)*'+(width*1.6).toFixed(3)+';')
  }
  function fountain(){
    const garden=is(171,172,720,872),low=is(172,346,583)
    const span=garden?2.27:low?1.42:1.22
    const H=low?2.27:garden?3.77:4.59
    const jets=garden?10:17
    const jet=`
      vec3 pour(float index,float z,float dispersion,float scale,float t){
        float angle=index*tau;
        float phase=index*13.+t*1.91;
        vec2 dir=polar(angle+t*.055);
        float gain=.73+.18*cos(index*31.4)+.09*sin(phase);
        float peak=${H.toFixed(3)}*gain*scale;
        if(index<.001)peak=${H.toFixed(3)}+.19*cos(2.7*t);
        float reach=index<.001?.06:${span.toFixed(3)}*(1.+.13*cos(3.*phase*.11));
        float scatter=.27*dispersion*z;
        vec2 lateral=dir*(reach*(.041+z)+scatter)+breeze*z*z*.107;
        float ch=sin(z*22.-t*9.+index*32.)*.48+.26*cos(index*77.+z*28.-t*16.);
        float distortion=.054*ch*detail;
        lateral+=vec2(distortion,.037*sin(phase-19.*z));
        if(code==172.)lateral.x+=z*1.34;
        if(code==200.)peak*=1.32;
        float y=.051+bell(z)*peak;
        if(code==200.)y=z*peak*1.48;
        return vec3(lateral.x,y,lateral.y);
      }`
    pool(3.43,.9)
    draw('refractive jets',4,jets,level<2?11:7,96,`
      float row=j/${jets.toFixed(2)};
      float age=v;
      p=pour(row,age,0.,1.,t);
      vec3 forward=normalize(pour(row,age+.002,0.,1.,t)-pour(row,age-.002,0.,1.,t)+1.e-6);
      vec3 side=normalize(cross(forward,vec3(.413,.021,.904)));
      vec3 up=cross(forward,side);
      float arc=u*tau;
      float w=(j<.5?.083:.048)*(1.-.41*v);
      float scatter=(N(vec2(sin(arc)*5.+row*82.,(age-t*.67)*22.))-.5)*.37;
      p+=(side*cos(arc)+up*sin(arc))*w*(1.+scatter+.56*bell(age));
      flow=vec2(u,age-t*.67);
      pInfo=vec4(row,age,scatter,1.);
    `,`
      float age=pInfo.y;
      float n=FB(flow*vec2(4.,33.));
      float fine=N(flow*vec2(18.,111.));
      vec3 normal=facet(vec3(n-.5,fine-.5,.12)*.77);
      float foam=smoothstep(.42,.79,.66*n+.25*fine+.23*age);
      col=material(normal,.24+.19*n,suds(flow*vec2(4.,54.),foam*.72),n);
      alpha*=.77*smoothstep(.0,.23,n-.5*age*age+.2);
    `,jet)
    draw('ballistic beads',7,(garden?4400:6500)*density,1,1,`
      float row=floor(b*${jets.toFixed(2)})/${jets.toFixed(2)};
      float age=fract(a+t*(.46+.33*c));
      float dispersion=(f-.5)*3.;
      float scale=.93+.14*e;
      if(d<.28){row=c;dispersion*=2.6;scale=.18+.86*e;}
      p=pour(row,age,dispersion,scale,t);
      p.xz+=polar(d*tau)*(.017+.28*c*bell(age)*detail);
      vec3 next=pour(row,age+.002,dispersion,scale,t);
      vec3 prev=pour(row,age,dispersion,scale,t);
      velocity=(next-prev)*500.;
      float width=.004+.012*c*c;
      size=vec2(width,width+.006*length(velocity)*f);
      pInfo=vec4(age,d,e,life(age)*(.39+.61*e));
    `,drop,jet)
    if(id!==200){
      draw('jet landing',8,1280*density,1,1,`
        float row=floor(b*${jets.toFixed(2)})/${jets.toFixed(2)};
        float age=fract(a+t*(1.9+.74*e));
        vec2 lateral=polar(f*tau);
        p=pour(row,1.,.0,1.,t);
        p.xz+=lateral*(.035+age*(.12+.35*d))+breeze*.033*age;
        p.y+=bell(age)*(.044+.28*c*c);
        velocity=vec3(lateral.x,1.32*(1.-2.*age),lateral.y);
        size=vec2(.004+.008*d,.007+.015*abs(1.-2.*age)*e);
        pInfo.w=.78*life(age);
      `,drop,jet)
    }
    mist(49,1.16,1.25,'p.y+=.63*bell(age);pInfo.w*=.67;')
  }
  function splash(){
    const slash=is(301,302,303,309,310,323)
    const high=is(44,162,340,606)
    const clay=id===4
    const syrup=is(4,14,301,302,303,309,310,323,647)
    const lift=high?4.21:slash?1.03:is(4,6,14,19,167,178)?1.84:2.73
    const path=`
      float cycle(float t){return phaseClock;}
      float ridge(float g){
        return .46+.14*sin(9.*g+1.8)+.18*cos(14.*g)+.11*sin(23.*g+3.)+.067*cos(g*31.);
      }
      vec3 arc(float g,float z,float k,float f,float t){
        float peak=${lift.toFixed(3)}*(.36+.5*k+.14*sin(g*11.+2.7));
        float r=.17+(1.42+1.66*f)*z;
        // Slender lobes retain their momentum as the surrounding film drains.
        float lobe=pow(sat(.48+.48*cos(g*${high?'6.':'5.'}+.3*sin(7.*g)+azimuth)),4.);
        float broken=.11*sin(13.*g+2.)+.071*cos(17.*g+1.);
        peak*=.63+.71*lobe+.23*k+broken;
        r*=1.+.47*lobe+.34*broken+.13*sin(g*3.)+.26*bell(z);
        ${clay?'r*=1.24;peak*=1.18;':''}
        vec2 lateral=polar(g)*r+z*z*breeze*.104;
        float y=.051+bell(z)*peak;
        ${slash?'lateral.x+=2.2*z-1.; lateral.y*=.32; y+=1.38*(1.-z);':''}
        if(code==4.)lateral+=z*vec2(.72,.19);
        if(code==6.)lateral+=z*vec2(1.09,-.64);
        if(code==162.)lateral.x+=.66*z;
        if(code==606.)y+=1.2*(1.-z);
        return vec3(lateral.x,y,lateral.y);
      }`
    pool(3.43,slash?.46:clay?.92:.81)
    if(!mod&&!slash&&!syrup)rings(3,3.54,'age=sat((phaseClock-.31*i)*1.18);radius=.08+age*3.89;')
    draw('impact crown',5,1,198,26,`
      float age=cycle(t);
      float g=u*tau;
      float burst=ridge(g);
      float z=age*(.91+.14*burst);
      p=arc(g,z,burst,.52+.2*cos(g*8.),t);
      float uplift=.091*sin(g*5.+v*9.-t*3.)+.08*(N(vec2(p.x*5.,v*7.-t*3.))-.5);
      p.y=.068+(p.y-.068)*(v+.083*bell(v))+uplift*v;
      p.xz*=.56+.51*v-.119*bell(v)+.072*sin(g*17.+v*4.);
      p.xz+=polar(g)*(.14*sin(v*1.81)+.13*cos(v*5.7+3.2*burst))*bell(age);
      p.xz+=polar(g)*.042*sin(37.*g+v*5.)*detail;
      pInfo=vec4(age,v,burst,life(age)*(1.-smoothstep(.41,.78,age)));
      flow=vec2(u*46.,v*3.-t*3.);
    `,`
      float n=FB(flow);
      float f=V(flow*2.7);
      float r=smoothstep(.86,1.,pInfo.y);
      float stress=n*.66+.34*f+.1*r-.23*pInfo.x*pInfo.y;
      float holes=smoothstep(.241,.391,stress);
      float tear=1.-smoothstep(.006,.061,abs(stress-.32));
      float rib=pow(sat(.47+.57*cos(flow.x*3.23+n*3.41)),6.);
      float froth=suds(flow*vec2(1.34,4.15)+n,.49*r+.53*tear+.19*rib+.24*smoothstep(.51,.76,n));
      vec3 normal=facet(vec3(n-.5,f-.5,(n-f))*.85);
      col=material(normal,.18+.39*rib,froth,n);
      col+=pearl()*(.13*tear+.24*r+.33*pow(sat(rib*f),3.));
      float air=smoothstep(.01,.13,1.-pInfo.y+.16*(n-.37));
      alpha*=holes*(.47+.47*air);
      ${syrup?`
        col=mix(deep*.61,tint*.86,sat(n*.64+.42*r+.31*tear));
        col+=light*.43*(.28*tear+.19*r+.73*pow(sat(rib*f),3.));
      `:`
        float sheen=pow(sat(.47+.54*sin(13.*f+flow.x*.82)),9.);
        col+=pearl()*(.28*sheen*r+.41*tear+.19*sheen*rib);
      `}
    `,path)
    draw('fragmentation',6,Math.round(63*density),1,30,`
      float g=tau*b;
      float age=cycle(t);
      float z=sat(age*(.82+.65*f)-v*(.18+.24*e));
      p=arc(g,z,d,c,t);
      vec3 dv=arc(g,z+.003,d,c,t)-p;
      vec3 tangent=normalize(cross(dv,vec3(.01,.01,1.))+.00001);
      p+=tangent*q.x*(.014+.068*e)*bell(v)*(1.12-age);
      flow=vec2(v*7.,c*57.);
      pInfo=vec4(age,v,f,life(z)*(.47+.46*d)*fadeOut(age));
    `,`
      float n=FB(flow-vec2(t*6.,0.));
      col=material(facet(vec3(n-.5,.2,.11)),.35,.2+.65*n,n);
      alpha*=sat(1.-abs(q.x)*.91)*smoothstep(.16,.58,n+.15-pInfo.x*.46);
      ${syrup?'col=mix(deep*.34,tint*.85,n)+light*.24*pow(n,5.);':''}
    `,path)
    // A pressure-driven central jet follows the first cavity collapse.
    // Its upper rim narrows under gravity and detaches into spray.
    if(!mod&&!slash&&!syrup&&level<3)draw('cavity rebound',6,1,29,25,`
      float z=sat((cycle(t)-.19)*1.51);
      float g=u*tau;
      float rise=bell(z);
      float column=${(lift*.72).toFixed(3)}*rise;
      float radius=(.16+.63*pow(1.-v,3.)+.12*v*v)*(.81+.19*sin(7.*g+v*5.-t*3.));
      float jet=N(vec2(5.*cos(g)+v*3.,v*12.-z*8.));
      p.xz=polar(g)*radius*(.37+.63*rise)+breeze*.087*v*v*z;
      p.y=.054+v*column*(.96+.12*ridge(g))+.16*v*(jet-.5);
      flow=vec2(u*19.,v*8.-z*8.);
      pInfo=vec4(z,v,jet,life(z));
    `,`
      float stream=V(flow);
      float top=smoothstep(.68,1.,pInfo.y);
      float crack=smoothstep(.12,.43,stream+.14*(1.-top)-.16*pInfo.x);
      float foam=suds(flow*1.63,.18+.41*top+.28*(1.-crack));
      col=material(facet(vec3(stream-.5,pInfo.z-.5,.04)),.34,foam,stream);
      alpha*=crack*.89;
    `,path)
    if(clay){
      // Soft-edged clods spin as they leave the viscous sheet. Inelastic
      // contact makes them flatten into wet spatters at the landing point.
      draw('clay flecks',8,472*density,1,1,`
        float z=sat((cycle(t)-.23*a)*(.96+.76*e));
        float landed=smoothstep(.961,1.,z);
        p=arc(tau*b,z,.39+.8*d,c,t);
        velocity=arc(tau*b,z+.011,.39+.8*d,c,t)-p;
        p.xz+=vec2(.28*(f-.5),.44*(e-.5));
        p.y+=.12*bell(z)*sin(f*tau);
        float w=.017+.073*f*f;
        size=vec2(w*(1.+.87*landed),w*(1.+.62*c-.71*landed));
        velocity=mix(velocity,vec3(0.,1.,0.),landed);
        pInfo=vec4(z,d,f,smoothstep(.0,.13,z)*fadeOut(cycle(t)));
      `,`
        float theta=atan(q.y,q.x+.0001)+pInfo.x*11.+pInfo.y*6.;
        float d=length(q)-.71+.091*sin(theta*5.)+.056*cos(theta*3.);
        float aa=clamp(fwidth(d)*.68,.041,.49);
        float roll=exp(-19.*dot(q-vec2(-.19,.34),q-vec2(-.19,.34)));
        col=mix(deep*.37,tint*.91,sat(.44+.51*q.y+.27*pInfo.y))+.51*roll*light;
        alpha*=1.-smoothstep(-aa,aa,d);
      `,path)
    }
    const emissionSeed=key
    draw('separating droplets',8,(slash?1240:3600)*density,1,1,`
      float age=cycle(t);
      float z=(age-a*.21)*(.91+.72*e);
      float g=b*tau;
      p=arc(g,z,d,c,t);
      velocity=(arc(g,z+.001,d,c,t)-p)*1000.;
      p+=vec3(c-.5,e-.5,f-.5)*(.051+.14*z);
      float w=.0041+.021*pow(f,4.)+.015*pow(f,22.);
      p.xz+=breeze*.053*z*z;
      size=vec2(w,w+.0036*length(velocity)*b);
      pInfo=vec4(z,c,b,life(z)*fadeOut(age)*(.49+.51*f));
    `,drop+(syrup?'col=mix(deep*.47,tint, .36+.42*pInfo.y)+light*(gleam*.53+.21*rim);':''),path)
    // The impact locations come from the same ballistic paths and seeds.
    // All secondary capillary waves share one instanced draw.
    if(detailed&&!slash&&!mod&&!syrup){
      const afterSpray=key
      key=emissionSeed
      draw('droplet wakes',7,168*density,1,1,`
        float z=(cycle(t)-a*.21)*(.91+.72*e);
        float flight=(z-1.)*3.7;
        if(flight<=0.||flight>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
        p=arc(b*tau,1.,d,c,t);
        p.xz+=vec2(c-.5,f-.5)*.191+breeze*.053;
        p.xz+=q*(.043+.36*flight);
        p.y=.078;
        pInfo=vec4(flight,b,c,.87*life(flight)*fadeOut(cycle(t)));
      `,`
        float d=length(q)-.75;
        float ring=exp(-116.*d*d)+.38*exp(-86.*(d+.3)*(d+.3));
        col=mix(tint*.16,pearl(),sat(.54+q.y*.63))*sunColor;
        alpha*=ring;
      `,path)
      key=afterSpray
    }
    if(!slash&&!syrup)mist(32,1.4,1.31,'pInfo.w*=life(phaseClock)*smoothstep(.075,.29,phaseClock);')
  }
  function waves(){
    const river=is(39,159,161,181,185,191,192,414)
    const tsunami=is(475,476,560,596,603,957,963)
    const tall=river?.17:tsunami?3.5:id===163?1.21:2.47
    const W=river?2.36:3.98
    const wave=`
      vec3 sea(float x,float s,float t) {
        float height=${tall.toFixed(3)};
        float rise=smoothstep(.11,.84,s);
        float shape=.91+.065*cos(x*2.47-.53*t)+.043*sin(x*5.2+t*1.1);
        float ridge=smoothstep(.69,1.,s);
        float chop=N(vec2(x*4.3,s*13.-1.4*t))-.5;
        float curl=sin(clamp((s-.58)*7.5,0.,3.15));
        // The plunging lip crosses x=0 on phase .68. Its front travels
        // from the negative bank to the positive bank across one cycle.
        float phase=fract(phaseClock-.037*x+1.);
        float swell=.765+.235*cos(tau*(phase-.49));
        float plunge=smoothstep(.49,.68,phase)*(1.-smoothstep(.68,.95,phase));
        float bend=.07*sin(t+x*3.)+.047*cos(t*1.4-x*5.);
        float z=3.72-5.02*s+ridge*2.77+swell*.38+chop*.16*ridge;
        float falls=.18+.807*plunge;
        z+=rise*(.42*sin(tau*(phase-.38))+.62*plunge);
        float face=height*shape*swell*rise*(.56+.51*curl);
        float bank=1.-smoothstep(.46,1.04,abs(x)/${W.toFixed(3)});
        float y=.049+bank*face*(1.-falls*smoothstep(.81,.985,s));
        y+=.13*rise*chop*detail+.054*sin(20.*s-2.7*t)*smoothstep(.0,.3,s);
        z+=bend*rise+sin(x*1.46+t)*.36;
        ${river?`
          z=(.5-s)*7.6;
          y=.11+.035*sin(s*36.-t*3.)+.1*chop+.027*cos(x*5.+t);
          x+=.33*sin(t*.4+z*.76);
        `:''}
        vec2 shear=breeze*(.118*ridge*ridge+.017*rise);
        x+=shear.x;
        z+=shear.y;
        y+=ridge*.054*detail*sin(8.7*x-2.6*t+.6*chop);
        if(code==198.) {x=sign(x)*(.72+abs(x)*.95); y+=1.33*exp(-abs(x)*.91);}
        return vec3(x,y,z);
      }`
    pool(4.36,.74)
    draw('breaking crest',4,1,108,83,`
      p=sea(q.x*${W.toFixed(3)},v,t);
      flow=vec2(p.x*1.95,v*12.2-t*2.88);
      float front=fract(phaseClock-.037*p.x+1.);
      pInfo=vec4(v,q.x,smoothstep(.47,.68,front)*(1.-smoothstep(.68,.92,front)),1.);
    `,`
      float s=pInfo.x;
      float warp=FB(flow*.53+1.);
      vec2 m=flow+vec2(warp-.5,.11)*.69-breeze*t*.029;
      float n=V(m*2.4);
      float wash=V(m*4.6+warp*2.);
      float micro=N(m*29.3);
      float fine=FB(m*12.7-warp);
      vec2 ripple=vec2(n-.51,wash-.5)*.51+(fine-.5)*.18;
      vec3 normal=facet(vec3(ripple.x,(fine-.5)*.18,ripple.y));
      float white=V(m*1.84+wash);
      float line=smoothstep(.76,.97,s+(wash-.51)*.34);
      float fold=smoothstep(.61,.76,s+.22*warp);
      float broken=smoothstep(.42,.69,n*.38+wash*.38+fine*.18+micro*.06);
      float foam=sat(.87*line+.41*broken+smoothstep(.61,.79,white+(n-.45)*.26)+.24*fold-.27);
      ${river?'foam=.75*broken+smoothstep(.62,.84,white);':''}
      float ledge=abs(s-.823+.041*(n-.5)+.063*(wash-.5));
      float crest=(1.-smoothstep(.004,.053,ledge))*(.38+.51*fine);
      float sheet=suds(vec2(m.x*8.,m.y*3.67)+ripple+vec2(.18,-.21)*t,foam*.74+crest*.45+.29*pInfo.z*line);
      col=material(normal,.58-.33*n+.32*(1.-s),sheet,.37*n+.44*wash+.19*micro);
      col*=.57+.59*white;
      if(clearWater>.5){
        float depth=smoothstep(.1,.77,s);
        vec3 shallow=vec3(.024,.146,.168)*(.46+1.01*wash);
        col=mix(col,shallow,(1.-foam)*.42*depth);
        col+=pearl()*.095*pow(sat(.66+wash-.41*micro),5.)*foam;
      }
      col+=tint*.18*smoothstep(.54,.74,white)*fold;
      float mask=abs(pInfo.y)+.24*(warp-.5)+.1*(n-.5);
      alpha*=smoothstep(.0,.16,s)*smoothstep(.0,.055,1.-s+(wash-.5)*.09)*(1.-smoothstep(.64,1.,mask));
      alpha*=.89+.08*foam;
    `,wave)
    draw('wind-borne spindrift',7,(river?1100:4100)*density,1,1,`
      float z=fract(a+t*(.81+.69*e));
      float x=(b-.5)*${(W*1.73).toFixed(3)};
      float s=${river?'.08+.87*c':'.73+.13*c'};
      p=sea(x,s,t);
      p.z+=z*(.13+1.25*d);
      p.xz+=z*z*breeze*.18+polar(c*tau)*z*.21;
      p.y+=bell(z)*(.074+${river?'.16':'.85'}*d)-z*z*${river?'.06':'1.22'};
      velocity=vec3(.21*breeze.x*z,1.-2.*z,1.15*d);
      float w=.004+.012*f*f;
      size=vec2(w,w+.016*e);
      pInfo=vec4(z,d,e,life(z)*(1.-smoothstep(.3,.5,abs(b-.5))));
    `,drop,wave)
    if(!river)mist(63,1.16,1.28,`
      float x=(a-.5)*5.8;
      float front=fract(phaseClock-.037*x+1.);
      float overturn=smoothstep(.47,.68,front)*(1.-smoothstep(.68,.93,front));
      p.x+=x;p.z+=1.65+.65*overturn;
      p.y+=.13+.28*overturn;pInfo.w*=.42+.91*overturn;`)
  }
  if(kind==='rain'||kind==='snow')weather(kind==='snow')
  if(kind==='waterfall')cascade()
  if(kind==='splash')splash()
  if(kind==='fountain')fountain()
  if(kind==='wave')waves()
  if(kind==='ripple'){
    if(!mod)pool(3.48,.93)
    if(mod&&recipe.sourceKind==='rain'){
      rings(137*density,.36,'origin=vec2(c-.5,d-.5)*7.1;force=.32;')
    }else if(mod&&recipe.sourceKind==='waterfall'){
      rings(17,1.6,'origin=vec2(2.42*(c-.5),.44+.4*b);force=.32;')
    }else {
      rings(mod?3:6,mod?2.62:3.47,mod?'force=.43;':
        'age=fract(t*.61-i);radius=.069+age*3.75;force=.76;')
    }
    if(!mod&&is(5,160,164,174,518,541,627)){
      draw('droplet rebound',7,465*density,1,1,`
        float z=fract(t*1.22-.061*b);
        vec2 off=polar(d*tau);
        p.xz=off*z*(.32+.81*b)+breeze*.014*z;
        p.y=.06+bell(z)*(.07+.51*c*c);
        velocity=vec3(off.x*.45,1.-2.*z,off.y*.45);
        size=vec2(.007+.009*e,.016+.018*f);
        pInfo.w=life(z);
      `,drop)
    }
  }
  return (time,wx=0,wz=0)=>{
    uniforms.seconds.value=time
    const age=time/(recipe.duration||4)
    uniforms.phaseClock.value=recipe.loop?age%1:Math.min(1,age)
    uniforms.breeze.value.set(wx,wz)
  }
}
